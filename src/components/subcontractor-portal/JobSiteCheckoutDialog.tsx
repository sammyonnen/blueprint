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

const ZAPIER_READY_FOR_INSPECTION = "https://hooks.zapier.com/hooks/catch/20977365/u08zl3x/";
const ZAPIER_INSPECTION_PASSED = "https://hooks.zapier.com/hooks/catch/20977365/u08z0yz/";

export function JobSiteCheckoutDialog({
  open,
  onOpenChange,
  events,
  project,
  subcontractorCompanyId,
  onComplete,
}: JobSiteCheckoutDialogProps) {
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [selectedEventId, setSelectedEventId] = useState("");
  const [newStatus, setNewStatus] = useState("");
  const [expectedReturnDate, setExpectedReturnDate] = useState("");
  const [customerUpdated, setCustomerUpdated] = useState(false);
  const [customerUpdateMessage, setCustomerUpdateMessage] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const selectedEvent = events.find((e) => e.id === selectedEventId);
  const cust = project?.customers;
  const customerName = cust ? `${cust.first_name} ${cust.last_name}` : "Unknown";

  const resetForm = () => {
    setSelectedEventId("");
    setNewStatus("");
    setExpectedReturnDate("");
    setCustomerUpdated(false);
    setCustomerUpdateMessage("");
    setFiles([]);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setFiles(Array.from(e.target.files));
    }
  };

  const sendFilesToZapier = async (webhookUrl: string) => {
    if (files.length === 0) return;

    const timestamp = Date.now();
    const fileUrls: string[] = [];

    // Upload each file to storage bucket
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

    // Send URLs to Zapier
    await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      mode: "no-cors",
      body: JSON.stringify({
        customer_name: customerName,
        project_address: project?.address || "",
        event_type: selectedEvent ? normalizeEventType(selectedEvent.event_type) : "",
        event_id: selectedEventId,
        project_id: project?.id,
        subcontractor_company_id: subcontractorCompanyId,
        timestamp: new Date().toISOString(),
        file_urls: fileUrls,
      }),
    });
  };

  const handleSubmit = async () => {
    if (!selectedEventId || !newStatus) {
      toast({ title: "Please fill in all required fields", variant: "destructive" });
      return;
    }

    if (newStatus === "Ready for Inspection" && files.length === 0) {
      toast({ title: "Photos are required for Ready for Inspection", variant: "destructive" });
      return;
    }

    if (newStatus === "Inspection Passed" && files.length === 0) {
      toast({ title: "Proof of passing result is required", variant: "destructive" });
      return;
    }

    // If customer was NOT updated, require a message
    if ((newStatus === "In Progress" || newStatus === "Ready for Inspection") && !customerUpdated && !customerUpdateMessage.trim()) {
      toast({ title: "Please provide an update for our rep to give to the customer", variant: "destructive" });
      return;
    }

    setSubmitting(true);
    try {
      // Update event status
      const updatePayload: any = {
        status: newStatus,
        status_updated_at: new Date().toISOString(),
      };

      if (newStatus === "Inspection Passed") {
        updatePayload.inspection_result = "Pass";
      }

      const { error } = await supabase
        .from("project_events")
        .update(updatePayload)
        .eq("id", selectedEventId);

      if (error) throw error;

      // Send files to appropriate Zapier webhook
      if (newStatus === "Ready for Inspection" && files.length > 0) {
        await sendFilesToZapier(ZAPIER_READY_FOR_INSPECTION);
        // Mark photos uploaded
        await supabase
          .from("project_events")
          .update({ photos_uploaded_at: new Date().toISOString() })
          .eq("id", selectedEventId);
      }

      if (newStatus === "Inspection Passed" && files.length > 0) {
        await sendFilesToZapier(ZAPIER_INSPECTION_PASSED);
      }

      // If customer was NOT updated, send Mid-Install Update to CX
      if (!customerUpdated && customerUpdateMessage.trim() && project?.customer_id) {
        await supabase.from("customers").update({
          next_call_needed: "Mid-Install Update",
          next_call_notes: customerUpdateMessage.trim(),
        }).eq("id", project.customer_id);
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
            <Select value={selectedEventId} onValueChange={(v) => { setSelectedEventId(v); setNewStatus(""); setFiles([]); }}>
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

          {/* Status selection */}
          {selectedEventId && (
            <div className="space-y-1.5">
              <Label>What is the current status of the project?</Label>
              <Select value={newStatus} onValueChange={setNewStatus}>
                <SelectTrigger><SelectValue placeholder="Select status..." /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="In Progress">In Progress</SelectItem>
                  <SelectItem value="Ready for Inspection">Ready for Inspection</SelectItem>
                  <SelectItem value="Inspection Passed">Inspection Passed</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}

          {/* In Progress fields */}
          {newStatus === "In Progress" && (
            <div className="space-y-4 rounded-lg border p-4">
              <div className="space-y-1.5">
                <Label>What is the expected return date?</Label>
                <Input type="date" value={expectedReturnDate} onChange={(e) => setExpectedReturnDate(e.target.value)} />
              </div>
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
            </div>
          )}

          {/* Ready for Inspection fields */}
          {newStatus === "Ready for Inspection" && (
            <div className="space-y-4 rounded-lg border p-4">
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
              <div className="space-y-1.5">
                <Label>Upload Photos *</Label>
                <input type="file" ref={fileInputRef} multiple accept="image/*,.pdf" className="hidden" onChange={handleFileChange} />
                <Button variant="outline" className="w-full" onClick={() => fileInputRef.current?.click()}>
                  <Upload className="w-4 h-4 mr-2" />
                  {files.length > 0 ? `${files.length} file(s) selected` : "Select Photos"}
                </Button>
              </div>
            </div>
          )}

          {/* Inspection Passed fields */}
          {newStatus === "Inspection Passed" && (
            <div className="space-y-4 rounded-lg border p-4">
              <div className="space-y-1.5">
                <Label>Upload Proof of Passing Result *</Label>
                <input type="file" ref={fileInputRef} multiple accept="image/*,.pdf" className="hidden" onChange={handleFileChange} />
                <Button variant="outline" className="w-full" onClick={() => fileInputRef.current?.click()}>
                  <Upload className="w-4 h-4 mr-2" />
                  {files.length > 0 ? `${files.length} file(s) selected` : "Select Files"}
                </Button>
              </div>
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
