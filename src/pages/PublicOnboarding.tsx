import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, CheckCircle2, Building2, AlertCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { OnboardingFileUpload } from "@/components/subcontractor-onboarding/OnboardingFileUpload";
import { formatPhone, validatePhone, validateEIN, validateACHRouting, validateACHAccount } from "@/lib/onboardingValidation";

const INSTALL_TYPE_OPTIONS = [
  "Roof Mount", "Ground Mount", "Battery Install", "Main Panel Upgrade",
  "EV Charger", "Derate", "Correction", "Service Work",
];

export default function PublicOnboarding() {
  const [searchParams] = useSearchParams();
  const slug = window.location.pathname.split('/public/onboarding/')[1]?.split('?')[0];
  const token = searchParams.get('token');

  const [loading, setLoading] = useState(true);
  const [sub, setSub] = useState<any>(null);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [attempted, setAttempted] = useState(false);

  // Form state
  const [form, setForm] = useState({
    company_name: "", contact_name: "", phone: "", email: "", address: "", ein_tax_id: "",
  });
  const [glFile, setGlFile] = useState("");
  const [wcFile, setWcFile] = useState("");
  const [autoFile, setAutoFile] = useState("");
  const [signedContractUrl, setSignedContractUrl] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("");
  const [achRouting, setAchRouting] = useState("");
  const [achAccount, setAchAccount] = useState("");
  const [w9Url, setW9Url] = useState("");
  const [paymentTerms, setPaymentTerms] = useState(false);
  const [safetyAgreed, setSafetyAgreed] = useState(false);
  const [installTypes, setInstallTypes] = useState<string[]>([]);
  const [equipmentExperience, setEquipmentExperience] = useState("");
  const [certsUrl, setCertsUrl] = useState("");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    const verify = async () => {
      if (!slug || !token) {
        setError("Invalid link");
        setLoading(false);
        return;
      }
      const { data, error: fetchError } = await supabase
        .from('subcontractors')
        .select('*')
        .eq('slug', slug)
        .eq('public_token', token)
        .maybeSingle();

      if (fetchError || !data) {
        setError("This link is no longer active. Please contact your administrator for an updated link.");
        setLoading(false);
        return;
      }
      setSub(data);
      setForm({
        company_name: data.company_name || "",
        contact_name: data.contact_name || "",
        phone: data.phone || "",
        email: data.email || "",
        address: (data as any).address || "",
        ein_tax_id: (data as any).ein_tax_id || "",
      });
      setLoading(false);
    };
    verify();
  }, [slug, token]);

  const toggleInstallType = (type: string) => {
    setInstallTypes(prev => prev.includes(type) ? prev.filter(t => t !== type) : [...prev, type]);
  };

  const validate = () => {
    const e: Record<string, string> = {};
    if (!form.company_name.trim()) e.company_name = "Company name is required.";
    if (!form.contact_name.trim()) e.contact_name = "Contact name is required.";
    if (!form.email.trim()) e.email = "Email is required.";
    if (form.phone) {
      const phoneErr = validatePhone(form.phone);
      if (phoneErr) e.phone = phoneErr;
    }
    if (form.ein_tax_id) {
      const einErr = validateEIN(form.ein_tax_id);
      if (einErr) e.ein_tax_id = einErr;
    }
    if (paymentMethod === "ACH") {
      if (achRouting) {
        const rErr = validateACHRouting(achRouting);
        if (rErr) e.achRouting = rErr;
      }
      if (achAccount) {
        const aErr = validateACHAccount(achAccount);
        if (aErr) e.achAccount = aErr;
      }
    }
    return e;
  };

  const handleSubmit = async () => {
    setAttempted(true);
    const validationErrors = validate();
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) {
      toast.error("Please fix the errors before submitting.");
      return;
    }
    setSubmitting(true);
    try {
      const updates: any = {
        company_name: form.company_name,
        contact_name: form.contact_name,
        phone: form.phone,
        email: form.email,
        address: form.address,
        ein_tax_id: form.ein_tax_id || null,
        general_liability_url: glFile || null,
        workers_comp_url: wcFile || null,
        auto_insurance_url: autoFile || null,
        signed_contract_url: signedContractUrl || null,
        payment_method: paymentMethod || null,
        ach_routing: achRouting || null,
        ach_account: achAccount || null,
        w9_url: w9Url || null,
        payment_terms_acknowledged: paymentTerms,
        install_types: installTypes.length > 0 ? installTypes : null,
        equipment_experience: equipmentExperience || null,
        certifications_url: certsUrl || null,
        onboarding_notes: notes || null,
      };

      // Mark steps complete based on what was filled
      if (form.company_name && form.contact_name && form.email && glFile && wcFile && autoFile) {
        updates.onboarding_step1_complete = true;
      }
      if (signedContractUrl) { updates.onboarding_step2_complete = true; updates.contract_status = 'Signed'; }
      if (w9Url && paymentMethod && paymentTerms && safetyAgreed) updates.onboarding_step3_complete = true;
      if (installTypes.length > 0) updates.onboarding_step4_complete = true;

      // Check if all steps complete
      const allComplete = updates.onboarding_step1_complete && updates.onboarding_step2_complete &&
        updates.onboarding_step3_complete && updates.onboarding_step4_complete;
      if (allComplete) {
        // Step 5 (training) not available via public link, but mark onboarding as progressed
      }

      const { error } = await supabase
        .from('subcontractors')
        .update(updates)
        .eq('id', sub.id);
      if (error) throw error;

      // Log activity as public link submission
      await supabase.from('onboarding_activities' as any).insert({
        subcontractor_id: sub.id,
        event_type: 'public_submission',
        description: 'Onboarding information submitted via public link',
        metadata: { source: 'public_link' },
      });

      setSubmitted(true);
      toast.success("Information submitted successfully!");
    } catch (err: any) {
      toast.error("Error submitting: " + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handlePhoneChange = (value: string) => {
    setForm(prev => ({ ...prev, phone: formatPhone(value) }));
  };

  const handleEINChange = (value: string) => {
    const digits = value.replace(/\D/g, '').slice(0, 9);
    const formatted = digits.length > 2 ? `${digits.slice(0, 2)}-${digits.slice(2)}` : digits;
    setForm(prev => ({ ...prev, ein_tax_id: formatted }));
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="max-w-md w-full">
          <CardContent className="pt-6 text-center space-y-3">
            <AlertCircle className="w-10 h-10 text-destructive mx-auto" />
            <p className="text-destructive font-medium">{error}</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="max-w-md w-full">
          <CardContent className="pt-6 text-center space-y-4">
            <CheckCircle2 className="w-12 h-12 text-green-500 mx-auto" />
            <h2 className="text-xl font-bold">Thank You!</h2>
            <p className="text-muted-foreground">Your information has been submitted. Our team will review it and be in touch.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card px-4 py-4">
        <div className="max-w-2xl mx-auto flex items-center gap-3">
          <Building2 className="w-6 h-6 text-primary" />
          <div>
            <h1 className="text-lg font-bold text-foreground">Subcontractor Onboarding</h1>
            <p className="text-xs text-muted-foreground">{sub?.company_name}</p>
          </div>
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-4 py-8 space-y-6">
        {/* Basic Info */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Basic Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[
                { key: "company_name", label: "Company Name *" },
                { key: "contact_name", label: "Contact Name *" },
              ].map(({ key, label }) => (
                <div key={key} className="space-y-1.5">
                  <Label>{label}</Label>
                  <Input value={(form as any)[key]} onChange={(e) => setForm(prev => ({ ...prev, [key]: e.target.value }))} />
                  {attempted && errors[key] && <p className="text-xs text-destructive">{errors[key]}</p>}
                </div>
              ))}
              <div className="space-y-1.5">
                <Label>Phone</Label>
                <Input value={form.phone} onChange={(e) => handlePhoneChange(e.target.value)} placeholder="(555) 555-5555" />
                {attempted && errors.phone && <p className="text-xs text-destructive">{errors.phone}</p>}
              </div>
              <div className="space-y-1.5">
                <Label>Email *</Label>
                <Input type="email" value={form.email} onChange={(e) => setForm(prev => ({ ...prev, email: e.target.value }))} />
                {attempted && errors.email && <p className="text-xs text-destructive">{errors.email}</p>}
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Address</Label>
                <Input value={form.address} onChange={(e) => setForm(prev => ({ ...prev, address: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>EIN / Tax ID</Label>
                <Input value={form.ein_tax_id} onChange={(e) => handleEINChange(e.target.value)} placeholder="XX-XXXXXXX" />
                {attempted && errors.ein_tax_id && <p className="text-xs text-destructive">{errors.ein_tax_id}</p>}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Insurance */}
        <Card>
          <CardHeader><CardTitle className="text-base">Insurance Documents</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <OnboardingFileUpload label="General Liability" companyId={sub.id} folder="general-liability" currentUrl={glFile} onUploaded={setGlFile} />
            <OnboardingFileUpload label="Workers Comp" companyId={sub.id} folder="workers-comp" currentUrl={wcFile} onUploaded={setWcFile} />
            <OnboardingFileUpload label="Auto Insurance" companyId={sub.id} folder="auto-insurance" currentUrl={autoFile} onUploaded={setAutoFile} />
          </CardContent>
        </Card>

        {/* Contract */}
        <Card>
          <CardHeader><CardTitle className="text-base">Contract</CardTitle></CardHeader>
          <CardContent>
            <OnboardingFileUpload label="Upload Signed Contract" companyId={sub.id} folder="signed-contract" currentUrl={signedContractUrl} onUploaded={setSignedContractUrl} />
          </CardContent>
        </Card>

        {/* Payment */}
        <Card>
          <CardHeader><CardTitle className="text-base">Payment & Compliance</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <OnboardingFileUpload label="W9" companyId={sub.id} folder="w9" currentUrl={w9Url} onUploaded={setW9Url} />
            <div className="space-y-1.5">
              <Label>Payment Method</Label>
              <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="ACH">ACH</SelectItem>
                  <SelectItem value="Check">Check</SelectItem>
                  <SelectItem value="Other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {paymentMethod === "ACH" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label>Routing #</Label>
                  <Input
                    value={achRouting}
                    onChange={(e) => setAchRouting(e.target.value.replace(/\D/g, '').slice(0, 9))}
                    placeholder="9 digits"
                    maxLength={9}
                  />
                  {attempted && errors.achRouting && <p className="text-xs text-destructive">{errors.achRouting}</p>}
                </div>
                <div className="space-y-1.5">
                  <Label>Account #</Label>
                  <Input
                    value={achAccount}
                    onChange={(e) => setAchAccount(e.target.value.replace(/\D/g, '').slice(0, 17))}
                    placeholder="4–17 digits"
                    maxLength={17}
                  />
                  {attempted && errors.achAccount && <p className="text-xs text-destructive">{errors.achAccount}</p>}
                </div>
              </div>
            )}
            <div className="space-y-3 pt-2">
              <div className="flex items-start gap-3">
                <Checkbox id="pub-payment" checked={paymentTerms} onCheckedChange={(v) => setPaymentTerms(!!v)} />
                <label htmlFor="pub-payment" className="text-sm cursor-pointer">I agree to the Payment Terms</label>
              </div>
              <div className="flex items-start gap-3">
                <Checkbox id="pub-safety" checked={safetyAgreed} onCheckedChange={(v) => setSafetyAgreed(!!v)} />
                <label htmlFor="pub-safety" className="text-sm cursor-pointer">I have read and agree to the Safety & SOP guidelines</label>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Skills */}
        <Card>
          <CardHeader><CardTitle className="text-base">Skills & Capabilities</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Install Types</Label>
              <div className="grid grid-cols-2 gap-2">
                {INSTALL_TYPE_OPTIONS.map(type => (
                  <div key={type} className="flex items-center gap-2">
                    <Checkbox id={`pub-${type}`} checked={installTypes.includes(type)} onCheckedChange={() => toggleInstallType(type)} />
                    <label htmlFor={`pub-${type}`} className="text-sm cursor-pointer">{type}</label>
                  </div>
                ))}
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Equipment Experience</Label>
              <Textarea value={equipmentExperience} onChange={(e) => setEquipmentExperience(e.target.value)} rows={2} />
            </div>
            <OnboardingFileUpload label="Certifications (optional)" companyId={sub.id} folder="certifications" currentUrl={certsUrl} onUploaded={setCertsUrl} />
            <div className="space-y-1.5">
              <Label>Additional Notes</Label>
              <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
            </div>
          </CardContent>
        </Card>

        <Button onClick={handleSubmit} disabled={submitting} className="w-full" size="lg">
          {submitting && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
          Submit Information
        </Button>
      </div>
    </div>
  );
}
