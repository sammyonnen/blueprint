import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";

const sendTaskWebhook = async (data: Record<string, any>) => {
  try {
    await fetch('https://hooks.zapier.com/hooks/catch/20977365/u0vmpkw/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
      mode: 'no-cors',
    });
  } catch (e) {
    console.warn('Webhook send failed:', e);
  }
};

const OUTCOME_OPTIONS = [
  "Canceled",
  "Credit Fail",
  "DQ",
  "No Sale",
  "No Show",
  "Reschedule - CC",
  "Re-Scheduled",
  "Missed",
  "Sale",
];

interface LogOutcomeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  appointmentId: string;
  customerId: string;
  onSuccess: () => void;
}

export function LogOutcomeDialog({ open, onOpenChange, appointmentId, customerId, onSuccess }: LogOutcomeDialogProps) {
  const [outcome, setOutcome] = useState("");
  const [notes, setNotes] = useState("");
  const [callbackPromised, setCallbackPromised] = useState("no");
  const [callbackDate, setCallbackDate] = useState("");
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();
  const { user, profile } = useAuth();

  const assignerName = profile ? `${profile.first_name || ''} ${profile.last_name || ''}`.trim() : (user?.email || '');

  const handleSubmit = async () => {
    if (!outcome) {
      toast({ title: "Please select an outcome", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      // Update appointment status
      const { error: apptError } = await supabase
        .from('appointments')
        .update({ status: outcome, rep_notes: notes || null })
        .eq('id', appointmentId);

      if (apptError) throw apptError;

      // If callback promised with a date, create a task
      if (callbackPromised === "yes" && callbackDate && user) {
        const { error: taskError } = await supabase
          .from('project_tasks')
          .insert({
            title: `Callback: ${outcome}`,
            description: notes || `Follow-up callback from appointment outcome: ${outcome}`,
            assigned_to_id: user.id,
            created_by_id: user.id,
            customer_id: customerId,
            status: 'open',
            department: 'sales',
          });

        if (taskError) throw taskError;

        // Also create a callback_task for due date tracking
        const { error: cbError } = await supabase
          .from('callback_tasks')
          .insert({
            customer_id: customerId,
            due_at: callbackDate,
            assigned_to: user.id,
            task_type: 'Callback',
            status: 'Open',
            notes: notes || `Callback from appointment outcome: ${outcome}`,
          });

        if (cbError) throw cbError;

        // Send webhook for the task
        // Fetch customer info for webhook
        const { data: custData } = await supabase
          .from('customers')
          .select('first_name, last_name, address')
          .eq('id', customerId)
          .single();

        await sendTaskWebhook({
          assigner_name: assignerName,
          assignee_name: assignerName,
          assignee_email: user.email || '',
          assignee_phone: '',
          assignee_type: 'User',
          department_name: 'sales',
          task_title: `Callback: ${outcome}`,
          task_description: notes || `Follow-up callback from appointment outcome: ${outcome}`,
          due_date: callbackDate,
          customer_attached: 'Yes',
          customer_name: custData ? `${custData.first_name} ${custData.last_name}` : '',
          customer_address: custData?.address || '',
        });
      }

      toast({ title: "Outcome logged successfully" });
      onOpenChange(false);
      resetForm();
      onSuccess();
    } catch (err: any) {
      console.error('Error logging outcome:', err);
      toast({ title: "Failed to log outcome", description: err.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const resetForm = () => {
    setOutcome("");
    setNotes("");
    setCallbackPromised("no");
    setCallbackDate("");
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) resetForm(); onOpenChange(v); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Log Outcome</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Outcome</Label>
            <Select value={outcome} onValueChange={setOutcome}>
              <SelectTrigger>
                <SelectValue placeholder="Select outcome..." />
              </SelectTrigger>
              <SelectContent>
                {OUTCOME_OPTIONS.map(o => (
                  <SelectItem key={o} value={o}>{o}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Notes</Label>
            <Textarea
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="Add any notes..."
              rows={3}
            />
          </div>

          <div className="space-y-2">
            <Label>Was the customer promised a call back?</Label>
            <RadioGroup value={callbackPromised} onValueChange={setCallbackPromised} className="flex gap-4">
              <div className="flex items-center gap-2">
                <RadioGroupItem value="yes" id="cb-yes" />
                <Label htmlFor="cb-yes" className="font-normal">Yes</Label>
              </div>
              <div className="flex items-center gap-2">
                <RadioGroupItem value="no" id="cb-no" />
                <Label htmlFor="cb-no" className="font-normal">No</Label>
              </div>
            </RadioGroup>
          </div>

          {callbackPromised === "yes" && (
            <div className="space-y-2">
              <Label>By When?</Label>
              <Input
                type="datetime-local"
                value={callbackDate}
                onChange={e => setCallbackDate(e.target.value)}
              />
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => { resetForm(); onOpenChange(false); }}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={saving || !outcome}>
            {saving ? "Saving..." : "Log Outcome"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
