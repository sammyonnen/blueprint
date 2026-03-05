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
}

interface ProjectOption {
  id: string;
  customerName: string;
  address: string;
  customerId: string;
}

export function AddRepTaskDialog({ open, onOpenChange, onSuccess }: AddRepTaskDialogProps) {
  const [taskName, setTaskName] = useState("");
  const [description, setDescription] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [attachToProject, setAttachToProject] = useState("no");
  const [selectedProject, setSelectedProject] = useState("");
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();
  const { user } = useAuth();

  useEffect(() => {
    if (open && user) fetchProjects();
  }, [open, user]);

  const fetchProjects = async () => {
    if (!user) return;
    const { data } = await supabase
      .from('projects')
      .select('id, address, sales_rep_email, customer:customers(id, first_name, last_name)')
      .eq('sales_rep_email', user.email || '');

    setProjects((data || []).map(p => {
      const cust = Array.isArray(p.customer) ? p.customer[0] : p.customer;
      return {
        id: p.id,
        customerName: cust ? `${cust.first_name} ${cust.last_name}` : 'Unknown',
        address: p.address || '',
        customerId: cust?.id || '',
      };
    }));
  };

  const handleSubmit = async () => {
    if (!taskName.trim()) {
      toast({ title: "Task name is required", variant: "destructive" });
      return;
    }
    if (!user) return;

    setSaving(true);
    try {
      const proj = attachToProject === "yes" && selectedProject
        ? projects.find(p => p.id === selectedProject)
        : null;

      const { error } = await supabase
        .from('project_tasks')
        .insert({
          title: taskName.trim(),
          description: description.trim() || null,
          assigned_to_id: user.id,
          created_by_id: user.id,
          project_id: proj?.id || null,
          customer_id: proj?.customerId || null,
          status: 'open',
          department: 'sales',
        });

      if (error) throw error;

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
    setAttachToProject("no");
    setSelectedProject("");
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) resetForm(); onOpenChange(v); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add Task</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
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
            <Label>Attach to Project?</Label>
            <RadioGroup value={attachToProject} onValueChange={setAttachToProject} className="flex gap-4">
              <div className="flex items-center gap-2">
                <RadioGroupItem value="yes" id="atp-yes" />
                <Label htmlFor="atp-yes" className="font-normal">Yes</Label>
              </div>
              <div className="flex items-center gap-2">
                <RadioGroupItem value="no" id="atp-no" />
                <Label htmlFor="atp-no" className="font-normal">No</Label>
              </div>
            </RadioGroup>
          </div>

          {attachToProject === "yes" && (
            <div className="space-y-2">
              <Label>Select Project</Label>
              <Select value={selectedProject} onValueChange={setSelectedProject}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose a project..." />
                </SelectTrigger>
                <SelectContent>
                  {projects.map(p => (
                    <SelectItem key={p.id} value={p.id}>{p.customerName} — {p.address}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => { resetForm(); onOpenChange(false); }}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={saving || !taskName.trim()}>
            {saving ? "Creating..." : "Create Task"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
