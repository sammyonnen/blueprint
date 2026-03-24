import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { UserCog } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";

interface ReassignLeadDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customerId: string;
  customerName: string;
  currentRepName?: string | null;
  onReassigned: () => void;
}

export function ReassignLeadDialog({
  open,
  onOpenChange,
  customerId,
  customerName,
  currentRepName,
  onReassigned,
}: ReassignLeadDialogProps) {
  const { toast } = useToast();
  const { user } = useAuth();
  const [reps, setReps] = useState<{ name: string; email: string }[]>([]);
  const [selectedRepEmail, setSelectedRepEmail] = useState("");
  const [reason, setReason] = useState("");
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    if (open) {
      supabase
        .from("sales_reps")
        .select("name, email")
        .eq("is_active", true)
        .not("email", "is", null)
        .then(({ data }) => setReps((data || []).filter(r => r.email) as { name: string; email: string }[]));
      setSelectedRepEmail("");
      setReason("");
    }
  }, [open]);

  const handleReassign = async () => {
    if (!selectedRepEmail) return;
    setProcessing(true);

    const rep = reps.find(r => r.email === selectedRepEmail);
    const repName = rep?.name || selectedRepEmail;

    try {
      // Update all future appointments for this customer
      await supabase
        .from("appointments")
        .update({ assigned_rep: repName })
        .eq("customer_id", customerId)
        .gte("scheduled_at", new Date().toISOString());

      // Also update monday_appointments
      await supabase
        .from("monday_appointments")
        .update({ assigned_rep: repName })
        .eq("customer_id", customerId);

      // Log activity
      await supabase.from("activities").insert({
        customer_id: customerId,
        user_id: user?.id || null,
        activity_type: "reassignment",
        content: `Lead reassigned from ${currentRepName || "unassigned"} to ${repName}${reason ? ` — Reason: ${reason}` : ""}`,
      });

      toast({ title: "Lead reassigned", description: `Assigned to ${repName}` });
      onReassigned();
      onOpenChange(false);
    } catch (error) {
      console.error("Reassign error:", error);
      toast({ title: "Error reassigning lead", variant: "destructive" });
    } finally {
      setProcessing(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserCog className="w-5 h-5 text-primary" />
            Reassign Lead
          </DialogTitle>
          <DialogDescription>
            Reassign {customerName}
            {currentRepName ? ` (currently: ${currentRepName})` : " (currently unassigned)"}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <p className="text-sm font-medium mb-2">Select Rep</p>
            <Select value={selectedRepEmail} onValueChange={setSelectedRepEmail}>
              <SelectTrigger>
                <SelectValue placeholder="Choose a rep..." />
              </SelectTrigger>
              <SelectContent>
                {reps
                  .filter(r => r.name !== currentRepName)
                  .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }))
                  .map(r => (
                    <SelectItem key={r.email} value={r.email}>{r.name}</SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <p className="text-sm font-medium mb-1">Reason (optional)</p>
            <Textarea
              value={reason}
              onChange={e => setReason(e.target.value)}
              placeholder="Reason for reassignment..."
              rows={2}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handleReassign} disabled={processing || !selectedRepEmail}>
            {processing ? "Reassigning..." : "Reassign"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
