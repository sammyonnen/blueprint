import { useState, useEffect, useRef } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Upload, ClipboardCheck, CheckCircle2, Loader2, AlertTriangle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { format, parseISO } from "date-fns";

function normalizeEventType(type: string): string {
  const map: Record<string, string> = {
    install: "Install", site_survey: "Site Survey", service: "Service",
    correction: "Correction", inspection: "Inspection",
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
  "Site Survey": false, "Install": false, "Inspection": false, "Service": false, "Correction": false,
};

function requiresReturnDate(eventType: string, status: string): boolean {
  return status === "In Progress" && ["Install", "Service", "Correction"].includes(eventType);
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

interface ProjectOption {
  id: string;
  address: string;
  city: string;
  state: string;
  customer_name: string;
  customer_id: string;
  project_type?: string;
}

interface EventOption {
  id: string;
  event_type: string;
  scheduled_start: string;
  scheduled_end: string;
  status: string;
  project_id: string;
}

export default function PublicJobSiteCheckout() {
  const { slug } = useParams<{ slug: string }>();
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") || "";
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Data state
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [subcontractor, setSubcontractor] = useState<{ id: string; company_name: string; email?: string } | null>(null);
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [events, setEvents] = useState<EventOption[]>([]);

  // Form state
  const [submitterName, setSubmitterName] = useState("");
  const [selectedProjectId, setSelectedProjectId] = useState("");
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
  const [uploadProgress, setUploadProgress] = useState("");
  const [responseType, setResponseType] = useState<"report_photos" | "photos_only">("report_photos");

  // Submission result
  const [submitted, setSubmitted] = useState(false);
  const [submitResult, setSubmitResult] = useState<{ customer_name: string; event_type: string; submitted_at: string } | null>(null);

  // Derived
  const filteredEvents = events.filter(e => e.project_id === selectedProjectId);
  const selectedEvent = events.find(e => e.id === selectedEventId);
  const eventType = selectedEvent ? normalizeEventType(selectedEvent.event_type) : "";
  const statusOptions = eventType ? (STATUS_OPTIONS[eventType] || []) : [];
  const photosRequired = eventType ? (PHOTOS_REQUIRED[eventType] ?? true) : false;
  const isPhotosOnly = responseType === "photos_only";
  const needsReturnDate = !isPhotosOnly && requiresReturnDate(eventType, newStatus);
  const needsNotes = !isPhotosOnly && requiresNotes(eventType, newStatus);
  const showCustUpdate = !isPhotosOnly && showCustomerUpdate(eventType, newStatus);
  const selectedProject = projects.find(p => p.id === selectedProjectId);
  const isInspectionFailed = newStatus === "Inspection Failed" || newStatus === "Failed";

  useEffect(() => {
    const fetchData = async () => {
      if (!slug || !token) {
        setError("Invalid link. Please use the full checkout URL provided by your company.");
        setLoading(false);
        return;
      }

      try {
        const { data, error: fnError } = await supabase.functions.invoke("public-checkout", {
          method: "GET",
          body: undefined,
          headers: { "Content-Type": "application/json" },
        });

        // The invoke with GET doesn't work well, use fetch directly
        const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
        const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
        const res = await fetch(
          `${supabaseUrl}/functions/v1/public-checkout?slug=${encodeURIComponent(slug)}&token=${encodeURIComponent(token)}`,
          { headers: { "apikey": supabaseKey } }
        );

        if (!res.ok) {
          const err = await res.json();
          throw new Error(err.error || "Failed to load data");
        }

        const result = await res.json();
        setSubcontractor(result.subcontractor);
        setProjects(result.projects || []);
        setEvents(result.events || []);
      } catch (e: any) {
        setError(e.message || "Failed to load checkout data");
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [slug, token]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) setFiles(Array.from(e.target.files));
  };

  const uploadSingleFile = async (file: File, signedUrl: string, filePath: string, retries = 3): Promise<string> => {
    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
    for (let attempt = 1; attempt <= retries; attempt++) {
      try {
        const uploadRes = await fetch(signedUrl, {
          method: "PUT",
          headers: { "Content-Type": file.type || "application/octet-stream" },
          body: file,
        });
        if (!uploadRes.ok) throw new Error(`HTTP ${uploadRes.status}`);
        return `${supabaseUrl}/storage/v1/object/public/checkout-uploads/${filePath}`;
      } catch (err) {
        if (attempt === retries) throw new Error(`Failed to upload ${file.name} after ${retries} attempts`);
        await new Promise(r => setTimeout(r, 1000 * attempt));
      }
    }
    throw new Error(`Failed to upload ${file.name}`);
  };

  const uploadFilesInBatches = async (projectId: string, eventId: string): Promise<string[]> => {
    if (files.length === 0) return [];
    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
    const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

    setUploadProgress(`Preparing ${files.length} file(s)...`);

    const signRes = await fetch(
      `${supabaseUrl}/functions/v1/public-checkout?slug=${encodeURIComponent(slug!)}&token=${encodeURIComponent(token)}`,
      {
        method: "PATCH",
        headers: { "apikey": supabaseKey, "Content-Type": "application/json" },
        body: JSON.stringify({ project_id: projectId, event_id: eventId, file_names: files.map(f => f.name) }),
      }
    );

    if (!signRes.ok) {
      const err = await signRes.json().catch(() => ({ error: "Failed to prepare upload" }));
      throw new Error(err.error || "Failed to prepare file upload");
    }

    const { signed_urls } = await signRes.json();
    const fileUrls: string[] = [];
    const BATCH_SIZE = 3;
    let uploaded = 0;

    for (let i = 0; i < files.length; i += BATCH_SIZE) {
      const batch = files.slice(i, i + BATCH_SIZE);
      const batchUrls = signed_urls.slice(i, i + BATCH_SIZE);

      const results = await Promise.all(
        batch.map((file, idx) => uploadSingleFile(file, batchUrls[idx].signedUrl, batchUrls[idx].filePath))
      );

      fileUrls.push(...results);
      uploaded += batch.length;
      setUploadProgress(`Uploading photos... ${uploaded}/${files.length}`);
    }

    return fileUrls;
  };

  const sendWebhook = async (fileUrls: string[], customerName: string, projectId: string, eventId: string) => {
    const fullAddress = [selectedProject?.address, selectedProject?.city, selectedProject?.state]
      .filter(Boolean).join(", ");

    await fetch(ZAPIER_CHECKOUT_WEBHOOK, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      mode: "no-cors",
      body: JSON.stringify({
        customer_name: customerName,
        project_full_address: fullAddress,
        event_type: eventType,
        subcontractor_name: subcontractor?.company_name || "",
        file_urls: fileUrls,
        status: newStatus,
        notes: notes.trim() || "",
        expected_return_date: expectedReturnDate || "",
        customer_updated: customerUpdated ? "Yes" : "No",
        inspection_result: (newStatus === "Inspection Passed" || newStatus === "Passed") ? "Pass"
          : (newStatus === "Inspection Failed" || newStatus === "Failed") ? "Fail" : "",
        event_id: eventId,
        project_id: projectId,
        project_type: selectedProject?.project_type || "",
        subcontractor_company_id: subcontractor?.id,
        subcontractor_email: subcontractor?.email || "",
        timestamp: new Date().toISOString(),
        submission_source: "public_link",
        submitter_name: submitterName.trim(),
      }),
    });
  };

  const handleSubmit = async () => {
    if (!submitterName.trim()) return;
    if (!selectedEventId) return;

    if (isPhotosOnly) {
      if (files.length === 0) return;
    } else {
      if (!newStatus) return;
      if (needsNotes && !notes.trim()) return;
      if (needsReturnDate && !returnDateUnknown && !expectedReturnDate) return;
      if (needsReturnDate && returnDateUnknown && !returnDateUnknownReason.trim()) return;
      if (isInspectionFailed && !inspectionClientNotes.trim()) return;
      if (isInspectionFailed && !inspectionReturnUnknown && !inspectionReturnDate) return;
      if (isInspectionFailed && inspectionReturnUnknown && !inspectionReturnUnknownReason.trim()) return;
      if (showCustUpdate && !customerUpdated && !customerUpdateMessage.trim()) return;
    }

    setSubmitting(true);
    setUploadProgress("");
    try {
      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
      const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

      // Step 1: Upload files FIRST (before form submission) so failures don't leave orphan submissions
      let fileUrls: string[] = [];
      if (selectedProject && files.length > 0) {
        fileUrls = await uploadFilesInBatches(selectedProject.id, selectedEventId);
      }

      setUploadProgress("Submitting report...");

      // Step 2: Submit the form data
      const res = await fetch(
        `${supabaseUrl}/functions/v1/public-checkout?slug=${encodeURIComponent(slug!)}&token=${encodeURIComponent(token)}`,
        {
          method: "POST",
          headers: { "apikey": supabaseKey, "Content-Type": "application/json" },
          body: JSON.stringify({
            event_id: selectedEventId,
            new_status: isPhotosOnly ? "photos_only" : newStatus,
            notes: notes.trim() || null,
            submitter_name: submitterName.trim(),
            expected_return_date: expectedReturnDate || null,
            customer_updated: customerUpdated,
            customer_update_message: customerUpdateMessage.trim() || null,
            response_type: responseType,
          }),
        }
      );

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Submission failed");
      }

      const result = await res.json();

      // Step 3: Send webhook with file URLs
      if (selectedProject) {
        await sendWebhook(fileUrls, selectedProject.customer_name, selectedProject.id, selectedEventId);
      }

      setSubmitResult(result);
      setSubmitted(true);
    } catch (e: any) {
      console.error("Public checkout error:", e);
      alert(e.message || "Submission failed. Please try again.");
    } finally {
      setSubmitting(false);
      setUploadProgress("");
    }
  };

  const resetForAnother = () => {
    setSelectedProjectId("");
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
    setSubmitted(false);
    setSubmitResult(null);
    setResponseType("report_photos");
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="flex items-center gap-3 text-muted-foreground">
          <Loader2 className="w-5 h-5 animate-spin" />
          <span>Loading checkout...</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6 text-center space-y-4">
            <AlertTriangle className="w-12 h-12 text-destructive mx-auto" />
            <p className="text-lg font-medium">Access Denied</p>
            <p className="text-sm text-muted-foreground">{error}</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (submitted && submitResult) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6 text-center space-y-4">
            <CheckCircle2 className="w-16 h-16 text-green-500 mx-auto" />
            <h2 className="text-xl font-bold">Job Site Checkout Submitted</h2>
            <div className="text-sm text-muted-foreground space-y-1">
              <p><strong>Customer:</strong> {submitResult.customer_name}</p>
              <p><strong>Event:</strong> {submitResult.event_type}</p>
              <p><strong>Submitted:</strong> {format(parseISO(submitResult.submitted_at), "MMM d, yyyy h:mm a")}</p>
              <p><strong>By:</strong> {submitterName}</p>
            </div>
            <Button onClick={resetForAnother} className="w-full mt-4">
              Submit Another Checkout
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-lg mx-auto px-4 py-6 space-y-6">
        {/* Header */}
        <div className="text-center space-y-2">
          <div className="mx-auto w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
            <ClipboardCheck className="w-6 h-6 text-primary" />
          </div>
          <h1 className="text-xl font-bold">{subcontractor?.company_name}</h1>
          <p className="text-lg font-semibold">Job Site Checkout</p>
          <p className="text-sm text-muted-foreground">
            Select the customer/event you completed, then fill out the checkout form.
          </p>
        </div>

        {/* Submitter Name */}
        <Card>
          <CardContent className="pt-5 space-y-3">
            <div className="space-y-1.5">
              <Label>Your Name *</Label>
              <Input
                placeholder="Enter your full name"
                value={submitterName}
                onChange={(e) => setSubmitterName(e.target.value)}
                className="text-base h-12"
              />
            </div>
          </CardContent>
        </Card>

        {/* Job Selection */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Select Job</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Customer / Project */}
            <div className="space-y-1.5">
              <Label>Customer / Project</Label>
              <select
                value={selectedProjectId}
                onChange={(e) => { setSelectedProjectId(e.target.value); setSelectedEventId(""); setNewStatus(""); }}
                className="flex h-12 w-full items-center rounded-md border border-input bg-background px-3 py-2 text-base ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
              >
                <option value="">Select customer...</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.customer_name} — {p.address}{p.city ? `, ${p.city}` : ""}
                  </option>
                ))}
              </select>
            </div>

            {/* Event */}
            {selectedProjectId && filteredEvents.length > 0 && (
              <div className="space-y-1.5">
                <Label>Event / Appointment</Label>
                <select
                  value={selectedEventId}
                  onChange={(e) => { setSelectedEventId(e.target.value); setNewStatus(""); setFiles([]); setNotes(""); setExpectedReturnDate(""); setCustomerUpdated(false); setCustomerUpdateMessage(""); }}
                  className="flex h-12 w-full items-center rounded-md border border-input bg-background px-3 py-2 text-base ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
                >
                  <option value="">Select event...</option>
                  {filteredEvents.map((e) => (
                    <option key={e.id} value={e.id}>
                      {normalizeEventType(e.event_type)} — {format(parseISO(e.scheduled_start), "MMM d, yyyy h:mm a")} ({e.status})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {selectedProjectId && filteredEvents.length === 0 && (
              <p className="text-sm text-muted-foreground">No active events found for this project.</p>
            )}
          </CardContent>
        </Card>

        {/* Response Type Toggle */}
        {selectedEventId && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Response Type</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex rounded-lg border border-border overflow-hidden">
                <button
                  type="button"
                  className={`flex-1 py-3 px-3 text-sm font-medium transition-colors ${responseType === 'report_photos' ? 'bg-primary text-primary-foreground' : 'bg-muted/30 text-muted-foreground hover:bg-muted/50'}`}
                  onClick={() => setResponseType('report_photos')}
                >
                  Report + Photos
                </button>
                <button
                  type="button"
                  className={`flex-1 py-3 px-3 text-sm font-medium transition-colors ${responseType === 'photos_only' ? 'bg-primary text-primary-foreground' : 'bg-muted/30 text-muted-foreground hover:bg-muted/50'}`}
                  onClick={() => { setResponseType('photos_only'); setNewStatus(""); }}
                >
                  Photos Only
                </button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Photos Only Mode */}
        {isPhotosOnly && selectedEventId && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Upload Photos</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-1.5">
                <Label>Upload Photos *</Label>
                <input type="file" ref={fileInputRef} multiple accept="image/*,.pdf" className="hidden" onChange={handleFileChange} />
                <Button variant="outline" className="w-full h-12 text-base" onClick={() => fileInputRef.current?.click()}>
                  <Upload className="w-4 h-4 mr-2" />
                  {files.length > 0 ? `${files.length} file(s) selected` : "Select Files"}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Checkout Form - Report + Photos mode */}
        {!isPhotosOnly && selectedEventId && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Checkout Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Status selection */}
              {statusOptions.length > 0 && (
                <div className="space-y-1.5">
                  <Label>What is the current status? *</Label>
                  <select
                    value={newStatus}
                    onChange={(e) => setNewStatus(e.target.value)}
                    className="flex h-12 w-full items-center rounded-md border border-input bg-background px-3 py-2 text-base ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
                  >
                    <option value="">Select status...</option>
                    {statusOptions.filter(s => s !== "Scheduled").map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
              )}

              {/* Conditional fields */}
              {newStatus && (
                <div className="space-y-4 rounded-lg border border-border p-4">
                  {/* Return date */}
                  {needsReturnDate && (
                    <div className="space-y-1.5">
                      <Label>Expected Return Date *</Label>
                      <div className="flex items-center gap-2 mb-1">
                        <input type="checkbox" id="pub-return-unknown" checked={returnDateUnknown} onChange={(e) => { setReturnDateUnknown(e.target.checked); if (e.target.checked) setExpectedReturnDate(""); }} />
                        <label htmlFor="pub-return-unknown" className="text-sm text-muted-foreground cursor-pointer">Unknown</label>
                      </div>
                      {returnDateUnknown ? (
                        <div className="space-y-1.5">
                          <Label className="text-xs">Reason return date is unknown *</Label>
                          <Textarea placeholder="Why is the return date unknown?" value={returnDateUnknownReason} onChange={(e) => setReturnDateUnknownReason(e.target.value)} rows={2} className="text-base" />
                        </div>
                      ) : (
                        <Input type="date" value={expectedReturnDate} onChange={(e) => setExpectedReturnDate(e.target.value)} className="text-base h-12" />
                      )}
                    </div>
                  )}

                  {/* Inspection Failed workflow */}
                  {isInspectionFailed && (
                    <div className="space-y-3 rounded-lg border border-red-500/30 p-3">
                      <p className="text-sm font-medium text-red-500">Inspection Failed Follow-up</p>
                      <div className="flex items-center justify-between py-1">
                        <Label className="text-sm">Has the client been updated?</Label>
                        <Switch checked={inspectionClientUpdated} onCheckedChange={setInspectionClientUpdated} />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-sm">Notes for client *</Label>
                        <Textarea placeholder="Notes for the client..." value={inspectionClientNotes} onChange={(e) => setInspectionClientNotes(e.target.value)} rows={2} className="text-base" />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-sm">Return Date *</Label>
                        <div className="flex items-center gap-2 mb-1">
                          <input type="checkbox" id="pub-insp-return-unknown" checked={inspectionReturnUnknown} onChange={(e) => { setInspectionReturnUnknown(e.target.checked); if (e.target.checked) setInspectionReturnDate(""); }} />
                          <label htmlFor="pub-insp-return-unknown" className="text-sm text-muted-foreground cursor-pointer">Unknown</label>
                        </div>
                        {inspectionReturnUnknown ? (
                          <div className="space-y-1.5">
                            <Label className="text-xs">Reason return date is unknown *</Label>
                            <Textarea placeholder="Why is the return date unknown?" value={inspectionReturnUnknownReason} onChange={(e) => setInspectionReturnUnknownReason(e.target.value)} rows={2} className="text-base" />
                          </div>
                        ) : (
                          <Input type="date" value={inspectionReturnDate} onChange={(e) => setInspectionReturnDate(e.target.value)} className="text-base h-12" />
                        )}
                      </div>
                    </div>
                  )}

                  {/* Notes */}
                  {(needsNotes || eventType === "Correction") ? (
                    <div className="space-y-1.5">
                      <Label>Notes *</Label>
                      <Textarea placeholder="Enter notes..." value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} className="text-base" />
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <Label>Notes</Label>
                      <Textarea placeholder="Enter notes (optional)..." value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className="text-base" />
                    </div>
                  )}

                  {/* Customer update toggle */}
                  {showCustUpdate && !isInspectionFailed && (
                    <>
                      <div className="flex items-center justify-between py-2">
                        <Label className="text-sm">Has the customer been updated?</Label>
                        <Switch checked={customerUpdated} onCheckedChange={setCustomerUpdated} />
                      </div>
                      {!customerUpdated && (
                        <div className="space-y-1.5">
                          <Label className="text-sm">Provide an update for our rep to give to the customer *</Label>
                          <Textarea placeholder="Describe the current status..." value={customerUpdateMessage} onChange={(e) => setCustomerUpdateMessage(e.target.value)} rows={3} className="text-base" />
                        </div>
                      )}
                    </>
                  )}

                  {/* File upload - always optional */}
                  <div className="space-y-1.5">
                    <Label>Upload Photos</Label>
                    <input type="file" ref={fileInputRef} multiple accept="image/*,.pdf" className="hidden" onChange={handleFileChange} />
                    <Button variant="outline" className="w-full h-12 text-base" onClick={() => fileInputRef.current?.click()}>
                      <Upload className="w-4 h-4 mr-2" />
                      {files.length > 0 ? `${files.length} file(s) selected` : "Select Files"}
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Submit button - sticky at bottom on mobile */}
        {((isPhotosOnly && files.length > 0) || (!isPhotosOnly && newStatus)) && submitterName.trim() && (
          <div className="sticky bottom-4 pb-2">
            <Button
              className="w-full h-14 text-base font-semibold"
              onClick={handleSubmit}
              disabled={submitting}
            >
              {submitting ? (
                <span className="flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {uploadProgress || "Submitting..."}
                </span>
              ) : (
                "Complete Checkout"
              )}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
