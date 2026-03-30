import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { OnboardingFileUpload } from "./OnboardingFileUpload";

interface Props {
  companyId: string;
  company: any;
  onComplete: () => void;
}

const INSTALL_TYPE_OPTIONS = [
  "Roof Mount",
  "Ground Mount",
  "Battery Install",
  "Main Panel Upgrade",
  "EV Charger",
  "Derate",
  "Correction",
  "Service Work",
];

export function OnboardingStep4({ companyId, company, onComplete }: Props) {
  const [installTypes, setInstallTypes] = useState<string[]>(company?.install_types || []);
  const [crewSize, setCrewSize] = useState<string>(company?.crew_size?.toString() || "");
  const [equipmentExperience, setEquipmentExperience] = useState(company?.equipment_experience || "");
  const [certsUrl, setCertsUrl] = useState(company?.certifications_url || "");
  const [notes, setNotes] = useState(company?.onboarding_notes || "");
  const [submitting, setSubmitting] = useState(false);
  const [attempted, setAttempted] = useState(false);

  const toggleInstallType = (type: string) => {
    setInstallTypes(prev =>
      prev.includes(type) ? prev.filter(t => t !== type) : [...prev, type]
    );
  };

  const handleSubmit = async () => {
    setAttempted(true);
    if (installTypes.length === 0) {
      toast.error("Please select at least one install type.");
      return;
    }
    setSubmitting(true);
    try {
      const { error } = await supabase
        .from('subcontractors')
        .update({
          install_types: installTypes,
          crew_size: crewSize ? parseInt(crewSize) : null,
          equipment_experience: equipmentExperience || null,
          certifications_url: certsUrl || null,
          onboarding_notes: notes || null,
          onboarding_step4_complete: true,
        } as any)
        .eq('id', companyId);
      if (error) throw error;
      toast.success("Step 4 complete!");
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
        <CardTitle>Step 4 — Skills & Capabilities</CardTitle>
        <CardDescription>Tell us about your installation capabilities and experience.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-2">
          <Label>Install Types * (select all that apply)</Label>
          <div className="grid grid-cols-2 gap-2">
            {INSTALL_TYPE_OPTIONS.map(type => (
              <div key={type} className="flex items-center gap-2">
                <Checkbox
                  id={`install-${type}`}
                  checked={installTypes.includes(type)}
                  onCheckedChange={() => toggleInstallType(type)}
                />
                <label htmlFor={`install-${type}`} className="text-sm cursor-pointer">{type}</label>
              </div>
            ))}
          </div>
          {attempted && installTypes.length === 0 && (
            <p className="text-xs text-destructive">Please select at least one install type.</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label>Crew Size</Label>
          <Input
            type="number"
            min="1"
            value={crewSize}
            onChange={(e) => setCrewSize(e.target.value)}
            placeholder="Number of crew members"
          />
        </div>

        <div className="space-y-1.5">
          <Label>Equipment Experience</Label>
          <Textarea
            value={equipmentExperience}
            onChange={(e) => setEquipmentExperience(e.target.value)}
            placeholder="Describe your experience with specific equipment brands/models..."
            rows={3}
          />
        </div>

        <OnboardingFileUpload
          label="Certifications (optional)"
          companyId={companyId}
          folder="certifications"
          currentUrl={certsUrl}
          onUploaded={setCertsUrl}
        />

        <div className="space-y-1.5">
          <Label>Additional Notes</Label>
          <Textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Anything else we should know..."
            rows={3}
          />
        </div>

        <Button onClick={handleSubmit} disabled={submitting} className="w-full">
          {submitting && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
          Submit & Continue
        </Button>
      </CardContent>
    </Card>
  );
}
