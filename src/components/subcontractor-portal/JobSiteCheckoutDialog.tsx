import { useState, useRef } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Upload, ClipboardCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { format, parseISO } from "date-fns";

interface JobSiteCheckoutDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  events: any[];
  project: any;
  subcontractorCompanyId: string;
  onComplete: () => void;
}

function normalizeEventType(type: string): string {
  const map: Record<string, string> = {
    install: "Install",
    site_survey: "Site Survey",
    service: "Service",
    correction: "Correction",
    inspection: "Inspection",
  };
  return map[type.toLowerCase()] || type;
}

// Status options per event type
const STATUS_OPTIONS: Record<string, string[]> = {
  "Site Survey": ["Scheduled", "Attempted", "Completed"],
  "Install": ["Scheduled", "In Progress", "Ready for Inspection", "Inspection Failed", "Inspection Passed"],
  "Inspection": ["No Show", "Failed", "Passed"],
  "Service": ["Scheduled", "In Progress", "Complete"],
  "Correction": ["Scheduled", "In Progress", "Complete"],
};

// Which statuses require photos
const PHOTOS_REQUIRED: Record<string, boolean> = {
  "Site Survey": true,
  "Install": true,
  "Inspection": false,
  "Service": true,
  "Correction": true,
};

// Which statuses require return date
function requiresReturnDate(eventType: string, status: string): boolean {
  if (status === "In Progress" && ["Install", "Service", "Correction"].includes(eventType)) return true;
  return false;
}

// Which statuses require notes
function requiresNotes(eventType: string, status: string): boolean {
  if (status === "In Progress" && ["Install", "Service", "Correction"].includes(eventType)) return true;
  if (status === "Attempted" && eventType === "Site Survey") return true;
  if (status === "Failed" && eventType === "Inspection") return true;
  if (eventType === "Correction") return true; // Notes always required for correction
  return false;
}

// Which statuses show customer update toggle
function showCustomerUpdate(eventType: string, status: string): boolean {
  if (eventType === "Install" && ["In Progress", "Ready for Inspection"].includes(status)) return true;
  if (eventType === "Service" && ["In Progress", "Complete"].includes(status)) return true;
  return false;
}

const ZAPIER_CHECKOUT_WEBHOOK = "https://hooks.zapier.com/hooks/catch/20977365/u08zl3x/";

export function JobSiteCheckoutDialog({
  open,
  onOpenChange,
  events,
  project,
  subcontractorCompanyId,
  onComplete,
}: JobSiteCheckoutDialogProps) {
  const { toast } = useToast();
  const { user } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [selectedEventId, setSelectedEventId] = useState("");
  const [newStatus, setNewStatus] = useState("");
  const [expectedReturnDate, setExpectedReturnDate] = useState("");
  const [customerUpdated, setCustomerUpdated] = useState(false);
  const [customerUpdateMessage, setCustomerUpdateMessage] = useState("");
  const [notes, setNotes] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const selectedEvent = events.find((e) => e.id === selectedEventId);
  const eventType = selectedEvent ? normalizeEventType(selectedEvent.event_type) : "";
  const cust = project?.customers;
  const customerName = cust ? `${cust.first_name} ${cust.last_name}` : "Unknown";

  const statusOptions = eventType ? (STATUS_OPTIONS[eventType] || []) : [];
  const photosRequired = eventType ? (PHOTOS_REQUIRED[eventType] ?? true) : false;
  const needsReturnDate = requiresReturnDate(eventType, newStatus);
  const needsNotes = requiresNotes(eventType, newStatus);
  const showCustUpdate = showCustomerUpdate(eventType, newStatus);

  const resetForm = () => {
    setSelectedEventId("");
    setNewStatus("");
    setExpectedReturnDate("");
    setCustomerUpdated(false);
    setCustomerUpdateMessage("");
    setNotes("");
    setFiles([]);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setFiles(Array.from(e.target.files));
    }
  };

  const sendCheckoutWebhook = async () => {
    // Upload files to storage and collect URLs
    const fileUrls: string[] = [];
    if (files.length > 0) {
      const timestamp = Date.now();
      for (const file of files) {
        const filePath = `${project?.id}/${selectedEventId}/${timestamp}_${file.name}`;
        const { error: uploadError } = await supabase.storage
          .from("checkout-uploads")
          .upload(filePath, file);
        if (uploadError) {
          console.error("Upload error:", uploadError);
          throw new Error(`Failed to upload ${file.name}`);
        }
        const { data: urlData } = supabase.storage
          .from("checkout-uploads")
          .getPublicUrl(filePath);
        fileUrls.push(urlData.publicUrl);
      }
    }

    // Fetch subcontractor name
    let subcontractorName = "";
    if (subcontractorCompanyId) {
      const { data: subData } = await supabase
        .from("subcontractors")
        .select("company_name")
        .eq("id", subcontractorCompanyId)
        .maybeSingle();
      subcontractorName = subData?.company_name || "";
    }

    const fullAddress = [project?.address, project?.city, project?.state, project?.zip]
      .filter(Boolean).join(", ");

    await fetch(ZAPIER_CHECKOUT_WEBHOOK, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      mode: "no-cors",
      body: JSON.stringify({
        customer_name: customerName,
        project_full_address: fullAddress,
        event_type: eventType,
        subcontractor_name: subcontractorName,
        file_urls: fileUrls,
        status: newStatus,
        notes: notes.trim() || "",
        expected_return_date: expectedReturnDate || "",
        customer_updated: customerUpdated ? "Yes" : "No",
        inspection_result: (newStatus === "Inspection Passed" || newStatus === "Passed") ? "Pass"
          : (newStatus === "Inspection Failed" || newStatus === "Failed") ? "Fail" : "",
        event_id: selectedEventId,
        project_id: project?.id || "",
        subcontractor_company_id: subcontractorCompanyId,
        timestamp: new Date().toISOString(),
      }),
    });

    return fileUrls;
  };

  // Post an activity feed comment
  const postActivity = async (content: string) => {
    if (!project?.customer_id || !user) return;
    await supabase.from("activities").insert({
      customer_id: project.customer_id,
      project_id: project.id,
      user_id: user.id,
      activity_type: "comment",
      content,
    });
  };

  // Create a task assigned to a department
  const createDepartmentTask = async (title: string, department: string, description?: string) => {
    await supabase.from("project_tasks").insert({
      project_id: project?.id,
      customer_id: project?.customer_id,
      title,
      description: description || null,
      department,
      assigned_department: department,
      status: "open",
      created_by_id: user?.id,
    });
  };

  // Run status sync automations
  const runAutomations = async () => {
    const notesText = notes.trim();
    const lender = (project?.lender || "").toLowerCase();

    if (eventType === "Site Survey") {
      if (newStatus === "Attempted") {
        await postActivity(`@Field Ops — Site Survey Attempted. Notes: ${notesText}`);
      }
      if (newStatus === "Completed") {
        await postActivity(`@Field Ops — Site Survey Completed.${notesText ? ` Notes: ${notesText}` : ""}`);
      }
    }

    if (eventType === "Install") {
      if (newStatus === "In Progress") {
        await postActivity(`@Field Ops — Install In Progress.${notesText ? ` Notes: ${notesText}` : ""}`);
        if (!customerUpdated) {
          await createDepartmentTask("Mid-Install Update", "customer_service", `Install in progress for ${customerName}. Customer has NOT been updated. Notes: ${notesText}`);
        }
      }
      if (newStatus === "Inspection Failed") {
        // Update install status on admin side
        await supabase.from("projects").update({ install_status: "AHJ Inspection Failed" }).eq("id", project?.id);
        await postActivity(`@Field Ops — Install Inspection Failed.${notesText ? ` Notes: ${notesText}` : ""}`);
      }
      if (newStatus === "Ready for Inspection") {
        await postActivity(`@Field Ops — Install Ready for Inspection.${notesText ? ` Notes: ${notesText}` : ""}`);
        if (!customerUpdated) {
          await createDepartmentTask("Mid-Install Update", "customer_service", `Install ready for inspection for ${customerName}. Customer has NOT been updated.`);
        }
      }
      if (newStatus === "Inspection Passed") {
        await postActivity(`@Field Ops — Install Inspection Passed.`);
        // Lender-specific logic can be extended here
      }
    }

    if (eventType === "Inspection") {
      if (newStatus === "Failed") {
        await supabase.from("projects").update({ install_status: "AHJ Inspection Failed" }).eq("id", project?.id);
        await postActivity(`@Field Ops — Inspection Failed.${notesText ? ` Notes: ${notesText}` : ""}`);
      }
      if (newStatus === "Passed") {
        await postActivity(`@Field Ops — Inspection Passed.`);
      }
    }

    if (eventType === "Service") {
      if (newStatus === "In Progress") {
        await postActivity(`@Field Ops — Service In Progress.${notesText ? ` Notes: ${notesText}` : ""}`);
        if (!customerUpdated) {
          await createDepartmentTask("Mid-Install Update", "customer_service", `Service in progress for ${customerName}. Customer has NOT been updated. Notes: ${notesText}`);
        }
      }
      if (newStatus === "Complete") {
        // Try to close linked service case
        if (project?.id) {
          await supabase.from("service_cases")
            .update({ status: "complete", completed_at: new Date().toISOString() })
            .eq("project_id", project.id)
            .in("status", ["open", "in_progress"]);
        }
        if (!customerUpdated) {
          await createDepartmentTask("Service Close-out", "customer_service", `Service completed for ${customerName}. Customer has NOT been updated.`);
        }
      }
    }

    if (eventType === "Correction") {
      if (newStatus === "In Progress" || newStatus === "Complete") {
        await postActivity(`@Field Ops — Correction ${newStatus}.${notesText ? ` Notes: ${notesText}` : ""}`);
      }
    }
  };

  const handleSubmit = async () => {
    if (!selectedEventId || !newStatus) {
      toast({ title: "Please fill in all required fields", variant: "destructive" });
      return;
    }

    // Validate photos
    if (photosRequired && files.length === 0 && !["Scheduled", "In Progress", "Attempted", "No Show", "Failed"].includes(newStatus)) {
      // Photos required for completion-type statuses
      if (["Ready for Inspection", "Inspection Passed", "Completed", "Complete"].includes(newStatus)) {
        toast({ title: "Photos are required", variant: "destructive" });
        return;
      }
    }

    // Validate notes
    if (needsNotes && !notes.trim()) {
      toast({ title: "Notes are required for this status", variant: "destructive" });
      return;
    }

    // Validate return date
    if (needsReturnDate && !expectedReturnDate) {
      toast({ title: "Expected return date is required", variant: "destructive" });
      return;
    }

    // Validate customer update message
    if (showCustUpdate && !customerUpdated && !customerUpdateMessage.trim()) {
      toast({ title: "Please provide an update for our rep to give to the customer", variant: "destructive" });
      return;
    }

    setSubmitting(true);
    try {
      const updatePayload: any = {
        status: newStatus,
        status_updated_at: new Date().toISOString(),
        notes: notes.trim() || null,
      };

      if (newStatus === "Inspection Passed" || newStatus === "Passed") {
        updatePayload.inspection_result = "Pass";
      }
      if (newStatus === "Inspection Failed" || newStatus === "Failed") {
        updatePayload.inspection_result = "Fail";
      }

      const { error } = await supabase
        .from("project_events")
        .update(updatePayload)
        .eq("id", selectedEventId);

      if (error) throw error;

      // Send files to Zapier
      if (newStatus === "Ready for Inspection" && files.length > 0) {
        await sendFilesToZapier(ZAPIER_READY_FOR_INSPECTION);
        await supabase
          .from("project_events")
          .update({ photos_uploaded_at: new Date().toISOString() })
          .eq("id", selectedEventId);
      }

      if ((newStatus === "Inspection Passed" || newStatus === "Passed") && files.length > 0) {
        await sendFilesToZapier(ZAPIER_INSPECTION_PASSED);
      }

      // Upload photos for other statuses that have files
      if (files.length > 0 && !["Ready for Inspection", "Inspection Passed", "Passed"].includes(newStatus)) {
        const timestamp = Date.now();
        for (const file of files) {
          const filePath = `${project?.id}/${selectedEventId}/${timestamp}_${file.name}`;
          await supabase.storage.from("checkout-uploads").upload(filePath, file);
        }
        await supabase.from("project_events").update({ photos_uploaded_at: new Date().toISOString() }).eq("id", selectedEventId);
      }

      // Customer update flag
      if (showCustUpdate && !customerUpdated && customerUpdateMessage.trim() && project?.customer_id) {
        await supabase.from("customers").update({
          next_call_needed: "Mid-Install Update",
          next_call_notes: customerUpdateMessage.trim(),
        }).eq("id", project.customer_id);
      }

      // Run automations
      await runAutomations();

      toast({ title: "Job Site Checkout completed" });
      resetForm();
      onOpenChange(false);
      onComplete();
    } catch (error) {
      console.error("Checkout error:", error);
      toast({ title: "Error completing checkout", variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) resetForm(); onOpenChange(v); }}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ClipboardCheck className="w-5 h-5" />
            Job Site Checkout
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-5 pt-2">
          {/* Customer display */}
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Customer</Label>
            <p className="font-medium">{customerName}</p>
            <p className="text-sm text-muted-foreground">{project?.address}{project?.city ? `, ${project.city}` : ""}</p>
          </div>

          {/* Event selection */}
          <div className="space-y-1.5">
            <Label>Choose an Event</Label>
            <Select value={selectedEventId} onValueChange={(v) => { setSelectedEventId(v); setNewStatus(""); setFiles([]); setNotes(""); setExpectedReturnDate(""); setCustomerUpdated(false); setCustomerUpdateMessage(""); }}>
              <SelectTrigger><SelectValue placeholder="Select event..." /></SelectTrigger>
              <SelectContent>
                {events.map((e) => (
                  <SelectItem key={e.id} value={e.id}>
                    {normalizeEventType(e.event_type)} — {format(parseISO(e.scheduled_start), "MMM d, yyyy h:mm a")}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Status selection - dynamic per event type */}
          {selectedEventId && statusOptions.length > 0 && (
            <div className="space-y-1.5">
              <Label>What is the current status?</Label>
              <Select value={newStatus} onValueChange={setNewStatus}>
                <SelectTrigger><SelectValue placeholder="Select status..." /></SelectTrigger>
                <SelectContent>
                  {statusOptions.filter(s => s !== "Scheduled").map((s) => (
                    <SelectItem key={s} value={s}>{s}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Conditional fields */}
          {newStatus && (
            <div className="space-y-4 rounded-lg border p-4">
              {/* Return date */}
              {needsReturnDate && (
                <div className="space-y-1.5">
                  <Label>Expected Return Date *</Label>
                  <Input type="date" value={expectedReturnDate} onChange={(e) => setExpectedReturnDate(e.target.value)} />
                </div>
              )}

              {/* Notes */}
              {(needsNotes || eventType === "Correction") && (
                <div className="space-y-1.5">
                  <Label>Notes *</Label>
                  <Textarea
                    placeholder="Enter notes..."
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    rows={3}
                  />
                </div>
              )}

              {/* Optional notes for other statuses */}
              {!needsNotes && eventType !== "Correction" && (
                <div className="space-y-1.5">
                  <Label>Notes</Label>
                  <Textarea
                    placeholder="Enter notes (optional)..."
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    rows={2}
                  />
                </div>
              )}

              {/* Customer update toggle */}
              {showCustUpdate && (
                <>
                  <div className="flex items-center justify-between">
                    <Label>Has the customer been updated?</Label>
                    <Switch checked={customerUpdated} onCheckedChange={setCustomerUpdated} />
                  </div>
                  {!customerUpdated && (
                    <div className="space-y-1.5">
                      <Label>Provide an update for our rep to give to the customer *</Label>
                      <Textarea
                        placeholder="Describe the current status and any info the customer should know..."
                        value={customerUpdateMessage}
                        onChange={(e) => setCustomerUpdateMessage(e.target.value)}
                        rows={3}
                      />
                    </div>
                  )}
                </>
              )}

              {/* File upload */}
              {(photosRequired || files.length > 0) && (
                <div className="space-y-1.5">
                  <Label>
                    {newStatus === "Inspection Passed" || newStatus === "Passed"
                      ? "Upload Proof of Passing Result"
                      : "Upload Photos"}
                    {photosRequired && ["Ready for Inspection", "Inspection Passed", "Completed", "Complete", "Passed"].includes(newStatus) ? " *" : ""}
                  </Label>
                  <input type="file" ref={fileInputRef} multiple accept="image/*,.pdf" className="hidden" onChange={handleFileChange} />
                  <Button variant="outline" className="w-full" onClick={() => fileInputRef.current?.click()}>
                    <Upload className="w-4 h-4 mr-2" />
                    {files.length > 0 ? `${files.length} file(s) selected` : "Select Files"}
                  </Button>
                </div>
              )}
            </div>
          )}

          {/* Submit */}
          {newStatus && (
            <Button className="w-full gradient-valoa" onClick={handleSubmit} disabled={submitting}>
              {submitting ? "Submitting..." : "Complete Checkout"}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
