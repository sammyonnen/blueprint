import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { OnboardingFileUpload } from "./OnboardingFileUpload";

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
  });
  const [glFile, setGlFile] = useState<string>(company?.general_liability_url || "");
  const [wcFile, setWcFile] = useState<string>(company?.workers_comp_url || "");
  const [autoFile, setAutoFile] = useState<string>(company?.auto_insurance_url || "");
  const [submitting, setSubmitting] = useState(false);

  const allFieldsFilled = form.company_name && form.contact_name && form.phone && form.email && form.address;
  const allFilesUploaded = glFile && wcFile && autoFile;
  const canSubmit = allFieldsFilled && allFilesUploaded;

  const handleSubmit = async () => {
    if (!canSubmit) return;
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
          general_liability_url: glFile,
          workers_comp_url: wcFile,
          auto_insurance_url: autoFile,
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

  return (
    <Card>
      <CardHeader>
        <CardTitle>Step 1 — Basic Information</CardTitle>
        <CardDescription>Provide your company details and upload insurance documents.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {[
            { key: "company_name", label: "Company Name" },
            { key: "contact_name", label: "Primary Contact Name" },
            { key: "phone", label: "Phone" },
            { key: "email", label: "Email" },
          ].map(({ key, label }) => (
            <div key={key} className="space-y-1.5">
              <Label>{label} *</Label>
              <Input
                value={(form as any)[key]}
                onChange={(e) => setForm(prev => ({ ...prev, [key]: e.target.value }))}
              />
            </div>
          ))}
        </div>
        <div className="space-y-1.5">
          <Label>Address *</Label>
          <Input
            value={form.address}
            onChange={(e) => setForm(prev => ({ ...prev, address: e.target.value }))}
          />
        </div>

        <div className="space-y-4 pt-4 border-t border-border">
          <h3 className="font-medium text-sm text-foreground">Insurance Documents</h3>
          <OnboardingFileUpload
            label="General Liability *"
            companyId={companyId}
            folder="general-liability"
            currentUrl={glFile}
            onUploaded={setGlFile}
          />
          <OnboardingFileUpload
            label="Workers Comp *"
            companyId={companyId}
            folder="workers-comp"
            currentUrl={wcFile}
            onUploaded={setWcFile}
          />
          <OnboardingFileUpload
            label="Auto Insurance *"
            companyId={companyId}
            folder="auto-insurance"
            currentUrl={autoFile}
            onUploaded={setAutoFile}
          />
        </div>

        <Button onClick={handleSubmit} disabled={!canSubmit || submitting} className="w-full">
          {submitting && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
          Submit & Continue
        </Button>
      </CardContent>
    </Card>
  );
}
