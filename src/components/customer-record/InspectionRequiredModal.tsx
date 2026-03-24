import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AlertCircle, CheckCircle2, Users, Calendar } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { fireMilestoneNotification } from "@/lib/milestoneNotifications";

interface InspectionRequiredModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  task: {
    id: string;
    project_id: string;
    customer_id: string;
    triggering_event_id: string;
  };
  customerName: string;
  customerAddress: string;
  eventType: string;
  onResolved: () => void;
  onOpenScheduleEvent: (prefill: { eventType: string; notes: string }) => void;
}

export function InspectionRequiredModal({
  open,
  onOpenChange,
  task,
  customerName,
  customerAddress,
  eventType,
  onResolved,
  onOpenScheduleEvent,
}: InspectionRequiredModalProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [step, setStep] = useState<1 | 2>(1);
  const [submitting, setSubmitting] = useState(false);

  const handleNoInspection = async () => {
    setSubmitting(true);
    try {
      // 1. Update task as resolved
      await supabase.from("inspection_tasks").update({
        status: "resolved_no_inspection",
        resolved_by: user?.id,
        resolved_at: new Date().toISOString(),
      }).eq("id", task.id);

      // 2. Get subcontractor company name for the message
      const { data: eventData } = await supabase
        .from("project_events")
        .select("assigned_subcontractor_company_id")
        .eq("id", task.triggering_event_id)
        .single();

      let subName = "Team";
      if (eventData?.assigned_subcontractor_company_id) {
        const { data: subData } = await supabase
          .from("subcontractors")
          .select("company_name")
          .eq("id", eventData.assigned_subcontractor_company_id)
          .single();
        subName = subData?.company_name || "Team";
      }

      // 3. Post message to sub via event message feed
      await supabase.from("project_messages").insert({
        project_id: task.project_id,
        author_id: user?.id,
        author_type: "internal",
        content: `Hi ${subName}, just a heads up — no inspection is required for this job. You're all set!`,
        is_visible_to_subcontractor: true,
        event_id: task.triggering_event_id,
      });

      // 4. Log in activity feed
      const { data: profile } = await supabase
        .from("profiles")
        .select("first_name, last_name")
        .eq("id", user?.id || "")
        .single();
      const userName = profile ? `${profile.first_name || ""} ${profile.last_name || ""}`.trim() : "Unknown";

      await supabase.from("activities").insert({
        customer_id: task.customer_id,
        project_id: task.project_id,
        user_id: user?.id,
        activity_type: "system",
        content: `Inspection marked as not required by ${userName}.`,
      });

      toast({ title: "Inspection marked as not required" });
      onOpenChange(false);
      onResolved();
    } catch (err) {
      console.error("Error resolving inspection task:", err);
      toast({ title: "Error", variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubScheduling = async () => {
    setSubmitting(true);
    try {
      // 1. Create Inspection event with Pending — Sub Scheduling
      const { data: newEvent, error: eventError } = await supabase
        .from("project_events")
        .insert({
          project_id: task.project_id,
          event_type: "inspection",
          status: "Pending — Sub Scheduling",
          notes: "Subcontractor is responsible for scheduling this inspection.",
          scheduled_start: new Date().toISOString(),
          scheduled_end: new Date().toISOString(),
          created_by_id: user?.id,
          // Copy the subcontractor from the triggering event
          assigned_subcontractor_company_id: null, // will be set below
        })
        .select("id")
        .single();

      if (eventError) throw eventError;

      // Copy sub assignment from triggering event
      const { data: trigEvent } = await supabase
        .from("project_events")
        .select("assigned_subcontractor_company_id, subcontractor_id")
        .eq("id", task.triggering_event_id)
        .single();

      if (trigEvent) {
        await supabase.from("project_events").update({
          assigned_subcontractor_company_id: trigEvent.assigned_subcontractor_company_id,
          subcontractor_id: trigEvent.subcontractor_id,
        }).eq("id", newEvent.id);
      }

      // 2. Update task
      await supabase.from("inspection_tasks").update({
        status: "resolved_sub_scheduling",
        resolved_by: user?.id,
        resolved_at: new Date().toISOString(),
        created_inspection_event_id: newEvent.id,
      }).eq("id", task.id);

      // 3. Get sub name for message
      let subName = "Team";
      if (trigEvent?.assigned_subcontractor_company_id) {
        const { data: subData } = await supabase
          .from("subcontractors")
          .select("company_name")
          .eq("id", trigEvent.assigned_subcontractor_company_id)
          .single();
        subName = subData?.company_name || "Team";
      }

      // 4. Post message to sub
      await supabase.from("project_messages").insert({
        project_id: task.project_id,
        author_id: user?.id,
        author_type: "internal",
        content: `Hi ${subName}, please schedule the inspection for this job and update us with the date once it's confirmed.`,
        is_visible_to_subcontractor: true,
        event_id: newEvent.id,
      });

      // 5. Log activity
      const { data: profile } = await supabase
        .from("profiles")
        .select("first_name, last_name")
        .eq("id", user?.id || "")
        .single();
      const userName = profile ? `${profile.first_name || ""} ${profile.last_name || ""}`.trim() : "Unknown";

      await supabase.from("activities").insert({
        customer_id: task.customer_id,
        project_id: task.project_id,
        user_id: user?.id,
        activity_type: "system",
        content: `Inspection event created — subcontractor is responsible for scheduling. Pending date entry.`,
      });

      toast({ title: "Inspection event created — sub will schedule" });
      onOpenChange(false);
      onResolved();
    } catch (err) {
      console.error("Error creating sub-scheduled inspection:", err);
      toast({ title: "Error", variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  const handleWeScheduling = async () => {
    setSubmitting(true);
    try {
      // Update task
      await supabase.from("inspection_tasks").update({
        status: "resolved_we_scheduling",
        resolved_by: user?.id,
        resolved_at: new Date().toISOString(),
      }).eq("id", task.id);

      // Close modal and open ScheduleEventDialog pre-filled
      onOpenChange(false);
      onOpenScheduleEvent({
        eventType: "inspection",
        notes: "Scheduled by Valoa.",
      });
      onResolved();
    } catch (err) {
      console.error("Error:", err);
      toast({ title: "Error", variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  const handleClose = () => {
    setStep(1);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertCircle className="w-5 h-5 text-amber-400" />
            Inspection Required?
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 pt-2">
          <div className="p-3 rounded-lg bg-muted/50 space-y-1">
            <p className="font-medium text-sm">{customerName}</p>
            <p className="text-xs text-muted-foreground">{customerAddress}</p>
            <Badge variant="outline" className="text-xs mt-1">{eventType} completed</Badge>
          </div>

          {step === 1 && (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">
                A Job Site Checkout has been submitted with status "Complete" for this event. Is an inspection required?
              </p>
              <div className="space-y-2">
                <Button
                  className="w-full justify-start gap-2"
                  variant="outline"
                  onClick={() => setStep(2)}
                  disabled={submitting}
                >
                  <CheckCircle2 className="w-4 h-4 text-green-500" />
                  Yes — Inspection Required
                </Button>
                <Button
                  className="w-full justify-start gap-2"
                  variant="outline"
                  onClick={handleNoInspection}
                  disabled={submitting}
                >
                  <AlertCircle className="w-4 h-4 text-muted-foreground" />
                  No — No Inspection Needed
                </Button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Who is scheduling the inspection?
              </p>
              <div className="space-y-2">
                <Button
                  className="w-full justify-start gap-2"
                  variant="outline"
                  onClick={handleSubScheduling}
                  disabled={submitting}
                >
                  <Users className="w-4 h-4 text-valoa-orange" />
                  Subcontractor is scheduling
                </Button>
                <Button
                  className="w-full justify-start gap-2"
                  variant="outline"
                  onClick={handleWeScheduling}
                  disabled={submitting}
                >
                  <Calendar className="w-4 h-4 text-valoa-teal" />
                  We are scheduling
                </Button>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setStep(1)} className="text-xs">
                ← Back
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
