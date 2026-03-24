import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar as CalendarIcon, CheckCircle2 } from "lucide-react";
import { format } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

interface BookAppointmentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  lead: { id: string; first_name: string; last_name: string; address?: string } | null;
  userId: string;
  onSuccess: () => void;
}

export function BookAppointmentDialog({ open, onOpenChange, lead, userId, onSuccess }: BookAppointmentDialogProps) {
  const { toast } = useToast();
  const [apptDate, setApptDate] = useState<Date | undefined>(undefined);
  const [apptTime, setApptTime] = useState("");
  const [apptRep, setApptRep] = useState("");
  const [apptNotes, setApptNotes] = useState("");
  const [apptType, setApptType] = useState("in-person");
  const [saving, setSaving] = useState(false);
  const [salesReps, setSalesReps] = useState<{ id: string; name: string; email: string | null }[]>([]);
  const [creatorProfile, setCreatorProfile] = useState<{ first_name: string | null; last_name: string | null; email: string } | null>(null);
  const [managerInfo, setManagerInfo] = useState<{ name: string | null; email: string | null } | null>(null);

  useEffect(() => {
    supabase.from("sales_reps").select("id, name, email").eq("is_active", true).then(({ data }) => {
      setSalesReps(data || []);
    });
  }, []);

  // Fetch creator profile and manager info
  useEffect(() => {
    if (!userId) return;
    const fetchCreatorInfo = async () => {
      const { data: profile } = await supabase
        .from("profiles")
        .select("first_name, last_name, email")
        .eq("id", userId)
        .single();
      if (profile) setCreatorProfile(profile);

      // Check if this user has a manager
      if (profile?.email) {
        const { data: assignment } = await supabase
          .from("rep_manager_assignments")
          .select("manager_email")
          .eq("rep_email", profile.email)
          .eq("active", true)
          .maybeSingle();
        if (assignment?.manager_email) {
          // Look up manager name from profiles
          const { data: mgrProfile } = await supabase
            .from("profiles")
            .select("first_name, last_name, email")
            .eq("email", assignment.manager_email)
            .maybeSingle();
          setManagerInfo({
            name: mgrProfile ? `${mgrProfile.first_name || ''} ${mgrProfile.last_name || ''}`.trim() : null,
            email: assignment.manager_email,
          });
        }
      }
    };
    fetchCreatorInfo();
  }, [userId]);

  const resetForm = () => {
    setApptDate(undefined);
    setApptTime("");
    setApptRep("");
    setApptNotes("");
    setApptType("in-person");
  };

  const handleSave = async () => {
    if (!lead || !apptDate || !apptRep || !apptTime) {
      toast({ title: "Please fill all required fields", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const [hours, minutes] = apptTime.split(":").map(Number);
      const scheduledDate = new Date(apptDate);
      scheduledDate.setHours(hours, minutes, 0, 0);

      const { data: insertedAppt } = await supabase.from("appointments").insert({
        customer_id: lead.id,
        scheduled_at: scheduledDate.toISOString(),
        assigned_rep: apptRep,
        status: "scheduled",
        type: apptType,
        notes: apptNotes,
      }).select("id").single();

      await supabase.from("customers").update({
        lead_status: "Appointment Set",
        is_lead: false,
        last_contacted_at: new Date().toISOString(),
      }).eq("id", lead.id);

      await supabase.from("activities").insert({
        customer_id: lead.id,
        user_id: userId,
        activity_type: "appointment_scheduled",
        content: `Appointment scheduled with ${apptRep} for ${format(scheduledDate, "MMM d, yyyy 'at' h:mm a")}`,
      });

      // Also log as status_change so setter dashboard stats pick it up
      await supabase.from("activities").insert({
        customer_id: lead.id,
        user_id: userId,
        activity_type: "status_change",
        content: `Status changed from ${lead ? 'lead' : 'none'} to Appointment Set`,
      });

      // Fire webhook (non-blocking)
      const creatorName = creatorProfile
        ? `${creatorProfile.first_name || ''} ${creatorProfile.last_name || ''}`.trim()
        : "Unknown";

      // Fetch customer address for webhook
      const { data: customerData } = await supabase
        .from("customers")
        .select("address, city, state, zip")
        .eq("id", lead.id)
        .single();

      const customerAddress = customerData
        ? [customerData.address, customerData.city, customerData.state, customerData.zip].filter(Boolean).join(", ")
        : (lead as any).address || "";

      const webhookPayload = {
        customer_name: `${lead.first_name} ${lead.last_name}`,
        customer_address: customerAddress,
        appointment_date: format(scheduledDate, "yyyy-MM-dd"),
        appointment_time: format(scheduledDate, "h:mm a"),
        appointment_type: apptType,
        assigned_rep: apptRep,
        created_by_name: creatorName,
        created_by_email: creatorProfile?.email || "",
        manager_name: managerInfo?.name || "",
        manager_email: managerInfo?.email || "",
      };

      // Fire via edge function (non-blocking)
      supabase.functions.invoke("appointment-webhook", {
        body: webhookPayload,
      }).catch(err => console.error("Webhook invocation failed:", err));

      toast({ title: "Appointment saved!" });
      resetForm();
      onOpenChange(false);
      onSuccess();
    } catch (err) {
      toast({ title: "Error saving appointment", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) resetForm(); onOpenChange(v); }}>
      <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-primary" />
            Book Appointment {lead ? `— ${lead.first_name} ${lead.last_name}` : ""}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Appointment Date *</Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" className="w-full justify-start text-left">
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {apptDate ? format(apptDate, "MMM d, yyyy") : "Select date"}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0">
                <Calendar mode="single" selected={apptDate} onSelect={setApptDate} />
              </PopoverContent>
            </Popover>
          </div>

          <div className="space-y-2">
            <Label>Time *</Label>
            <Input type="time" value={apptTime} onChange={e => setApptTime(e.target.value)} />
          </div>

          <div className="space-y-2">
            <Label>Appointment Type *</Label>
            <Select value={apptType} onValueChange={setApptType}>
              <SelectTrigger>
                <SelectValue placeholder="Select type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="in-person">In-Person</SelectItem>
                <SelectItem value="virtual">Virtual</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Assign to Rep *</Label>
            <Select value={apptRep} onValueChange={setApptRep}>
              <SelectTrigger>
                <SelectValue placeholder="Select rep" />
              </SelectTrigger>
              <SelectContent>
                {[...salesReps].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })).map(r => (
                  <SelectItem key={r.id} value={r.name}>{r.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Notes</Label>
            <Input value={apptNotes} onChange={e => setApptNotes(e.target.value)} placeholder="Optional notes" />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => { resetForm(); onOpenChange(false); }}>Cancel</Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? "Saving..." : "Save Appointment"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
