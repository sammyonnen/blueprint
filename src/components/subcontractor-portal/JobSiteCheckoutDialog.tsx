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

const STATUS_OPTIONS: Record<string, string[]> = {
  "Site Survey": ["Scheduled", "Attempted", "Completed"],
  "Install": ["Scheduled", "In Progress", "Install Complete", "Inspection Failed", "Inspection Passed"],
  "Inspection": ["No Show", "Failed", "Passed"],
  "Service": ["Scheduled", "In Progress", "Complete"],
  "Correction": ["Scheduled", "In Progress", "Complete"],
};

const PHOTOS_REQUIRED: Record<string, boolean> = {
  "Site Survey": false,
  "Install": false,
  "Inspection": false,
  "Service": false,
  "Correction": false,
};

function requiresReturnDate(eventType: string, status: string): boolean {
  if (status === "In Progress" && ["Install", "Service", "Correction"].includes(eventType)) return true;
  return false;
}

function requiresNotes(eventType: string, status: string): boolean {
  if (status === "In Progress" && ["Install", "Service", "Correction"].includes(eventType)) return true;
  if (status === "Attempted" && eventType === "Site Survey") return true;
  if (status === "Failed" && eventType === "Inspection") return true;
  if (eventType === "Correction") return true;
  return false;
}

function showCustomerUpdate(eventType: string, status: string): boolean {
  if (eventType === "Install" && ["In Progress", "Install Complete"].includes(status)) return true;
  if (eventType === "Service" && ["In Progress", "Complete"].includes(status)) return true;
  return false;
}

const ZAPIER_CHECKOUT_WEBHOOK = "https://hooks.zapier.com/hooks/catch/20977365/u08zl3x/";

type ResponseType = "report_photos" | "photos_only";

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
  const [returnDateUnknown, setReturnDateUnknown] = useState(false);
  const [returnDateUnknownReason, setReturnDateUnknownReason] = useState("");
  const [customerUpdated, setCustomerUpdated] = useState(false);
  const [customerUpdateMessage, setCustomerUpdateMessage] = useState("");
  const [inspectionClientUpdated, setInspectionClientUpdated] = useState(false);
  const [inspectionClientNotes, setInspectionClientNotes] = useState("");
  const [inspectionReturnDate, setInspectionReturnDate] = useState("");
  const [inspectionReturnUnknown, setInspectionReturnUnknown] = useState(false);
  const [inspectionReturnUnknownReason, setInspectionReturnUnknownReason] = useState("");
  const [notes, setNotes] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [responseType, setResponseType] = useState<ResponseType>("report_photos");

  const selectedEvent = events.find((e) => e.id === selectedEventId);
  const eventType = selectedEvent ? normalizeEventType(selectedEvent.event_type) : "";
  const cust = project?.customers;
  const customerName = cust ? `${cust.first_name} ${cust.last_name}` : "Unknown";

  const statusOptions = eventType ? (STATUS_OPTIONS[eventType] || []) : [];
  const photosRequired = eventType ? (PHOTOS_REQUIRED[eventType] ?? true) : false;
  const needsReturnDate = responseType === "report_photos" && requiresReturnDate(eventType, newStatus);
  const needsNotes = responseType === "report_photos" && requiresNotes(eventType, newStatus);
  const showCustUpdate = responseType === "report_photos" && showCustomerUpdate(eventType, newStatus);
  const isPhotosOnly = responseType === "photos_only";

  const resetForm = () => {
    setSelectedEventId("");
    setNewStatus("");
    setExpectedReturnDate("");
    setReturnDateUnknown(false);
    setReturnDateUnknownReason("");
    setCustomerUpdated(false);
    setCustomerUpdateMessage("");
    setInspectionClientUpdated(false);
    setInspectionClientNotes("");
    setInspectionReturnDate("");
    setInspectionReturnUnknown(false);
    setInspectionReturnUnknownReason("");
    setNotes("");
    setFiles([]);
    setResponseType("report_photos");
  };

  const isInspectionFailed = newStatus === "Inspection Failed" || newStatus === "Failed";

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setFiles(Array.from(e.target.files));
    }
  };

  const sendCheckoutWebhook = async () => {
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

    let subcontractorName = "";
    let subcontractorEmail = "";
    if (subcontractorCompanyId) {
      const { data: subData } = await supabase
        .from("subcontractors")
        .select("company_name, email, primary_email")
        .eq("id", subcontractorCompanyId)
        .maybeSingle();
      subcontractorName = subData?.company_name || "";
      subcontractorEmail = subData?.primary_email || subData?.email || "";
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
        status: isPhotosOnly ? (selectedEvent?.status || "Scheduled") : newStatus,
        notes: notes.trim() || "",
        expected_return_date: expectedReturnDate || "",
        customer_updated: customerUpdated ? "Yes" : "No",
        inspection_result: (newStatus === "Inspection Passed" || newStatus === "Passed") ? "Pass"
          : (newStatus === "Inspection Failed" || newStatus === "Failed") ? "Fail" : "",
        event_id: selectedEventId,
        project_id: project?.id || "",
        project_type: project?.project_type || "",
        subcontractor_company_id: subcontractorCompanyId,
        subcontractor_email: subcontractorEmail,
        timestamp: new Date().toISOString(),
        response_type: responseType,
      }),
    });

    return fileUrls;
  };

  // Direct insert helpers (RLS now has permissive policies for authenticated users)
  const insertActivity = async (content: string, metadata?: any) => {
    if (!project?.customer_id) {
      console.warn('insertActivity skipped: no customer_id on project');
      return;
    }
    const { error } = await supabase.from('activities').insert({
      customer_id: project.customer_id,
      project_id: project.id,
      user_id: user?.id || null,
      activity_type: "note",
      content,
      metadata: metadata || {},
    });
    if (error) console.error('Activity insert error:', error);
  };

  const insertTask = async (title: string, department: string, description?: string) => {
    const { error } = await supabase.from('project_tasks').insert({
      project_id: project?.id,
      customer_id: project?.customer_id,
      title,
      description: description || null,
      department,
      assigned_department: department,
      status: 'open',
      created_by_id: user?.id,
    });
    if (error) console.error('Task insert error:', error);
  };

  const runAutomations = async () => {
    const notesText = notes.trim();

    if (eventType === "Site Survey") {
      if (newStatus === "Attempted") {
        await insertActivity(`@Field Ops — Site Survey Attempted. Notes: ${notesText}`);
      }
      if (newStatus === "Completed") {
        await insertActivity(`@Field Ops — Site Survey Completed.${notesText ? ` Notes: ${notesText}` : ""}`);
      }
    }

    if (eventType === "Install") {
      if (newStatus === "In Progress") {
        await insertActivity(`@Field Ops — Install In Progress.${notesText ? ` Notes: ${notesText}` : ""}`);
        if (!customerUpdated) {
          await insertTask("Mid-Install Update", "customer_service", `Install in progress for ${customerName}. Customer has NOT been updated. Notes: ${notesText}`);
        }
      }
      if (newStatus === "Inspection Failed") {
        await insertActivity(`@Field Ops — Install Inspection Failed.${notesText ? ` Notes: ${notesText}` : ""}`);
      }
      if (newStatus === "Install Complete") {
        await insertActivity(`@Field Ops — Install Complete.${notesText ? ` Notes: ${notesText}` : ""}`);
        if (!customerUpdated) {
          await insertTask("Mid-Install Update", "customer_service", `Install complete for ${customerName}. Customer has NOT been updated.`);
        }
      }
      if (newStatus === "Inspection Passed") {
        await insertActivity(`@Field Ops — Install Inspection Passed.`);
      }
    }

    if (eventType === "Inspection") {
      if (newStatus === "Failed") {
        await insertActivity(`@Field Ops — Inspection Failed.${notesText ? ` Notes: ${notesText}` : ""}`);
      }
      if (newStatus === "Passed") {
        await insertActivity(`@Field Ops — Inspection Passed.`);
      }
    }

    if (eventType === "Service") {
      if (newStatus === "In Progress") {
        await insertActivity(`@Field Ops — Service In Progress.${notesText ? ` Notes: ${notesText}` : ""}`);
        if (!customerUpdated) {
          await insertTask("Mid-Install Update", "customer_service", `Service in progress for ${customerName}. Customer has NOT been updated. Notes: ${notesText}`);
        }
      }
      if (newStatus === "Complete") {
        if (!customerUpdated) {
          await insertTask("Service Close-out", "customer_service", `Service completed for ${customerName}. Customer has NOT been updated.`);
        }
      }
    }

    if (eventType === "Correction") {
      if (newStatus === "In Progress" || newStatus === "Complete") {
        await insertActivity(`@Field Ops — Correction ${newStatus}.${notesText ? ` Notes: ${notesText}` : ""}`);
      }
    }
  };

  const handleSubmit = async () => {
    // Photos-only mode: just need event and files
    if (isPhotosOnly) {
      if (!selectedEventId) {
        toast({ title: "Please select an event", variant: "destructive" });
        return;
      }
      if (files.length === 0) {
        toast({ title: "Please upload at least one photo", variant: "destructive" });
        return;
      }
      setSubmitting(true);
      try {
        const fileUrls = await sendCheckoutWebhook();
        if (fileUrls.length > 0) {
          await supabase.from("project_events").update({ photos_uploaded_at: new Date().toISOString() }).eq("id", selectedEventId);
        }
        await insertActivity(`Job Site Checkout — Photos uploaded for ${eventType}.`, { event_id: selectedEventId, event_type: eventType, response_type: 'photos_only' });
        toast({ title: "Photos uploaded successfully" });
        resetForm();
        onOpenChange(false);
        onComplete();
      } catch (error) {
        toast({ title: "Error uploading photos", variant: "destructive" });
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // Report + Photos mode
    if (!selectedEventId || !newStatus) {
      toast({ title: "Please fill in all required fields", variant: "destructive" });
      return;
    }

    if (needsNotes && !notes.trim()) {
      toast({ title: "Notes are required for this status", variant: "destructive" });
      return;
    }

    if (needsReturnDate && !returnDateUnknown && !expectedReturnDate) {
      toast({ title: "Expected return date is required", variant: "destructive" });
      return;
    }

    if (needsReturnDate && returnDateUnknown && !returnDateUnknownReason.trim()) {
      toast({ title: "Please provide a reason why return date is unknown", variant: "destructive" });
      return;
    }

    if (isInspectionFailed) {
      if (!inspectionClientNotes.trim()) {
        toast({ title: "Please provide notes for the client", variant: "destructive" });
        return;
      }
      if (!inspectionReturnUnknown && !inspectionReturnDate) {
        toast({ title: "Please provide a return date", variant: "destructive" });
        return;
      }
      if (inspectionReturnUnknown && !inspectionReturnUnknownReason.trim()) {
        toast({ title: "Please provide a reason why return date is unknown", variant: "destructive" });
        return;
      }
    }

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

      const fileUrls = await sendCheckoutWebhook();

      if (fileUrls.length > 0) {
        await supabase.from("project_events").update({ photos_uploaded_at: new Date().toISOString() }).eq("id", selectedEventId);
      }

      // Always post a checkout activity so the report card can find it
      const checkoutContent = notes.trim()
        ? `Job Site Checkout — ${eventType} → ${newStatus}. Notes: ${notes.trim()}`
        : `Job Site Checkout — ${eventType} → ${newStatus}.`;
      
      const { data: profile } = await supabase
        .from('profiles')
        .select('first_name, last_name')
        .eq('id', user?.id || '')
        .single();
      const submitterName = profile ? `${profile.first_name || ''} ${profile.last_name || ''}`.trim() : 'Unknown';

      await insertActivity(checkoutContent, {
        submitter_name: submitterName,
        response_type: responseType,
        event_id: selectedEventId,
        event_type: eventType,
        new_status: newStatus,
        notes: notes.trim() || null,
        inspection_result: updatePayload.inspection_result || null,
        expected_return_date: expectedReturnDate || null,
        return_date_unknown: returnDateUnknown || false,
        return_date_unknown_reason: returnDateUnknownReason.trim() || null,
        customer_updated: showCustUpdate ? customerUpdated : null,
        customer_update_message: customerUpdateMessage.trim() || null,
        inspection_client_updated: isInspectionFailed ? inspectionClientUpdated : null,
        inspection_client_notes: inspectionClientNotes.trim() || null,
        inspection_return_date: inspectionReturnDate || null,
        inspection_return_unknown: isInspectionFailed ? inspectionReturnUnknown : null,
        inspection_return_unknown_reason: inspectionReturnUnknownReason.trim() || null,
      });

      if (showCustUpdate && !customerUpdated && customerUpdateMessage.trim() && project?.customer_id) {
        await supabase.from("customers").update({
          next_call_needed: "Mid-Install Update",
          next_call_notes: customerUpdateMessage.trim(),
        }).eq("id", project.customer_id);
      }

      // Handle project status updates that need direct DB calls
      if (eventType === "Install" && newStatus === "Inspection Failed") {
        await supabase.from("projects").update({ install_status: "AHJ Inspection Failed" }).eq("id", project?.id);
      }
      if (eventType === "Inspection" && newStatus === "Failed") {
        await supabase.from("projects").update({ install_status: "AHJ Inspection Failed" }).eq("id", project?.id);
      }
      if (eventType === "Service" && newStatus === "Complete" && project?.id) {
        await supabase.from("service_cases")
          .update({ status: "complete", completed_at: new Date().toISOString() })
          .eq("project_id", project.id)
          .in("status", ["open", "in_progress"]);
      }

      // Run automation activities and tasks
      await runAutomations();

      // Inspection workflow trigger: if event type is Install or Correction,
      // response type is not Photos Only, and status contains "complete" (case-insensitive),
      // create a pending inspection task
      if (
        responseType === "report_photos" &&
        ["Install", "Correction"].includes(eventType) &&
        newStatus.toLowerCase().includes("complete")
      ) {
        try {
          await supabase.from("inspection_tasks").insert({
            project_id: project?.id,
            customer_id: project?.customer_id,
            triggering_event_id: selectedEventId,
            status: "pending",
          });
          console.log("[Inspection] Created pending inspection task");
        } catch (inspErr) {
          console.error("[Inspection] Failed to create task:", inspErr);
        }
      }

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
                {events
                  .filter((e) => {
                    const st = (e.status || '').toLowerCase();
                    return !st.includes('complete') && !st.includes('passed') && !e.is_sub_completed;
                  })
                  .map((e) => (
                  <SelectItem key={e.id} value={e.id}>
                    {normalizeEventType(e.event_type)} — {format(parseISO(e.scheduled_start), "MMM d, yyyy h:mm a")}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Response Type Toggle */}
          {selectedEventId && (
            <div className="space-y-1.5">
              <Label>Response Type</Label>
              <div className="flex rounded-lg border border-border overflow-hidden">
                <button
                  type="button"
                  className={`flex-1 py-2 px-3 text-sm font-medium transition-colors ${responseType === 'report_photos' ? 'bg-valoa-orange text-white' : 'bg-muted/30 text-muted-foreground hover:bg-muted/50'}`}
                  onClick={() => setResponseType('report_photos')}
                >
                  Report + Photos
                </button>
                <button
                  type="button"
                  className={`flex-1 py-2 px-3 text-sm font-medium transition-colors ${responseType === 'photos_only' ? 'bg-valoa-orange text-white' : 'bg-muted/30 text-muted-foreground hover:bg-muted/50'}`}
                  onClick={() => { setResponseType('photos_only'); setNewStatus(""); }}
                >
                  Photos Only
                </button>
              </div>
            </div>
          )}

          {/* Photos Only Mode */}
          {isPhotosOnly && selectedEventId && (
            <div className="space-y-1.5 rounded-lg border p-4">
              <Label>Upload Photos *</Label>
              <input type="file" ref={fileInputRef} multiple accept="image/*,.pdf" className="hidden" onChange={handleFileChange} />
              <Button variant="outline" className="w-full" onClick={() => fileInputRef.current?.click()}>
                <Upload className="w-4 h-4 mr-2" />
                {files.length > 0 ? `${files.length} file(s) selected` : "Select Files"}
              </Button>
            </div>
          )}

          {/* Report + Photos Mode */}
          {!isPhotosOnly && selectedEventId && statusOptions.length > 0 && (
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

          {/* Conditional fields for Report mode */}
          {!isPhotosOnly && newStatus && (
            <div className="space-y-4 rounded-lg border p-4">
              {needsReturnDate && (
                <div className="space-y-1.5">
                  <Label>Expected Return Date *</Label>
                  <div className="flex items-center gap-2 mb-1">
                    <input type="checkbox" id="return-unknown" checked={returnDateUnknown} onChange={(e) => { setReturnDateUnknown(e.target.checked); if (e.target.checked) setExpectedReturnDate(""); }} />
                    <label htmlFor="return-unknown" className="text-sm text-muted-foreground cursor-pointer">Unknown</label>
                  </div>
                  {returnDateUnknown ? (
                    <div className="space-y-1.5">
                      <Label className="text-xs">Reason return date is unknown *</Label>
                      <Textarea placeholder="Why is the return date unknown?" value={returnDateUnknownReason} onChange={(e) => setReturnDateUnknownReason(e.target.value)} rows={2} />
                    </div>
                  ) : (
                    <Input type="date" value={expectedReturnDate} onChange={(e) => setExpectedReturnDate(e.target.value)} />
                  )}
                </div>
              )}

              {/* Inspection Failed workflow */}
              {isInspectionFailed && (
                <div className="space-y-3 rounded-lg border border-red-500/30 p-3">
                  <p className="text-sm font-medium text-red-400">Inspection Failed Follow-up</p>
                  <div className="flex items-center justify-between">
                    <Label className="text-sm">Has the client been updated?</Label>
                    <Switch checked={inspectionClientUpdated} onCheckedChange={setInspectionClientUpdated} />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-sm">Notes for client *</Label>
                    <Textarea placeholder="Notes for the client..." value={inspectionClientNotes} onChange={(e) => setInspectionClientNotes(e.target.value)} rows={2} />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-sm">Return Date *</Label>
                    <div className="flex items-center gap-2 mb-1">
                      <input type="checkbox" id="insp-return-unknown" checked={inspectionReturnUnknown} onChange={(e) => { setInspectionReturnUnknown(e.target.checked); if (e.target.checked) setInspectionReturnDate(""); }} />
                      <label htmlFor="insp-return-unknown" className="text-sm text-muted-foreground cursor-pointer">Unknown</label>
                    </div>
                    {inspectionReturnUnknown ? (
                      <div className="space-y-1.5">
                        <Label className="text-xs">Reason return date is unknown *</Label>
                        <Textarea placeholder="Why is the return date unknown?" value={inspectionReturnUnknownReason} onChange={(e) => setInspectionReturnUnknownReason(e.target.value)} rows={2} />
                      </div>
                    ) : (
                      <Input type="date" value={inspectionReturnDate} onChange={(e) => setInspectionReturnDate(e.target.value)} />
                    )}
                  </div>
                </div>
              )}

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

              {!needsNotes && eventType !== "Correction" && !isInspectionFailed && (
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

              {showCustUpdate && !isInspectionFailed && (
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

              {/* File upload - always optional */}
              <div className="space-y-1.5">
                <Label>Upload Photos</Label>
                <input type="file" ref={fileInputRef} multiple accept="image/*,.pdf" className="hidden" onChange={handleFileChange} />
                <Button variant="outline" className="w-full" onClick={() => fileInputRef.current?.click()}>
                  <Upload className="w-4 h-4 mr-2" />
                  {files.length > 0 ? `${files.length} file(s) selected` : "Select Files"}
                </Button>
              </div>
            </div>
          )}

          {/* Submit */}
          {(newStatus || isPhotosOnly) && selectedEventId && (
            <Button className="w-full gradient-valoa" onClick={handleSubmit} disabled={submitting}>
              {submitting ? "Submitting..." : "Complete Checkout"}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
