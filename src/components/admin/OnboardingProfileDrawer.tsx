import { useState, useRef, useEffect } from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Check, Circle, Upload, Shield, FileText, Loader2,
  User, Building2, CreditCard, Wrench,
  Download, AlertTriangle, ShieldAlert, Link2, Copy, RefreshCw,
  Clock, Replace,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { DeleteConfirmDialog } from "@/components/shared/DeleteConfirmDialog";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { format, differenceInDays } from "date-fns";
import { validateFile } from "@/lib/onboardingValidation";
import { AdminCountersignDialog } from "./AdminCountersignDialog";

interface Props {
  sub: any;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRefresh: () => void;
}

async function logActivity(subId: string, eventType: string, description: string, userId?: string, userName?: string, metadata?: any) {
  await supabase.from('onboarding_activities' as any).insert({
    subcontractor_id: subId,
    event_type: eventType,
    description,
    triggered_by_user_id: userId || null,
    triggered_by_name: userName || null,
    metadata: metadata || {},
  });
}

async function sendNotification(recipientUserId: string, subId: string, title: string, message: string, type: string = 'info') {
  await supabase.from('onboarding_notifications' as any).insert({
    recipient_user_id: recipientUserId,
    subcontractor_id: subId,
    title,
    message,
    notification_type: type,
  });
}

export function OnboardingProfileDrawer({ sub, open, onOpenChange, onRefresh }: Props) {
  const { user, profile } = useAuth();
  const adminName = profile ? `${profile.first_name || ''} ${profile.last_name || ''}`.trim() : 'Admin';

  const [uploading, setUploading] = useState(false);
  const [revisionMode, setRevisionMode] = useState(false);
  const [revisionNotes, setRevisionNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [resetStepTarget, setResetStepTarget] = useState<number | null>(null);
  const [overrideOpen, setOverrideOpen] = useState(false);
  const [overrideReason, setOverrideReason] = useState("");
  const [overrideSubmitting, setOverrideSubmitting] = useState(false);
  const [revokeConfirmOpen, setRevokeConfirmOpen] = useState(false);
  const [activities, setActivities] = useState<any[]>([]);
  const [loadingActivities, setLoadingActivities] = useState(false);
  const [replacingFile, setReplacingFile] = useState<string | null>(null);
  const [sigCerts, setSigCerts] = useState<any[]>([]);
  const [loadingCerts, setLoadingCerts] = useState(false);
  const [countersignOpen, setCountersignOpen] = useState(false);
  const contractInputRef = useRef<HTMLInputElement>(null);
  const fileReplaceRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open && sub) {
      fetchActivities();
      fetchCerts();
    }
  }, [open, sub?.id]);

  const fetchActivities = async () => {
    if (!sub) return;
    setLoadingActivities(true);
    const { data } = await supabase
      .from('onboarding_activities' as any)
      .select('*')
      .eq('subcontractor_id', sub.id)
      .order('created_at', { ascending: false })
      .limit(50);
    setActivities(data || []);
    setLoadingActivities(false);
  };

  const fetchCerts = async () => {
    if (!sub) return;
    setLoadingCerts(true);
    const { data } = await supabase
      .from('signature_certificates' as any)
      .select('*')
      .eq('subcontractor_id', sub.id)
      .order('created_at', { ascending: false });
    setSigCerts(data || []);
    setLoadingCerts(false);
  };

  if (!sub) return null;

  const steps = [
    { num: 1, label: "Basic Info", complete: sub.onboarding_step1_complete },
    { num: 2, label: "Contract", complete: sub.onboarding_step2_complete },
    { num: 3, label: "Payment & Compliance", complete: sub.onboarding_step3_complete },
    { num: 4, label: "Skills", complete: sub.onboarding_step4_complete },
    { num: 5, label: "Training", complete: sub.onboarding_step5_complete },
  ];

  const fileFields = [
    { key: "general_liability_url", label: "General Liability", folder: "general-liability" },
    { key: "workers_comp_url", label: "Workers Comp", folder: "workers-comp" },
    { key: "auto_insurance_url", label: "Auto Insurance", folder: "auto-insurance" },
    { key: "signed_contract_url", label: "Signed Contract", folder: "signed-contract" },
    { key: "w9_url", label: "W9", folder: "w9" },
    { key: "certifications_url", label: "Certifications", folder: "certifications" },
  ];

  const getSubUserIds = async (): Promise<string[]> => {
    const { data } = await supabase
      .from('profiles')
      .select('id')
      .eq('subcontractor_company_id', sub.id);
    return (data || []).map((p: any) => p.id);
  };

  const handleUploadContract = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const validErr = validateFile(file);
    if (validErr) { toast.error(validErr); return; }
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

      await logActivity(sub.id, 'contract_uploaded', `Contract uploaded by ${adminName}`, user?.id, adminName);

      const userIds = await getSubUserIds();
      for (const uid of userIds) {
        await sendNotification(uid, sub.id, "Contract Ready", "Your contract has been uploaded and is ready for review.", "contract");
      }

      toast.success("Contract uploaded & status set to 'Sent'");
      fetchActivities();
      onRefresh();
    } catch (err: any) {
      toast.error("Upload failed: " + err.message);
    } finally {
      setUploading(false);
      if (contractInputRef.current) contractInputRef.current.value = '';
    }
  };

  const handleReplaceFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !replacingFile) return;
    const validErr = validateFile(file);
    if (validErr) { toast.error(validErr); setReplacingFile(null); return; }

    const field = fileFields.find(f => f.key === replacingFile);
    if (!field) return;

    setUploading(true);
    try {
      const ext = file.name.split('.').pop();
      const path = `${sub.id}/${field.folder}/${Date.now()}.${ext}`;
      const { error: uploadError } = await supabase.storage
        .from('subcontractor-onboarding')
        .upload(path, file, { upsert: true });
      if (uploadError) throw uploadError;

      const { error } = await supabase
        .from('subcontractors')
        .update({ [replacingFile]: path } as any)
        .eq('id', sub.id);
      if (error) throw error;

      await logActivity(sub.id, 'file_replaced', `${field.label} replaced by ${adminName}`, user?.id, adminName);
      toast.success(`${field.label} replaced`);
      fetchActivities();
      onRefresh();
    } catch (err: any) {
      toast.error("Upload failed: " + err.message);
    } finally {
      setUploading(false);
      setReplacingFile(null);
      if (fileReplaceRef.current) fileReplaceRef.current.value = '';
    }
  };

  const handleToggleInsurance = async () => {
    const newVal = !sub.insurance_verified;
    const { error } = await supabase
      .from('subcontractors')
      .update({ insurance_verified: newVal } as any)
      .eq('id', sub.id);
    if (error) { toast.error("Error updating"); return; }
    await logActivity(sub.id, 'insurance_verified', `Insurance ${newVal ? 'verified' : 'unverified'} by ${adminName}`, user?.id, adminName);
    toast.success(newVal ? "Insurance verified" : "Insurance unverified");
    fetchActivities();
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

      await logActivity(sub.id, 'revision_requested', `Contract revision requested by ${adminName}: ${revisionNotes}`, user?.id, adminName);

      const userIds = await getSubUserIds();
      for (const uid of userIds) {
        await sendNotification(uid, sub.id, "Contract Revision Requested", revisionNotes, "revision");
      }

      toast.success("Revision requested");
      setRevisionMode(false);
      setRevisionNotes("");
      fetchActivities();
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

      // If not an override record, auto-revoke access on reset
      if (!sub.access_override) {
        updates.onboarding_complete = false;
        updates.portal_access_granted = false;
      } else {
        updates.onboarding_complete = false;
      }

      const { error } = await supabase.from('subcontractors').update(updates).eq('id', sub.id);
      if (error) throw error;

      // Archive signature certificates if resetting Step 2
      if (resetStepTarget === 2) {
        await supabase
          .from('signature_certificates' as any)
          .update({ is_archived: true, archived_at: new Date().toISOString() })
          .eq('subcontractor_id', sub.id)
          .eq('is_archived', false);
      }

      await logActivity(sub.id, 'step_reset', `Step ${resetStepTarget} reset by ${adminName}`, user?.id, adminName);
      toast.success(`Step ${resetStepTarget} reset`);
      setResetStepTarget(null);
      fetchActivities();
      fetchCerts();
      onRefresh();
    } catch (err: any) {
      toast.error("Error: " + err.message);
    }
  };

  const getResetDescription = () => {
    if (!resetStepTarget) return "";
    const wasComplete = sub.onboarding_complete;
    const hasPortalAccess = sub.portal_access_granted;
    const isOverride = sub.access_override;

    if (isOverride) {
      return "This will mark the step as incomplete. The subcontractor will need to redo it. Portal access will NOT be revoked because this is an override record.";
    }
    if (wasComplete || hasPortalAccess) {
      return "⚠️ This will mark the step as incomplete AND revoke portal access. The subcontractor will lose access to the portal until onboarding is re-completed.";
    }
    return "This will mark the step as incomplete. The subcontractor will need to redo it.";
  };

  const handleOverride = async () => {
    if (!overrideReason.trim()) return;
    setOverrideSubmitting(true);
    try {
      const { error } = await supabase
        .from('subcontractors')
        .update({
          portal_access_granted: true,
          access_override: true,
          access_override_reason: overrideReason,
          access_override_by: adminName,
          access_override_at: new Date().toISOString(),
        } as any)
        .eq('id', sub.id);
      if (error) throw error;

      await logActivity(sub.id, 'access_override', `Portal access granted via override by ${adminName}. Reason: ${overrideReason}`, user?.id, adminName);

      const userIds = await getSubUserIds();
      for (const uid of userIds) {
        await sendNotification(uid, sub.id, "Portal Access Granted", "You've been granted access to the subcontractor portal.", "access");
      }

      toast.success("Portal access granted via override");
      setOverrideOpen(false);
      setOverrideReason("");
      fetchActivities();
      onRefresh();
    } catch (err: any) {
      toast.error("Error: " + err.message);
    } finally {
      setOverrideSubmitting(false);
    }
  };

  const handleRevokeAccess = async () => {
    try {
      const { error } = await supabase
        .from('subcontractors')
        .update({
          portal_access_granted: false,
          access_override: false,
        } as any)
        .eq('id', sub.id);
      if (error) throw error;

      await logActivity(sub.id, 'access_revoked', `Portal access revoked by ${adminName}`, user?.id, adminName);

      const userIds = await getSubUserIds();
      for (const uid of userIds) {
        await sendNotification(uid, sub.id, "Portal Access Revoked", "Your portal access has been revoked. Contact admin for assistance.", "access");
      }

      toast.success("Portal access revoked");
      setRevokeConfirmOpen(false);
      fetchActivities();
      onRefresh();
    } catch (err: any) {
      toast.error("Error: " + err.message);
    }
  };

  const handleCopyPublicLink = () => {
    const url = `${window.location.origin}/public/onboarding/${sub.slug}?token=${sub.public_token}`;
    navigator.clipboard.writeText(url);
    toast.success("Public link copied to clipboard");
  };

  const handleRegenerateLink = async () => {
    try {
      const newToken = Array.from(crypto.getRandomValues(new Uint8Array(24)))
        .map(b => b.toString(16).padStart(2, '0')).join('');
      const { error } = await supabase
        .from('subcontractors')
        .update({ public_token: newToken } as any)
        .eq('id', sub.id);
      if (error) throw error;
      await logActivity(sub.id, 'public_link_regenerated', `Public link regenerated by ${adminName}`, user?.id, adminName);
      toast.success("Public link regenerated — previous link is now invalid");
      fetchActivities();
      onRefresh();
    } catch (err: any) {
      toast.error("Error: " + err.message);
    }
  };

  const getSignedUrl = async (path: string) => {
    if (!path) return;
    const { data, error } = await supabase.storage.from('subcontractor-onboarding').createSignedUrl(path, 3600);
    if (error) { toast.error("Error generating download link"); return; }
    window.open(data.signedUrl, '_blank');
  };

  const portalAccessActive = sub.portal_access_granted || sub.onboarding_complete;

  // Insurance expiry helpers
  const getInsuranceDateWarning = (dateStr: string | null): 'expired' | 'expiring' | null => {
    if (!dateStr) return null;
    const exp = new Date(dateStr);
    const now = new Date();
    if (exp <= now) return 'expired';
    if (differenceInDays(exp, now) <= 30) return 'expiring';
    return null;
  };

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent className="w-full sm:max-w-xl overflow-hidden flex flex-col">
          <SheetHeader className="shrink-0">
            <SheetTitle className="flex items-center gap-2">
              <Building2 className="w-5 h-5" />
              {sub.company_name}
              {sub.access_override && (
                <Badge className="bg-amber-500/20 text-amber-400 border-amber-500/30 text-xs">Override</Badge>
              )}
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
                        {step.complete ? <Check className="w-4 h-4 text-green-500" /> : <Circle className="w-4 h-4 text-muted-foreground/40" />}
                        <span className="text-sm">{step.label}</span>
                      </div>
                      <Button size="sm" variant="ghost" className="h-6 text-xs text-muted-foreground hover:text-destructive" onClick={() => setResetStepTarget(step.num)} disabled={!step.complete}>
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
                <InfoRow label="EIN / Tax ID" value={sub.ein_tax_id} />
                <InfoRow label="Service Area" value={sub.service_area} />
              </Section>

              <Separator />

              <Section title="Insurance" icon={<Shield className="w-4 h-4" />}>
                <div className="flex items-center justify-between py-1">
                  <Label className="text-sm">Insurance Verified</Label>
                  <Switch checked={sub.insurance_verified} onCheckedChange={handleToggleInsurance} />
                </div>
                {[
                  { label: "General Liability", expLabel: "GL Expiration", value: sub.general_liability_exp, fileKey: "general_liability_url" },
                  { label: "Workers Comp", expLabel: "WC Expiration", value: sub.workers_comp_exp, fileKey: "workers_comp_url" },
                  { label: "Auto Insurance", expLabel: "Auto Expiration", value: sub.auto_insurance_exp, fileKey: "auto_insurance_url" },
                ].map(({ label, expLabel, value, fileKey }) => {
                  const warn = getInsuranceDateWarning(value);
                  return (
                    <div key={label} className="space-y-0.5 py-1">
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-muted-foreground">{expLabel}</span>
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-medium">{value || "—"}</span>
                          {warn === 'expired' && <AlertTriangle className="w-3.5 h-3.5 text-destructive" />}
                          {warn === 'expiring' && <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />}
                        </div>
                      </div>
                      {sub[fileKey] && (
                        <div className="flex justify-end">
                          <Button size="sm" variant="link" className="h-5 text-xs p-0 text-primary" onClick={() => getSignedUrl(sub[fileKey])}>
                            Open File ↗
                          </Button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </Section>

              <Separator />

              <Section title="Contract" icon={<FileText className="w-4 h-4" />}>
                <InfoRow label="Status" value={sub.contract_status || "Not Sent"} />
                {sub.contract_notes && <InfoRow label="Notes" value={sub.contract_notes} />}

                {/* Contract files */}
                {sub.contract_file_url && (
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-0.5">
                    <span className="min-w-0 text-sm text-muted-foreground">Original Contract</span>
                    <Button size="sm" variant="outline" className="h-6 text-xs shrink-0" onClick={() => getSignedUrl(sub.contract_file_url)}>
                      Download
                    </Button>
                  </div>
                )}
                {sub.signed_contract_url && (
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-0.5">
                    <span className="min-w-0 text-sm text-muted-foreground">Signed Contract</span>
                    <Button size="sm" variant="outline" className="h-6 text-xs shrink-0" onClick={() => getSignedUrl(sub.signed_contract_url)}>
                      Download
                    </Button>
                  </div>
                )}

                {(sub.contract_status === 'Signed' || sub.signed_contract_url) && sub.contract_status !== 'Fully Executed' && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-2 w-full justify-start gap-2 border-primary/30 text-primary hover:bg-primary/10"
                    onClick={() => setCountersignOpen(true)}
                  >
                    <FileText className="w-4 h-4" /> Sign as Valoa Solar
                  </Button>
                )}
                {sub.contract_status === 'Fully Executed' && sub.fully_executed_contract_url && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-2 w-full justify-start gap-2"
                    onClick={() => getSignedUrl(sub.fully_executed_contract_url)}
                  >
                    <Download className="w-4 h-4" /> Download Completed Doc
                  </Button>
                )}

                {/* Signature Certificates */}
                {sigCerts.length > 0 && (
                  <div className="mt-3 space-y-3">
                    {sigCerts.map((cert: any) => (
                      <div key={cert.id} className={`p-3 rounded-lg border text-xs space-y-1.5 ${cert.is_archived ? 'border-muted bg-muted/20 opacity-60' : 'border-border bg-muted/30'}`}>
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-sm">Signature Certificate</span>
                          {cert.is_archived && <Badge variant="outline" className="text-[10px]">Archived</Badge>}
                        </div>
                        <InfoRow label="Signer" value={cert.signer_name} />
                        <InfoRow label="Title" value={cert.signer_title} />
                        <InfoRow label="Entity" value={cert.signer_entity_type} />
                        <InfoRow label="Email" value={cert.signer_email} />
                        <InfoRow label="Consent" value={cert.consent_timestamp ? format(new Date(cert.consent_timestamp), "MMM d, yyyy h:mm a") : "—"} />
                        <InfoRow label="Consent IP" value={cert.consent_ip} />
                        <InfoRow label="Signed" value={cert.signing_timestamp ? format(new Date(cert.signing_timestamp), "MMM d, yyyy h:mm a") : "—"} />
                        <InfoRow label="Signing IP" value={cert.signing_ip} />
                        <InfoRow label="Doc Hash" value={cert.document_hash ? cert.document_hash.substring(0, 16) + "…" : "—"} />
                        <InfoRow label="PDF Flattened" value={cert.pdf_flattened ? "Yes" : "No"} />
                      </div>
                    ))}
                  </div>
                )}
              </Section>

              <Separator />

              <Section title="Payment" icon={<CreditCard className="w-4 h-4" />}>
                <InfoRow label="Method" value={sub.payment_method || "Not provided"} />
                {sub.payment_method === 'ACH' && (
                  <>
                    <InfoRow label="Bank Name" value={sub.ach_bank_name || "Not provided"} />
                    <InfoRow label="Routing Number" value={sub.ach_routing_number || "Not provided"} />
                    <InfoRow label="Account Number" value={sub.ach_account_number || "Not provided"} />
                    <InfoRow label="Account Type" value={sub.ach_account_type || "Not provided"} />
                  </>
                )}
                <InfoRow label="Terms Acknowledged" value={sub.payment_terms_acknowledged ? "Yes" : "No"} />
              </Section>

              <Separator />

              <Section title="Skills" icon={<Wrench className="w-4 h-4" />}>
                <div className="space-y-2">
                  <div>
                    <span className="text-sm text-muted-foreground">Project Types</span>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {sub.install_types && sub.install_types.length > 0
                        ? sub.install_types.map((t: string) => (
                            <Badge key={t} variant="secondary" className="text-xs">{t}</Badge>
                          ))
                        : <span className="text-sm text-muted-foreground/60">Not provided</span>}
                    </div>
                  </div>
                  <InfoRow label="Crew Size" value={sub.crew_size || "Not provided"} />
                  <div>
                    <span className="text-sm text-muted-foreground">Equipment Experience</span>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {(() => {
                        let equipment: string[] = [];
                        try {
                          equipment = typeof sub.equipment_experience === 'string'
                            ? JSON.parse(sub.equipment_experience)
                            : Array.isArray(sub.equipment_experience) ? sub.equipment_experience : [];
                        } catch { equipment = []; }
                        return equipment.length > 0
                          ? equipment.map((e: string) => <Badge key={e} variant="outline" className="text-xs">{e}</Badge>)
                          : <span className="text-sm text-muted-foreground/60">Not provided</span>;
                      })()}
                    </div>
                  </div>
                  <div>
                    <span className="text-sm text-muted-foreground">Notes</span>
                    <p className="text-sm mt-0.5">{sub.onboarding_notes || "Not provided"}</p>
                  </div>
                </div>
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
                      <div className="flex items-center gap-1">
                        {sub[f.key] ? (
                          <>
                            <Button size="sm" variant="outline" className="h-6 text-xs" onClick={() => getSignedUrl(sub[f.key])}>
                              Download
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-6 text-xs"
                              onClick={() => {
                                setReplacingFile(f.key);
                                setTimeout(() => fileReplaceRef.current?.click(), 100);
                              }}
                              disabled={uploading}
                            >
                              <Replace className="w-3 h-3" />
                            </Button>
                          </>
                        ) : (
                          <span className="text-xs text-muted-foreground/50">Not uploaded</span>
                        )}
                      </div>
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

                {/* Portal Access Toggle */}
                <div className="flex items-center justify-between p-3 rounded-lg border border-border bg-muted/30">
                  <div>
                    <p className="text-sm font-medium">Portal Access</p>
                    <p className="text-xs text-muted-foreground">{portalAccessActive ? "Active" : "Inactive"}</p>
                  </div>
                  {portalAccessActive ? (
                    <Button size="sm" variant="destructive" onClick={() => setRevokeConfirmOpen(true)}>Revoke</Button>
                  ) : !sub.onboarding_complete ? (
                    <Button size="sm" variant="outline" className="border-amber-500/30 text-amber-400 hover:bg-amber-500/10" onClick={() => setOverrideOpen(true)}>
                      <ShieldAlert className="w-4 h-4 mr-1" /> Override & Grant
                    </Button>
                  ) : null}
                </div>

                {/* Upload Contract */}
                <input ref={contractInputRef} type="file" className="hidden" accept=".pdf,.jpg,.jpeg,.png" onChange={handleUploadContract} />
                <Button variant="outline" size="sm" className="w-full justify-start gap-2" onClick={() => contractInputRef.current?.click()} disabled={uploading}>
                  {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                  Upload / Replace Contract
                </Button>

                {/* Replace file hidden input */}
                <input ref={fileReplaceRef} type="file" className="hidden" accept=".pdf,.jpg,.jpeg,.png" onChange={handleReplaceFile} />

                {/* Countersign Button - shown when contract is signed but not fully executed */}
                {(sub.contract_status === 'Signed' || sub.signed_contract_url) && sub.contract_status !== 'Fully Executed' && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full justify-start gap-2 border-primary/30 text-primary hover:bg-primary/10"
                    onClick={() => setCountersignOpen(true)}
                  >
                    <FileText className="w-4 h-4" /> Sign as Valoa Solar
                  </Button>
                )}

                {/* Fully Executed Contract */}
                {sub.contract_status === 'Fully Executed' && sub.fully_executed_contract_url && (
                  <div className="flex justify-between items-center py-0.5">
                    <span className="text-sm text-muted-foreground">Executed Contract</span>
                    <Button size="sm" variant="outline" className="h-6 text-xs" onClick={() => getSignedUrl(sub.fully_executed_contract_url)}>
                      Open Executed Contract ↗
                    </Button>
                  </div>
                )}

                {/* Public Link */}
                <div className="space-y-2 p-3 border border-border rounded-lg">
                  <div className="flex items-center gap-2">
                    <Link2 className="w-4 h-4 text-muted-foreground" />
                    <span className="text-sm font-medium">Public Onboarding Link</span>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" className="flex-1 gap-1" onClick={handleCopyPublicLink}>
                      <Copy className="w-3 h-3" /> Copy Link
                    </Button>
                    <Button size="sm" variant="outline" onClick={handleRegenerateLink}>
                      <RefreshCw className="w-3 h-3" />
                    </Button>
                  </div>
                </div>
              </div>

              <Separator />

              {/* Activity Feed */}
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                  <Clock className="w-4 h-4" /> Activity Feed
                </h3>
                {loadingActivities ? (
                  <div className="flex justify-center py-4"><Loader2 className="w-4 h-4 animate-spin" /></div>
                ) : activities.length === 0 ? (
                  <p className="text-xs text-muted-foreground text-center py-4">No activity recorded yet</p>
                ) : (
                  <div className="space-y-0 border-l-2 border-border ml-2">
                    {activities.map((a: any) => (
                      <div key={a.id} className="pl-4 pb-4 relative">
                        <div className="absolute -left-[5px] top-1 w-2 h-2 rounded-full bg-primary" />
                        <p className="text-sm">{a.description}</p>
                        <p className="text-xs text-muted-foreground">
                          {format(new Date(a.created_at), "MMM d, yyyy h:mm a")}
                          {a.triggered_by_name && ` · ${a.triggered_by_name}`}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </ScrollArea>
        </SheetContent>
      </Sheet>

      {/* Reset Step Confirmation */}
      <DeleteConfirmDialog
        open={resetStepTarget !== null}
        onOpenChange={(open) => { if (!open) setResetStepTarget(null); }}
        onConfirm={handleResetStep}
        title={`Reset Step ${resetStepTarget}?`}
        description={getResetDescription()}
      />

      {/* Revoke Confirmation */}
      <DeleteConfirmDialog
        open={revokeConfirmOpen}
        onOpenChange={setRevokeConfirmOpen}
        onConfirm={handleRevokeAccess}
        title="Revoke Portal Access?"
        description="This will immediately remove the subcontractor's access to the portal."
      />

      {/* Override Modal */}
      <Dialog open={overrideOpen} onOpenChange={setOverrideOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-amber-400">
              <ShieldAlert className="w-5 h-5" /> Override Portal Access
            </DialogTitle>
            <DialogDescription>
              This subcontractor has not completed all onboarding steps. Granting access will allow them into the portal with incomplete information on file.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/20">
              <p className="text-sm text-amber-300">⚠️ This action should only be used when absolutely necessary. The subcontractor may have missing insurance, contracts, or payment information.</p>
            </div>
            <div className="space-y-1.5">
              <Label>Reason for override *</Label>
              <Textarea
                value={overrideReason}
                onChange={(e) => setOverrideReason(e.target.value)}
                placeholder="Explain why this override is necessary..."
                rows={3}
              />
            </div>
            <div className="flex gap-3">
              <Button variant="ghost" onClick={() => { setOverrideOpen(false); setOverrideReason(""); }} className="flex-1">
                Cancel
              </Button>
              <Button
                onClick={handleOverride}
                disabled={!overrideReason.trim() || overrideSubmitting}
                className="flex-1 bg-amber-600 hover:bg-amber-700 text-white"
              >
                {overrideSubmitting && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
                Confirm Override
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Admin Countersign Dialog */}
      <AdminCountersignDialog
        open={countersignOpen}
        onOpenChange={setCountersignOpen}
        sub={sub}
        adminName={adminName}
        adminUserId={user?.id}
        onComplete={() => {
          fetchActivities();
          fetchCerts();
          onRefresh();
        }}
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
    <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,60%)] items-start gap-3 py-0.5">
      <span className="min-w-0 text-sm text-muted-foreground">{label}</span>
      <span className="min-w-0 text-sm font-medium text-right break-words whitespace-normal">{value || "—"}</span>
    </div>
  );
}
