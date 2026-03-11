import { useState, useEffect, useMemo, useCallback } from "react";
import { AddRepTaskDialog } from "./AddRepTaskDialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  PhoneCall, Calendar as CalendarIcon, TrendingUp,
  Target, Clock, CheckCircle2, RefreshCw, Plus
} from "lucide-react";
import { format, parseISO, startOfMonth, endOfMonth, isWithinInterval, startOfDay } from "date-fns";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

interface SetterDashboardPageProps {
  userId: string;
  userEmail: string;
}

export function SetterDashboardPage({ userId, userEmail }: SetterDashboardPageProps) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [rangeFrom, setRangeFrom] = useState<Date>(startOfMonth(new Date()));
  const [rangeTo, setRangeTo] = useState<Date>(new Date());
  const [statusActivities, setStatusActivities] = useState<{ id: string; content: string; created_at: string | null }[]>([]);
  const [appointments, setAppointments] = useState<any[]>([]);
  const [rescheduleRequests, setRescheduleRequests] = useState<any[]>([]);
  const [tasks, setTasks] = useState<any[]>([]);
  const [addTaskOpen, setAddTaskOpen] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [statusActRes, appointmentsRes, rescheduleRes, tasksRes] = await Promise.all([
        supabase
          .from("activities")
          .select("id, content, created_at")
          .eq("user_id", userId)
          .eq("activity_type", "status_change")
          .order("created_at", { ascending: false }),
        supabase
          .from("appointments")
          .select("id, scheduled_at, status, assigned_rep, notes, customer_id, customer:customers(id, first_name, last_name)")
          .order("scheduled_at", { ascending: false }),
        supabase
          .from("reschedule_requests")
          .select("id, reason, status, created_at, requested_by_email, appointment_id, customer_id, customer:customers(id, first_name, last_name), appointment:appointments(id, scheduled_at, assigned_rep)")
          .eq("status", "pending")
          .order("created_at", { ascending: false }),
        supabase
          .from("project_tasks")
          .select("id, title, status, due_date, customer_id, customer:customers(id, first_name, last_name)")
          .eq("assigned_to_id", userId)
          .in("status", ["open", "in_progress"])
          .order("due_date", { ascending: true }),
      ]);

      setStatusActivities(statusActRes.data || []);
      setAppointments((appointmentsRes.data || []).map(a => ({
        ...a,
        customer: Array.isArray(a.customer) ? a.customer[0] : a.customer,
      })));
      setRescheduleRequests((rescheduleRes.data || []).map(r => ({
        ...r,
        customer: Array.isArray(r.customer) ? r.customer[0] : r.customer,
        appointment: Array.isArray(r.appointment) ? r.appointment[0] : r.appointment,
      })));
      setTasks((tasksRes.data || []).map(t => ({
        ...t,
        customer: Array.isArray(t.customer) ? t.customer[0] : t.customer,
      })));
    } catch (err) {
      console.error("Error fetching setter dashboard data:", err);
      toast({ title: "Error loading data", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [userId, toast]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Performance stats derived from activities for the selected date range
  const stats = useMemo(() => {
    const from = startOfDay(rangeFrom);
    const to = startOfDay(rangeTo);
    // End of the "to" day
    const toEnd = new Date(to.getTime() + 86400000 - 1);

    const inRange = (dateStr: string | null) => {
      if (!dateStr) return false;
      try {
        const d = parseISO(dateStr);
        return isWithinInterval(d, { start: from, end: toEnd });
      } catch { return false; }
    };

    const rangeActivities = statusActivities.filter(a => inRange(a.created_at));

    const callsLogged = rangeActivities.length;

    const appointmentsSet = rangeActivities.filter(a =>
      (a.content || "").includes("to Appointment Set")
    ).length;

    const contacts = rangeActivities.filter(a => {
      const content = a.content || "";
      return !content.includes("to Left VM") && !content.includes("to Bad Number");
    }).length;

    const contactRate = callsLogged > 0 ? Math.round((contacts / callsLogged) * 100) : 0;
    const setRate = callsLogged > 0 ? Math.round((appointmentsSet / callsLogged) * 100) : 0;

    return { callsLogged, appointmentsSet, contactRate, setRate };
  }, [statusActivities, rangeFrom, rangeTo]);

  const rangeLabel = useMemo(() => {
    const sameMonth = rangeFrom.getMonth() === rangeTo.getMonth() && rangeFrom.getFullYear() === rangeTo.getFullYear();
    const isFullMonth = sameMonth && rangeFrom.getDate() === 1 && rangeTo.getDate() === endOfMonth(rangeTo).getDate();
    const isMTD = sameMonth && rangeFrom.getDate() === 1 && startOfDay(rangeTo).getTime() === startOfDay(new Date()).getTime();
    if (isMTD) return `${format(rangeFrom, "MMMM yyyy")} (MTD)`;
    if (isFullMonth) return format(rangeFrom, "MMMM yyyy");
    return `${format(rangeFrom, "MMM d")} – ${format(rangeTo, "MMM d, yyyy")}`;
  }, [rangeFrom, rangeTo]);

  // Recent appointments set (by this setter via activity)
  const recentAppointments = useMemo(() => {
    return appointments.filter(a => a.status === "scheduled").slice(0, 20);
  }, [appointments]);

  const handleResolveReschedule = async (requestId: string) => {
    await supabase.from("reschedule_requests").update({
      status: "resolved",
      resolved_at: new Date().toISOString(),
      resolved_by: userId,
    }).eq("id", requestId);
    toast({ title: "Reschedule request resolved" });
    fetchData();
  };

  if (loading) {
    return (
      <div className="p-4 md:p-6 space-y-6">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-64 rounded-xl" />
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 space-y-6">
      {/* Date Range Picker */}
      <div className="flex items-center gap-3 flex-wrap">
        <span className="text-sm font-medium text-foreground">{rangeLabel}</span>
        <div className="flex items-center gap-2">
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm" className="text-xs">
                <CalendarIcon className="w-3.5 h-3.5 mr-1" />
                From: {format(rangeFrom, "MMM d")}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar
                mode="single"
                selected={rangeFrom}
                onSelect={(d) => d && setRangeFrom(d)}
                className="p-3 pointer-events-auto"
              />
            </PopoverContent>
          </Popover>
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm" className="text-xs">
                <CalendarIcon className="w-3.5 h-3.5 mr-1" />
                To: {format(rangeTo, "MMM d")}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar
                mode="single"
                selected={rangeTo}
                onSelect={(d) => d && setRangeTo(d)}
                className="p-3 pointer-events-auto"
              />
            </PopoverContent>
          </Popover>
        </div>
      </div>

      {/* SECTION A — Performance Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="bg-card border-border">
          <CardContent className="pt-4 pb-3 px-4">
            <div className="flex items-center gap-2 text-muted-foreground text-xs mb-1">
              <PhoneCall className="w-3.5 h-3.5" /> Total Calls
            </div>
            <p className="text-2xl font-bold text-foreground">{stats.callsLogged}</p>
            <p className="text-[10px] text-muted-foreground">Status changes in period</p>
          </CardContent>
        </Card>
        <Card className="bg-card border-border">
          <CardContent className="pt-4 pb-3 px-4">
            <div className="flex items-center gap-2 text-muted-foreground text-xs mb-1">
              <CalendarIcon className="w-3.5 h-3.5" /> Appointments Set
            </div>
            <p className="text-2xl font-bold text-foreground">{stats.appointmentsSet}</p>
            <p className="text-[10px] text-muted-foreground">In period</p>
          </CardContent>
        </Card>
        <Card className="bg-card border-border">
          <CardContent className="pt-4 pb-3 px-4">
            <div className="flex items-center gap-2 text-muted-foreground text-xs mb-1">
              <TrendingUp className="w-3.5 h-3.5" /> Avg Contact Rate
            </div>
            <p className="text-2xl font-bold text-foreground">{stats.contactRate}%</p>
            <p className="text-[10px] text-muted-foreground">Contacts ÷ Total Calls</p>
          </CardContent>
        </Card>
        <Card className="bg-card border-border">
          <CardContent className="pt-4 pb-3 px-4">
            <div className="flex items-center gap-2 text-muted-foreground text-xs mb-1">
              <Target className="w-3.5 h-3.5" /> Avg Set Rate
            </div>
            <p className="text-2xl font-bold text-foreground">{stats.setRate}%</p>
            <p className="text-[10px] text-muted-foreground">Appts ÷ Total Calls</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* SECTION B — Reschedule Requests */}
        <Card className="bg-card border-border">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <RefreshCw className="w-4 h-4" />
              Reschedule Requests
              {rescheduleRequests.length > 0 && (
                <Badge variant="destructive" className="ml-1">{rescheduleRequests.length}</Badge>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <ScrollArea className="max-h-[350px]">
              {rescheduleRequests.length === 0 ? (
                <p className="text-sm text-muted-foreground p-4">No pending reschedule requests</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Customer</TableHead>
                      <TableHead>Rep</TableHead>
                      <TableHead>Original Time</TableHead>
                      <TableHead>Reason</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rescheduleRequests.map(req => (
                      <TableRow key={req.id}>
                        <TableCell className="font-medium">
                          {req.customer?.first_name} {req.customer?.last_name}
                        </TableCell>
                        <TableCell className="text-sm">{req.appointment?.assigned_rep || "—"}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {req.appointment?.scheduled_at
                            ? format(parseISO(req.appointment.scheduled_at), "MMM d, h:mm a")
                            : "—"}
                        </TableCell>
                        <TableCell className="text-sm max-w-[150px] truncate">{req.reason}</TableCell>
                        <TableCell className="text-right">
                          <Button size="sm" variant="outline" onClick={() => handleResolveReschedule(req.id)}>
                            <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Done
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </ScrollArea>
          </CardContent>
        </Card>

        {/* SECTION C — Tasks */}
        <Card className="bg-card border-border">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base flex items-center gap-2">
                <Clock className="w-4 h-4" />
                Tasks
                {tasks.length > 0 && (
                  <Badge variant="secondary" className="ml-1">{tasks.length}</Badge>
                )}
              </CardTitle>
              <Button size="sm" variant="outline" onClick={() => setAddTaskOpen(true)}>
                <Plus className="w-3.5 h-3.5 mr-1" /> Add Task
              </Button>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <ScrollArea className="max-h-[350px]">
              {tasks.length === 0 ? (
                <p className="text-sm text-muted-foreground p-4">No open tasks</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Task</TableHead>
                      <TableHead>Customer</TableHead>
                      <TableHead>Due Date</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {tasks.map(task => (
                      <TableRow key={task.id}>
                        <TableCell className="font-medium">{task.title}</TableCell>
                        <TableCell className="text-sm">
                          {task.customer?.first_name} {task.customer?.last_name}
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {task.due_date ? format(parseISO(task.due_date), "MMM d") : "—"}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className={cn(
                            "text-xs",
                            task.status === "open" ? "bg-blue-500/20 text-blue-400 border-blue-500/30" : "bg-amber-500/20 text-amber-400 border-amber-500/30"
                          )}>
                            {task.status}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </ScrollArea>
          </CardContent>
        </Card>
      </div>

      {/* SECTION D — Appointments Set */}
      <Card className="bg-card border-border">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <CalendarIcon className="w-4 h-4" />
            Appointments Set
            <Badge variant="secondary" className="ml-1">{recentAppointments.length}</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <ScrollArea className="max-h-[400px]">
            {recentAppointments.length === 0 ? (
              <p className="text-sm text-muted-foreground p-4">No appointments set yet</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Customer</TableHead>
                    <TableHead>Assigned Rep</TableHead>
                    <TableHead>Date & Time</TableHead>
                    <TableHead>Notes</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {recentAppointments.map(appt => (
                    <TableRow key={appt.id}>
                      <TableCell className="font-medium">
                        {appt.customer?.first_name} {appt.customer?.last_name}
                      </TableCell>
                      <TableCell className="text-sm">{appt.assigned_rep || "—"}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {format(parseISO(appt.scheduled_at), "MMM d, yyyy 'at' h:mm a")}
                      </TableCell>
                      <TableCell className="text-sm max-w-[200px] truncate">{appt.notes || "—"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </ScrollArea>
        </CardContent>
      </Card>

      <AddRepTaskDialog open={addTaskOpen} onOpenChange={setAddTaskOpen} onSuccess={fetchData} />
    </div>
  );
}
