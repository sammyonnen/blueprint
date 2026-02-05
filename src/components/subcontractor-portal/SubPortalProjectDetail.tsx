import { useEffect, useState, useRef } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  ArrowLeft,
  MapPin,
  Zap,
  Battery,
  Package,
  Calendar,
  MessageSquare,
  Upload,
  Send,
  User,
  Clock,
  CheckCircle2,
  AlertCircle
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

const EVENT_STATUSES = ['Scheduled', 'In Progress', 'Completed', 'Correction Required', 'Cancelled'];
const INSPECTION_RESULTS = ['Pass', 'Fail'];

const EVENT_TYPE_COLORS: Record<string, string> = {
  'Install': 'bg-valoa-teal text-white',
  'Site Survey': 'bg-valoa-gold text-black',
  'Service': 'bg-blue-500 text-white',
  'Correction': 'bg-red-500 text-white',
  'Inspection': 'bg-purple-500 text-white',
};

const STATUS_COLORS: Record<string, string> = {
  'Scheduled': 'bg-blue-500/20 text-blue-500 border-blue-500/30',
  'In Progress': 'bg-yellow-500/20 text-yellow-500 border-yellow-500/30',
  'Completed': 'bg-green-500/20 text-green-500 border-green-500/30',
  'Correction Required': 'bg-red-500/20 text-red-500 border-red-500/30',
  'Cancelled': 'bg-gray-500/20 text-gray-500 border-gray-500/30',
};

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

  const fetchProjectData = async () => {
    setLoading(true);
    try {
      // Fetch project with customer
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

      // Fetch events
      const { data: eventsData, error: eventsError } = await supabase
        .from('project_events')
        .select('*')
        .eq('project_id', projectId)
        .order('scheduled_start', { ascending: true });

      if (eventsError) throw eventsError;
      setEvents(eventsData || []);

      // Fetch messages visible to subcontractor
      const { data: messagesData, error: messagesError } = await supabase
        .from('project_messages')
        .select(`
          *,
          profiles:author_id(first_name, last_name)
        `)
        .eq('project_id', projectId)
        .order('created_at', { ascending: true });

      if (messagesError) throw messagesError;
      setMessages(messagesData || []);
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
        .update({ 
          status: newStatus,
          status_updated_at: new Date().toISOString()
        })
        .eq('id', eventId);

      if (error) throw error;

      setEvents(prev => prev.map(e => 
        e.id === eventId 
          ? { ...e, status: newStatus, status_updated_at: new Date().toISOString() }
          : e
      ));
      toast({ title: "Status updated" });
    } catch (error) {
      console.error('Error updating status:', error);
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

      setEvents(prev => prev.map(e => 
        e.id === eventId ? { ...e, inspection_result: result } : e
      ));
      toast({ title: "Inspection result saved" });
    } catch (error) {
      console.error('Error saving inspection result:', error);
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
        .select(`
          *,
          profiles:author_id(first_name, last_name)
        `)
        .single();

      if (error) throw error;

      setMessages(prev => [...prev, data]);
      setNewMessage("");
      toast({ title: "Message sent" });
    } catch (error) {
      console.error('Error sending message:', error);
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

      // Call edge function to handle upload via webhook
      const response = await supabase.functions.invoke('subcontractor-file-upload', {
        body: formData
      });

      if (response.error) throw response.error;

      // Update event with photos_uploaded_at
      await supabase
        .from('project_events')
        .update({ photos_uploaded_at: new Date().toISOString() })
        .eq('id', selectedEventId);

      setEvents(prev => prev.map(e => 
        e.id === selectedEventId 
          ? { ...e, photos_uploaded_at: new Date().toISOString() }
          : e
      ));

      toast({ title: "Files uploaded successfully" });
    } catch (error) {
      console.error('Error uploading files:', error);
      toast({ title: "Error uploading files", variant: "destructive" });
    } finally {
      setUploadingFiles(false);
      setSelectedEventId(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const getBatteryInfo = (adders: Json | null): string | null => {
    if (!adders || !Array.isArray(adders)) return null;
    const batteryAdder = (adders as any[]).find((a) => 
      a?.name?.toLowerCase()?.includes('battery') || 
      a?.name?.toLowerCase()?.includes('powerwall') ||
      a?.name?.toLowerCase()?.includes('q save')
    );
    return batteryAdder?.name || null;
  };

  const getBillableAdders = (adders: Json | null): any[] => {
    if (!adders || !Array.isArray(adders)) return [];
    return (adders as any[]).filter((a) => {
      const name = typeof a === 'string' ? a : a?.name;
      if (!name) return false;
      const lowerName = name.toLowerCase();
      return !lowerName.includes('monitoring') && 
             !lowerName.includes('survey') &&
             !lowerName.includes('concierge') &&
             !lowerName.includes('amp home') &&
             !lowerName.includes('amp smart');
    }).map(a => typeof a === 'string' ? { name: a } : a);
  };

  if (loading) {
    return (
      <div className="p-4 md:p-6">
        <div className="animate-pulse text-muted-foreground">Loading project...</div>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="p-4 md:p-6">
        <Button variant="ghost" onClick={onBack} className="mb-4">
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Projects
        </Button>
        <p className="text-muted-foreground">Project not found.</p>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 space-y-4">
      {/* Back Button */}
      <Button variant="ghost" onClick={onBack} className="mb-2">
        <ArrowLeft className="w-4 h-4 mr-2" />
        Back to Projects
      </Button>

      {/* Project Overview */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg">Project Overview</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center gap-2">
            <User className="w-4 h-4 text-muted-foreground" />
            <span className="font-medium">
              {project.customers.first_name} {project.customers.last_name}
            </span>
          </div>
          <div className="flex items-start gap-2">
            <MapPin className="w-4 h-4 text-muted-foreground mt-0.5" />
            <div className="text-sm text-muted-foreground">
              <p>{project.address || project.customers.address}</p>
              <p>{project.city || project.customers.city}, {project.state || project.customers.state} {project.zip || project.customers.zip}</p>
            </div>
          </div>
          {project.system_size && (
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-valoa-gold" />
              <span className="text-sm">{project.system_size} kW System</span>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Equipment Section */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg">Equipment</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-muted-foreground">Panels</p>
              <p className="font-medium">{project.panel_count || 0}x {project.panel_name || 'N/A'}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Inverter</p>
              <p className="font-medium">{project.inverter_count || 1}x {project.inverter_name || 'N/A'}</p>
            </div>
          </div>
          
          {getBatteryInfo(project.adders) && (
            <div className="flex items-center gap-2 p-3 bg-valoa-teal/10 rounded-lg">
              <Battery className="w-5 h-5 text-valoa-teal" />
              <span className="font-medium text-valoa-teal">{getBatteryInfo(project.adders)}</span>
            </div>
          )}

          {getBillableAdders(project.adders).length > 0 && (
            <div>
              <p className="text-sm text-muted-foreground mb-2">Billable Adders</p>
              <div className="flex flex-wrap gap-2">
                {getBillableAdders(project.adders).map((adder: any, idx) => (
                  <Badge key={idx} variant="outline">
                    {adder.name}
                  </Badge>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Events Section */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center gap-2">
            <Calendar className="w-5 h-5" />
            Scheduled Events
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {events.length === 0 ? (
            <p className="text-muted-foreground text-sm">No events scheduled.</p>
          ) : (
            events.map((event) => (
              <div key={event.id} className="border rounded-lg p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <Badge className={EVENT_TYPE_COLORS[event.event_type] || 'bg-muted'}>
                      {event.event_type}
                    </Badge>
                    <div className="flex items-center gap-2 mt-2 text-sm text-muted-foreground">
                      <Clock className="w-3 h-3" />
                      {format(parseISO(event.scheduled_start), "MMM d, yyyy 'at' h:mm a")}
                    </div>
                  </div>
                  <Badge variant="outline" className={STATUS_COLORS[event.status] || ''}>
                    {event.status}
                  </Badge>
                </div>

                {/* Status Update */}
                <div className="space-y-2">
                  <Label className="text-sm">Update Status</Label>
                  <Select
                    value={event.status}
                    onValueChange={(value) => handleStatusUpdate(event.id, value)}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {EVENT_STATUSES.map((status) => (
                        <SelectItem key={status} value={status}>
                          {status}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Inspection Result (only for Inspection events when completed) */}
                {event.event_type === 'Inspection' && 
                 (event.status === 'Completed' || event.status === 'Correction Required') && (
                  <div className="space-y-2">
                    <Label className="text-sm">Inspection Result</Label>
                    <Select
                      value={event.inspection_result || ''}
                      onValueChange={(value) => handleInspectionResult(event.id, value)}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Select result..." />
                      </SelectTrigger>
                      <SelectContent>
                        {INSPECTION_RESULTS.map((result) => (
                          <SelectItem key={result} value={result}>
                            {result === 'Pass' && <CheckCircle2 className="w-4 h-4 inline mr-2 text-green-500" />}
                            {result === 'Fail' && <AlertCircle className="w-4 h-4 inline mr-2 text-red-500" />}
                            {result}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                {/* File Upload */}
                <div className="pt-2">
                  <input
                    type="file"
                    ref={fileInputRef}
                    multiple
                    accept="image/*,.pdf"
                    className="hidden"
                    onChange={handleFileUpload}
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setSelectedEventId(event.id);
                      fileInputRef.current?.click();
                    }}
                    disabled={uploadingFiles}
                    className="w-full"
                  >
                    <Upload className="w-4 h-4 mr-2" />
                    {uploadingFiles && selectedEventId === event.id ? 'Uploading...' : 'Upload Photos/Docs'}
                  </Button>
                  {event.photos_uploaded_at && (
                    <p className="text-xs text-muted-foreground mt-1 text-center">
                      Last upload: {format(parseISO(event.photos_uploaded_at), "MMM d, h:mm a")}
                    </p>
                  )}
                </div>

                {event.notes && (
                  <p className="text-sm text-muted-foreground italic">Note: {event.notes}</p>
                )}
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* Messages Section */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center gap-2">
            <MessageSquare className="w-5 h-5" />
            Messages
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Message List */}
          <div className="space-y-3 max-h-64 overflow-y-auto">
            {messages.length === 0 ? (
              <p className="text-muted-foreground text-sm">No messages yet.</p>
            ) : (
              messages.map((message) => (
                <div 
                  key={message.id} 
                  className={`p-3 rounded-lg ${
                    message.author_type === 'subcontractor' 
                      ? 'bg-valoa-orange/10 ml-8' 
                      : 'bg-muted/50 mr-8'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-medium">
                      {message.profiles?.first_name} {message.profiles?.last_name}
                      {message.author_type === 'internal' && (
                        <Badge variant="secondary" className="ml-2 text-xs">Internal</Badge>
                      )}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {format(parseISO(message.created_at), "MMM d, h:mm a")}
                    </span>
                  </div>
                  <p className="text-sm">{message.content}</p>
                </div>
              ))
            )}
          </div>

          {/* Send Message */}
          <div className="flex gap-2">
            <Textarea
              placeholder="Type a message..."
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              className="min-h-[60px]"
            />
            <Button 
              onClick={handleSendMessage}
              disabled={!newMessage.trim() || sendingMessage}
              className="gradient-valoa"
            >
              <Send className="w-4 h-4" />
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
