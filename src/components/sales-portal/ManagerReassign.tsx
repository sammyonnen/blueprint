import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { UserCog, Search, AlertTriangle, CheckCircle2, XCircle, Loader2 } from "lucide-react";
import { format, parseISO, isSameDay, addHours } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface ManagerReassignProps {
  appointments: any[];
  allAppointments: any[];
  repNames: Map<string, string>;
  assignedRepEmails: string[];
  userId: string;
  managerEmail: string;
  managerName: string;
  onRefresh: () => void;
}

type AvailabilityStatus = "idle" | "checking" | "available" | "conflict";

export function ManagerReassign({
  appointments,
  allAppointments,
  repNames,
  assignedRepEmails,
  userId,
  managerEmail,
  managerName,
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
  const [selectedRepEmail, setSelectedRepEmail] = useState("");
  const [availability, setAvailability] = useState<AvailabilityStatus>("idle");
  const [conflictDetails, setConflictDetails] = useState<string>("");

  // Categorize appointments into 4 groups
  const { unassigned, managerOwn, repAppointments, pastAppointments } = useMemo(() => {
    const unassigned: any[] = [];
    const managerOwn: any[] = [];
    const repAppointments: any[] = [];
    const pastAppointments: any[] = [];

    const managerNameLower = managerName.toLowerCase().trim();
    const managerEmailLower = managerEmail.toLowerCase().trim();
    const now = new Date();

    appointments.forEach(a => {
      const assignedRep = a.assigned_rep?.toLowerCase()?.trim() || "";
      const apptDate = a.scheduled_at ? new Date(a.scheduled_at) : null;
      const isPast = apptDate && apptDate < now;

      if (isPast) {
        pastAppointments.push(a);
      } else if (!assignedRep || assignedRep === "unassigned" || assignedRep === "") {
        unassigned.push(a);
      } else if (assignedRep === managerNameLower || assignedRep === managerEmailLower) {
        managerOwn.push(a);
      } else {
        repAppointments.push(a);
      }
    });

    return { unassigned, managerOwn, repAppointments, pastAppointments };
  }, [appointments, managerName, managerEmail]);

  const filterList = (list: any[]) => {
    if (!search) return list;
    const s = search.toLowerCase();
    return list.filter(a =>
      `${a.customer?.first_name} ${a.customer?.last_name}`.toLowerCase().includes(s) ||
      a.assigned_rep?.toLowerCase().includes(s) ||
      a.location?.toLowerCase().includes(s)
    );
  };

  // Check availability of selected rep for the appointment time slot
  const checkAvailability = async (repEmail: string, appointment: any) => {
    setAvailability("checking");
    setConflictDetails("");

    try {
      const apptStart = parseISO(appointment.scheduled_at);
      const duration = appointment.duration || 60;
      const apptEnd = addHours(apptStart, duration / 60);
      
      const repName = repNames.get(repEmail)?.toLowerCase()?.trim() || "";

      // Check all appointments for this rep on the same day
      const dayAppts = allAppointments.filter(a => {
        if (a.id === appointment.id) return false;
        const assignedRep = a.assigned_rep?.toLowerCase()?.trim() || "";
        const isThisRep = assignedRep === repName || assignedRep === repEmail.toLowerCase();
        if (!isThisRep) return false;
        
        try {
          return isSameDay(parseISO(a.scheduled_at), apptStart);
        } catch {
          return false;
        }
      });

      // Check for time overlap
      const conflict = dayAppts.find(a => {
        const existingStart = parseISO(a.scheduled_at);
        const existingDuration = a.duration || 60;
        const existingEnd = addHours(existingStart, existingDuration / 60);
        
        // Overlap if: start < existingEnd AND end > existingStart
        return apptStart < existingEnd && apptEnd > existingStart;
      });

      if (conflict) {
        const conflictTime = formatUTCTime(conflict.scheduled_at);
        const conflictCustomer = conflict.customer 
          ? `${conflict.customer.first_name} ${conflict.customer.last_name}` 
          : "Unknown";
        setConflictDetails(`Conflict with ${conflictCustomer} at ${conflictTime}`);
        setAvailability("conflict");
      } else {
        setAvailability("available");
      }
    } catch (error) {
      console.error("Availability check error:", error);
      setAvailability("idle");
    }
  };

  const handleReassign = async (overrideRepEmail?: string) => {
    if (!confirmDialog) return;
    setProcessing(true);

    const repEmail = overrideRepEmail || confirmDialog.newRepEmail || selectedRepEmail;
    const repNameStr = repNames.get(repEmail) || repEmail;

    try {
      const { appointment } = confirmDialog;
      const oldRepName = appointment.assigned_rep || '';

      await supabase
        .from('appointments')
        .update({ assigned_rep: repNameStr })
        .eq('id', appointment.id);

      if (appointment.monday_item_id) {
        await supabase
          .from('monday_appointments')
          .update({ assigned_rep: repNameStr })
          .eq('monday_item_id', appointment.monday_item_id);
      }

      if (appointment.customer_id) {
        await supabase
          .from('appointments')
          .update({ assigned_rep: repNameStr })
          .eq('customer_id', appointment.customer_id)
          .gte('scheduled_at', new Date().toISOString());
      }

      await supabase.from('appointment_reassignment_log').insert({
        appointment_id: appointment.id,
        from_rep_email: oldRepName,
        to_rep_email: repEmail,
        reassigned_by: userId,
        reason: reason || null,
      });

      toast({ title: "Appointment assigned", description: `Assigned to ${repNameStr}` });
      resetDialog();
      onRefresh();
    } catch (error) {
      console.error('Assignment error:', error);
      toast({ title: "Error assigning appointment", variant: "destructive" });
    } finally {
      setProcessing(false);
    }
  };

  const resetDialog = () => {
    setConfirmDialog(null);
    setReason("");
    setSelectedRepEmail("");
    setAvailability("idle");
    setConflictDetails("");
  };

  const openAssignDialog = (appointment: any) => {
    setConfirmDialog({ appointment, newRepName: "", newRepEmail: "" });
    setSelectedRepEmail("");
    setAvailability("idle");
    setConflictDetails("");
  };

  const formatUTCTime = (dateStr: string) => {
    const d = parseISO(dateStr);
    const h = d.getUTCHours();
    const m = d.getUTCMinutes();
    if (h === 0 && m === 0) return 'TBD';
    const hour12 = h % 12 || 12;
    const ampm = h >= 12 ? 'PM' : 'AM';
    return `${hour12}:${m.toString().padStart(2, '0')} ${ampm}`;
  };

  const renderTable = (list: any[], showCurrentRep = true) => (
    <Card>
      <CardContent className="p-0">
        <div className="overflow-x-auto max-h-[calc(100vh-400px)] overflow-y-auto">
          <Table>
            <TableHeader className="sticky top-0 bg-card z-10">
              <TableRow>
                <TableHead>Customer</TableHead>
                <TableHead>Date / Time</TableHead>
                {showCurrentRep && <TableHead>Current Rep</TableHead>}
                <TableHead>Status</TableHead>
                <TableHead>Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={showCurrentRep ? 5 : 4} className="text-center text-muted-foreground py-8">
                    No appointments found
                  </TableCell>
                </TableRow>
              ) : list.map(a => (
                <TableRow key={a.id}>
                  <TableCell>
                    <p className="font-semibold">{a.customer?.first_name} {a.customer?.last_name}</p>
                    <p className="text-xs text-muted-foreground truncate max-w-[200px]">{a.location || '—'}</p>
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-sm">
                    {format(parseISO(a.scheduled_at), 'MMM d')}
                    {formatUTCTime(a.scheduled_at) !== 'TBD' && ` ${formatUTCTime(a.scheduled_at)}`}
                  </TableCell>
                  {showCurrentRep && (
                    <TableCell className="text-sm">{a.assigned_rep || '—'}</TableCell>
                  )}
                  <TableCell>
                    <Badge variant="outline" className="text-xs">{a.status || 'Scheduled'}</Badge>
                  </TableCell>
                  <TableCell>
                    <Button size="sm" variant="outline" className="text-xs h-8" onClick={() => openAssignDialog(a)}>
                      Assign
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <UserCog className="w-5 h-5 text-primary" />
        <h2 className="text-xl font-bold">Assign Appointments</h2>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input placeholder="Search by name, rep, or location..." value={search} onChange={e => setSearch(e.target.value)} className="pl-10" />
      </div>

      <Tabs defaultValue="unassigned" className="w-full">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="unassigned" className="text-xs sm:text-sm">
            Unassigned ({unassigned.length})
          </TabsTrigger>
          <TabsTrigger value="manager" className="text-xs sm:text-sm">
            My Appointments ({managerOwn.length})
          </TabsTrigger>
          <TabsTrigger value="reps" className="text-xs sm:text-sm">
            Rep Appointments ({repAppointments.length})
          </TabsTrigger>
          <TabsTrigger value="past" className="text-xs sm:text-sm">
            Past ({pastAppointments.length})
          </TabsTrigger>
        </TabsList>
        <TabsContent value="unassigned" className="mt-4">
          {renderTable(filterList(unassigned), false)}
        </TabsContent>
        <TabsContent value="manager" className="mt-4">
          {renderTable(filterList(managerOwn), false)}
        </TabsContent>
        <TabsContent value="reps" className="mt-4">
          {renderTable(filterList(repAppointments), true)}
        </TabsContent>
        <TabsContent value="past" className="mt-4">
          {renderTable(filterList(pastAppointments), true)}
        </TabsContent>
      </Tabs>

      {/* Assignment Dialog with Availability Check */}
      <Dialog open={!!confirmDialog} onOpenChange={() => resetDialog()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <UserCog className="w-5 h-5 text-primary" />
              Assign Appointment
            </DialogTitle>
            <DialogDescription>
              Assign {confirmDialog?.appointment?.customer?.first_name} {confirmDialog?.appointment?.customer?.last_name}'s appointment
              {confirmDialog?.appointment?.assigned_rep ? ` (currently: ${confirmDialog.appointment.assigned_rep})` : ' (currently unassigned)'}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <p className="text-sm font-medium mb-1">Appointment Time</p>
              <p className="text-sm text-muted-foreground">
                {confirmDialog && format(parseISO(confirmDialog.appointment.scheduled_at), 'MMM d, yyyy')}
                {confirmDialog && ` at ${formatUTCTime(confirmDialog.appointment.scheduled_at)}`}
                {confirmDialog && ` (${confirmDialog.appointment.duration || 60} min)`}
              </p>
            </div>

            <div>
              <p className="text-sm font-medium mb-2">Select Rep</p>
              <div className="flex gap-2">
                <Select value={selectedRepEmail} onValueChange={(email) => {
                  setSelectedRepEmail(email);
                  setAvailability("idle");
                  setConflictDetails("");
                }}>
                  <SelectTrigger className="flex-1">
                    <SelectValue placeholder="Choose a rep..." />
                  </SelectTrigger>
                  <SelectContent>
                    {assignedRepEmails
                      .filter(e => (repNames.get(e) || e) !== confirmDialog?.appointment?.assigned_rep)
                      .map(email => (
                        <SelectItem key={email} value={email}>{repNames.get(email) || email}</SelectItem>
                      ))}
                  </SelectContent>
                </Select>
                <Button
                  variant="outline"
                  disabled={!selectedRepEmail || availability === "checking"}
                  onClick={() => {
                    if (selectedRepEmail && confirmDialog) {
                      checkAvailability(selectedRepEmail, confirmDialog.appointment);
                    }
                  }}
                >
                  {availability === "checking" && <Loader2 className="w-4 h-4 mr-1 animate-spin" />}
                  Check Availability
                </Button>
              </div>
            </div>

            {/* Availability result */}
            {availability === "available" && (
              <div className="flex items-center gap-2 p-3 rounded-lg bg-green-500/10 border border-green-500/30">
                <CheckCircle2 className="w-5 h-5 text-green-500 flex-shrink-0" />
                <p className="text-sm text-green-400 font-medium">This rep is available</p>
              </div>
            )}
            {availability === "conflict" && (
              <div className="space-y-1 p-3 rounded-lg bg-destructive/10 border border-destructive/30">
                <div className="flex items-center gap-2">
                  <XCircle className="w-5 h-5 text-destructive flex-shrink-0" />
                  <p className="text-sm text-destructive font-medium">This rep is not available during that time</p>
                </div>
                {conflictDetails && (
                  <p className="text-xs text-muted-foreground ml-7">{conflictDetails}</p>
                )}
                <p className="text-xs text-muted-foreground ml-7">Please see their calendar.</p>
              </div>
            )}

            {availability === "available" && (
              <div>
                <p className="text-sm font-medium mb-1">Reason (optional)</p>
                <Textarea
                  value={reason}
                  onChange={e => setReason(e.target.value)}
                  placeholder="Reason for assignment..."
                  rows={2}
                />
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={resetDialog}>Cancel</Button>
            <Button
              onClick={() => {
                if (selectedRepEmail && confirmDialog) {
                  handleReassign(selectedRepEmail);
                }
              }}
              disabled={processing || availability !== "available" || !selectedRepEmail}
            >
              {processing ? 'Assigning...' : 'Assign'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
