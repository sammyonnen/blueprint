import { useState, useRef } from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Check, Circle, Upload, Shield, FileText, Loader2,
  User, Phone, Mail, MapPin, Building2, CreditCard, Wrench,
  Download, AlertTriangle,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { DeleteConfirmDialog } from "@/components/shared/DeleteConfirmDialog";

interface Props {
  sub: any;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRefresh: () => void;
}

export function OnboardingProfileDrawer({ sub, open, onOpenChange, onRefresh }: Props) {
  const [uploading, setUploading] = useState(false);
  const [revisionMode, setRevisionMode] = useState(false);
  const [revisionNotes, setRevisionNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [resetStepTarget, setResetStepTarget] = useState<number | null>(null);
  const contractInputRef = useRef<HTMLInputElement>(null);

  if (!sub) return null;

  const steps = [
    { num: 1, label: "Basic Info", complete: sub.onboarding_step1_complete },
    { num: 2, label: "Contract", complete: sub.onboarding_step2_complete },
    { num: 3, label: "Payment & Compliance", complete: sub.onboarding_step3_complete },
    { num: 4, label: "Skills", complete: sub.onboarding_step4_complete },
    { num: 5, label: "Training", complete: sub.onboarding_step5_complete },
  ];

  const fileFields = [
    { key: "general_liability_url", label: "General Liability" },
    { key: "workers_comp_url", label: "Workers Comp" },
    { key: "auto_insurance_url", label: "Auto Insurance" },
    { key: "signed_contract_url", label: "Signed Contract" },
    { key: "w9_url", label: "W9" },
    { key: "certifications_url", label: "Certifications" },
  ];

  const handleUploadContract = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const ext = file.name.split('.').pop();
      const path = `${sub.id}/admin-contract/${Date.now()}.${ext}`;
      const { error: uploadError } = await supabase.storage
        .from('subcontractor-onboarding')
        .upload(path, file, { upsert: true });
      if (uploadError) throw uploadError;

      const { error } = await supabase
        .from('subcontractors')
        .update({ contract_file_url: path, contract_status: 'Sent' } as any)
        .eq('id', sub.id);
      if (error) throw error;

      toast.success("Contract uploaded & status set to 'Sent'");
      onRefresh();
    } catch (err: any) {
      toast.error("Upload failed: " + err.message);
    } finally {
      setUploading(false);
      if (contractInputRef.current) contractInputRef.current.value = '';
    }
  };

  const handleToggleInsurance = async () => {
    const newVal = !sub.insurance_verified;
    const { error } = await supabase
      .from('subcontractors')
      .update({ insurance_verified: newVal } as any)
      .eq('id', sub.id);
    if (error) {
      toast.error("Error updating");
      return;
    }
    toast.success(newVal ? "Insurance verified" : "Insurance unverified");
    onRefresh();
  };

  const handleRequestRevision = async () => {
    if (!revisionNotes.trim()) return;
    setSubmitting(true);
    try {
      const { error } = await supabase
        .from('subcontractors')
        .update({ contract_status: 'Revision Requested', contract_notes: revisionNotes } as any)
        .eq('id', sub.id);
      if (error) throw error;
      toast.success("Revision requested");
      setRevisionMode(false);
      setRevisionNotes("");
      onRefresh();
    } catch (err: any) {
      toast.error("Error: " + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetStep = async () => {
    if (resetStepTarget === null) return;
    try {
      const updates: any = {};
      updates[`onboarding_step${resetStepTarget}_complete`] = false;
      updates.onboarding_complete = false;
      const { error } = await supabase
        .from('subcontractors')
        .update(updates)
        .eq('id', sub.id);
      if (error) throw error;
      toast.success(`Step ${resetStepTarget} reset`);
      setResetStepTarget(null);
      onRefresh();
    } catch (err: any) {
      toast.error("Error: " + err.message);
    }
  };

  const getSignedUrl = async (path: string) => {
    if (!path) return;
    const { data, error } = await supabase.storage
      .from('subcontractor-onboarding')
      .createSignedUrl(path, 3600);
    if (error) {
      toast.error("Error generating download link");
      return;
    }
    window.open(data.signedUrl, '_blank');
  };

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent className="w-full sm:max-w-xl overflow-hidden flex flex-col">
          <SheetHeader className="shrink-0">
            <SheetTitle className="flex items-center gap-2">
              <Building2 className="w-5 h-5" />
              {sub.company_name}
            </SheetTitle>
          </SheetHeader>

          <ScrollArea className="flex-1 -mx-6 px-6">
            <div className="space-y-6 pb-8">
              {/* Step Progress */}
              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-foreground">Onboarding Progress</h3>
                <div className="space-y-1">
                  {steps.map(step => (
                    <div key={step.num} className="flex items-center justify-between py-1.5">
                      <div className="flex items-center gap-2">
                        {step.complete ? (
                          <Check className="w-4 h-4 text-green-500" />
                        ) : (
                          <Circle className="w-4 h-4 text-muted-foreground/40" />
                        )}
                        <span className="text-sm">{step.label}</span>
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-6 text-xs text-muted-foreground hover:text-destructive"
                        onClick={() => setResetStepTarget(step.num)}
                        disabled={!step.complete}
                      >
                        Reset
                      </Button>
                    </div>
                  ))}
                </div>
              </div>

              <Separator />

              {/* Basic Info */}
              <Section title="Basic Info" icon={<User className="w-4 h-4" />}>
                <InfoRow label="Company" value={sub.company_name} />
                <InfoRow label="Contact" value={sub.contact_name} />
                <InfoRow label="Email" value={sub.email} />
                <InfoRow label="Phone" value={sub.phone} />
                <InfoRow label="Address" value={sub.address} />
                <InfoRow label="Service Area" value={sub.service_area} />
              </Section>

              <Separator />

              {/* Insurance */}
              <Section title="Insurance" icon={<Shield className="w-4 h-4" />}>
                <div className="flex items-center justify-between py-1">
                  <Label className="text-sm">Insurance Verified</Label>
                  <Switch checked={sub.insurance_verified} onCheckedChange={handleToggleInsurance} />
                </div>
                <InfoRow label="GL Expiration" value={sub.general_liability_exp} />
                <InfoRow label="WC Expiration" value={sub.workers_comp_exp} />
                <InfoRow label="Auto Expiration" value={sub.auto_insurance_exp} />
              </Section>

              <Separator />

              {/* Contract */}
              <Section title="Contract" icon={<FileText className="w-4 h-4" />}>
                <InfoRow label="Status" value={sub.contract_status || "Not Sent"} />
                {sub.contract_notes && <InfoRow label="Notes" value={sub.contract_notes} />}
              </Section>

              <Separator />

              {/* Payment */}
              <Section title="Payment" icon={<CreditCard className="w-4 h-4" />}>
                <InfoRow label="Method" value={sub.payment_method} />
                <InfoRow label="Terms Acknowledged" value={sub.payment_terms_acknowledged ? "Yes" : "No"} />
              </Section>

              <Separator />

              {/* Skills */}
              <Section title="Skills" icon={<Wrench className="w-4 h-4" />}>
                <InfoRow label="Install Types" value={sub.install_types?.join(", ")} />
                <InfoRow label="Equipment Experience" value={sub.equipment_experience} />
                <InfoRow label="Notes" value={sub.onboarding_notes} />
              </Section>

              <Separator />

              {/* Files */}
              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                  <Download className="w-4 h-4" /> Uploaded Files
                </h3>
                <div className="space-y-1">
                  {fileFields.map(f => (
                    <div key={f.key} className="flex items-center justify-between py-1">
                      <span className="text-sm text-muted-foreground">{f.label}</span>
                      {sub[f.key] ? (
                        <Button size="sm" variant="outline" className="h-6 text-xs" onClick={() => getSignedUrl(sub[f.key])}>
                          Download
                        </Button>
                      ) : (
                        <span className="text-xs text-muted-foreground/50">Not uploaded</span>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <Separator />

              {/* Admin Actions */}
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4" /> Admin Actions
                </h3>

                {/* Upload Contract */}
                <input
                  ref={contractInputRef}
                  type="file"
                  className="hidden"
                  accept=".pdf,.doc,.docx"
                  onChange={handleUploadContract}
                />
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full justify-start gap-2"
                  onClick={() => contractInputRef.current?.click()}
                  disabled={uploading}
                >
                  {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                  Upload / Replace Contract
                </Button>

                {/* Request Revision */}
                {!revisionMode ? (
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full justify-start gap-2"
                    onClick={() => setRevisionMode(true)}
                  >
                    <FileText className="w-4 h-4" />
                    Request Contract Revision
                  </Button>
                ) : (
                  <div className="space-y-2 p-3 border border-border rounded-lg">
                    <Textarea
                      value={revisionNotes}
                      onChange={(e) => setRevisionNotes(e.target.value)}
                      placeholder="Describe the revision needed..."
                      rows={3}
                    />
                    <div className="flex gap-2">
                      <Button size="sm" onClick={handleRequestRevision} disabled={!revisionNotes.trim() || submitting} className="flex-1">
                        {submitting && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
                        Submit
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => { setRevisionMode(false); setRevisionNotes(""); }}>
                        Cancel
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </ScrollArea>
        </SheetContent>
      </Sheet>

      <DeleteConfirmDialog
        open={resetStepTarget !== null}
        onOpenChange={(open) => { if (!open) setResetStepTarget(null); }}
        onConfirm={handleResetStep}
        title={`Reset Step ${resetStepTarget}?`}
        description="This will mark the step as incomplete. The subcontractor will need to redo it."
      />
    </>
  );
}

function Section({ title, icon, children }: { title: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">{icon} {title}</h3>
      <div className="space-y-1 pl-6">{children}</div>
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: any }) {
  return (
    <div className="flex justify-between py-0.5">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="text-sm font-medium text-right max-w-[60%] truncate">{value || "—"}</span>
    </div>
  );
}
