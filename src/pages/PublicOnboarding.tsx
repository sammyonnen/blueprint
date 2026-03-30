import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, CheckCircle2, Building2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { OnboardingFileUpload } from "@/components/subcontractor-onboarding/OnboardingFileUpload";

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

  // Form state
  const [form, setForm] = useState({
    company_name: "", contact_name: "", phone: "", email: "", address: "",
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
      // Use anon access — the subcontractors table has public SELECT policy for authenticated
      // For public access we need to query by slug and token
      const { data, error: fetchError } = await supabase
        .from('subcontractors')
        .select('*')
        .eq('slug', slug)
        .eq('public_token', token)
        .maybeSingle();

      if (fetchError || !data) {
        setError("Invalid or expired link");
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
      });
      setLoading(false);
    };
    verify();
  }, [slug, token]);

  const toggleInstallType = (type: string) => {
    setInstallTypes(prev => prev.includes(type) ? prev.filter(t => t !== type) : [...prev, type]);
  };

  const handleSubmit = async () => {
    if (!form.company_name || !form.contact_name || !form.email) {
      toast.error("Please fill in required fields");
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
      if (form.company_name && form.contact_name && form.email) updates.onboarding_step1_complete = true;
      if (signedContractUrl) { updates.onboarding_step2_complete = true; updates.contract_status = 'Signed'; }
      if (w9Url && paymentMethod && paymentTerms && safetyAgreed) updates.onboarding_step3_complete = true;
      if (installTypes.length > 0) updates.onboarding_step4_complete = true;

      const { error } = await supabase
        .from('subcontractors')
        .update(updates)
        .eq('id', sub.id);
      if (error) throw error;

      setSubmitted(true);
      toast.success("Information submitted successfully!");
    } catch (err: any) {
      toast.error("Error submitting: " + err.message);
    } finally {
      setSubmitting(false);
    }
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
          <CardContent className="pt-6 text-center">
            <p className="text-destructive font-medium">{error}</p>
            <p className="text-sm text-muted-foreground mt-2">Please contact administration for a valid link.</p>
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
                { key: "phone", label: "Phone" },
                { key: "email", label: "Email *" },
              ].map(({ key, label }) => (
                <div key={key} className="space-y-1.5">
                  <Label>{label}</Label>
                  <Input value={(form as any)[key]} onChange={(e) => setForm(prev => ({ ...prev, [key]: e.target.value }))} />
                </div>
              ))}
            </div>
            <div className="space-y-1.5">
              <Label>Address</Label>
              <Input value={form.address} onChange={(e) => setForm(prev => ({ ...prev, address: e.target.value }))} />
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
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5"><Label>Routing #</Label><Input value={achRouting} onChange={(e) => setAchRouting(e.target.value)} /></div>
                <div className="space-y-1.5"><Label>Account #</Label><Input value={achAccount} onChange={(e) => setAchAccount(e.target.value)} /></div>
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
