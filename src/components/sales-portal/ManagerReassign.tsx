import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { UserCog, Search, AlertTriangle } from "lucide-react";
import { format, parseISO } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

interface ManagerReassignProps {
  appointments: any[];
  repNames: Map<string, string>;
  assignedRepEmails: string[];
  userId: string;
  onRefresh: () => void;
}

export function ManagerReassign({
  appointments,
  repNames,
  assignedRepEmails,
  userId,
  onRefresh,
}: ManagerReassignProps) {
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [confirmDialog, setConfirmDialog] = useState<{
    appointment: any;
    newRepName: string;
    newRepEmail: string;
  } | null>(null);
  const [reason, setReason] = useState("");
  const [processing, setProcessing] = useState(false);

  const filtered = useMemo(() => {
    if (!search) return appointments;
    const s = search.toLowerCase();
    return appointments.filter(a =>
      `${a.customer?.first_name} ${a.customer?.last_name}`.toLowerCase().includes(s) ||
      a.assigned_rep?.toLowerCase().includes(s) ||
      a.location?.toLowerCase().includes(s)
    );
  }, [appointments, search]);

  const handleReassign = async () => {
    if (!confirmDialog) return;
    setProcessing(true);

    try {
      const { appointment, newRepName, newRepEmail } = confirmDialog;
      const oldRepName = appointment.assigned_rep || '';

      // 1. Update appointment assigned_rep
      await supabase
        .from('appointments')
        .update({ assigned_rep: newRepName })
        .eq('id', appointment.id);

      // 2. Update monday_appointments if linked
      if (appointment.monday_item_id) {
        await supabase
          .from('monday_appointments')
          .update({ assigned_rep: newRepName })
          .eq('monday_item_id', appointment.monday_item_id);
      }

      // 3. Update customer's assigned rep on all future appointments
      if (appointment.customer_id) {
        // Update all future appointments for this customer to the new rep
        await supabase
          .from('appointments')
          .update({ assigned_rep: newRepName })
          .eq('customer_id', appointment.customer_id)
          .gte('scheduled_at', new Date().toISOString());
      }

      // 4. Log the reassignment
      await supabase.from('appointment_reassignment_log').insert({
        appointment_id: appointment.id,
        from_rep_email: oldRepName,
        to_rep_email: newRepEmail,
        reassigned_by: userId,
        reason: reason || null,
      });

      toast({ title: "Appointment reassigned", description: `Reassigned to ${newRepName}` });
      setConfirmDialog(null);
      setReason("");
      onRefresh();
    } catch (error) {
      console.error('Reassignment error:', error);
      toast({ title: "Error reassigning", variant: "destructive" });
    } finally {
      setProcessing(false);
    }
  };

  const formatUTCTime = (dateStr: string) => {
    const d = parseISO(dateStr);
    const h = d.getUTCHours();
    const m = d.getUTCMinutes();
    if (h === 0 && m === 0) return '';
    const hour12 = h % 12 || 12;
    const ampm = h >= 12 ? 'PM' : 'AM';
    return `${hour12}:${m.toString().padStart(2, '0')} ${ampm}`;
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <UserCog className="w-5 h-5 text-primary" />
        <h2 className="text-xl font-bold">Appointment Reassignment</h2>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input placeholder="Search by name, rep, or location..." value={search} onChange={e => setSearch(e.target.value)} className="pl-10" />
      </div>

      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto max-h-[calc(100vh-300px)] overflow-y-auto">
            <Table>
              <TableHeader className="sticky top-0 bg-card z-10">
                <TableRow>
                  <TableHead>Customer</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Current Rep</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Reassign To</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center text-muted-foreground py-8">No appointments found</TableCell>
                  </TableRow>
                ) : filtered.map(a => (
                  <TableRow key={a.id}>
                    <TableCell>
                      <p className="font-semibold">{a.customer?.first_name} {a.customer?.last_name}</p>
                      <p className="text-xs text-muted-foreground truncate max-w-[200px]">{a.location || '—'}</p>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-sm">
                      {format(parseISO(a.scheduled_at), 'MMM d')}
                      {formatUTCTime(a.scheduled_at) && ` ${formatUTCTime(a.scheduled_at)}`}
                    </TableCell>
                    <TableCell className="text-sm">{a.assigned_rep || '—'}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-xs">{a.status || 'Scheduled'}</Badge>
                    </TableCell>
                    <TableCell>
                      <Select onValueChange={(email) => {
                        const name = repNames.get(email) || email;
                        setConfirmDialog({ appointment: a, newRepName: name, newRepEmail: email });
                      }}>
                        <SelectTrigger className="w-[140px] h-8 text-xs">
                          <SelectValue placeholder="Select rep..." />
                        </SelectTrigger>
                        <SelectContent>
                          {assignedRepEmails
                            .filter(e => (repNames.get(e) || e) !== a.assigned_rep)
                            .map(email => (
                              <SelectItem key={email} value={email}>{repNames.get(email) || email}</SelectItem>
                            ))}
                        </SelectContent>
                      </Select>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Confirmation Dialog */}
      <Dialog open={!!confirmDialog} onOpenChange={() => { setConfirmDialog(null); setReason(""); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-amber-500" />
              Confirm Reassignment
            </DialogTitle>
            <DialogDescription>
              This will reassign the lead and all future appointments from{' '}
              <strong>{confirmDialog?.appointment?.assigned_rep || 'unassigned'}</strong> to{' '}
              <strong>{confirmDialog?.newRepName}</strong>.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <p className="text-sm font-medium mb-1">Customer</p>
              <p className="text-sm text-muted-foreground">
                {confirmDialog?.appointment?.customer?.first_name} {confirmDialog?.appointment?.customer?.last_name}
              </p>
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
            <Button variant="outline" onClick={() => { setConfirmDialog(null); setReason(""); }}>Cancel</Button>
            <Button onClick={handleReassign} disabled={processing}>
              {processing ? 'Reassigning...' : 'Confirm Reassignment'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
