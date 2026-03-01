import { useEffect, useState, useRef } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  ArrowLeft,
  MapPin,
  Zap,
  User,
  Clock,
  CheckCircle2,
  AlertCircle,
  Upload,
  Send,
  MessageSquare,
  Phone,
  Mail,
  Calendar
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { format, parseISO } from "date-fns";
import type { Json } from "@/integrations/supabase/types";

interface SubPortalProjectDetailProps {
  projectId: string;
  subcontractorCompanyId: string;
  onBack: () => void;
}

const EVENT_STATUSES = ['Scheduled', 'In Progress', 'Ready for Inspection', 'Inspection Passed', 'Correction Required'];
const INSPECTION_RESULTS = ['Pass', 'Fail'];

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

// Progress bar component
function EventProgressBar({ status }: { status: string }) {
  const steps = ['Scheduled', 'In Progress', 'Ready for Inspection'];
  const isCorrectionRequired = status === 'Correction Required';
  const isInspectionPassed = status === 'Inspection Passed';
  
  let activeStep = 0;
  if (status === 'Scheduled') activeStep = 0;
  else if (status === 'In Progress') activeStep = 1;
  else if (status === 'Ready for Inspection') activeStep = 2;
  else if (status === 'Inspection Passed') activeStep = 3;
  else if (status === 'Correction Required') activeStep = 1; // stuck at step 2

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        {steps.map((step, i) => {
          const isCompleted = i < activeStep || isInspectionPassed;
          const isCurrent = i === activeStep && !isInspectionPassed;
          const isCorrectionStep = isCorrectionRequired && i === 1;

          return (
            <div key={step} className="flex flex-col items-center flex-1">
              <div className="flex items-center w-full">
                {i > 0 && (
                  <div className={`h-0.5 flex-1 ${isCompleted || (isInspectionPassed) ? 'bg-green-500' : 'bg-border'}`} />
                )}
                <div className={`w-6 h-6 rounded-full flex items-center justify-center border-2 flex-shrink-0 ${
                  isCompleted ? 'bg-green-500 border-green-500' :
                  isCorrectionStep ? 'border-red-500 bg-transparent' :
                  isCurrent ? 'border-yellow-500 bg-transparent' :
                  'border-border bg-transparent'
                }`}>
                  {isCompleted ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-white" />
                  ) : isCorrectionStep ? (
                    <AlertCircle className="w-3.5 h-3.5 text-red-500" />
                  ) : null}
                </div>
                {i < steps.length - 1 && (
                  <div className={`h-0.5 flex-1 ${(i < activeStep - 1) || isInspectionPassed ? 'bg-green-500' : 'bg-border'}`} />
                )}
              </div>
            </div>
          );
        })}
      </div>
      <div className="flex justify-between">
        {steps.map((step, i) => (
          <p key={step} className="text-[10px] text-muted-foreground text-center flex-1">{step}</p>
        ))}
      </div>
      <p className={`text-center text-sm font-semibold ${
        isCorrectionRequired ? 'text-red-500' :
        isInspectionPassed ? 'text-green-500' :
        status === 'In Progress' ? 'text-yellow-500' :
        'text-foreground'
      }`}>
        {status}
      </p>
    </div>
  );
}

export function SubPortalProjectDetail({ projectId, subcontractorCompanyId, onBack }: SubPortalProjectDetailProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const [loading, setLoading] = useState(true);
  const [project, setProject] = useState<any>(null);
  const [events, setEvents] = useState<any[]>([]);
  const [messages, setMessages] = useState<any[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [sendingMessage, setSendingMessage] = useState(false);
  const [uploadingFiles, setUploadingFiles] = useState(false);
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);

  useEffect(() => {
    fetchProjectData();
  }, [projectId]);

  // Auto-select first event
  useEffect(() => {
    if (events.length > 0 && !selectedEventId) {
      setSelectedEventId(events[0].id);
    }
  }, [events]);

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

      // Fetch author profiles separately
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
    } catch (error) {
      console.error('Error fetching project:', error);
      toast({ title: "Error loading project", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleStatusUpdate = async (eventId: string, newStatus: string) => {
    try {
      const { error } = await supabase
        .from('project_events')
        .update({ status: newStatus, status_updated_at: new Date().toISOString() })
        .eq('id', eventId);

      if (error) throw error;
      setEvents(prev => prev.map(e => e.id === eventId ? { ...e, status: newStatus, status_updated_at: new Date().toISOString() } : e));
      toast({ title: "Status updated" });
    } catch (error) {
      toast({ title: "Error updating status", variant: "destructive" });
    }
  };

  const handleInspectionResult = async (eventId: string, result: string) => {
    try {
      const { error } = await supabase
        .from('project_events')
        .update({ inspection_result: result })
        .eq('id', eventId);

      if (error) throw error;
      setEvents(prev => prev.map(e => e.id === eventId ? { ...e, inspection_result: result } : e));
      toast({ title: "Inspection result saved" });
    } catch (error) {
      toast({ title: "Error saving result", variant: "destructive" });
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
          is_visible_to_subcontractor: true
        })
        .select(`*`)
        .single();

      if (error) throw error;
      
      // Fetch the sender's profile
      const { data: profile } = await supabase
        .from('profiles')
        .select('first_name, last_name')
        .eq('id', user.id)
        .single();
      
      setMessages(prev => [...prev, { ...data, profiles: profile }]);
      setNewMessage("");
    } catch (error) {
      toast({ title: "Error sending message", variant: "destructive" });
    } finally {
      setSendingMessage(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0 || !selectedEventId) return;

    setUploadingFiles(true);
    try {
      const formData = new FormData();
      formData.append('event_id', selectedEventId);
      formData.append('project_id', projectId);
      formData.append('subcontractor_company_id', subcontractorCompanyId);
      for (let i = 0; i < files.length; i++) {
        formData.append('files', files[i]);
      }

      const response = await supabase.functions.invoke('subcontractor-file-upload', { body: formData });
      if (response.error) throw response.error;

      await supabase.from('project_events').update({ photos_uploaded_at: new Date().toISOString() }).eq('id', selectedEventId);
      setEvents(prev => prev.map(e => e.id === selectedEventId ? { ...e, photos_uploaded_at: new Date().toISOString() } : e));
      toast({ title: "Files uploaded successfully" });
    } catch (error) {
      toast({ title: "Error uploading files", variant: "destructive" });
    } finally {
      setUploadingFiles(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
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

      {/* Split screen: event list (left) + event detail (right) */}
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
                    <Badge variant="outline" className="text-[10px]">{event.status}</Badge>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Calendar className="w-3 h-3" />
                    {format(parseISO(event.scheduled_start), "MMM d, yyyy h:mm a")}
                  </div>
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
                <CardContent className="p-4">
                  <EventProgressBar status={selectedEvent.status} />
                </CardContent>
              </Card>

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

              {/* Event Actions */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <Clock className="w-4 h-4" />
                    Event: {normalizeEventType(selectedEvent.event_type)} — {format(parseISO(selectedEvent.scheduled_start), "MMM d, yyyy h:mm a")}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {/* Status Update */}
                  <div className="space-y-1">
                    <Label className="text-xs">Update Status</Label>
                    <Select value={selectedEvent.status} onValueChange={(v) => handleStatusUpdate(selectedEvent.id, v)}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {EVENT_STATUSES.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Inspection Result */}
                  {selectedEvent.event_type.toLowerCase().includes('inspection') && 
                   (selectedEvent.status === 'Ready for Inspection' || selectedEvent.status === 'Inspection Passed' || selectedEvent.status === 'Correction Required') && (
                    <div className="space-y-1">
                      <Label className="text-xs">Inspection Result</Label>
                      <Select value={selectedEvent.inspection_result || ''} onValueChange={(v) => handleInspectionResult(selectedEvent.id, v)}>
                        <SelectTrigger><SelectValue placeholder="Select result..." /></SelectTrigger>
                        <SelectContent>
                          {INSPECTION_RESULTS.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                  )}

                  {/* File Upload */}
                  <div>
                    <input type="file" ref={fileInputRef} multiple accept="image/*,.pdf" className="hidden" onChange={handleFileUpload} />
                    <Button variant="outline" size="sm" className="w-full" onClick={() => fileInputRef.current?.click()} disabled={uploadingFiles}>
                      <Upload className="w-4 h-4 mr-2" />
                      {uploadingFiles ? 'Uploading...' : 'Upload Photos/Docs'}
                    </Button>
                    {selectedEvent.photos_uploaded_at && (
                      <p className="text-xs text-muted-foreground mt-1 text-center">
                        Last upload: {format(parseISO(selectedEvent.photos_uploaded_at), "MMM d, h:mm a")}
                      </p>
                    )}
                  </div>

                  {selectedEvent.notes && (
                    <p className="text-xs text-muted-foreground italic">Note: {selectedEvent.notes}</p>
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

          {/* Messages */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <MessageSquare className="w-4 h-4" />
                Messages
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {messages.length === 0 ? (
                  <p className="text-muted-foreground text-xs">No messages yet.</p>
                ) : (
                  messages.map((msg) => (
                    <div key={msg.id} className={`p-2 rounded-lg text-sm ${msg.author_type === 'subcontractor' ? 'bg-valoa-orange/10 ml-6' : 'bg-muted/50 mr-6'}`}>
                      <div className="flex items-center justify-between mb-0.5">
                        <span className="text-xs font-medium">{msg.profiles?.first_name} {msg.profiles?.last_name}</span>
                        <span className="text-[10px] text-muted-foreground">{format(parseISO(msg.created_at), "MMM d, h:mm a")}</span>
                      </div>
                      <p className="text-xs">{msg.content}</p>
                    </div>
                  ))
                )}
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
    </div>
  );
}
