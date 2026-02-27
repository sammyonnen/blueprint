import { useState, useEffect } from "react";
import { MainLayout } from "@/components/layout/MainLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Search, Loader2, AlertTriangle, Calendar, Clock } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { Link } from "react-router-dom";
import { format, differenceInDays } from "date-fns";

const SERVICE_STATUSES = [
  "Request Received",
  "Site Visit Scheduled",
  "Order Materials",
  "Materials Ordered",
  "Service Scheduled",
  "Complete",
];

interface Customer {
  id: string;
  first_name: string;
  last_name: string;
  address: string;
  city: string | null;
  state: string | null;
  zip: string | null;
  phone: string | null;
  email: string | null;
}

interface ServiceCase {
  id: string;
  customer_id: string;
  status: string;
  requested_date: string;
  description: string;
  last_status_changed_at: string;
  completed_at: string | null;
  created_at: string;
  created_by_user_id: string | null;
  customer?: Customer;
}

export default function ServiceCases() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [cases, setCases] = useState<ServiceCase[]>([]);
  const [search, setSearch] = useState("");
  const [showCompleted, setShowCompleted] = useState(false);
  const [selectedCase, setSelectedCase] = useState<ServiceCase | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [newStatus, setNewStatus] = useState("");
  const [updatingStatus, setUpdatingStatus] = useState(false);

  // Schedule event dialog
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [scheduleCase, setScheduleCase] = useState<ServiceCase | null>(null);
  const [eventDate, setEventDate] = useState("");
  const [eventStartTime, setEventStartTime] = useState("09:00");
  const [eventEndTime, setEventEndTime] = useState("11:00");
  const [eventNotes, setEventNotes] = useState("");
  const [schedulingEvent, setSchedulingEvent] = useState(false);

  useEffect(() => {
    fetchCases();
  }, []);

  const fetchCases = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("service_cases")
        .select(`
          id, customer_id, status, requested_date, description,
          last_status_changed_at, completed_at, created_at, created_by_user_id,
          customer:customers(id, first_name, last_name, address, city, state, zip, phone, email)
        `)
        .order("created_at", { ascending: false });

      if (error) throw error;
      setCases((data as unknown as ServiceCase[]) || []);
    } catch (err: any) {
      toast.error("Error loading service cases: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const filterCases = (caseList: ServiceCase[]) => {
    if (!search) return caseList;
    const s = search.toLowerCase();
    return caseList.filter((c) => {
      const cust = c.customer;
      if (!cust) return false;
      return (
        `${cust.first_name} ${cust.last_name}`.toLowerCase().includes(s) ||
        (cust.address || "").toLowerCase().includes(s) ||
        (c.description || "").toLowerCase().includes(s)
      );
    });
  };

  const isIdle = (sc: ServiceCase) => {
    if (sc.status === "Complete") return false;
    const days = differenceInDays(new Date(), new Date(sc.last_status_changed_at));
    return days >= 4;
  };

  const idleDays = (sc: ServiceCase) => {
    return differenceInDays(new Date(), new Date(sc.last_status_changed_at));
  };

  const handleOpenDetail = (sc: ServiceCase) => {
    setSelectedCase(sc);
    setNewStatus(sc.status);
    setDetailOpen(true);
  };

  const handleUpdateStatus = async () => {
    if (!selectedCase || newStatus === selectedCase.status) {
      setDetailOpen(false);
      return;
    }
    setUpdatingStatus(true);
    try {
      const updates: Record<string, unknown> = {
        status: newStatus,
        last_status_changed_at: new Date().toISOString(),
      };
      if (newStatus === "Complete") {
        updates.completed_at = new Date().toISOString();
      }
      const { error } = await supabase
        .from("service_cases")
        .update(updates)
        .eq("id", selectedCase.id);
      if (error) throw error;
      toast.success("Status updated");
      setDetailOpen(false);
      fetchCases();
    } catch (err: any) {
      toast.error("Error updating: " + err.message);
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleScheduleEvent = async () => {
    if (!scheduleCase || !eventDate) return;
    setSchedulingEvent(true);
    try {
      const cust = scheduleCase.customer;
      const scheduledStart = new Date(`${eventDate}T${eventStartTime}`).toISOString();
      const scheduledEnd = new Date(`${eventDate}T${eventEndTime}`).toISOString();

      // Find a project for this customer to attach event to
      const { data: projects } = await supabase
        .from("projects")
        .select("id")
        .eq("customer_id", scheduleCase.customer_id)
        .limit(1);

      const projectId = projects?.[0]?.id;
      if (!projectId) {
        toast.error("No project found for this customer to attach the event to.");
        setSchedulingEvent(false);
        return;
      }

      const { error } = await supabase.from("project_events").insert({
        project_id: projectId,
        event_type: "service",
        scheduled_start: scheduledStart,
        scheduled_end: scheduledEnd,
        notes: eventNotes || `Service — ${cust?.first_name} ${cust?.last_name}`,
        created_by_id: user?.id,
      });
      if (error) throw error;
      toast.success("Service event scheduled");
      setScheduleOpen(false);
      setEventDate("");
      setEventStartTime("09:00");
      setEventEndTime("11:00");
      setEventNotes("");
    } catch (err: any) {
      toast.error("Error scheduling: " + err.message);
    } finally {
      setSchedulingEvent(false);
    }
  };

  const openScheduleForCase = (sc: ServiceCase) => {
    setScheduleCase(sc);
    const cust = sc.customer;
    setEventNotes(
      `Service — ${cust?.first_name || ""} ${cust?.last_name || ""}\n${sc.description || ""}`
    );
    setScheduleOpen(true);
  };

  if (loading) {
    return (
      <MainLayout>
        <div className="flex items-center justify-center h-screen">
          <Loader2 className="w-8 h-8 animate-spin text-valoa-teal" />
        </div>
      </MainLayout>
    );
  }

  const filtered = filterCases(cases);

  return (
    <MainLayout>
      <div className="p-4 md:p-8 space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold">Service Cases</h1>
            <p className="text-muted-foreground">
              Manage service requests and maintenance cases
            </p>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <Switch
                id="show-completed"
                checked={showCompleted}
                onCheckedChange={setShowCompleted}
              />
              <Label htmlFor="show-completed" className="text-sm">
                Show Completed
              </Label>
            </div>
          </div>
        </div>

        {/* Search */}
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search by name, address, or description..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>

        {/* Kanban Board */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
          {SERVICE_STATUSES.filter(
            (s) => s !== "Complete" || showCompleted
          ).map((status) => {
            const statusCases = filtered.filter((c) => c.status === status);
            return (
              <Card key={status} className="flex flex-col">
                <CardHeader className="pb-2 pt-3 px-4">
                  <CardTitle className="text-sm font-semibold flex items-center justify-between">
                    <span className="truncate">{status}</span>
                    <Badge variant="secondary" className="ml-1 shrink-0">
                      {statusCases.length}
                    </Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-3 pb-3 flex-1">
                  <div className="space-y-2 max-h-[60vh] overflow-y-auto">
                    {statusCases.length === 0 ? (
                      <p className="text-xs text-muted-foreground text-center py-4">
                        None
                      </p>
                    ) : (
                      statusCases.map((sc) => {
                        const cust = sc.customer;
                        const idle = isIdle(sc);
                        return (
                          <div
                            key={sc.id}
                            className={`p-3 rounded-lg border cursor-pointer transition-colors hover:bg-muted/60 ${
                              idle
                                ? "border-destructive/40 bg-destructive/5"
                                : "border-border bg-background/60"
                            }`}
                            onClick={() => handleOpenDetail(sc)}
                          >
                            <div className="flex items-start justify-between gap-1">
                              <Link
                                to={`/customers/${cust?.id || sc.customer_id}`}
                                className="text-sm font-medium hover:text-primary transition-colors truncate"
                                onClick={(e) => e.stopPropagation()}
                              >
                                {cust
                                  ? `${cust.first_name} ${cust.last_name}`
                                  : "—"}
                              </Link>
                              {idle && (
                                <Badge
                                  variant="destructive"
                                  className="text-[10px] px-1.5 py-0 shrink-0"
                                >
                                  <AlertTriangle className="w-3 h-3 mr-0.5" />
                                  {idleDays(sc)}d
                                </Badge>
                              )}
                            </div>
                            <p className="text-xs text-muted-foreground mt-1">
                              Requested:{" "}
                              {format(new Date(sc.requested_date), "MMM d, yyyy")}
                            </p>
                            {sc.description && (
                              <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                                {sc.description}
                              </p>
                            )}
                            <div className="flex items-center gap-2 mt-2">
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-6 px-2 text-xs"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openScheduleForCase(sc);
                                }}
                              >
                                <Calendar className="w-3 h-3 mr-1" />
                                Schedule
                              </Button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>

      {/* Case Detail / Status Change Dialog */}
      <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Service Case</DialogTitle>
          </DialogHeader>
          {selectedCase && (
            <div className="space-y-4">
              <div>
                <p className="text-sm font-medium">
                  {selectedCase.customer
                    ? `${selectedCase.customer.first_name} ${selectedCase.customer.last_name}`
                    : "Unknown Customer"}
                </p>
                <p className="text-xs text-muted-foreground">
                  {selectedCase.customer?.address}
                  {selectedCase.customer?.city &&
                    `, ${selectedCase.customer.city}`}
                  {selectedCase.customer?.state &&
                    `, ${selectedCase.customer.state}`}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <Label className="text-xs text-muted-foreground">
                    Requested
                  </Label>
                  <p>
                    {format(
                      new Date(selectedCase.requested_date),
                      "MMM d, yyyy"
                    )}
                  </p>
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">
                    Last Status Change
                  </Label>
                  <p>
                    {format(
                      new Date(selectedCase.last_status_changed_at),
                      "MMM d, yyyy"
                    )}
                  </p>
                </div>
              </div>

              <div>
                <Label className="text-xs text-muted-foreground">
                  Description
                </Label>
                <p className="text-sm whitespace-pre-wrap mt-1">
                  {selectedCase.description || "—"}
                </p>
              </div>


              <div>
                <Label>Status</Label>
                <Select value={newStatus} onValueChange={setNewStatus}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SERVICE_STATUSES.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDetailOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleUpdateStatus}
              disabled={updatingStatus}
              className="gradient-valoa text-primary-foreground"
            >
              {updatingStatus ? (
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
              ) : null}
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Schedule Event Dialog */}
      <Dialog open={scheduleOpen} onOpenChange={setScheduleOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Schedule Service Event</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Date</Label>
              <Input
                type="date"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Start Time</Label>
                <Input
                  type="time"
                  value={eventStartTime}
                  onChange={(e) => setEventStartTime(e.target.value)}
                />
              </div>
              <div>
                <Label>End Time</Label>
                <Input
                  type="time"
                  value={eventEndTime}
                  onChange={(e) => setEventEndTime(e.target.value)}
                />
              </div>
            </div>
            <div>
              <Label>Notes</Label>
              <Textarea
                value={eventNotes}
                onChange={(e) => setEventNotes(e.target.value)}
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setScheduleOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleScheduleEvent}
              disabled={schedulingEvent || !eventDate}
              className="gradient-valoa text-primary-foreground"
            >
              {schedulingEvent ? (
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
              ) : (
                <Calendar className="w-4 h-4 mr-2" />
              )}
              Schedule
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </MainLayout>
  );
}
