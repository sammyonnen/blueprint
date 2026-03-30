import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Loader2, FileText } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { OnboardingFileUpload } from "./OnboardingFileUpload";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";

interface Props {
  companyId: string;
  company: any;
  onComplete: () => void;
}

export function OnboardingStep2({ companyId, company, onComplete }: Props) {
  const [signedContractUrl, setSignedContractUrl] = useState<string>(company?.signed_contract_url || "");
  const [revisionNotes, setRevisionNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [mode, setMode] = useState<"default" | "revision">("default");

  const contractFileUrl = company?.contract_file_url;

  const handleUploadAndContinue = async () => {
    if (!signedContractUrl) return;
    setSubmitting(true);
    try {
      const { error } = await supabase
        .from('subcontractors')
        .update({
          signed_contract_url: signedContractUrl,
          contract_status: 'Signed',
          onboarding_step2_complete: true,
        } as any)
        .eq('id', companyId);
      if (error) throw error;
      toast.success("Contract uploaded — Step 2 complete!");
      onComplete();
    } catch (err: any) {
      toast.error("Error: " + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestRevision = async () => {
    if (!revisionNotes.trim()) {
      toast.error("Please describe the revision needed");
      return;
    }
    setSubmitting(true);
    try {
      const { error } = await supabase
        .from('subcontractors')
        .update({
          contract_status: 'Revision Requested',
          contract_notes: revisionNotes,
          onboarding_step2_complete: true,
        } as any)
        .eq('id', companyId);
      if (error) throw error;
      toast.success("Revision requested — Step 2 complete!");
      onComplete();
    } catch (err: any) {
      toast.error("Error: " + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Step 2 — Contract</CardTitle>
        <CardDescription>Review and upload your signed contract, or request a revision.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {contractFileUrl ? (
          <div className="p-4 rounded-lg border border-border bg-muted/30 flex items-center gap-3">
            <FileText className="w-5 h-5 text-primary shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium">Contract Available</p>
              <p className="text-xs text-muted-foreground">Review the contract, then upload signed copy or request revision.</p>
            </div>
            <Button size="sm" variant="outline" asChild>
              <a href={contractFileUrl} target="_blank" rel="noopener noreferrer">View</a>
            </Button>
          </div>
        ) : (
          <div className="p-4 rounded-lg border border-dashed border-border text-center">
            <FileText className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
            <p className="text-sm text-muted-foreground">Contract has not been uploaded by admin yet.</p>
            <p className="text-xs text-muted-foreground mt-1">You may still upload your signed copy or request a revision below.</p>
          </div>
        )}

        {mode === "default" ? (
          <div className="space-y-4">
            <OnboardingFileUpload
              label="Upload Signed Contract"
              companyId={companyId}
              folder="signed-contract"
              currentUrl={signedContractUrl}
              onUploaded={setSignedContractUrl}
            />

            <div className="flex flex-col sm:flex-row gap-3">
              <Button onClick={handleUploadAndContinue} disabled={!signedContractUrl || submitting} className="flex-1">
                {submitting && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
                Submit Signed Contract
              </Button>
              <Button variant="outline" onClick={() => setMode("revision")} className="flex-1">
                Request Revision
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>Describe the revision needed</Label>
              <Textarea
                value={revisionNotes}
                onChange={(e) => setRevisionNotes(e.target.value)}
                placeholder="Please describe what needs to be changed..."
                rows={4}
              />
            </div>
            <div className="flex gap-3">
              <Button onClick={handleRequestRevision} disabled={!revisionNotes.trim() || submitting} className="flex-1">
                {submitting && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
                Submit Revision Request
              </Button>
              <Button variant="outline" onClick={() => setMode("default")}>Cancel</Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
