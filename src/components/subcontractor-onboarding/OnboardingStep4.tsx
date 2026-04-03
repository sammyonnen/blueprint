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

interface Props {
  companyId: string;
  company: any;
  onComplete: () => void;
}

const PROJECT_TYPE_OPTIONS = [
  "Site Survey",
  "Roof Mount",
  "Ground Mount",
  "Battery Only",
  "Service",
  "EV Charger",
];

const EQUIPMENT_OPTIONS = [
  "SolarEdge",
  "QCell",
  "Hyundai",
  "Enphase",
];

export function OnboardingStep4({ companyId, company, onComplete }: Props) {
  const [installTypes, setInstallTypes] = useState<string[]>(company?.install_types || []);
  const [crewSize, setCrewSize] = useState<string>(company?.crew_size?.toString() || "");
  const [equipmentExperience, setEquipmentExperience] = useState<string[]>(
    // migrate from old free-text to array
    Array.isArray(company?.equipment_experience)
      ? company.equipment_experience
      : []
  );
  const [equipmentOther, setEquipmentOther] = useState("");
  const [notes, setNotes] = useState(company?.onboarding_notes || "");
  const [submitting, setSubmitting] = useState(false);
  const [attempted, setAttempted] = useState(false);

  const toggleInstallType = (type: string) => {
    setInstallTypes(prev =>
      prev.includes(type) ? prev.filter(t => t !== type) : [...prev, type]
    );
  };

  const toggleEquipment = (item: string) => {
    setEquipmentExperience(prev =>
      prev.includes(item) ? prev.filter(e => e !== item) : [...prev, item]
    );
  };

  const handleSubmit = async () => {
    setAttempted(true);
    if (installTypes.length === 0) {
      toast.error("Please select at least one project type.");
      return;
    }
    setSubmitting(true);
    try {
      const finalEquipment = [...equipmentExperience];
      if (equipmentOther.trim()) {
        finalEquipment.push(`Other: ${equipmentOther.trim()}`);
      }

      const { error } = await supabase
        .from('subcontractors')
        .update({
          install_types: installTypes,
          crew_size: crewSize ? parseInt(crewSize) : null,
          equipment_experience: JSON.stringify(finalEquipment),
          onboarding_notes: notes || null,
          onboarding_step4_complete: true,
          onboarding_complete: true,
          portal_access_granted: true,
        } as any)
        .eq('id', companyId);
      if (error) throw error;
      toast.success("Onboarding complete! Welcome aboard.");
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
          <Label>Project Types * (select all that apply)</Label>
          <div className="grid grid-cols-2 gap-2">
            {PROJECT_TYPE_OPTIONS.map(type => (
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
            <p className="text-xs text-destructive">Please select at least one project type.</p>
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

        <div className="space-y-2">
          <Label>Equipment Experience (select all that apply)</Label>
          <div className="grid grid-cols-2 gap-2">
            {EQUIPMENT_OPTIONS.map(item => (
              <div key={item} className="flex items-center gap-2">
                <Checkbox
                  id={`equip-${item}`}
                  checked={equipmentExperience.includes(item)}
                  onCheckedChange={() => toggleEquipment(item)}
                />
                <label htmlFor={`equip-${item}`} className="text-sm cursor-pointer">{item}</label>
              </div>
            ))}
            <div className="col-span-2 flex items-center gap-2">
              <Checkbox
                id="equip-other"
                checked={equipmentOther.length > 0 || equipmentExperience.some(e => e.startsWith("Other:"))}
                onCheckedChange={(checked) => { if (!checked) setEquipmentOther(""); }}
              />
              <label htmlFor="equip-other" className="text-sm cursor-pointer">Other:</label>
              <Input
                value={equipmentOther}
                onChange={(e) => setEquipmentOther(e.target.value)}
                placeholder="Specify other equipment"
                className="flex-1 h-8"
              />
            </div>
          </div>
        </div>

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
          Submit & Complete Onboarding
        </Button>
      </CardContent>
    </Card>
  );
}
