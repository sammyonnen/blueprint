import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { OnboardingFileUpload } from "./OnboardingFileUpload";

interface Props {
  companyId: string;
  company: any;
  onComplete: () => void;
}

export function OnboardingStep3({ companyId, company, onComplete }: Props) {
  const [paymentMethod, setPaymentMethod] = useState(company?.payment_method || "");
  const [achRouting, setAchRouting] = useState(company?.ach_routing || "");
  const [achAccount, setAchAccount] = useState(company?.ach_account || "");
  const [w9Url, setW9Url] = useState(company?.w9_url || "");
  const [paymentTerms, setPaymentTerms] = useState(company?.payment_terms_acknowledged || false);
  const [safetyAgreed, setSafetyAgreed] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const achRequired = paymentMethod === "ACH";
  const canSubmit = w9Url && paymentMethod && paymentTerms && safetyAgreed && (!achRequired || (achRouting && achAccount));

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    try {
      const { error } = await supabase
        .from('subcontractors')
        .update({
          payment_method: paymentMethod,
          ach_routing: achRouting || null,
          ach_account: achAccount || null,
          w9_url: w9Url,
          payment_terms_acknowledged: true,
          onboarding_step3_complete: true,
        } as any)
        .eq('id', companyId);
      if (error) throw error;
      toast.success("Step 3 complete!");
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
        <CardTitle>Step 3 — Payment & Compliance</CardTitle>
        <CardDescription>Upload your W9 and set up payment details.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <OnboardingFileUpload
          label="W9 Upload *"
          companyId={companyId}
          folder="w9"
          currentUrl={w9Url}
          onUploaded={setW9Url}
        />

        <div className="space-y-1.5">
          <Label>Payment Method *</Label>
          <Select value={paymentMethod} onValueChange={setPaymentMethod}>
            <SelectTrigger><SelectValue placeholder="Select payment method" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="ACH">ACH</SelectItem>
              <SelectItem value="Check">Check</SelectItem>
              <SelectItem value="Other">Other</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {achRequired && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>ACH Routing Number *</Label>
              <Input value={achRouting} onChange={(e) => setAchRouting(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>ACH Account Number *</Label>
              <Input value={achAccount} onChange={(e) => setAchAccount(e.target.value)} />
            </div>
          </div>
        )}

        <div className="space-y-3 pt-4 border-t border-border">
          <div className="flex items-start gap-3">
            <Checkbox
              id="payment-terms"
              checked={paymentTerms}
              onCheckedChange={(v) => setPaymentTerms(!!v)}
            />
            <label htmlFor="payment-terms" className="text-sm leading-tight cursor-pointer">
              I agree to the Payment Terms *
            </label>
          </div>
          <div className="flex items-start gap-3">
            <Checkbox
              id="safety-sop"
              checked={safetyAgreed}
              onCheckedChange={(v) => setSafetyAgreed(!!v)}
            />
            <label htmlFor="safety-sop" className="text-sm leading-tight cursor-pointer">
              I have read and agree to the Safety & SOP guidelines *
            </label>
          </div>
        </div>

        <Button onClick={handleSubmit} disabled={!canSubmit || submitting} className="w-full">
          {submitting && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
          Submit & Continue
        </Button>
      </CardContent>
    </Card>
  );
}
