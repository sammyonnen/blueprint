import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { OnboardingFileUpload } from "./OnboardingFileUpload";
import { formatPhone, validatePhone, validateEIN } from "@/lib/onboardingValidation";

interface Props {
  companyId: string;
  company: any;
  onComplete: () => void;
}

export function OnboardingStep1({ companyId, company, onComplete }: Props) {
  const [form, setForm] = useState({
    company_name: company?.company_name || "",
    contact_name: company?.contact_name || "",
    phone: company?.phone || "",
    email: company?.email || "",
    address: company?.address || "",
    ein_tax_id: company?.ein_tax_id || "",
  });
  const [glFile, setGlFile] = useState<string>(company?.general_liability_url || "");
  const [wcFile, setWcFile] = useState<string>(company?.workers_comp_url || "");
  const [autoFile, setAutoFile] = useState<string>(company?.auto_insurance_url || "");
  const [glExp, setGlExp] = useState<string>(company?.general_liability_exp || "");
  const [wcExp, setWcExp] = useState<string>(company?.workers_comp_exp || "");
  const [autoExp, setAutoExp] = useState<string>(company?.auto_insurance_exp || "");
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [attempted, setAttempted] = useState(false);

  const validate = () => {
    const e: Record<string, string> = {};
    if (!form.company_name.trim()) e.company_name = "Company name is required.";
    if (!form.contact_name.trim()) e.contact_name = "Contact name is required.";
    if (!form.phone.trim()) e.phone = "Phone is required.";
    else {
      const phoneErr = validatePhone(form.phone);
      if (phoneErr) e.phone = phoneErr;
    }
    if (!form.email.trim()) e.email = "Email is required.";
    if (!form.address.trim()) e.address = "Address is required.";
    if (form.ein_tax_id) {
      const einErr = validateEIN(form.ein_tax_id);
      if (einErr) e.ein_tax_id = einErr;
    }
    if (!glFile) e.gl = "General Liability document is required.";
    if (!wcFile) e.wc = "Workers Comp document is required.";
    if (!autoFile) e.auto = "Auto Insurance document is required.";

    // Validate insurance dates
    if (glExp && new Date(glExp) <= new Date()) e.glExp = "This insurance appears to be expired. Please upload a current policy.";
    if (wcExp && new Date(wcExp) <= new Date()) e.wcExp = "This insurance appears to be expired. Please upload a current policy.";
    if (autoExp && new Date(autoExp) <= new Date()) e.autoExp = "This insurance appears to be expired. Please upload a current policy.";

    return e;
  };

  const handleSubmit = async () => {
    setAttempted(true);
    const validationErrors = validate();
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) {
      toast.error("Please fix the errors before continuing.");
      return;
    }
    setSubmitting(true);
    try {
      const { error } = await supabase
        .from('subcontractors')
        .update({
          company_name: form.company_name,
          contact_name: form.contact_name,
          phone: form.phone,
          email: form.email,
          address: form.address,
          ein_tax_id: form.ein_tax_id || null,
          general_liability_url: glFile,
          workers_comp_url: wcFile,
          auto_insurance_url: autoFile,
          general_liability_exp: glExp || null,
          workers_comp_exp: wcExp || null,
          auto_insurance_exp: autoExp || null,
          onboarding_step1_complete: true,
        } as any)
        .eq('id', companyId);

      if (error) throw error;
      toast.success("Step 1 complete!");
      onComplete();
    } catch (err: any) {
      toast.error("Error saving: " + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handlePhoneChange = (value: string) => {
    setForm(prev => ({ ...prev, phone: formatPhone(value) }));
  };

  const handleEINChange = (value: string) => {
    // Auto-format EIN as XX-XXXXXXX
    const digits = value.replace(/\D/g, '').slice(0, 9);
    const formatted = digits.length > 2 ? `${digits.slice(0, 2)}-${digits.slice(2)}` : digits;
    setForm(prev => ({ ...prev, ein_tax_id: formatted }));
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Step 1 — Basic Information</CardTitle>
        <CardDescription>Provide your company details and upload insurance documents.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label>Company Name *</Label>
            <Input
              value={form.company_name}
              onChange={(e) => setForm(prev => ({ ...prev, company_name: e.target.value }))}
            />
            {attempted && errors.company_name && <p className="text-xs text-destructive">{errors.company_name}</p>}
          </div>
          <div className="space-y-1.5">
            <Label>Primary Contact Name *</Label>
            <Input
              value={form.contact_name}
              onChange={(e) => setForm(prev => ({ ...prev, contact_name: e.target.value }))}
            />
            {attempted && errors.contact_name && <p className="text-xs text-destructive">{errors.contact_name}</p>}
          </div>
          <div className="space-y-1.5">
            <Label>Phone *</Label>
            <Input
              value={form.phone}
              onChange={(e) => handlePhoneChange(e.target.value)}
              placeholder="(555) 555-5555"
            />
            {attempted && errors.phone && <p className="text-xs text-destructive">{errors.phone}</p>}
          </div>
          <div className="space-y-1.5">
            <Label>Email *</Label>
            <Input
              type="email"
              value={form.email}
              onChange={(e) => setForm(prev => ({ ...prev, email: e.target.value }))}
            />
            {attempted && errors.email && <p className="text-xs text-destructive">{errors.email}</p>}
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label>Address *</Label>
            <Input
              value={form.address}
              onChange={(e) => setForm(prev => ({ ...prev, address: e.target.value }))}
            />
            {attempted && errors.address && <p className="text-xs text-destructive">{errors.address}</p>}
          </div>
          <div className="space-y-1.5">
            <Label>EIN / Tax ID</Label>
            <Input
              value={form.ein_tax_id}
              onChange={(e) => handleEINChange(e.target.value)}
              placeholder="XX-XXXXXXX"
            />
            {attempted && errors.ein_tax_id && <p className="text-xs text-destructive">{errors.ein_tax_id}</p>}
          </div>
        </div>

        <div className="space-y-4 pt-4 border-t border-border">
          <h3 className="font-medium text-sm text-foreground">Insurance Documents</h3>
          <div className="space-y-1">
            <OnboardingFileUpload
              label="General Liability *"
              companyId={companyId}
              folder="general-liability"
              currentUrl={glFile}
              onUploaded={setGlFile}
            />
            {attempted && errors.gl && <p className="text-xs text-destructive pl-1">{errors.gl}</p>}
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">GL Expiration Date</Label>
            <Input type="date" value={glExp} onChange={(e) => setGlExp(e.target.value)} />
            {attempted && errors.glExp && <p className="text-xs text-destructive">{errors.glExp}</p>}
          </div>

          <div className="space-y-1">
            <OnboardingFileUpload
              label="Workers Comp *"
              companyId={companyId}
              folder="workers-comp"
              currentUrl={wcFile}
              onUploaded={setWcFile}
            />
            {attempted && errors.wc && <p className="text-xs text-destructive pl-1">{errors.wc}</p>}
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">WC Expiration Date</Label>
            <Input type="date" value={wcExp} onChange={(e) => setWcExp(e.target.value)} />
            {attempted && errors.wcExp && <p className="text-xs text-destructive">{errors.wcExp}</p>}
          </div>

          <div className="space-y-1">
            <OnboardingFileUpload
              label="Auto Insurance *"
              companyId={companyId}
              folder="auto-insurance"
              currentUrl={autoFile}
              onUploaded={setAutoFile}
            />
            {attempted && errors.auto && <p className="text-xs text-destructive pl-1">{errors.auto}</p>}
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Auto Expiration Date</Label>
            <Input type="date" value={autoExp} onChange={(e) => setAutoExp(e.target.value)} />
            {attempted && errors.autoExp && <p className="text-xs text-destructive">{errors.autoExp}</p>}
          </div>
        </div>

        <Button onClick={handleSubmit} disabled={submitting} className="w-full">
          {submitting && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
          Submit & Continue
        </Button>
      </CardContent>
    </Card>
  );
}
