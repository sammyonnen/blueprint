import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Loader2, PlayCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface Props {
  companyId: string;
  onComplete: () => void;
}

export function OnboardingStep5({ companyId, onComplete }: Props) {
  const [timeOnPage, setTimeOnPage] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const interval = setInterval(() => {
      setTimeOnPage(prev => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const canComplete = timeOnPage >= 10;

  const handleComplete = async () => {
    setSubmitting(true);
    try {
      const { error } = await supabase
        .from('subcontractors')
        .update({
          onboarding_step5_complete: true,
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
        <CardTitle>Step 5 — Training</CardTitle>
        <CardDescription>Watch the training video below, then mark as complete.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Video placeholder */}
        <div className="aspect-video bg-muted rounded-lg flex items-center justify-center border border-border">
          <div className="text-center space-y-2">
            <PlayCircle className="w-12 h-12 text-muted-foreground mx-auto" />
            <p className="text-sm text-muted-foreground">Training video will be embedded here</p>
            <p className="text-xs text-muted-foreground">Contact admin to provide the training video URL</p>
          </div>
        </div>

        <div className="p-4 rounded-lg bg-muted/50 border border-border">
          <h4 className="font-medium text-sm mb-2">Training Guidelines</h4>
          <ul className="text-sm text-muted-foreground space-y-1 list-disc list-inside">
            <li>Follow all safety procedures outlined in the video</li>
            <li>Wear appropriate PPE on all job sites</li>
            <li>Complete job site checkout after each visit</li>
            <li>Upload photos of completed work for quality assurance</li>
            <li>Report any issues or concerns through the portal inbox</li>
          </ul>
        </div>

        <Button
          onClick={handleComplete}
          disabled={!canComplete || submitting}
          className="w-full"
        >
          {submitting && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
          {canComplete ? "Mark Training as Completed" : `Please wait ${10 - timeOnPage}s...`}
        </Button>
      </CardContent>
    </Card>
  );
}
