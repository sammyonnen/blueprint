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
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Phone, PhoneCall, Calendar as CalendarIcon, TrendingUp, BarChart3,
  Users, Target, Search, ChevronRight, ExternalLink, StickyNote,
  XCircle, Clock, CheckCircle2, ArrowRight
} from "lucide-react";
import { format, isToday, parseISO, startOfDay } from "date-fns";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";

// Microsoft Bookings URL — replace with actual URL
const MS_BOOKINGS_URL = "https://outlook.office.com/book/EnergyProgramConsultation1@valoasolar.com/";

const SETTER_STATUSES = [
  "New Lead",
  "Attempted",
  "Contacted",
  "Appointment Set",
  "Confirmed Appointment",
  "Needs to Reschedule",
  "Follow Up Later",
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
  created_at: string | null;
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
}

interface SetterDashboardProps {
  userId: string;
  userEmail: string;
}

export function SetterAllLeads({ userId, userEmail }: SetterDashboardProps) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [leads, setLeads] = useState<SetterLead[]>([]);
  const [callLogs, setCallLogs] = useState<any[]>([]);
  const [activities, setActivities] = useState<ActivityEntry[]>([]);
  const [leadSources, setLeadSources] = useState<{ id: string; name: string }[]>([]);
  const [salesReps, setSalesReps] = useState<{ id: string; name: string; email: string | null }[]>([]);

  // Filters
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [sourceFilter, setSourceFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");

  // Side panel
  const [selectedLead, setSelectedLead] = useState<SetterLead | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const [leadActivities, setLeadActivities] = useState<ActivityEntry[]>([]);

  // Book appointment dialog state
  const [bookingLead, setBookingLead] = useState<SetterLead | null>(null);
  const [apptDate, setApptDate] = useState<Date | undefined>(undefined);
  const [apptRep, setApptRep] = useState("");
  const [apptNotes, setApptNotes] = useState("");
  const [savingAppt, setSavingAppt] = useState(false);

  // Add note
  const [noteText, setNoteText] = useState("");
  const [savingNote, setSavingNote] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [leadsRes, callLogsRes, sourcesRes, repsRes] = await Promise.all([
        supabase
          .from("customers")
          .select("id, first_name, last_name, email, phone, address, city, state, zip, lead_status, created_at, last_contacted_at, lead_source_id, next_call_needed, next_call_notes, setter_id")
          .eq("is_lead", true)
          .order("created_at", { ascending: false }),
        supabase
          .from("call_logs")
          .select("id, customer_id, call_type, script_type, called_at, called_by_id, notes")
          .eq("called_by_id", userId)
          .order("called_at", { ascending: false }),
        supabase.from("lead_sources").select("id, name").eq("is_active", true),
        supabase.from("sales_reps").select("id, name, email").eq("is_active", true),
      ]);

      const sources = sourcesRes.data || [];
      setLeadSources(sources);
      setSalesReps(repsRes.data || []);

      // Enrich leads with source name
      const sourceMap = new Map(sources.map(s => [s.id, s.name]));
      const enrichedLeads = (leadsRes.data || []).map(l => ({
        ...l,
        lead_source_name: l.lead_source_id ? sourceMap.get(l.lead_source_id) || "Unknown" : undefined,
      }));
      setLeads(enrichedLeads as SetterLead[]);
      setCallLogs(callLogsRes.data || []);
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

  // Performance stats
  const stats = useMemo(() => {
    const todayLogs = callLogs.filter(l => l.called_at && isToday(parseISO(l.called_at)));
    const todayLeads = leads.filter(l => l.setter_id === userId && l.created_at && isToday(parseISO(l.created_at)));
    const todayAppointments = leads.filter(
      l => l.lead_status === "Appointment Set" && l.last_contacted_at && isToday(parseISO(l.last_contacted_at))
    );
    const contactedToday = todayLogs.filter(l => l.script_type !== "call_attempt");
    const contactRate = todayLogs.length > 0 ? (contactedToday.length / todayLogs.length) * 100 : 0;
    const setRate = contactedToday.length > 0 ? (todayAppointments.length / contactedToday.length) * 100 : 0;

    return {
      leadsAssigned: todayLeads.length,
      callsLogged: todayLogs.length,
      appointmentsSet: todayAppointments.length,
      contactRate: Math.round(contactRate),
      setRate: Math.round(setRate),
    };
  }, [leads, callLogs, userId]);

  // Filtered leads — setters see ALL leads
  const filteredLeads = useMemo(() => {
    let result = leads;
    if (statusFilter !== "all") {
      result = result.filter(l => l.lead_status === statusFilter);
    }
    if (sourceFilter !== "all") {
      result = result.filter(l => l.lead_source_id === sourceFilter);
    }
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      result = result.filter(l =>
        `${l.first_name} ${l.last_name}`.toLowerCase().includes(q) ||
        l.phone?.includes(q) ||
        l.address?.toLowerCase().includes(q)
      );
    }
    return result;
  }, [leads, statusFilter, sourceFilter, searchQuery]);

  // Follow-up queue — all leads needing follow-up
  const followUpLeads = useMemo(() => {
    return leads
      .filter(l => l.lead_status === "Attempted" || l.lead_status === "Follow Up Later" || l.lead_status === "Follow Up" || l.lead_status === "Left VM");
  }, [leads]);

  // Open lead detail
  const openLeadDetail = async (lead: SetterLead) => {
    setSelectedLead(lead);
    setPanelOpen(true);
    // Fetch activities for this lead
    const { data } = await supabase
      .from("activities")
      .select("id, content, activity_type, created_at")
      .eq("customer_id", lead.id)
      .order("created_at", { ascending: false })
      .limit(50);
    setLeadActivities(data || []);
  };

  // Call Next Lead
  const callNextLead = () => {
    const next = filteredLeads.find(l => l.lead_status === "New Lead" || l.lead_status === "Attempted");
    if (next) {
      openLeadDetail(next);
    } else {
      toast({ title: "No leads in queue", description: "All leads have been contacted." });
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
    // Update status if New Lead
    if (lead.lead_status === "New Lead" || lead.lead_status === "Scheduled") {
      await supabase.from("customers").update({ lead_status: "Attempted", last_contacted_at: new Date().toISOString() }).eq("id", lead.id);
    } else {
      await supabase.from("customers").update({ last_contacted_at: new Date().toISOString() }).eq("id", lead.id);
    }
    // Log activity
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
    // Open MS Bookings in new tab
    window.open(MS_BOOKINGS_URL, "_blank");
    // Show confirmation form
    setBookingLead(lead);
    setApptDate(undefined);
    setApptRep("");
    setApptNotes("");
  };

  const saveAppointment = async () => {
    if (!bookingLead || !apptDate || !apptRep) {
      toast({ title: "Please fill all required fields", variant: "destructive" });
      return;
    }
    setSavingAppt(true);
    try {
      // Create appointment record
      await supabase.from("appointments").insert({
        customer_id: bookingLead.id,
        scheduled_at: apptDate.toISOString(),
        assigned_rep: apptRep,
        status: "scheduled",
        type: "consultation",
        notes: apptNotes,
      });
      // Update lead status
      await supabase.from("customers").update({
        lead_status: "Appointment Set",
        last_contacted_at: new Date().toISOString(),
      }).eq("id", bookingLead.id);
      // Log activity
      await supabase.from("activities").insert({
        customer_id: bookingLead.id,
        user_id: userId,
        activity_type: "appointment_scheduled",
        content: `Appointment scheduled with ${apptRep} for ${format(apptDate, "MMM d, yyyy")}`,
      });
      toast({ title: "Appointment saved!" });
      setBookingLead(null);
      fetchData();
    } catch (err) {
      toast({ title: "Error saving appointment", variant: "destructive" });
    } finally {
      setSavingAppt(false);
    }
  };

  const handleChangeStatus = async (lead: SetterLead, newStatus: string) => {
    const oldStatus = lead.lead_status;
    await supabase.from("customers").update({
      lead_status: newStatus,
      last_contacted_at: new Date().toISOString(),
    }).eq("id", lead.id);
    await supabase.from("activities").insert({
      customer_id: lead.id,
      user_id: userId,
      activity_type: "status_change",
      content: `Status changed from ${oldStatus || "none"} to ${newStatus}`,
    });
    toast({ title: `Status updated to ${newStatus}` });
    fetchData();
    if (selectedLead?.id === lead.id) {
      setSelectedLead({ ...lead, lead_status: newStatus });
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
    // Refresh activities
    const { data } = await supabase
      .from("activities")
      .select("id, content, activity_type, created_at")
      .eq("customer_id", selectedLead.id)
      .order("created_at", { ascending: false })
      .limit(50);
    setLeadActivities(data || []);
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
      case "Follow Up Later": return "bg-purple-500/20 text-purple-400 border-purple-500/30";
      case "Not Interested": return "bg-red-500/20 text-red-400 border-red-500/30";
      case "Bad Number": return "bg-red-500/20 text-red-400 border-red-500/30";
      case "Do Not Call": return "bg-destructive/20 text-destructive border-destructive/30";
      default: return "bg-muted text-muted-foreground border-border";
    }
  };

  if (loading) {
    return (
      <div className="p-4 md:p-6 space-y-6">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-96 rounded-xl" />
      </div>
    );
  }

  return (
    <div className="flex flex-col h-[calc(100vh-80px)] p-4 md:p-6 space-y-4 overflow-hidden">
      {/* Call Next Lead Button */}
      <Button
        size="lg"
        className="w-full md:w-auto gradient-valoa text-primary-foreground font-semibold text-base gap-2 flex-shrink-0"
        onClick={callNextLead}
      >
        <ArrowRight className="w-5 h-5" /> Call Next Lead
      </Button>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 items-center">
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[160px] h-9">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            {SETTER_STATUSES.map(s => (
              <SelectItem key={s} value={s}>{s}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={sourceFilter} onValueChange={setSourceFilter}>
          <SelectTrigger className="w-[160px] h-9">
            <SelectValue placeholder="Lead Source" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Sources</SelectItem>
            {leadSources.map(s => (
              <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search leads..."
            className="pl-9 h-9"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {/* Follow-Up Queue (above Lead Queue) */}
      {followUpLeads.length > 0 && (
        <Card className="bg-card border-border flex-shrink-0 max-h-[300px] flex flex-col">
          <CardHeader className="pb-3 flex-shrink-0">
            <CardTitle className="text-base">
              Follow-Up Queue
              <Badge variant="secondary" className="ml-2">{followUpLeads.length}</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0 overflow-auto flex-1">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Lead Name</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Last Contact</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {followUpLeads.map(lead => (
                  <TableRow key={lead.id} className="cursor-pointer hover:bg-muted/50" onClick={() => openLeadDetail(lead)}>
                    <TableCell className="font-medium">{lead.first_name} {lead.last_name}</TableCell>
                    <TableCell className="text-sm">{lead.phone || "—"}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className={cn("text-xs", getStatusColor(lead.lead_status))}>
                        {lead.lead_status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {lead.last_contacted_at ? format(parseISO(lead.last_contacted_at), "MMM d, h:mm a") : "—"}
                    </TableCell>
                    <TableCell className="text-right" onClick={e => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-1">
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleCall(lead)}>
                          <Phone className="w-4 h-4" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleLogAttempt(lead)}>
                          <PhoneCall className="w-4 h-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Lead Queue — fixed height with scroll */}
      <Card className="bg-card border-border flex-1 min-h-0 flex flex-col">
        <CardHeader className="pb-3 flex-shrink-0">
          <CardTitle className="text-base">
            Lead Queue
            <Badge variant="secondary" className="ml-2">{filteredLeads.length}</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0 overflow-auto flex-1">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Lead Name</TableHead>
                  <TableHead className="hidden md:table-cell">Phone</TableHead>
                  <TableHead className="hidden lg:table-cell">Address</TableHead>
                  <TableHead className="hidden md:table-cell">Source</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="hidden md:table-cell">Last Attempt</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredLeads.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                      No leads found
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredLeads.map(lead => (
                    <TableRow
                      key={lead.id}
                      className="cursor-pointer hover:bg-muted/50"
                      onClick={() => openLeadDetail(lead)}
                    >
                      <TableCell className="font-medium">
                        {lead.first_name} {lead.last_name}
                      </TableCell>
                      <TableCell className="hidden md:table-cell text-sm">
                        {lead.phone || "—"}
                      </TableCell>
                      <TableCell className="hidden lg:table-cell text-sm text-muted-foreground max-w-[200px] truncate">
                        {lead.address}
                      </TableCell>
                      <TableCell className="hidden md:table-cell text-sm">
                        {lead.lead_source_name || "—"}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={cn("text-xs", getStatusColor(lead.lead_status))}>
                          {lead.lead_status || "New Lead"}
                        </Badge>
                      </TableCell>
                      <TableCell className="hidden md:table-cell text-sm text-muted-foreground">
                        {lead.last_contacted_at
                          ? format(parseISO(lead.last_contacted_at), "MMM d, h:mm a")
                          : "—"}
                      </TableCell>
                      <TableCell className="text-right" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1">
                          <Button variant="ghost" size="icon" className="h-8 w-8" title="Call" onClick={() => handleCall(lead)}>
                            <Phone className="w-4 h-4" />
                          </Button>
                          <Button variant="ghost" size="icon" className="h-8 w-8" title="Log Attempt" onClick={() => handleLogAttempt(lead)}>
                            <PhoneCall className="w-4 h-4" />
                          </Button>
                          <Button variant="ghost" size="icon" className="h-8 w-8" title="Book Appointment" onClick={() => handleBookAppointment(lead)}>
                            <CalendarIcon className="w-4 h-4" />
                          </Button>
                          <Button variant="ghost" size="icon" className="h-8 w-8" title="Mark DQ" onClick={() => handleMarkDQ(lead)}>
                            <XCircle className="w-4 h-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* SECTION 5 — Follow-Up Queue */}
      {followUpLeads.length > 0 && (
        <Card className="bg-card border-border">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">
              Follow-Up Queue
              <Badge variant="secondary" className="ml-2">{followUpLeads.length}</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Lead Name</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Last Contact</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {followUpLeads.map(lead => (
                  <TableRow key={lead.id} className="cursor-pointer hover:bg-muted/50" onClick={() => openLeadDetail(lead)}>
                    <TableCell className="font-medium">{lead.first_name} {lead.last_name}</TableCell>
                    <TableCell className="text-sm">{lead.phone || "—"}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className={cn("text-xs", getStatusColor(lead.lead_status))}>
                        {lead.lead_status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {lead.last_contacted_at ? format(parseISO(lead.last_contacted_at), "MMM d, h:mm a") : "—"}
                    </TableCell>
                    <TableCell className="text-right" onClick={e => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-1">
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleCall(lead)}>
                          <Phone className="w-4 h-4" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleLogAttempt(lead)}>
                          <PhoneCall className="w-4 h-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* SECTION 6 — Appointment Confirmation (inline form when booking) */}
      {bookingLead && (
        <Card className="bg-card border-border border-2 border-primary/30">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-primary" />
              Log Appointment — {bookingLead.first_name} {bookingLead.last_name}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <Label className="text-sm">Appointment Date *</Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" className="w-full justify-start text-left mt-1">
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {apptDate ? format(apptDate, "MMM d, yyyy") : "Select date"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0">
                    <Calendar mode="single" selected={apptDate} onSelect={setApptDate} />
                  </PopoverContent>
                </Popover>
              </div>
              <div>
                <Label className="text-sm">Sales Rep Assigned *</Label>
                <Select value={apptRep} onValueChange={setApptRep}>
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="Select rep" />
                  </SelectTrigger>
                  <SelectContent>
                    {salesReps.map(r => (
                      <SelectItem key={r.id} value={r.name}>{r.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-sm">Notes</Label>
                <Input className="mt-1" value={apptNotes} onChange={e => setApptNotes(e.target.value)} placeholder="Optional notes" />
              </div>
            </div>
            <div className="flex gap-2">
              <Button onClick={saveAppointment} disabled={savingAppt}>
                {savingAppt ? "Saving..." : "Save Appointment"}
              </Button>
              <Button variant="ghost" onClick={() => setBookingLead(null)}>Cancel</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* SECTION 4 — Lead Detail Side Panel */}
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
    </div>
  );
}
