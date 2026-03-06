import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Link2, Upload, CheckCircle2, Copy, FileText, Loader2, Trash2, Wrench } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";

const SERVICE_TYPES = ["Maintenance", "Repair", "Monitoring Issue", "Unknown", "Other"];
const URGENCY_LEVELS = ["Emergency", "Priority", "Standard", "Routine"];

interface CustomerPortalActionsProps {
  customerId: string;
  customerEmail: string | null;
  customerName: string;
  customerPhone: string | null;
  customerAddress: string | null;
  projectId: string | null;
  designDocumentUrl: string | null;
  onRefresh: () => void;
}

export { SERVICE_TYPES, URGENCY_LEVELS };

export function CustomerPortalActions({
  customerId,
  customerEmail,
  customerName,
  customerPhone,
  customerAddress,
  projectId,
  designDocumentUrl,
  onRefresh,
}: CustomerPortalActionsProps) {
  const { toast } = useToast();
  const { user } = useAuth();

  // Generate link state
  const [linkDialogOpen, setLinkDialogOpen] = useState(false);
  const [generatingLink, setGeneratingLink] = useState(false);
  const [signupLink, setSignupLink] = useState<string | null>(null);
  const [linkEmail, setLinkEmail] = useState("");

  // Upload design doc state
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  // Service case dialog state
  const [serviceCaseOpen, setServiceCaseOpen] = useState(false);
  const [scServiceType, setScServiceType] = useState("");
  const [scUrgency, setScUrgency] = useState("");
  const [scNotes, setScNotes] = useState("");
  const [submittingServiceCase, setSubmittingServiceCase] = useState(false);

  const handleCreateServiceCase = async () => {
    if (!scServiceType) {
      toast({ title: "Service type is required", variant: "destructive" });
      return;
    }
    setSubmittingServiceCase(true);
    try {
      const { error } = await supabase.from("service_cases").insert({
        customer_id: customerId,
        project_id: projectId || null,
        case_type: scServiceType,
        priority: scUrgency || null,
        status: "Request Received",
        description: scNotes || `${scServiceType} service case`,
        requested_date: new Date().toISOString().split("T")[0],
        last_status_changed_at: new Date().toISOString(),
        created_by_user_id: user?.id,
      });
      if (error) throw error;
      toast({ title: "Service case created!" });
      setServiceCaseOpen(false);
      setScServiceType("");
      setScUrgency("");
      setScNotes("");
      onRefresh();
    } catch (error: any) {
      toast({ title: "Error creating service case", description: error.message, variant: "destructive" });
    } finally {
      setSubmittingServiceCase(false);
    }
  };

  const handleGenerateLink = async () => {
    const email = linkEmail.trim().toLowerCase();
    if (!email) {
      toast({ title: "Email is required", variant: "destructive" });
      return;
    }

    setGeneratingLink(true);
    try {
      const { data, error } = await supabase
        .from("customer_signup_tokens")
        .insert({
          customer_id: customerId,
          email,
        })
        .select("token")
        .single();

      if (error) throw error;

      const baseUrl = window.location.origin;
      const link = `${baseUrl}/portal/customer/signup?token=${data.token}`;
      setSignupLink(link);
      toast({ title: "Signup link generated!" });
    } catch (error: any) {
      console.error("Error generating link:", error);
      toast({
        title: "Error generating link",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setGeneratingLink(false);
    }
  };

  const handleCopyLink = () => {
    if (signupLink) {
      navigator.clipboard.writeText(signupLink);
      toast({ title: "Link copied to clipboard" });
    }
  };

  const handleUploadDesignDoc = async () => {
    if (!selectedFile || !projectId) return;

    setUploading(true);
    try {
      const fileExt = selectedFile.name.split(".").pop();
      const filePath = `${projectId}/design-document.${fileExt}`;

      // Upload to storage
      const { error: uploadError } = await supabase.storage
        .from("design-documents")
        .upload(filePath, selectedFile, { upsert: true });

      if (uploadError) throw uploadError;

      // Get public URL
      const { data: urlData } = supabase.storage
        .from("design-documents")
        .getPublicUrl(filePath);

      // Update project record
      const { error: updateError } = await supabase
        .from("projects")
        .update({ design_document_url: urlData.publicUrl })
        .eq("id", projectId);

      if (updateError) throw updateError;

      // Fire Zapier webhook for plan upload
      try {
        await fetch("https://hooks.zapier.com/hooks/catch/20977365/ux2kvzg/", {
          method: "POST",
          body: JSON.stringify({
            customer_name: customerName,
            customer_address: customerAddress,
            customer_email: customerEmail,
            customer_phone: customerPhone,
            file_uploaded: urlData.publicUrl,
          }),
        });
      } catch (webhookErr) {
        console.error("Webhook error (non-blocking):", webhookErr);
      }

      toast({ title: "Design document uploaded!" });
      setUploadDialogOpen(false);
      setSelectedFile(null);
      onRefresh();
    } catch (error: any) {
      console.error("Error uploading design doc:", error);
      toast({
        title: "Error uploading document",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setUploading(false);
    }
  };

  const handleRemoveDesignDoc = async () => {
    if (!projectId) return;
    try {
      const { error } = await supabase
        .from("projects")
        .update({ design_document_url: null })
        .eq("id", projectId);

      if (error) throw error;
      toast({ title: "Design document removed" });
      onRefresh();
    } catch (error: any) {
      toast({ title: "Error removing document", variant: "destructive" });
    }
  };

  return (
    <>
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setLinkEmail(customerEmail || "");
            setSignupLink(null);
            setLinkDialogOpen(true);
          }}
        >
          <Link2 className="w-4 h-4 mr-1" />
          Portal Link
        </Button>

        {projectId && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setSelectedFile(null);
              setUploadDialogOpen(true);
            }}
          >
            {designDocumentUrl ? (
              <>
                <FileText className="w-4 h-4 mr-1" />
                Design Doc
              </>
            ) : (
              <>
                <Upload className="w-4 h-4 mr-1" />
                Upload Design
              </>
            )}
          </Button>
        )}

        <Button
          variant="outline"
          size="sm"
          onClick={() => setServiceCaseOpen(true)}
        >
          <Wrench className="w-4 h-4 mr-1" />
          Create Service Case
        </Button>
      </div>

      {/* Generate Portal Link Dialog */}
      <Dialog open={linkDialogOpen} onOpenChange={setLinkDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Generate Portal Signup Link</DialogTitle>
            <DialogDescription>
              Create a unique signup link for {customerName} to access their customer portal.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {!signupLink ? (
              <>
                <div className="space-y-2">
                  <Label htmlFor="link-email">Customer Email</Label>
                  <Input
                    id="link-email"
                    type="email"
                    value={linkEmail}
                    onChange={(e) => setLinkEmail(e.target.value)}
                    placeholder="customer@email.com"
                  />
                  <p className="text-xs text-muted-foreground">
                    The link will expire in 7 days.
                  </p>
                </div>
                <Button
                  className="w-full gradient-valoa text-primary-foreground"
                  onClick={handleGenerateLink}
                  disabled={generatingLink || !linkEmail.trim()}
                >
                  {generatingLink ? (
                    <Loader2 className="w-4 h-4 animate-spin mr-2" />
                  ) : (
                    <Link2 className="w-4 h-4 mr-2" />
                  )}
                  Generate Link
                </Button>
              </>
            ) : (
              <>
                <div className="flex items-center gap-2 p-3 bg-muted rounded-lg">
                  <CheckCircle2 className="w-5 h-5 text-green-500 flex-shrink-0" />
                  <p className="text-sm break-all">{signupLink}</p>
                </div>
                <Button
                  className="w-full"
                  variant="outline"
                  onClick={handleCopyLink}
                >
                  <Copy className="w-4 h-4 mr-2" />
                  Copy Link
                </Button>
                <p className="text-xs text-muted-foreground text-center">
                  Send this link to the customer. They'll create a password and gain access to their portal.
                </p>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Upload Design Document Dialog */}
      <Dialog open={uploadDialogOpen} onOpenChange={setUploadDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {designDocumentUrl ? "Manage Design Document" : "Upload Design Document"}
            </DialogTitle>
            <DialogDescription>
              {designDocumentUrl
                ? "Replace or remove the current design document."
                : "Upload a PDF design document for the customer to view in their portal."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {designDocumentUrl && (
              <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
                <div className="flex items-center gap-2">
                  <FileText className="w-5 h-5 text-primary" />
                  <span className="text-sm">Current document uploaded</span>
                </div>
                <div className="flex gap-2">
                  <a
                    href={designDocumentUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-primary hover:underline"
                  >
                    View
                  </a>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-destructive h-auto p-1"
                    onClick={handleRemoveDesignDoc}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="design-file">
                {designDocumentUrl ? "Replace with new file" : "Select PDF file"}
              </Label>
              <Input
                id="design-file"
                type="file"
                accept=".pdf"
                onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
              />
            </div>
            <Button
              className="w-full gradient-valoa text-primary-foreground"
              onClick={handleUploadDesignDoc}
              disabled={uploading || !selectedFile}
            >
              {uploading ? (
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
              ) : (
                <Upload className="w-4 h-4 mr-2" />
              )}
              {uploading ? "Uploading..." : "Upload Document"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Create Service Case Dialog */}
      <Dialog open={serviceCaseOpen} onOpenChange={setServiceCaseOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create Service Case</DialogTitle>
            <DialogDescription>
              Create a new service case for {customerName}.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Service Type *</Label>
              <Select value={scServiceType} onValueChange={setScServiceType}>
                <SelectTrigger><SelectValue placeholder="Select service type" /></SelectTrigger>
                <SelectContent>
                  {SERVICE_TYPES.map(t => (
                    <SelectItem key={t} value={t}>{t}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Urgency</Label>
              <Select value={scUrgency} onValueChange={setScUrgency}>
                <SelectTrigger><SelectValue placeholder="Select urgency" /></SelectTrigger>
                <SelectContent>
                  {URGENCY_LEVELS.map(u => (
                    <SelectItem key={u} value={u}>{u}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Notes</Label>
              <Textarea
                placeholder="Describe the service issue..."
                rows={4}
                value={scNotes}
                onChange={(e) => setScNotes(e.target.value)}
              />
            </div>
            <Button
              className="w-full gradient-valoa text-primary-foreground"
              onClick={handleCreateServiceCase}
              disabled={submittingServiceCase || !scServiceType}
            >
              {submittingServiceCase ? (
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
              ) : (
                <Wrench className="w-4 h-4 mr-2" />
              )}
              Create Service Case
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
