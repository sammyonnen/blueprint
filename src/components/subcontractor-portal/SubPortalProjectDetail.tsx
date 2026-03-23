import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { 
  ArrowLeft,
  MapPin,
  Zap,
  User,
  Clock,
  CheckCircle2,
  AlertCircle,
  Send,
  MessageSquare,
  Phone,
  Mail,
  Calendar,
  ClipboardCheck,
  FolderOpen,
  Edit,
  RotateCcw,
  FileText,
  ChevronRight
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { format, parseISO } from "date-fns";
import type { Json } from "@/integrations/supabase/types";
import { JobSiteCheckoutDialog } from "./JobSiteCheckoutDialog";

interface SubPortalProjectDetailProps {
  projectId: string;
  subcontractorCompanyId: string;
  onBack: () => void;
}

const EVENT_TYPE_COLORS: Record<string, string> = {
  'Install': 'bg-valoa-teal text-white',
  'install': 'bg-valoa-teal text-white',
  'Site Survey': 'bg-valoa-gold text-black',
  'site_survey': 'bg-valoa-gold text-black',
  'Service': 'bg-blue-500 text-white',
  'service': 'bg-blue-500 text-white',
  'Correction': 'bg-red-500 text-white',
  'correction': 'bg-red-500 text-white',
  'Inspection': 'bg-purple-500 text-white',
  'inspection': 'bg-purple-500 text-white',
};

function normalizeEventType(type: string): string {
  const map: Record<string, string> = {
    'install': 'Install',
    'site_survey': 'Site Survey',
    'service': 'Service',
    'correction': 'Correction',
    'inspection': 'Inspection',
  };
  return map[type.toLowerCase()] || type;
}

function normalizeStatus(status: string): string {
  if (status === 'Ready for Inspection') return 'Install Complete';
  return status;
}

const STEPS_BY_TYPE: Record<string, string[]> = {
  "Site Survey": ["Scheduled", "Attempted", "Completed"],
  "Install": ["Scheduled", "In Progress", "Install Complete", "Inspection Passed"],
  "Inspection": ["No Show", "Failed", "Passed"],
  "Service": ["Scheduled", "In Progress", "Complete"],
  "Correction": ["Scheduled", "In Progress", "Complete"],
};

function EventProgressBar({ status, eventType }: { status: string; eventType?: string }) {
  const normalized = eventType ? normalizeEventType(eventType) : "Install";
  const displayStatus = normalizeStatus(status);
  const steps = STEPS_BY_TYPE[normalized] || STEPS_BY_TYPE["Install"];
  const isFailed = ["Correction Required", "Inspection Failed", "Failed"].includes(displayStatus);
  const isComplete = ["Inspection Passed", "Completed", "Complete", "Passed"].includes(displayStatus);
  const activeStep = steps.indexOf(displayStatus);

  return (
    <div className="space-y-2">
      <div className="flex items-center">
        {steps.map((step, i) => {
          const isCompleted = !isFailed && (i < activeStep || (isComplete && i <= steps.length - 1));
          const isCurrent = !isFailed && i === activeStep && !isComplete;
          return (
            <div key={step} className="flex items-center flex-1 last:flex-none">
              <div className={`w-6 h-6 rounded-full flex items-center justify-center border-2 flex-shrink-0 ${
                isFailed ? 'border-red-500 bg-red-500/20' :
                isCompleted ? 'bg-green-500 border-green-500' :
                isCurrent ? 'border-yellow-500 bg-transparent' :
                'border-border bg-transparent'
              }`}>
                {!isFailed && isCompleted ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-white" />
                ) : isFailed ? (
                  <AlertCircle className="w-3 h-3 text-red-500" />
                ) : null}
              </div>
              {i < steps.length - 1 && (
                <div className={`h-0.5 flex-1 mx-1 ${
                  isFailed ? 'bg-red-500' : (i < activeStep) ? 'bg-green-500' : 'bg-border'
                }`} />
              )}
            </div>
          );
        })}
      </div>
      <div className="flex justify-between">
        {steps.map((step) => (
          <p key={step} className={`text-[10px] text-center ${isFailed ? 'text-red-500' : 'text-muted-foreground'}`} style={{ width: `${100/steps.length}%` }}>{step}</p>
        ))}
      </div>
      <p className={`text-center text-sm font-semibold ${
        isFailed ? 'text-red-500' : isComplete ? 'text-green-500' : displayStatus === 'In Progress' ? 'text-yellow-500' : 'text-foreground'
      }`}>{displayStatus}</p>
    </div>
  );
}

const ZAPIER_SUB_MSG_WEBHOOK = "https://hooks.zapier.com/hooks/catch/20977365/uxmn2tk/";

export function SubPortalProjectDetail({ projectId, subcontractorCompanyId, onBack }: SubPortalProjectDetailProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  
  const [loading, setLoading] = useState(true);
  const [project, setProject] = useState<any>(null);
  const [events, setEvents] = useState<any[]>([]);
  const [messages, setMessages] = useState<any[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [sendingMessage, setSendingMessage] = useState(false);
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [checkoutLogs, setCheckoutLogs] = useState<any[]>([]);
  const [editingDate, setEditingDate] = useState<string | null>(null);
  const [newDateValue, setNewDateValue] = useState("");
  const [subcompanyName, setSubcompanyName] = useState("");
  const [editingDriveUrl, setEditingDriveUrl] = useState(false);
  const [driveUrlValue, setDriveUrlValue] = useState("");
  const [ahjRecord, setAhjRecord] = useState<any>(null);
  const [proposalNotes, setProposalNotes] = useState<any[]>([]);

  useEffect(() => {
    fetchProjectData();
    fetchSubcompanyName();
  }, [projectId]);

  useEffect(() => {
    if (events.length > 0 && !selectedEventId) {
      setSelectedEventId(events[0].id);
    }
  }, [events]);

  const fetchSubcompanyName = async () => {
    const { data } = await supabase
      .from('subcontractors')
      .select('company_name')
      .eq('id', subcontractorCompanyId)
      .maybeSingle();
    setSubcompanyName(data?.company_name || '');
  };

  const fetchProjectData = async () => {
    setLoading(true);
    try {
      const { data: projectData, error: projectError } = await supabase
        .from('projects')
        .select(`
          *,
          customers!inner(first_name, last_name, address, city, state, zip, phone, email)
        `)
        .eq('id', projectId)
        .single();

      if (projectError) throw projectError;
      setProject(projectData);

      const { data: eventsData, error: eventsError } = await supabase
        .from('project_events')
        .select('*')
        .eq('project_id', projectId)
        .order('scheduled_start', { ascending: true });

      if (eventsError) throw eventsError;
      setEvents(eventsData || []);

      const { data: messagesData, error: messagesError } = await supabase
        .from('project_messages')
        .select(`*`)
        .eq('project_id', projectId)
        .order('created_at', { ascending: true });

      const authorIds = [...new Set((messagesData || []).map(m => m.author_id).filter(Boolean))];
      let profilesMap: Record<string, any> = {};
      if (authorIds.length > 0) {
        const { data: profilesData } = await supabase
          .from('profiles')
          .select('id, first_name, last_name')
          .in('id', authorIds);
        for (const p of profilesData || []) {
          profilesMap[p.id] = p;
        }
      }

      if (messagesError) throw messagesError;
      setMessages((messagesData || []).map(m => ({
        ...m,
        profiles: m.author_id ? profilesMap[m.author_id] || null : null
      })));

      // Fetch checkout logs from activities
      const { data: activityLogs } = await supabase
        .from('activities')
        .select('*')
        .eq('project_id', projectId)
        .like('content', 'Job Site Checkout%')
        .order('created_at', { ascending: false });
      setCheckoutLogs(activityLogs || []);

      // Fetch AHJ record for city requirements — by ahj_id first, then fallback to city name match
      let ahjResult = null;
      if (projectData?.ahj_id) {
        const { data } = await supabase
          .from('ahj_records')
          .select('city, county, state, plan_set_requirements, notes')
          .eq('id', projectData.ahj_id)
          .maybeSingle();
        ahjResult = data;
      }
      if (!ahjResult && projectData?.city) {
        const { data } = await supabase
          .from('ahj_records')
          .select('city, county, state, plan_set_requirements, notes')
          .ilike('city', projectData.city.trim())
          .maybeSingle();
        ahjResult = data;
      }
      setAhjRecord(ahjResult);

      // Fetch proposal notes for this project
      const { data: proposalsData } = await supabase
        .from('pay_proposals')
        .select('id, proposed_amount, status, line_items, effective_event_id, created_at')
        .eq('project_id', projectId)
        .eq('assigned_subcontractor_company_id', subcontractorCompanyId)
        .order('created_at', { ascending: false });

      if (proposalsData) {
        // For each proposal with an effective_event_id, get event notes
        const eventIdsForNotes = proposalsData.map(p => p.effective_event_id).filter(Boolean) as string[];
        let eventNotesMap: Record<string, string> = {};
        if (eventIdsForNotes.length > 0) {
          const { data: eventNotes } = await supabase
            .from('project_events')
            .select('id, notes, event_type')
            .in('id', eventIdsForNotes);
          if (eventNotes) {
            for (const e of eventNotes) {
              if (e.notes) eventNotesMap[e.id] = e.notes;
            }
          }
        }
        setProposalNotes(proposalsData.map(p => ({
          ...p,
          event_notes: p.effective_event_id ? eventNotesMap[p.effective_event_id] || null : null,
        })));
      }

    } catch (error) {
      console.error('Error fetching project:', error);
      toast({ title: "Error loading project", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleSendMessage = async () => {
    if (!newMessage.trim() || !user) return;
    setSendingMessage(true);
    try {
      const { data, error } = await supabase
        .from('project_messages')
        .insert({
          project_id: projectId,
          author_id: user.id,
          author_type: 'subcontractor',
          content: newMessage.trim(),
          is_visible_to_subcontractor: true,
          ...(selectedEventId ? { event_id: selectedEventId } : {}),
        })
        .select(`*`)
        .single();

      if (error) throw error;
      
      const { data: profile } = await supabase
        .from('profiles')
        .select('first_name, last_name')
        .eq('id', user.id)
        .single();
      
      setMessages(prev => [...prev, { ...data, profiles: profile }]);

      // Post to admin activity feed via edge function (uses service role to bypass RLS)
      const cust = project?.customers;
      const customerName = cust ? `${cust.first_name} ${cust.last_name}` : 'Unknown';
      const senderName = profile ? `${profile.first_name || ''} ${profile.last_name || ''}`.trim() : 'Subcontractor';
      const msgContent = newMessage.trim();
      const fullAddress = [cust?.address, cust?.city, cust?.state, cust?.zip].filter(Boolean).join(', ');

      // Always use edge function for activity insert (service role bypasses RLS)
      supabase.functions.invoke('subcontractor-notify', {
        body: {
          type: 'message_added',
          subcontractor_company_id: subcontractorCompanyId,
          project_id: projectId,
          data: {
            preview: msgContent,
            sender_name: senderName,
            customer_name: customerName,
            customer_address: fullAddress,
            user_id: user.id,
            customer_id: project?.customer_id,
          }
        }
      }).then(res => {
        if (res.error) console.error('Activity edge function error:', res.error);
      });

      // Zapier webhook is now sent server-side via the subcontractor-notify edge function

      setNewMessage("");
    } catch (error) {
      toast({ title: "Error sending message", variant: "destructive" });
    } finally {
      setSendingMessage(false);
    }
  };

  const handleMarkComplete = async () => {
    if (!selectedEventId) return;
    try {
      await supabase.from('project_events').update({ is_sub_completed: true }).eq('id', selectedEventId);
      toast({ title: "Marked as complete" });
      onBack();
    } catch {
      toast({ title: "Error", variant: "destructive" });
    }
  };

  const handleReactivate = async () => {
    if (!selectedEventId) return;
    try {
      await supabase.from('project_events').update({ is_sub_completed: false }).eq('id', selectedEventId);
      toast({ title: "Project re-activated" });
      fetchProjectData();
    } catch {
      toast({ title: "Error", variant: "destructive" });
    }
  };

  const handleSaveDate = async (eventId: string) => {
    if (!newDateValue) return;
    try {
      const event = events.find(e => e.id === eventId);
      if (!event) return;
      // Preserve the time but change the date
      const oldStart = parseISO(event.scheduled_start);
      const oldEnd = parseISO(event.scheduled_end);
      const duration = oldEnd.getTime() - oldStart.getTime();
      
      const [year, month, day] = newDateValue.split('-').map(Number);
      const newStart = new Date(oldStart);
      newStart.setFullYear(year, month - 1, day);
      const newEnd = new Date(newStart.getTime() + duration);

      await supabase.from('project_events').update({
        scheduled_start: newStart.toISOString(),
        scheduled_end: newEnd.toISOString(),
      }).eq('id', eventId);

      toast({ title: "Date updated" });
      setEditingDate(null);
      setNewDateValue("");
      fetchProjectData();
    } catch {
      toast({ title: "Error updating date", variant: "destructive" });
    }
  };

  const handleSaveDriveUrl = async () => {
    try {
      const { data, error } = await supabase.functions.invoke('update-drive-link', {
        body: { project_id: projectId, drive_folder_url: driveUrlValue.trim() || null }
      });
      if (error) throw error;
      toast({ title: "Project folder link updated" });
      setEditingDriveUrl(false);
      fetchProjectData();
    } catch {
      toast({ title: "Error saving link", variant: "destructive" });
    }
  };

  const getBillableAdders = (adders: Json | null): any[] => {
    if (!adders || !Array.isArray(adders)) return [];
    return (adders as any[]).filter((a) => {
      const name = typeof a === 'string' ? a : a?.name;
      if (!name) return false;
      const lower = name.toLowerCase();
      return !lower.includes('monitoring') && !lower.includes('survey') && !lower.includes('concierge') && !lower.includes('amp home') && !lower.includes('amp smart');
    }).map(a => typeof a === 'string' ? { name: a } : a);
  };

  const selectedEvent = events.find(e => e.id === selectedEventId);

  if (loading) {
    return <div className="p-4 md:p-6"><div className="animate-pulse text-muted-foreground">Loading project...</div></div>;
  }

  if (!project) {
    return (
      <div className="p-4 md:p-6">
        <Button variant="ghost" onClick={onBack} className="mb-4"><ArrowLeft className="w-4 h-4 mr-2" />Back to Projects</Button>
        <p className="text-muted-foreground">Project not found.</p>
      </div>
    );
  }

  const cust = project.customers;

  return (
    <div className="p-4 md:p-6 space-y-4">
      <Button variant="ghost" onClick={onBack} className="mb-2">
        <ArrowLeft className="w-4 h-4 mr-2" />
        Back to Projects
      </Button>

      <h2 className="text-lg font-bold text-foreground">
        {cust.first_name} {cust.last_name}
      </h2>


      <div className="flex flex-col lg:flex-row gap-4">
        {/* Left: Event List */}
        <div className="lg:w-1/3 space-y-2">
          <p className="text-sm font-medium text-muted-foreground">Events</p>
          {events.length === 0 ? (
            <Card><CardContent className="p-4 text-center text-sm text-muted-foreground">No events.</CardContent></Card>
          ) : (
            events.map((event) => (
              <Card
                key={event.id}
                className={`cursor-pointer transition-colors ${
                  selectedEventId === event.id ? 'border-valoa-orange ring-1 ring-valoa-orange/50' : 'hover:border-muted-foreground/30'
                }`}
                onClick={() => setSelectedEventId(event.id)}
              >
                <CardContent className="p-3 space-y-1">
                  <div className="flex items-center justify-between">
                    <Badge className={EVENT_TYPE_COLORS[event.event_type] || 'bg-muted'}>
                      {normalizeEventType(event.event_type)}
                    </Badge>
                    <Badge variant="outline" className="text-[10px]">{normalizeStatus(event.status)}</Badge>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Calendar className="w-3 h-3" />
                      {format(parseISO(event.scheduled_start), "MMM d, yyyy h:mm a")}
                    </div>
                    {editingDate === event.id ? (
                      <div className="flex items-center gap-1">
                        <Input
                          type="date"
                          value={newDateValue}
                          onChange={(e) => setNewDateValue(e.target.value)}
                          className="h-6 text-xs w-32"
                        />
                        <Button size="sm" variant="ghost" className="h-6 px-1 text-xs" onClick={() => handleSaveDate(event.id)}>Save</Button>
                        <Button size="sm" variant="ghost" className="h-6 px-1 text-xs" onClick={() => setEditingDate(null)}>✕</Button>
                      </div>
                    ) : (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-6 px-1"
                        onClick={(e) => { e.stopPropagation(); setEditingDate(event.id); setNewDateValue(format(parseISO(event.scheduled_start), 'yyyy-MM-dd')); }}
                      >
                        <Edit className="w-3 h-3" />
                      </Button>
                    )}
                  </div>
                  {event.is_sub_completed && (
                    <Badge className="bg-green-500/20 text-green-400 border-green-500/30 text-[10px]">
                      <CheckCircle2 className="w-2.5 h-2.5 mr-0.5" /> Completed
                    </Badge>
                  )}
                </CardContent>
              </Card>
            ))
          )}
        </div>

        {/* Right: Event Detail */}
        <div className="lg:w-2/3 space-y-4">
          {selectedEvent ? (
            <>
              {/* Status Progress Bar */}
              <Card>
                <CardContent className="p-4 space-y-3">
                  <EventProgressBar status={selectedEvent.status} eventType={selectedEvent.event_type} />
                  <div className="flex gap-2">
                    <Button 
                      className="flex-1 gradient-valoa" 
                      onClick={() => setCheckoutOpen(true)}
                    >
                      <ClipboardCheck className="w-4 h-4 mr-2" />
                      Job Site Checkout
                    </Button>
                    {!selectedEvent.is_sub_completed ? (
                      <Button variant="outline" className="text-green-500 border-green-500/30 hover:bg-green-500/10" onClick={handleMarkComplete}>
                        <CheckCircle2 className="w-4 h-4 mr-1" /> Mark Complete
                      </Button>
                    ) : (
                      <Button variant="outline" className="text-yellow-500 border-yellow-500/30 hover:bg-yellow-500/10" onClick={handleReactivate}>
                        <RotateCcw className="w-4 h-4 mr-1" /> Re-Activate
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* Job Site Checkout Report */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <ClipboardCheck className="w-4 h-4" />
                    Job Site Checkout Report
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {(selectedEvent.photos_uploaded_at || selectedEvent.status_updated_at) && (
                    <div className="p-2 rounded-lg bg-muted/30 space-y-1">
                      {selectedEvent.status_updated_at && (
                        <div className="flex items-center gap-2 text-xs">
                          <Clock className="w-3 h-3 text-muted-foreground" />
                          <span className="text-muted-foreground">Last status update:</span>
                          <span>{format(parseISO(selectedEvent.status_updated_at), "MMM d, yyyy h:mm a")}</span>
                        </div>
                      )}
                      {selectedEvent.photos_uploaded_at && (
                        <div className="flex items-center gap-2 text-xs">
                          <Clock className="w-3 h-3 text-muted-foreground" />
                          <span className="text-muted-foreground">Photos uploaded:</span>
                          <span>{format(parseISO(selectedEvent.photos_uploaded_at), "MMM d, yyyy h:mm a")}</span>
                        </div>
                      )}
                    </div>
                  )}
                  {checkoutLogs.length === 0 && !selectedEvent.status_updated_at ? (
                    <p className="text-xs text-muted-foreground">No Job Site Checkout report has been submitted yet.</p>
                  ) : checkoutLogs.length === 0 && selectedEvent.status_updated_at ? (
                    <div className="p-3 rounded-lg bg-muted/50 space-y-2">
                      <div className="flex justify-between items-center">
                        <Badge variant="outline" className="text-[10px]">Event Data</Badge>
                        <span className="text-[10px] text-muted-foreground">
                          {format(parseISO(selectedEvent.status_updated_at), "MMM d, yyyy h:mm a")}
                        </span>
                      </div>
                      <div className="space-y-1 pt-1">
                        <p className="text-xs"><span className="font-medium text-muted-foreground">Status:</span> {selectedEvent.status}</p>
                        {selectedEvent.notes && (
                          <p className="text-xs whitespace-pre-wrap"><span className="font-medium text-muted-foreground">Notes:</span> {selectedEvent.notes}</p>
                        )}
                        {selectedEvent.inspection_result && (
                          <p className="text-xs">
                            <span className="font-medium text-muted-foreground">Inspection result:</span>{' '}
                            <Badge className={`text-[10px] ${selectedEvent.inspection_result === 'Pass' ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'}`}>
                              {selectedEvent.inspection_result}
                            </Badge>
                          </p>
                        )}
                      </div>
                    </div>
                  ) : (
                    <>
                      {(() => {
                        const latest = checkoutLogs[0];
                        const content = latest.content || '';
                        const metadata = latest.metadata as any;
                        return (
                          <div className="p-3 rounded-lg bg-muted/50 space-y-2">
                            <div className="flex justify-between items-center">
                              <Badge variant="outline" className="text-[10px]">Latest Report</Badge>
                              <span className="text-[10px] text-muted-foreground">
                                {format(parseISO(latest.created_at), "MMM d, yyyy h:mm a")}
                              </span>
                            </div>
                            <p className="text-xs whitespace-pre-wrap">{content}</p>
                            <div className="space-y-1 pt-1 border-t border-border/50">
                              {metadata?.submitter_name && <p className="text-xs"><span className="font-medium text-muted-foreground">Submitted by:</span> {metadata.submitter_name}</p>}
                              {metadata?.response_type && <p className="text-xs"><span className="font-medium text-muted-foreground">Response type:</span> {metadata.response_type === 'photos_only' ? 'Photos Only' : 'Report + Photos'}</p>}
                              {metadata?.event_type && <p className="text-xs"><span className="font-medium text-muted-foreground">Event type:</span> {metadata.event_type}</p>}
                              {metadata?.new_status && <p className="text-xs"><span className="font-medium text-muted-foreground">Status:</span> {metadata.new_status}</p>}
                              {selectedEvent.notes && <p className="text-xs"><span className="font-medium text-muted-foreground">Event notes:</span> {selectedEvent.notes}</p>}
                              {metadata?.notes && <p className="text-xs whitespace-pre-wrap"><span className="font-medium text-muted-foreground">Checkout notes:</span> {metadata.notes}</p>}
                              {metadata?.inspection_result && (
                                <p className="text-xs">
                                  <span className="font-medium text-muted-foreground">Inspection result:</span>{' '}
                                  <Badge className={`text-[10px] ${metadata.inspection_result === 'Pass' ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'}`}>
                                    {metadata.inspection_result}
                                  </Badge>
                                </p>
                              )}
                              {metadata?.expected_return_date && <p className="text-xs"><span className="font-medium text-muted-foreground">Expected return date:</span> {metadata.expected_return_date}</p>}
                              {metadata?.return_date_unknown === true && <p className="text-xs"><span className="font-medium text-muted-foreground">Return date unknown:</span> {metadata.return_date_unknown_reason || 'Yes'}</p>}
                              {metadata?.customer_updated !== null && metadata?.customer_updated !== undefined && <p className="text-xs"><span className="font-medium text-muted-foreground">Customer updated:</span> {metadata.customer_updated ? 'Yes' : 'No'}</p>}
                              {metadata?.customer_update_message && <p className="text-xs whitespace-pre-wrap"><span className="font-medium text-muted-foreground">Customer update message:</span> {metadata.customer_update_message}</p>}
                              {metadata?.inspection_client_updated !== null && metadata?.inspection_client_updated !== undefined && <p className="text-xs"><span className="font-medium text-muted-foreground">Client updated (inspection):</span> {metadata.inspection_client_updated ? 'Yes' : 'No'}</p>}
                              {metadata?.inspection_client_notes && <p className="text-xs whitespace-pre-wrap"><span className="font-medium text-muted-foreground">Inspection notes for client:</span> {metadata.inspection_client_notes}</p>}
                              {metadata?.inspection_return_date && <p className="text-xs"><span className="font-medium text-muted-foreground">Inspection return date:</span> {metadata.inspection_return_date}</p>}
                              {metadata?.inspection_return_unknown === true && <p className="text-xs"><span className="font-medium text-muted-foreground">Inspection return unknown:</span> {metadata.inspection_return_unknown_reason || 'Yes'}</p>}
                              {metadata?.submission_source === 'public_link' && <p className="text-xs"><span className="font-medium text-muted-foreground">Submitted via:</span> Public checkout link</p>}
                            </div>
                          </div>
                        );
                      })()}
                      {checkoutLogs.length > 1 && (
                        <details className="text-xs">
                          <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
                            View {checkoutLogs.length - 1} previous report(s)
                          </summary>
                          <div className="mt-2 space-y-2 max-h-60 overflow-y-auto">
                            {checkoutLogs.slice(1).map((log) => {
                              const logMeta = log.metadata as any;
                              return (
                                <div key={log.id} className="p-2 rounded-lg bg-muted/30 space-y-1">
                                  <div className="flex justify-between mb-0.5">
                                    <span className="font-medium">Checkout</span>
                                    <span className="text-muted-foreground">{format(parseISO(log.created_at), "MMM d, h:mm a")}</span>
                                  </div>
                                  <p className="text-muted-foreground whitespace-pre-wrap">{log.content}</p>
                                  {logMeta && (
                                    <div className="space-y-0.5 pt-1 border-t border-border/30">
                                      {logMeta.submitter_name && <p><span className="font-medium text-muted-foreground">Submitted by:</span> {logMeta.submitter_name}</p>}
                                      {logMeta.new_status && <p><span className="font-medium text-muted-foreground">Status:</span> {logMeta.new_status}</p>}
                                      {logMeta.notes && <p className="whitespace-pre-wrap"><span className="font-medium text-muted-foreground">Notes:</span> {logMeta.notes}</p>}
                                      {logMeta.inspection_result && <p><span className="font-medium text-muted-foreground">Inspection:</span> {logMeta.inspection_result}</p>}
                                      {logMeta.expected_return_date && <p><span className="font-medium text-muted-foreground">Return date:</span> {logMeta.expected_return_date}</p>}
                                      {logMeta.return_date_unknown === true && <p className="whitespace-pre-wrap"><span className="font-medium text-muted-foreground">Return date unknown:</span> {logMeta.return_date_unknown_reason || 'Yes'}</p>}
                                      {logMeta.customer_updated !== null && logMeta.customer_updated !== undefined && <p><span className="font-medium text-muted-foreground">Customer updated:</span> {logMeta.customer_updated ? 'Yes' : 'No'}</p>}
                                      {logMeta.customer_update_message && <p className="whitespace-pre-wrap"><span className="font-medium text-muted-foreground">Update message:</span> {logMeta.customer_update_message}</p>}
                                      {logMeta.inspection_client_updated !== null && logMeta.inspection_client_updated !== undefined && <p><span className="font-medium text-muted-foreground">Client updated (inspection):</span> {logMeta.inspection_client_updated ? 'Yes' : 'No'}</p>}
                                      {logMeta.inspection_client_notes && <p className="whitespace-pre-wrap"><span className="font-medium text-muted-foreground">Inspection notes:</span> {logMeta.inspection_client_notes}</p>}
                                      {logMeta.inspection_return_date && <p><span className="font-medium text-muted-foreground">Inspection return date:</span> {logMeta.inspection_return_date}</p>}
                                      {logMeta.inspection_return_unknown === true && <p className="whitespace-pre-wrap"><span className="font-medium text-muted-foreground">Inspection return unknown:</span> {logMeta.inspection_return_unknown_reason || 'Yes'}</p>}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </details>
                      )}
                    </>
                  )}
                </CardContent>
              </Card>

              {/* Messages — newest first */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <MessageSquare className="w-4 h-4" />
                    Messages
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {(() => {
                      const filtered = selectedEventId
                        ? messages.filter(m => m.event_id === selectedEventId || !m.event_id)
                        : messages;
                      const reversed = [...filtered].reverse();
                      return reversed.length === 0 ? (
                        <p className="text-muted-foreground text-xs">No messages for this event yet.</p>
                      ) : (
                        reversed.map((msg) => (
                          <div key={msg.id} className={`p-2 rounded-lg text-sm ${msg.author_type === 'subcontractor' ? 'bg-valoa-orange/10 ml-6' : 'bg-muted/50 mr-6'}`}>
                            <div className="flex items-center justify-between mb-0.5">
                              <span className="text-xs font-medium">{msg.profiles?.first_name} {msg.profiles?.last_name}</span>
                              <span className="text-[10px] text-muted-foreground">{format(parseISO(msg.created_at), "MMM d, h:mm a")}</span>
                            </div>
                            <p className="text-xs">{msg.content}</p>
                          </div>
                        ))
                      );
                    })()}
                  </div>
                  <div className="flex gap-2">
                    <Textarea placeholder="Type a message..." value={newMessage} onChange={(e) => setNewMessage(e.target.value)} className="min-h-[50px] text-sm" />
                    <Button onClick={handleSendMessage} disabled={!newMessage.trim() || sendingMessage} className="gradient-valoa">
                      <Send className="w-4 h-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {/* Scope of Work */}
              {proposalNotes.filter(p => p.event_notes && (!selectedEventId || p.effective_event_id === selectedEventId)).length > 0 && (
                <Card className="border-amber-500/20">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm flex items-center gap-2">
                      <FileText className="w-4 h-4 text-amber-400" />
                      Scope of Work
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {proposalNotes.filter(p => p.event_notes && (!selectedEventId || p.effective_event_id === selectedEventId)).map((proposal: any) => (
                      <div key={proposal.id} className="p-3 rounded-lg bg-muted/30 space-y-1">
                        <div className="flex items-center justify-between">
                          <Badge variant="outline" className="text-[10px]">
                            {proposal.status} — ${proposal.proposed_amount.toLocaleString()}
                          </Badge>
                          <span className="text-[10px] text-muted-foreground">
                            {format(parseISO(proposal.created_at), "MMM d, yyyy")}
                          </span>
                        </div>
                        <p className="text-sm whitespace-pre-wrap">{proposal.event_notes}</p>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}

              {/* City Requirements from AHJ */}
              {ahjRecord?.plan_set_requirements && (
                <Card className="border-accent bg-accent/15">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm flex items-center gap-2 text-white">
                      <AlertCircle className="w-4 h-4 text-accent" />
                      City Requirements — {ahjRecord.city}{ahjRecord.state ? `, ${ahjRecord.state}` : ''}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm whitespace-pre-wrap text-white">{ahjRecord.plan_set_requirements}</p>
                  </CardContent>
                </Card>
              )}

              {/* Project Folder & Design Plans */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Card className="border-blue-500/20">
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-sm flex items-center gap-2">
                        <FolderOpen className="w-4 h-4 text-blue-400" />
                        Project Folder
                      </CardTitle>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-6 px-2 text-xs"
                        onClick={() => { setEditingDriveUrl(!editingDriveUrl); setDriveUrlValue(project.drive_folder_url || ''); }}
                      >
                        <Edit className="w-3 h-3 mr-1" />
                        {project.drive_folder_url ? 'Edit' : 'Add'}
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {editingDriveUrl ? (
                      <div className="space-y-2">
                        <Input
                          placeholder="Paste Google Drive folder URL..."
                          value={driveUrlValue}
                          onChange={(e) => setDriveUrlValue(e.target.value)}
                          className="text-sm"
                        />
                        <div className="flex gap-2">
                          <Button size="sm" className="gradient-valoa" onClick={handleSaveDriveUrl}>Save</Button>
                          <Button size="sm" variant="ghost" onClick={() => setEditingDriveUrl(false)}>Cancel</Button>
                        </div>
                      </div>
                    ) : project.drive_folder_url ? (
                      <Button
                        variant="outline"
                        className="w-full justify-start gap-2 text-sm border-blue-500/30 hover:border-blue-500/50"
                        onClick={() => window.open(project.drive_folder_url, '_blank')}
                      >
                        <FolderOpen className="w-4 h-4 text-blue-400" />
                        Open in Google Drive
                        <ChevronRight className="w-4 h-4 ml-auto text-muted-foreground" />
                      </Button>
                    ) : (
                      <p className="text-xs text-muted-foreground">No folder linked yet. Click "Add" to set one.</p>
                    )}
                  </CardContent>
                </Card>

                <Card className="border-purple-500/20">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm flex items-center gap-2">
                      <FileText className="w-4 h-4 text-purple-400" />
                      Design Plans
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {project.design_document_url ? (
                      <Button
                        variant="outline"
                        className="w-full justify-start gap-2 text-sm border-purple-500/30 hover:border-purple-500/50"
                        onClick={() => window.open(project.design_document_url, '_blank')}
                      >
                        <FileText className="w-4 h-4 text-purple-400" />
                        View Plans
                        <ChevronRight className="w-4 h-4 ml-auto text-muted-foreground" />
                      </Button>
                    ) : (
                      <p className="text-xs text-muted-foreground">No design plans uploaded yet.</p>
                    )}
                  </CardContent>
                </Card>
              </div>

              {/* Customer Info */}
              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-sm">Customer Info</CardTitle></CardHeader>
                <CardContent className="space-y-2 text-sm">
                  <div className="flex items-center gap-2">
                    <User className="w-4 h-4 text-muted-foreground" />
                    <span>{cust.first_name} {cust.last_name}</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <MapPin className="w-4 h-4 text-muted-foreground mt-0.5" />
                    <span>{cust.address}, {cust.city}, {cust.state} {cust.zip}</span>
                  </div>
                  {cust.email && (
                    <div className="flex items-center gap-2">
                      <Mail className="w-4 h-4 text-muted-foreground" />
                      <span>{cust.email}</span>
                    </div>
                  )}
                  {cust.phone && (
                    <div className="flex items-center gap-2">
                      <Phone className="w-4 h-4 text-muted-foreground" />
                      <span>{cust.phone}</span>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Project Info */}
              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-sm">Project Info</CardTitle></CardHeader>
                <CardContent className="space-y-2 text-sm">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <p className="text-xs text-muted-foreground">System Size</p>
                      <p className="font-medium">{project.system_size ? `${project.system_size} kW` : 'N/A'}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Panel Type</p>
                      <p className="font-medium">{project.panel_name || 'N/A'}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Panel Count</p>
                      <p className="font-medium">{project.panel_count || 'N/A'}</p>
                    </div>
                  </div>
                  {getBillableAdders(project.adders).length > 0 && (
                    <div>
                      <p className="text-xs text-muted-foreground mb-1">Billable Adders</p>
                      <div className="flex flex-wrap gap-1">
                        {getBillableAdders(project.adders).map((a: any, i: number) => (
                          <Badge key={i} variant="secondary" className="text-xs">{a.name}</Badge>
                        ))}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            </>
          ) : (
            <Card>
              <CardContent className="p-8 text-center text-muted-foreground">
                Select an event from the list to view details.
              </CardContent>
            </Card>
          )}
        </div>
      </div>
      <JobSiteCheckoutDialog
        open={checkoutOpen}
        onOpenChange={setCheckoutOpen}
        events={events}
        project={project}
        subcontractorCompanyId={subcontractorCompanyId}
        onComplete={fetchProjectData}
      />
    </div>
  );
}
                <CardContent className="space-y-2 text-sm">
                  <div className="flex items-center gap-2">
                    <User className="w-4 h-4 text-muted-foreground" />
                    <span>{cust.first_name} {cust.last_name}</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <MapPin className="w-4 h-4 text-muted-foreground mt-0.5" />
                    <span>{cust.address}, {cust.city}, {cust.state} {cust.zip}</span>
                  </div>
                  {cust.email && (
                    <div className="flex items-center gap-2">
                      <Mail className="w-4 h-4 text-muted-foreground" />
                      <span>{cust.email}</span>
                    </div>
                  )}
                  {cust.phone && (
                    <div className="flex items-center gap-2">
                      <Phone className="w-4 h-4 text-muted-foreground" />
                      <span>{cust.phone}</span>
                    </div>
                  )}
              </CardContent>
              </Card>

              {/* City Requirements from AHJ — only when plan_set_requirements exists */}
              {ahjRecord?.plan_set_requirements && (
                <Card className="border-accent bg-accent/15">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm flex items-center gap-2 text-white">
                      <AlertCircle className="w-4 h-4 text-accent" />
                      City Requirements — {ahjRecord.city}{ahjRecord.state ? `, ${ahjRecord.state}` : ''}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm whitespace-pre-wrap text-white">{ahjRecord.plan_set_requirements}</p>
                  </CardContent>
                </Card>
              )}

              {/* Project Folder & Design Plans */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Project Folder */}
                <Card className="border-blue-500/20">
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-sm flex items-center gap-2">
                        <FolderOpen className="w-4 h-4 text-blue-400" />
                        Project Folder
                      </CardTitle>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-6 px-2 text-xs"
                        onClick={() => { setEditingDriveUrl(!editingDriveUrl); setDriveUrlValue(project.drive_folder_url || ''); }}
                      >
                        <Edit className="w-3 h-3 mr-1" />
                        {project.drive_folder_url ? 'Edit' : 'Add'}
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {editingDriveUrl ? (
                      <div className="space-y-2">
                        <Input
                          placeholder="Paste Google Drive folder URL..."
                          value={driveUrlValue}
                          onChange={(e) => setDriveUrlValue(e.target.value)}
                          className="text-sm"
                        />
                        <div className="flex gap-2">
                          <Button size="sm" className="gradient-valoa" onClick={handleSaveDriveUrl}>Save</Button>
                          <Button size="sm" variant="ghost" onClick={() => setEditingDriveUrl(false)}>Cancel</Button>
                        </div>
                      </div>
                    ) : project.drive_folder_url ? (
                      <Button
                        variant="outline"
                        className="w-full justify-start gap-2 text-sm border-blue-500/30 hover:border-blue-500/50"
                        onClick={() => window.open(project.drive_folder_url, '_blank')}
                      >
                        <FolderOpen className="w-4 h-4 text-blue-400" />
                        Open in Google Drive
                        <ChevronRight className="w-4 h-4 ml-auto text-muted-foreground" />
                      </Button>
                    ) : (
                      <p className="text-xs text-muted-foreground">No folder linked yet. Click "Add" to set one.</p>
                    )}
                  </CardContent>
                </Card>

                {/* Design Plans */}
                <Card className="border-purple-500/20">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm flex items-center gap-2">
                      <FileText className="w-4 h-4 text-purple-400" />
                      Design Plans
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {project.design_document_url ? (
                      <Button
                        variant="outline"
                        className="w-full justify-start gap-2 text-sm border-purple-500/30 hover:border-purple-500/50"
                        onClick={() => window.open(project.design_document_url, '_blank')}
                      >
                        <FileText className="w-4 h-4 text-purple-400" />
                        View Plans
                        <ChevronRight className="w-4 h-4 ml-auto text-muted-foreground" />
                      </Button>
                    ) : (
                      <p className="text-xs text-muted-foreground">No design plans uploaded yet.</p>
                    )}
                  </CardContent>
                </Card>
              </div>

              {/* Proposal Notes / Scope of Work */}
              {proposalNotes.filter(p => p.event_notes && (!selectedEventId || p.effective_event_id === selectedEventId)).length > 0 && (
                <Card className="border-amber-500/20">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm flex items-center gap-2">
                      <FileText className="w-4 h-4 text-amber-400" />
                      Scope of Work
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {proposalNotes.filter(p => p.event_notes && (!selectedEventId || p.effective_event_id === selectedEventId)).map((proposal: any) => (
                      <div key={proposal.id} className="p-3 rounded-lg bg-muted/30 space-y-1">
                        <div className="flex items-center justify-between">
                          <Badge variant="outline" className="text-[10px]">
                            {proposal.status} — ${proposal.proposed_amount.toLocaleString()}
                          </Badge>
                          <span className="text-[10px] text-muted-foreground">
                            {format(parseISO(proposal.created_at), "MMM d, yyyy")}
                          </span>
                        </div>
                        <p className="text-sm whitespace-pre-wrap">{proposal.event_notes}</p>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}

              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-sm">Project Info</CardTitle></CardHeader>
                <CardContent className="space-y-2 text-sm">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <p className="text-xs text-muted-foreground">System Size</p>
                      <p className="font-medium">{project.system_size ? `${project.system_size} kW` : 'N/A'}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Panel Type</p>
                      <p className="font-medium">{project.panel_name || 'N/A'}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Panel Count</p>
                      <p className="font-medium">{project.panel_count || 'N/A'}</p>
                    </div>
                  </div>
                  {getBillableAdders(project.adders).length > 0 && (
                    <div>
                      <p className="text-xs text-muted-foreground mb-1">Billable Adders</p>
                      <div className="flex flex-wrap gap-1">
                        {getBillableAdders(project.adders).map((a: any, i: number) => (
                          <Badge key={i} variant="secondary" className="text-xs">{a.name}</Badge>
                        ))}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>


              {/* Job Site Checkout Report */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <ClipboardCheck className="w-4 h-4" />
                    Job Site Checkout Report
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {/* Event-level timestamps (photos & status updates) */}
                  {(selectedEvent.photos_uploaded_at || selectedEvent.status_updated_at) && (
                    <div className="p-2 rounded-lg bg-muted/30 space-y-1">
                      {selectedEvent.status_updated_at && (
                        <div className="flex items-center gap-2 text-xs">
                          <Clock className="w-3 h-3 text-muted-foreground" />
                          <span className="text-muted-foreground">Last status update:</span>
                          <span>{format(parseISO(selectedEvent.status_updated_at), "MMM d, yyyy h:mm a")}</span>
                        </div>
                      )}
                      {selectedEvent.photos_uploaded_at && (
                        <div className="flex items-center gap-2 text-xs">
                          <Clock className="w-3 h-3 text-muted-foreground" />
                          <span className="text-muted-foreground">Photos uploaded:</span>
                          <span>{format(parseISO(selectedEvent.photos_uploaded_at), "MMM d, yyyy h:mm a")}</span>
                        </div>
                      )}
                    </div>
                  )}
                  {checkoutLogs.length === 0 && !selectedEvent.status_updated_at ? (
                    <p className="text-xs text-muted-foreground">No Job Site Checkout report has been submitted yet.</p>
                  ) : checkoutLogs.length === 0 && selectedEvent.status_updated_at ? (
                    <div className="p-3 rounded-lg bg-muted/50 space-y-2">
                      <div className="flex justify-between items-center">
                        <Badge variant="outline" className="text-[10px]">Event Data</Badge>
                        <span className="text-[10px] text-muted-foreground">
                          {format(parseISO(selectedEvent.status_updated_at), "MMM d, yyyy h:mm a")}
                        </span>
                      </div>
                      <div className="space-y-1 pt-1">
                        <p className="text-xs"><span className="font-medium text-muted-foreground">Status:</span> {selectedEvent.status}</p>
                        {selectedEvent.notes && (
                          <p className="text-xs whitespace-pre-wrap"><span className="font-medium text-muted-foreground">Notes:</span> {selectedEvent.notes}</p>
                        )}
                        {selectedEvent.inspection_result && (
                          <p className="text-xs">
                            <span className="font-medium text-muted-foreground">Inspection result:</span>{' '}
                            <Badge className={`text-[10px] ${selectedEvent.inspection_result === 'Pass' ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'}`}>
                              {selectedEvent.inspection_result}
                            </Badge>
                          </p>
                        )}
                      </div>
                    </div>
                  ) : (
                    <>
                      {/* Latest report */}
                      {(() => {
                        const latest = checkoutLogs[0];
                        const content = latest.content || '';
                        const metadata = latest.metadata as any;
                        return (
                          <div className="p-3 rounded-lg bg-muted/50 space-y-2">
                            <div className="flex justify-between items-center">
                              <Badge variant="outline" className="text-[10px]">Latest Report</Badge>
                              <span className="text-[10px] text-muted-foreground">
                                {format(parseISO(latest.created_at), "MMM d, yyyy h:mm a")}
                              </span>
                            </div>
                            <p className="text-xs whitespace-pre-wrap">{content}</p>
                            {/* Full Q&A breakdown */}
                            <div className="space-y-1 pt-1 border-t border-border/50">
                              {metadata?.submitter_name && (
                                <p className="text-xs"><span className="font-medium text-muted-foreground">Submitted by:</span> {metadata.submitter_name}</p>
                              )}
                              {metadata?.response_type && (
                                <p className="text-xs"><span className="font-medium text-muted-foreground">Response type:</span> {metadata.response_type === 'photos_only' ? 'Photos Only' : 'Report + Photos'}</p>
                              )}
                              {metadata?.event_type && (
                                <p className="text-xs"><span className="font-medium text-muted-foreground">Event type:</span> {metadata.event_type}</p>
                              )}
                              {metadata?.new_status && (
                                <p className="text-xs"><span className="font-medium text-muted-foreground">Status:</span> {metadata.new_status}</p>
                              )}
                              {selectedEvent.notes && (
                                <p className="text-xs"><span className="font-medium text-muted-foreground">Event notes:</span> {selectedEvent.notes}</p>
                              )}
                              {metadata?.notes && (
                                <p className="text-xs whitespace-pre-wrap"><span className="font-medium text-muted-foreground">Checkout notes:</span> {metadata.notes}</p>
                              )}
                              {metadata?.inspection_result && (
                                <p className="text-xs">
                                  <span className="font-medium text-muted-foreground">Inspection result:</span>{' '}
                                  <Badge className={`text-[10px] ${metadata.inspection_result === 'Pass' ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'}`}>
                                    {metadata.inspection_result}
                                  </Badge>
                                </p>
                              )}
                              {metadata?.expected_return_date && (
                                <p className="text-xs"><span className="font-medium text-muted-foreground">Expected return date:</span> {metadata.expected_return_date}</p>
                              )}
                              {metadata?.return_date_unknown === true && (
                                <p className="text-xs"><span className="font-medium text-muted-foreground">Return date unknown:</span> {metadata.return_date_unknown_reason || 'Yes'}</p>
                              )}
                              {metadata?.customer_updated !== null && metadata?.customer_updated !== undefined && (
                                <p className="text-xs"><span className="font-medium text-muted-foreground">Customer updated:</span> {metadata.customer_updated ? 'Yes' : 'No'}</p>
                              )}
                              {metadata?.customer_update_message && (
                                <p className="text-xs whitespace-pre-wrap"><span className="font-medium text-muted-foreground">Customer update message:</span> {metadata.customer_update_message}</p>
                              )}
                              {metadata?.inspection_client_updated !== null && metadata?.inspection_client_updated !== undefined && (
                                <p className="text-xs"><span className="font-medium text-muted-foreground">Client updated (inspection):</span> {metadata.inspection_client_updated ? 'Yes' : 'No'}</p>
                              )}
                              {metadata?.inspection_client_notes && (
                                <p className="text-xs whitespace-pre-wrap"><span className="font-medium text-muted-foreground">Inspection notes for client:</span> {metadata.inspection_client_notes}</p>
                              )}
                              {metadata?.inspection_return_date && (
                                <p className="text-xs"><span className="font-medium text-muted-foreground">Inspection return date:</span> {metadata.inspection_return_date}</p>
                              )}
                              {metadata?.inspection_return_unknown === true && (
                                <p className="text-xs"><span className="font-medium text-muted-foreground">Inspection return unknown:</span> {metadata.inspection_return_unknown_reason || 'Yes'}</p>
                              )}
                              {metadata?.submission_source === 'public_link' && (
                                <p className="text-xs"><span className="font-medium text-muted-foreground">Submitted via:</span> Public checkout link</p>
                              )}
                            </div>
                          </div>
                        );
                      })()}
                      {/* Previous reports (collapsible) */}
                      {checkoutLogs.length > 1 && (
                        <details className="text-xs">
                          <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
                            View {checkoutLogs.length - 1} previous report(s)
                          </summary>
                          <div className="mt-2 space-y-2 max-h-60 overflow-y-auto">
                            {checkoutLogs.slice(1).map((log) => {
                              const logMeta = log.metadata as any;
                              return (
                                <div key={log.id} className="p-2 rounded-lg bg-muted/30 space-y-1">
                                  <div className="flex justify-between mb-0.5">
                                    <span className="font-medium">Checkout</span>
                                    <span className="text-muted-foreground">{format(parseISO(log.created_at), "MMM d, h:mm a")}</span>
                                  </div>
                                  <p className="text-muted-foreground whitespace-pre-wrap">{log.content}</p>
                                  {logMeta && (
                                    <div className="space-y-0.5 pt-1 border-t border-border/30">
                                      {logMeta.submitter_name && <p><span className="font-medium text-muted-foreground">Submitted by:</span> {logMeta.submitter_name}</p>}
                                      {logMeta.new_status && <p><span className="font-medium text-muted-foreground">Status:</span> {logMeta.new_status}</p>}
                                      {logMeta.notes && <p className="whitespace-pre-wrap"><span className="font-medium text-muted-foreground">Notes:</span> {logMeta.notes}</p>}
                                      {logMeta.inspection_result && <p><span className="font-medium text-muted-foreground">Inspection:</span> {logMeta.inspection_result}</p>}
                                      {logMeta.expected_return_date && <p><span className="font-medium text-muted-foreground">Return date:</span> {logMeta.expected_return_date}</p>}
                                      {logMeta.return_date_unknown === true && <p className="whitespace-pre-wrap"><span className="font-medium text-muted-foreground">Return date unknown:</span> {logMeta.return_date_unknown_reason || 'Yes'}</p>}
                                      {logMeta.customer_updated !== null && logMeta.customer_updated !== undefined && <p><span className="font-medium text-muted-foreground">Customer updated:</span> {logMeta.customer_updated ? 'Yes' : 'No'}</p>}
                                      {logMeta.customer_update_message && <p className="whitespace-pre-wrap"><span className="font-medium text-muted-foreground">Update message:</span> {logMeta.customer_update_message}</p>}
                                      {logMeta.inspection_client_updated !== null && logMeta.inspection_client_updated !== undefined && <p><span className="font-medium text-muted-foreground">Client updated (inspection):</span> {logMeta.inspection_client_updated ? 'Yes' : 'No'}</p>}
                                      {logMeta.inspection_client_notes && <p className="whitespace-pre-wrap"><span className="font-medium text-muted-foreground">Inspection notes:</span> {logMeta.inspection_client_notes}</p>}
                                      {logMeta.inspection_return_date && <p><span className="font-medium text-muted-foreground">Inspection return date:</span> {logMeta.inspection_return_date}</p>}
                                      {logMeta.inspection_return_unknown === true && <p className="whitespace-pre-wrap"><span className="font-medium text-muted-foreground">Inspection return unknown:</span> {logMeta.inspection_return_unknown_reason || 'Yes'}</p>}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </details>
                      )}
                    </>
                  )}
                </CardContent>
              </Card>
            </>
          ) : (
            <Card>
              <CardContent className="p-8 text-center text-muted-foreground">
                Select an event from the list to view details.
              </CardContent>
            </Card>
          )}

          {/* Messages — scoped to selected event */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <MessageSquare className="w-4 h-4" />
                Messages
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {(() => {
                  const filtered = selectedEventId
                    ? messages.filter(m => m.event_id === selectedEventId || !m.event_id)
                    : messages;
                  return filtered.length === 0 ? (
                    <p className="text-muted-foreground text-xs">No messages for this event yet.</p>
                  ) : (
                    filtered.map((msg) => (
                      <div key={msg.id} className={`p-2 rounded-lg text-sm ${msg.author_type === 'subcontractor' ? 'bg-valoa-orange/10 ml-6' : 'bg-muted/50 mr-6'}`}>
                        <div className="flex items-center justify-between mb-0.5">
                          <span className="text-xs font-medium">{msg.profiles?.first_name} {msg.profiles?.last_name}</span>
                          <span className="text-[10px] text-muted-foreground">{format(parseISO(msg.created_at), "MMM d, h:mm a")}</span>
                        </div>
                        <p className="text-xs">{msg.content}</p>
                      </div>
                    ))
                  );
                })()}
              </div>
              <div className="flex gap-2">
                <Textarea placeholder="Type a message..." value={newMessage} onChange={(e) => setNewMessage(e.target.value)} className="min-h-[50px] text-sm" />
                <Button onClick={handleSendMessage} disabled={!newMessage.trim() || sendingMessage} className="gradient-valoa">
                  <Send className="w-4 h-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
      <JobSiteCheckoutDialog
        open={checkoutOpen}
        onOpenChange={setCheckoutOpen}
        events={events}
        project={project}
        subcontractorCompanyId={subcontractorCompanyId}
        onComplete={fetchProjectData}
      />
    </div>
  );
}
