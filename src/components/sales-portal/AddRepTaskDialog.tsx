import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";

interface AddRepTaskDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
  /** If provided, this is a manager assigning to a rep */
  assignableReps?: { email: string; name: string; userId: string }[];
}

interface CustomerOption {
  id: string;
  name: string;
  address: string;
}

export function AddRepTaskDialog({ open, onOpenChange, onSuccess, assignableReps }: AddRepTaskDialogProps) {
  const [taskName, setTaskName] = useState("");
  const [description, setDescription] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [attachToCustomer, setAttachToCustomer] = useState("no");
  const [selectedCustomer, setSelectedCustomer] = useState("");
  const [selectedRep, setSelectedRep] = useState("");
  const [customers, setCustomers] = useState<CustomerOption[]>([]);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();
  const { user, profile } = useAuth();

  useEffect(() => {
    if (open && user) fetchCustomers();
  }, [open, user]);

  const fetchCustomers = async () => {
    if (!user) return;
    // Fetch customers linked to this rep's appointments
    const { data: appts } = await supabase
      .from('appointments')
      .select('customer:customers(id, first_name, last_name, address)');

    const seen = new Set<string>();
    const custs: CustomerOption[] = [];
    (appts || []).forEach((a: any) => {
      const c = Array.isArray(a.customer) ? a.customer[0] : a.customer;
      if (c && !seen.has(c.id)) {
        seen.add(c.id);
        custs.push({ id: c.id, name: `${c.first_name} ${c.last_name}`, address: c.address || '' });
      }
    });
    
    // Also include customers from projects
    const { data: projs } = await supabase
      .from('projects')
      .select('customer:customers(id, first_name, last_name, address)')
      .eq('sales_rep_email', user.email || '');
    (projs || []).forEach((p: any) => {
      const c = Array.isArray(p.customer) ? p.customer[0] : p.customer;
      if (c && !seen.has(c.id)) {
        seen.add(c.id);
        custs.push({ id: c.id, name: `${c.first_name} ${c.last_name}`, address: c.address || '' });
      }
    });

    setCustomers(custs);
  };

  const sendWebhook = async (data: Record<string, any>) => {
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

  const handleSubmit = async () => {
    if (!taskName.trim()) {
      toast({ title: "Task name is required", variant: "destructive" });
      return;
    }
    if (!user) return;

    // If manager mode, require rep selection
    if (assignableReps && !selectedRep) {
      toast({ title: "Please select a rep to assign", variant: "destructive" });
      return;
    }

    setSaving(true);
    try {
      const cust = attachToCustomer === "yes" && selectedCustomer
        ? customers.find(c => c.id === selectedCustomer)
        : null;

      const assigneeId = assignableReps ? selectedRep : user.id;
      const assigneeRep = assignableReps?.find(r => r.userId === selectedRep);

      const { error } = await supabase
        .from('project_tasks')
        .insert({
          title: taskName.trim(),
          description: description.trim() || null,
          assigned_to_id: assigneeId,
          created_by_id: user.id,
          project_id: null,
          customer_id: cust?.id || null,
          status: 'open',
          department: 'sales',
          due_date: dueDate || null,
        });

      if (error) throw error;

      // Send webhook
      const assignerName = profile ? `${profile.first_name || ''} ${profile.last_name || ''}`.trim() : user.email || '';
      const assigneeName = assignableReps 
        ? (assigneeRep?.name || '') 
        : assignerName;
      const assigneeEmail = assignableReps 
        ? (assigneeRep?.email || '') 
        : (user.email || '');

      await sendWebhook({
        assigner_name: assignerName,
        assignee_name: assigneeName,
        assignee_email: assigneeEmail,
        assignee_phone: '',
        assignee_type: assignableReps ? 'User' : 'User',
        department_name: 'sales',
        task_title: taskName.trim(),
        task_description: description.trim() || '',
        due_date: dueDate || '',
        customer_attached: cust ? 'Yes' : 'No',
        customer_name: cust?.name || '',
        customer_address: cust?.address || '',
      });

      toast({ title: "Task created" });
      onOpenChange(false);
      resetForm();
      onSuccess();
    } catch (err: any) {
      toast({ title: "Failed to create task", description: err.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const resetForm = () => {
    setTaskName("");
    setDescription("");
    setDueDate("");
    setAttachToCustomer("no");
    setSelectedCustomer("");
    setSelectedRep("");
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) resetForm(); onOpenChange(v); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{assignableReps ? 'Assign Task' : 'Add Task'}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {assignableReps && (
            <div className="space-y-2">
              <Label>Assign To</Label>
              <Select value={selectedRep} onValueChange={setSelectedRep}>
                <SelectTrigger>
                  <SelectValue placeholder="Select rep..." />
                </SelectTrigger>
                <SelectContent>
                  {[...assignableReps].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })).map(r => (
                    <SelectItem key={r.userId} value={r.userId}>{r.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="space-y-2">
            <Label>Task Name</Label>
            <Input value={taskName} onChange={e => setTaskName(e.target.value)} placeholder="Task name..." />
          </div>

          <div className="space-y-2">
            <Label>Description</Label>
            <Textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="Description..." rows={3} />
          </div>

          <div className="space-y-2">
            <Label>Due Date</Label>
            <Input type="date" value={dueDate} onChange={e => setDueDate(e.target.value)} />
          </div>

          <div className="space-y-2">
            <Label>Attach to Customer?</Label>
            <RadioGroup value={attachToCustomer} onValueChange={setAttachToCustomer} className="flex gap-4">
              <div className="flex items-center gap-2">
                <RadioGroupItem value="yes" id="atc-yes" />
                <Label htmlFor="atc-yes" className="font-normal">Yes</Label>
              </div>
              <div className="flex items-center gap-2">
                <RadioGroupItem value="no" id="atc-no" />
                <Label htmlFor="atc-no" className="font-normal">No</Label>
              </div>
            </RadioGroup>
          </div>

          {attachToCustomer === "yes" && (
            <div className="space-y-2">
              <Label>Select Customer</Label>
              <Select value={selectedCustomer} onValueChange={setSelectedCustomer}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose a customer..." />
                </SelectTrigger>
                <SelectContent>
                  {customers.map(c => (
                    <SelectItem key={c.id} value={c.id}>{c.name} — {c.address}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => { resetForm(); onOpenChange(false); }}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={saving || !taskName.trim()}>
            {saving ? "Creating..." : assignableReps ? "Assign Task" : "Create Task"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
