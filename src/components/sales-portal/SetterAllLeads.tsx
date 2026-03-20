import { useState, useEffect, useMemo, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { BookAppointmentDialog } from "./BookAppointmentDialog";
import { CreateLeadDialog } from "./CreateLeadDialog";
import { ReassignLeadDialog } from "./ReassignLeadDialog";
import {
  Phone, PhoneCall, Calendar as CalendarIcon, TrendingUp, BarChart3,
  Users, Target, Search, ChevronRight, ExternalLink, StickyNote,
  XCircle, Clock, CheckCircle2, ArrowRight, ChevronLeft, UserCog,
  Filter, ArrowUpDown
} from "lucide-react";
import { format, isToday, isSameDay, parseISO, startOfDay, addDays, subDays } from "date-fns";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";

const MS_BOOKINGS_URL = "https://outlook.office.com/book/EnergyProgramConsultation1@valoasolar.com/";

const SETTER_STATUSES = [
  "New Lead",
  "Attempted",
  "Contacted",
  "Appointment Set",
  "Confirmed Appointment",
  "Needs to Reschedule",
  "Follow Up",
  "Still Pitching",
  "Left VM",
  "Not Interested",
  "Bad Number",
  "Bad - Unqualified Lead",
  "Do Not Call",
  "DNC - Didn't Req Info",
] as const;

type SetterStatus = typeof SETTER_STATUSES[number];

type LeadQueue = "lead_queue" | "follow_up" | "attempted";

const QUEUE_LABELS: Record<LeadQueue, string> = {
  lead_queue: "Lead Queue",
  follow_up: "Follow-Up Queue",
  attempted: "Attempted",
};

interface SetterLead {
  id: string;
  first_name: string;
  last_name: string;
  email: string | null;
  phone: string | null;
  address: string;
  city: string | null;
  state: string | null;
  zip: string | null;
  lead_status: string | null;
  lead_queue: string;
  created_at: string | null;
  updated_at: string | null;
  last_contacted_at: string | null;
  lead_source_id: string | null;
  lead_source_name?: string;
  next_call_needed: string | null;
  next_call_notes: string | null;
  utility_company?: string | null;
  setter_id: string | null;
}

interface ActivityEntry {
  id: string;
  content: string;
  activity_type: string;
  created_at: string | null;
  user_id: string | null;
  author_name?: string;
}

interface SetterDashboardProps {
  userId: string;
  userEmail: string;
}

/** Determine target queue based on new status */
function queueForStatus(newStatus: string): LeadQueue {
  if (newStatus === "New Lead") return "lead_queue";
  if (newStatus === "Follow Up") return "follow_up";
  return "attempted";
}

export function SetterAllLeads({ userId, userEmail }: SetterDashboardProps) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [leads, setLeads] = useState<SetterLead[]>([]);
  const [callLogs, setCallLogs] = useState<any[]>([]);
  const [statusActivities, setStatusActivities] = useState<{ id: string; content: string; created_at: string | null }[]>([]);
  const [leadSources, setLeadSources] = useState<{ id: string; name: string }[]>([]);
  const [salesReps, setSalesReps] = useState<{ id: string; name: string; email: string | null }[]>([]);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilters, setStatusFilters] = useState<Set<string>>(new Set(SETTER_STATUSES));
  const [sortByUpdated, setSortByUpdated] = useState<'desc' | 'asc' | null>(null);
  const [statsDate, setStatsDate] = useState<Date>(new Date());
  const [statsCalendarOpen, setStatsCalendarOpen] = useState(false);
  // Side panel
  const [selectedLead, setSelectedLead] = useState<SetterLead | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const [leadActivities, setLeadActivities] = useState<ActivityEntry[]>([]);

  // Book appointment dialog state
  const [bookingLead, setBookingLead] = useState<SetterLead | null>(null);
  const [bookingDialogOpen, setBookingDialogOpen] = useState(false);

  // Follow-up date dialog
  const [followUpDialogOpen, setFollowUpDialogOpen] = useState(false);
  const [followUpDate, setFollowUpDate] = useState<Date | undefined>(undefined);
  const [followUpTime, setFollowUpTime] = useState("");
  const [followUpPendingLead, setFollowUpPendingLead] = useState<SetterLead | null>(null);

  // Add note
  const [noteText, setNoteText] = useState("");
  const [savingNote, setSavingNote] = useState(false);
  const [reassignDialogOpen, setReassignDialogOpen] = useState(false);
  const [reassignLead, setReassignLead] = useState<SetterLead | null>(null);
  const [reassignRepName, setReassignRepName] = useState<string | null>(null);

  const { hasRole } = useAuth();

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [leadsRes, callLogsRes, sourcesRes, repsRes, statusActRes, projectCustRes] = await Promise.all([
        supabase
          .from("customers")
          .select("id, first_name, last_name, email, phone, address, city, state, zip, lead_status, lead_queue, created_at, updated_at, last_contacted_at, lead_source_id, next_call_needed, next_call_notes, setter_id")
          .eq("is_lead", true)
          .order("created_at", { ascending: false }),
        supabase
          .from("call_logs")
          .select("id, customer_id, call_type, script_type, called_at, called_by_id, notes")
          .eq("called_by_id", userId)
          .order("called_at", { ascending: false }),
        supabase.from("lead_sources").select("id, name").eq("is_active", true),
        supabase.from("sales_reps").select("id, name, email").eq("is_active", true),
        supabase
          .from("activities")
          .select("id, content, created_at")
          .eq("user_id", userId)
          .eq("activity_type", "status_change")
          .order("created_at", { ascending: false }),
        supabase
          .from("projects")
          .select("customer_id"),
      ]);

      // Build set of customer IDs that already have projects — exclude from leads
      const projectCustomerIds = new Set(
        (projectCustRes.data || []).map((p: any) => p.customer_id)
      );

      const sources = sourcesRes.data || [];
      setLeadSources(sources);
      setSalesReps(repsRes.data || []);

      const sourceMap = new Map(sources.map(s => [s.id, s.name]));
      const enrichedLeads = (leadsRes.data || [])
        .filter(l => !projectCustomerIds.has(l.id))
        .map(l => ({
          ...l,
          lead_queue: l.lead_queue || "lead_queue",
          lead_source_name: l.lead_source_id ? sourceMap.get(l.lead_source_id) || "Unknown" : undefined,
        }));
      setLeads(enrichedLeads as SetterLead[]);
      setCallLogs(callLogsRes.data || []);
      setStatusActivities(statusActRes.data || []);
    } catch (err) {
      console.error("Error fetching setter data:", err);
      toast({ title: "Error loading data", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [userId, toast]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Filter by search and status filters across all queues
  const filterLeads = useCallback((list: SetterLead[]) => {
    let result = list;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      result = result.filter(l =>
        `${l.first_name} ${l.last_name}`.toLowerCase().includes(q) ||
        l.phone?.includes(q) ||
        l.address?.toLowerCase().includes(q)
      );
    }
    // Apply status filter
    result = result.filter(l => statusFilters.has(l.lead_status || "New Lead"));
    // Apply sort by updated_at if active
    if (sortByUpdated) {
      result = [...result].sort((a, b) => {
        const aDate = a.updated_at || a.created_at || "";
        const bDate = b.updated_at || b.created_at || "";
        return sortByUpdated === 'desc' ? bDate.localeCompare(aDate) : aDate.localeCompare(bDate);
      });
    }
    return result;
  }, [searchQuery, statusFilters, sortByUpdated]);

  // Filter out junk records (note lines imported as customers)
  const isValidLead = useCallback((l: SetterLead) => {
    if (!l.first_name || l.first_name.startsWith('~') || l.first_name.startsWith('-')) return false;
    if (l.first_name.length > 60 || l.first_name.includes('://')) return false;
    if (l.address === 'TBD' && !l.phone && !l.email) return false;
    return true;
  }, []);

  // Two queues (removed Attempted — those leads show in Lead Queue)
  const leadQueueLeads = useMemo(() => filterLeads(leads.filter(l => (l.lead_queue === "lead_queue" || l.lead_queue === "attempted") && isValidLead(l))), [leads, filterLeads, isValidLead]);
  const followUpLeads = useMemo(() => filterLeads(leads.filter(l => l.lead_queue === "follow_up" && isValidLead(l))), [leads, filterLeads, isValidLead]);

  // === Stat card calculations ===
  const stats = useMemo(() => {
    const targetDay = startOfDay(statsDate);

    // Follow-ups scheduled for the selected day
    const followUpsForDay = leads.filter(l => {
      if (l.lead_queue !== "follow_up" || !l.next_call_needed) return false;
      try { return isSameDay(parseISO(l.next_call_needed), targetDay); } catch { return false; }
    }).length;

    // Appointments Set: status_change activities by this user on this day containing "to Appointment Set"
    // Also count appointment_scheduled activities
    const appointmentsSetForDay = statusActivities.filter(a => {
      if (!a.created_at) return false;
      try {
        return isSameDay(parseISO(a.created_at), targetDay) && (a.content || "").includes("to Appointment Set");
      } catch { return false; }
    }).length;

    // Calls Made: all status_change activities by this user on this day (each = a lead touched)
    const callsMadeForDay = statusActivities.filter(a => {
      if (!a.created_at) return false;
      try { return isSameDay(parseISO(a.created_at), targetDay); } catch { return false; }
    }).length;

    return { followUpsToday: followUpsForDay, appointmentsSetToday: appointmentsSetForDay, callsMadeToday: callsMadeForDay };
  }, [leads, statusActivities, statsDate]);

  // Activity helpers
  const fetchLeadActivities = async (customerId: string) => {
    const { data } = await supabase
      .from("activities")
      .select("id, content, activity_type, created_at, user_id")
      .eq("customer_id", customerId)
      .order("created_at", { ascending: false })
      .limit(50);
    if (data && data.length > 0) {
      const userIds = [...new Set(data.map(a => a.user_id).filter(Boolean))] as string[];
      let profileMap: Record<string, string> = {};
      if (userIds.length > 0) {
        const { data: profiles } = await supabase
          .from("profiles")
          .select("id, first_name, last_name, email")
          .in("id", userIds);
        (profiles || []).forEach(p => {
          const name = [p.first_name, p.last_name].filter(Boolean).join(" ");
          profileMap[p.id] = name || p.email;
        });
      }
      setLeadActivities(data.map(a => ({
        ...a,
        author_name: a.user_id ? profileMap[a.user_id] || "Unknown" : "System",
      })));
    } else {
      setLeadActivities([]);
    }
  };

  const openLeadDetail = async (lead: SetterLead) => {
    setSelectedLead(lead);
    setPanelOpen(true);
    await fetchLeadActivities(lead.id);
  };

  // Call Next Lead — pulls from Lead Queue only
  const callNextLead = () => {
    const next = leadQueueLeads[0];
    if (next) {
      openLeadDetail(next);
    } else {
      toast({ title: "No leads in queue", description: "Lead Queue is empty." });
    }
  };

  // Actions
  const handleCall = (lead: SetterLead) => {
    if (lead.phone) {
      window.open(`tel:${lead.phone.replace(/\D/g, "")}`, "_self");
    } else {
      toast({ title: "No phone number", variant: "destructive" });
    }
  };

  const handleLogAttempt = async (lead: SetterLead) => {
    await supabase.from("call_logs").insert({
      customer_id: lead.id,
      call_type: "outbound",
      script_type: "call_attempt",
      called_by_id: userId,
      notes: "Call attempt logged",
    });
    if (lead.lead_status === "New Lead" || lead.lead_status === "Scheduled") {
      await supabase.from("customers").update({
        lead_status: "Attempted",
        lead_queue: "attempted",
        last_contacted_at: new Date().toISOString(),
      }).eq("id", lead.id);
    } else {
      await supabase.from("customers").update({ last_contacted_at: new Date().toISOString() }).eq("id", lead.id);
    }
    await supabase.from("activities").insert({
      customer_id: lead.id,
      user_id: userId,
      activity_type: "call_attempt",
      content: "Call attempt logged",
    });
    toast({ title: "Attempt logged" });
    fetchData();
  };

  const handleBookAppointment = (lead: SetterLead) => {
    setBookingLead(lead);
    setBookingDialogOpen(true);
  };

  const handleChangeStatus = async (lead: SetterLead, newStatus: string) => {
    // If changing to "Follow Up", prompt for follow-up date first
    if (newStatus === "Follow Up") {
      setFollowUpPendingLead(lead);
      setFollowUpDate(undefined);
      setFollowUpTime("");
      setFollowUpDialogOpen(true);
      return;
    }

    await executeStatusChange(lead, newStatus, null);
  };

  const executeStatusChange = async (lead: SetterLead, newStatus: string, followUpDateStr: string | null) => {
    const oldStatus = lead.lead_status;
    const newQueue = queueForStatus(newStatus);
    const updatePayload: any = {
      lead_status: newStatus,
      lead_queue: newQueue,
      last_contacted_at: new Date().toISOString(),
    };
    if (followUpDateStr !== null) {
      updatePayload.next_call_needed = followUpDateStr;
    }
    const { error } = await supabase.from("customers").update(updatePayload).eq("id", lead.id);
    if (error) {
      toast({ title: "Failed to update status", description: error.message, variant: "destructive" });
      return;
    }
    const activityContent = followUpDateStr
      ? `Status changed from ${oldStatus || "none"} to ${newStatus} — Follow-up: ${followUpDateStr}`
      : `Status changed from ${oldStatus || "none"} to ${newStatus}`;
    await supabase.from("activities").insert({
      customer_id: lead.id,
      user_id: userId,
      activity_type: "status_change",
      content: activityContent,
    });
    toast({ title: `Status updated to ${newStatus}` });
    fetchData();
    if (selectedLead?.id === lead.id) {
      setSelectedLead({ ...lead, lead_status: newStatus, lead_queue: newQueue, next_call_needed: followUpDateStr || lead.next_call_needed });
      await fetchLeadActivities(lead.id);
    }
  };

  const handleFollowUpConfirm = async () => {
    if (!followUpPendingLead) return;
    let dateStr: string | null = null;
    if (followUpDate) {
      if (followUpTime) {
        const [h, m] = followUpTime.split(":").map(Number);
        const dt = new Date(followUpDate);
        dt.setHours(h, m, 0, 0);
        dateStr = dt.toISOString();
      } else {
        dateStr = format(followUpDate, "yyyy-MM-dd");
      }
    }
    setFollowUpDialogOpen(false);
    await executeStatusChange(followUpPendingLead, "Follow Up", dateStr);
    setFollowUpPendingLead(null);
  };

  /** Move lead to a specific queue without changing status */
  const handleMoveQueue = async (lead: SetterLead, targetQueue: LeadQueue) => {
    if (lead.lead_queue === targetQueue) return;
    const { error } = await supabase.from("customers").update({
      lead_queue: targetQueue,
    }).eq("id", lead.id);
    if (error) {
      toast({ title: "Failed to move lead", description: error.message, variant: "destructive" });
      return;
    }
    await supabase.from("activities").insert({
      customer_id: lead.id,
      user_id: userId,
      activity_type: "queue_move",
      content: `Moved from ${QUEUE_LABELS[lead.lead_queue as LeadQueue] || lead.lead_queue} to ${QUEUE_LABELS[targetQueue]}`,
    });
    toast({ title: `Moved to ${QUEUE_LABELS[targetQueue]}` });
    fetchData();
    if (selectedLead?.id === lead.id) {
      setSelectedLead({ ...lead, lead_queue: targetQueue });
    }
  };


  const handleAddNote = async () => {
    if (!selectedLead || !noteText.trim()) return;
    setSavingNote(true);
    await supabase.from("activities").insert({
      customer_id: selectedLead.id,
      user_id: userId,
      activity_type: "note",
      content: noteText.trim(),
    });
    toast({ title: "Note added" });
    setNoteText("");
    await fetchLeadActivities(selectedLead.id);
    setSavingNote(false);
  };

  const handleMarkDQ = async (lead: SetterLead) => {
    await handleChangeStatus(lead, "Not Interested");
  };

  const getStatusColor = (status: string | null) => {
    switch (status) {
      case "New Lead": return "bg-blue-500/20 text-blue-400 border-blue-500/30";
      case "Attempted": return "bg-amber-500/20 text-amber-400 border-amber-500/30";
      case "Contacted": return "bg-emerald-500/20 text-emerald-400 border-emerald-500/30";
      case "Appointment Set": return "bg-green-500/20 text-green-400 border-green-500/30";
      case "Follow Up": return "bg-purple-500/20 text-purple-400 border-purple-500/30";
      case "Not Interested": return "bg-red-500/20 text-red-400 border-red-500/30";
      case "Bad Number": return "bg-red-500/20 text-red-400 border-red-500/30";
      case "Do Not Call": return "bg-destructive/20 text-destructive border-destructive/30";
      default: return "bg-muted text-muted-foreground border-border";
    }
  };

  // Unified table renderer with optional follow-up date column
  const renderLeadTable = (queueLeads: SetterLead[], showFollowUpDate = false) => (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow className="h-9">
            <TableHead className="py-1">Lead Name</TableHead>
            <TableHead className="hidden md:table-cell py-1">Source</TableHead>
            <TableHead className="py-1">Status</TableHead>
            <TableHead className="hidden md:table-cell py-1">Last Contact</TableHead>
            <TableHead className="hidden md:table-cell py-1">Last Updated</TableHead>
            {showFollowUpDate && <TableHead className="hidden md:table-cell py-1">Follow-Up Date</TableHead>}
            <TableHead className="text-right py-1">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {queueLeads.length === 0 ? (
            <TableRow>
              <TableCell colSpan={showFollowUpDate ? 7 : 6} className="text-center text-muted-foreground py-8">
                No leads
              </TableCell>
            </TableRow>
          ) : (
            queueLeads.map(lead => (
              <TableRow key={lead.id} className="cursor-pointer hover:bg-muted/50 h-10" onClick={() => openLeadDetail(lead)}>
                <TableCell className="font-medium py-1.5">{lead.first_name} {lead.last_name}</TableCell>
                <TableCell className="hidden md:table-cell text-sm py-1.5">{lead.lead_source_name || "—"}</TableCell>
                <TableCell className="py-1.5">
                  <Badge variant="outline" className={cn("text-xs", getStatusColor(lead.lead_status))}>
                    {lead.lead_status || "New Lead"}
                  </Badge>
                </TableCell>
                <TableCell className="hidden md:table-cell text-sm text-muted-foreground py-1.5">
                  {lead.last_contacted_at ? format(parseISO(lead.last_contacted_at), "MMM d, h:mm a") : "—"}
                </TableCell>
                <TableCell className="hidden md:table-cell text-sm text-muted-foreground py-1.5">
                  {lead.updated_at ? format(parseISO(lead.updated_at), "MMM d, h:mm a") : "—"}
                </TableCell>
                {showFollowUpDate && (
                  <TableCell className="hidden md:table-cell text-sm py-1.5">
                    {lead.next_call_needed ? (
                      <Badge variant="outline" className={cn("text-xs",
                        (() => { try { return isToday(parseISO(lead.next_call_needed)); } catch { return false; } })()
                          ? "bg-orange-500/20 text-orange-400 border-orange-500/30"
                          : "bg-muted text-muted-foreground border-border"
                      )}>
                        {(() => {
                          try {
                            const d = parseISO(lead.next_call_needed);
                            // If it has time info (ISO string with T), show date + time
                            return lead.next_call_needed.includes("T")
                              ? format(d, "MMM d, yyyy h:mm a")
                              : format(d, "MMM d, yyyy");
                          } catch { return lead.next_call_needed; }
                        })()}
                      </Badge>
                    ) : "—"}
                  </TableCell>
                )}
                <TableCell className="text-right py-1.5" onClick={e => e.stopPropagation()}>
                  <div className="flex items-center justify-end gap-1">
                    <Button variant="ghost" size="icon" className="h-7 w-7" title="Call" onClick={() => handleCall(lead)}>
                      <Phone className="w-3.5 h-3.5" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7" title="Log Attempt" onClick={() => handleLogAttempt(lead)}>
                      <PhoneCall className="w-3.5 h-3.5" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7" title="Book Appointment" onClick={() => handleBookAppointment(lead)}>
                      <CalendarIcon className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );

  if (loading) {
    return (
      <div className="p-4 md:p-6 space-y-6">
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-64 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-[calc(100vh-80px)] p-4 md:p-6 space-y-4 overflow-y-auto">
      {/* Stat Cards with Date Navigation */}
      <div className="space-y-2">
        <div className="flex items-center justify-center gap-2">
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setStatsDate(d => subDays(d, 1))}>
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <Popover open={statsCalendarOpen} onOpenChange={setStatsCalendarOpen}>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm" className="text-xs h-7 gap-1.5">
                <CalendarIcon className="w-3.5 h-3.5" />
                {isToday(statsDate) ? "Today" : format(statsDate, "MMM d, yyyy")}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="center">
              <Calendar
                mode="single"
                selected={statsDate}
                onSelect={(d) => { if (d) { setStatsDate(d); setStatsCalendarOpen(false); } }}
                initialFocus
                className="p-3 pointer-events-auto"
              />
            </PopoverContent>
          </Popover>
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setStatsDate(d => addDays(d, 1))}>
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
        <div className="grid grid-cols-3 gap-4">
          <Card className="bg-card border-border">
            <CardContent className="pt-4 pb-3 px-4">
              <div className="flex items-center gap-2 text-muted-foreground text-xs mb-1">
                <Clock className="w-3.5 h-3.5" /> Follow-Ups
              </div>
              <p className="text-2xl font-bold text-foreground">{stats.followUpsToday}</p>
            </CardContent>
          </Card>
          <Card className="bg-card border-border">
            <CardContent className="pt-4 pb-3 px-4">
              <div className="flex items-center gap-2 text-muted-foreground text-xs mb-1">
                <CalendarIcon className="w-3.5 h-3.5" /> Appointments Set
              </div>
              <p className="text-2xl font-bold text-foreground">{stats.appointmentsSetToday}</p>
            </CardContent>
          </Card>
          <Card className="bg-card border-border">
            <CardContent className="pt-4 pb-3 px-4">
              <div className="flex items-center gap-2 text-muted-foreground text-xs mb-1">
                <PhoneCall className="w-3.5 h-3.5" /> Calls Made
              </div>
              <p className="text-2xl font-bold text-foreground">{stats.callsMadeToday}</p>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Top Action Row */}
      <div className="flex flex-wrap gap-3 items-center flex-shrink-0">
        <Button
          size="lg"
          className="gradient-valoa text-primary-foreground font-semibold text-base gap-2"
          onClick={callNextLead}
        >
          <ArrowRight className="w-5 h-5" /> Call Next Lead
        </Button>
        <CreateLeadDialog userId={userId} leadSources={leadSources} onLeadCreated={fetchData} />
      </div>

      {/* Search + Filters */}
      <div className="flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search leads..."
            className="pl-9 h-9"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
          />
        </div>
        {/* Status Filter */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className="h-9 gap-1.5">
              <Filter className="w-3.5 h-3.5" />
              Statuses
              {statusFilters.size < SETTER_STATUSES.length && (
                <Badge variant="secondary" className="ml-1 text-[10px] px-1.5 py-0">{statusFilters.size}</Badge>
              )}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56 p-3 space-y-2 max-h-[400px] overflow-y-auto">
            <div className="flex justify-between items-center mb-2">
              <span className="text-xs font-semibold text-muted-foreground">Filter by Status</span>
              <Button
                variant="ghost"
                size="sm"
                className="h-6 text-xs px-2"
                onClick={() => {
                  if (statusFilters.size === SETTER_STATUSES.length) {
                    setStatusFilters(new Set());
                  } else {
                    setStatusFilters(new Set(SETTER_STATUSES));
                  }
                }}
              >
                {statusFilters.size === SETTER_STATUSES.length ? "Clear All" : "Select All"}
              </Button>
            </div>
            {SETTER_STATUSES.map(s => (
              <div key={s} className="flex items-center gap-2">
                <Checkbox
                  id={`status-${s}`}
                  checked={statusFilters.has(s)}
                  onCheckedChange={(checked) => {
                    setStatusFilters(prev => {
                      const next = new Set(prev);
                      if (checked) next.add(s);
                      else next.delete(s);
                      return next;
                    });
                  }}
                />
                <label htmlFor={`status-${s}`} className="text-sm cursor-pointer flex-1">
                  {s}
                </label>
              </div>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        {/* Sort by Updated */}
        <Button
          variant={sortByUpdated ? "default" : "outline"}
          size="sm"
          className="h-9 gap-1.5"
          onClick={() => {
            setSortByUpdated(prev => prev === null ? 'desc' : prev === 'desc' ? 'asc' : null);
          }}
        >
          <ArrowUpDown className="w-3.5 h-3.5" />
          {sortByUpdated === 'desc' ? "Newest Updated" : sortByUpdated === 'asc' ? "Oldest Updated" : "Sort by Updated"}
        </Button>
      </div>

      {/* 1. Follow-Up Queue */}
      <Card className="bg-card border-border h-[380px] flex flex-col">
        <CardHeader className="pb-3 flex-shrink-0">
          <CardTitle className="text-base flex items-center gap-2">
            Follow-Up Queue
            <Badge variant="secondary">{followUpLeads.length}</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0 overflow-auto flex-1">
          {renderLeadTable(followUpLeads, true)}
        </CardContent>
      </Card>

      {/* 2. Lead Queue (expanded height) */}
      <Card className="bg-card border-border h-[600px] flex flex-col">
        <CardHeader className="pb-3 flex-shrink-0">
          <CardTitle className="text-base flex items-center gap-2">
            Lead Queue
            <Badge variant="secondary">{leadQueueLeads.length}</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0 overflow-auto flex-1">
          {renderLeadTable(leadQueueLeads)}
        </CardContent>
      </Card>

      {/* Follow-Up Date & Time Dialog */}
      <Dialog open={followUpDialogOpen} onOpenChange={setFollowUpDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Set Follow-Up Date & Time</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <p className="text-sm text-muted-foreground">
              When should this lead be followed up?
            </p>
            <div className="space-y-2">
              <Label className="text-sm font-medium">Date</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      "w-full justify-start text-left font-normal",
                      !followUpDate && "text-muted-foreground"
                    )}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {followUpDate ? format(followUpDate, "PPP") : "Pick a date"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={followUpDate}
                    onSelect={setFollowUpDate}
                    initialFocus
                    className={cn("p-3 pointer-events-auto")}
                  />
                </PopoverContent>
              </Popover>
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-medium">Time <span className="text-muted-foreground text-xs">(optional)</span></Label>
              <Input
                type="time"
                value={followUpTime}
                onChange={e => setFollowUpTime(e.target.value)}
                placeholder="Select time"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setFollowUpDialogOpen(false); setFollowUpPendingLead(null); }}>
              Cancel
            </Button>
            <Button onClick={handleFollowUpConfirm}>
              Confirm
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Book Appointment Dialog */}
      <BookAppointmentDialog
        open={bookingDialogOpen}
        onOpenChange={(v) => { setBookingDialogOpen(v); if (!v) setBookingLead(null); }}
        lead={bookingLead}
        userId={userId}
        onSuccess={fetchData}
      />

      {/* Lead Detail Side Panel */}
      <Sheet open={panelOpen} onOpenChange={setPanelOpen}>
        <SheetContent className="w-full sm:max-w-lg overflow-y-auto">
          {selectedLead && (
            <div className="space-y-6">
              <SheetHeader>
                <SheetTitle>{selectedLead.first_name} {selectedLead.last_name}</SheetTitle>
              </SheetHeader>

              {/* Lead Info */}
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Lead Information</h3>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-muted-foreground text-xs">Phone</p>
                    <p className="font-medium">{selectedLead.phone || "—"}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground text-xs">Email</p>
                    <p className="font-medium">{selectedLead.email || "—"}</p>
                  </div>
                  <div className="col-span-2">
                    <p className="text-muted-foreground text-xs">Address</p>
                    <p className="font-medium">{selectedLead.address}{selectedLead.city ? `, ${selectedLead.city}` : ""}{selectedLead.state ? `, ${selectedLead.state}` : ""} {selectedLead.zip || ""}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground text-xs">Lead Source</p>
                    <p className="font-medium">{selectedLead.lead_source_name || "—"}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground text-xs">Status</p>
                    <Select
                      value={selectedLead.lead_status || "New Lead"}
                      onValueChange={(val) => handleChangeStatus(selectedLead, val)}
                    >
                      <SelectTrigger className="h-8 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {SETTER_STATUSES.map(s => (
                          <SelectItem key={s} value={s}>{s}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <p className="text-muted-foreground text-xs">Queue</p>
                    <Select
                      value={selectedLead.lead_queue || "lead_queue"}
                      onValueChange={(val) => handleMoveQueue(selectedLead, val as LeadQueue)}
                    >
                      <SelectTrigger className="h-8 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="lead_queue">Lead Queue</SelectItem>
                        <SelectItem value="follow_up">Follow-Up Queue</SelectItem>
                        <SelectItem value="attempted">Attempted</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <p className="text-muted-foreground text-xs">Follow-Up Date</p>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button variant="outline" size="sm" className={cn("h-8 text-xs w-full justify-start font-normal", !selectedLead.next_call_needed && "text-muted-foreground")}>
                          <CalendarIcon className="w-3.5 h-3.5 mr-1.5" />
                          {selectedLead.next_call_needed ? format(parseISO(selectedLead.next_call_needed), "MMM d, yyyy") : "Set date"}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start">
                        <Calendar
                          mode="single"
                          selected={selectedLead.next_call_needed ? parseISO(selectedLead.next_call_needed) : undefined}
                          onSelect={async (d) => {
                            if (!d) return;
                            const dateStr = format(d, "yyyy-MM-dd");
                            await supabase.from("customers").update({ next_call_needed: dateStr }).eq("id", selectedLead.id);
                            setSelectedLead({ ...selectedLead, next_call_needed: dateStr });
                            toast({ title: "Follow-up date updated" });
                            fetchData();
                          }}
                          initialFocus
                          className="p-3 pointer-events-auto"
                        />
                      </PopoverContent>
                    </Popover>
                  </div>
                </div>
              </div>

              {/* Quick Actions */}
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={() => handleCall(selectedLead)}>
                  <Phone className="w-4 h-4 mr-1" /> Call
                </Button>
                <Button size="sm" variant="outline" onClick={() => handleLogAttempt(selectedLead)}>
                  <PhoneCall className="w-4 h-4 mr-1" /> Log Attempt
                </Button>
                <Button size="sm" variant="outline" onClick={() => handleBookAppointment(selectedLead)}>
                  <CalendarIcon className="w-4 h-4 mr-1" /> Book Appointment
                </Button>
                {(hasRole('sales_rep_manager') || hasRole('admin')) && (
                  <Button size="sm" variant="outline" onClick={() => {
                    setReassignLead(selectedLead);
                    // Look up current rep from appointments
                    supabase.from("appointments").select("assigned_rep").eq("customer_id", selectedLead.id).order("scheduled_at", { ascending: false }).limit(1).then(({ data }) => {
                      setReassignRepName(data?.[0]?.assigned_rep || null);
                    });
                    setReassignDialogOpen(true);
                  }}>
                    <UserCog className="w-4 h-4 mr-1" /> Reassign
                  </Button>
                )}
              </div>

              <Separator />

              {/* Add Note */}
              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Add Note</h3>
                <Textarea
                  placeholder="Type a note..."
                  value={noteText}
                  onChange={e => setNoteText(e.target.value)}
                  rows={2}
                />
                <Button size="sm" disabled={!noteText.trim() || savingNote} onClick={handleAddNote}>
                  {savingNote ? "Saving..." : "Add Note"}
                </Button>
              </div>

              <Separator />

              {/* Activity Timeline */}
              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">Activity Timeline</h3>
                <ScrollArea className="h-[300px]">
                  {leadActivities.length === 0 ? (
                    <p className="text-sm text-muted-foreground py-4">No activity yet</p>
                  ) : (
                    <div className="space-y-3">
                      {leadActivities.map(act => (
                        <div key={act.id} className="flex gap-3 text-sm">
                          <div className="text-muted-foreground text-xs whitespace-nowrap pt-0.5">
                            {act.created_at ? format(parseISO(act.created_at), "h:mm a") : "—"}
                          </div>
                          <div>
                            <p className="text-xs font-medium text-primary">{act.author_name || "System"}</p>
                            <p className="text-foreground">{act.content}</p>
                            {act.created_at && (
                              <p className="text-[10px] text-muted-foreground">
                                {format(parseISO(act.created_at), "MMM d, yyyy")}
                              </p>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </ScrollArea>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>

      {/* Reassign Lead Dialog */}
      {reassignLead && (
        <ReassignLeadDialog
          open={reassignDialogOpen}
          onOpenChange={(v) => { setReassignDialogOpen(v); if (!v) setReassignLead(null); }}
          customerId={reassignLead.id}
          customerName={`${reassignLead.first_name} ${reassignLead.last_name}`}
          currentRepName={reassignRepName}
          onReassigned={() => { fetchData(); setReassignLead(null); }}
        />
      )}
    </div>
  );
}
