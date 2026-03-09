import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  ArrowLeft, Phone, Mail, MapPin, Calendar, Clock, User, Zap, FileText, CheckCircle2, ListTodo,
  Save, ExternalLink, Upload, X
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { format, parseISO } from "date-fns";
import { useToast } from "@/hooks/use-toast";
import { ConcentricStatusRings } from "@/components/customer/ConcentricStatusRings";
import { getInstallProgress, getInstallStatusLabel } from "@/lib/installWorkflow";
import { getPermittingProgress, getPermittingStatusLabel } from "@/lib/permittingWorkflow";
import { getInitialFundingStatus, getFundingStatuses } from "@/lib/fundingWorkflow";
import {
  getCustomerMilestoneIndex,
  getCustomerProgress,
  getEstimatedCompletion,
  CUSTOMER_MILESTONES
} from "@/lib/customerMilestones";
import { LogOutcomeDialog } from "./LogOutcomeDialog";
import { LeadActivityFeed } from "./LeadActivityFeed";

interface RepCustomerDetailProps {
  customerId: string;
  initialTab?: string;
  onBack: () => void;
}

interface CustomerData {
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
  is_lead: boolean | null;
  lead_source_id: string | null;
  setter_id: string | null;
}

interface ProjectData {
  id: string;
  install_status: string | null;
  permitting_status: string | null;
  funding_milestone: string | null;
  finance_type: string | null;
  system_size: number | null;
  contract_value: number | null;
  net_ppw: number | null;
  sold_date: string | null;
  last_status_change: string | null;
  scheduled_survey_date: string | null;
  scheduled_install_date: string | null;
  customer_estimated_completion: string | null;
  panel_count: number | null;
  panel_name: string | null;
  inverter_name: string | null;
  inverter_count: number | null;
  address: string | null;
  city: string | null;
  state: string | null;
  sales_rep_name: string | null;
  sales_rep_email: string | null;
}

interface EventData {
  id: string;
  event_type: string;
  scheduled_start: string;
  scheduled_end: string;
  status: string | null;
  notes: string | null;
  inspection_required: boolean | null;
}

interface AppointmentData {
  id: string;
  scheduled_at: string;
  status: string | null;
  assigned_rep: string | null;
  location: string | null;
  notes: string | null;
  call_center_notes: string | null;
  language: string | null;
  lead_source: string | null;
}

export function RepCustomerDetail({ customerId, initialTab = "overview", onBack }: RepCustomerDetailProps) {
  const [customer, setCustomer] = useState<CustomerData | null>(null);
  const [projects, setProjects] = useState<ProjectData[]>([]);
  const [events, setEvents] = useState<EventData[]>([]);
  const [appointments, setAppointments] = useState<AppointmentData[]>([]);
  const [customerTasks, setCustomerTasks] = useState<{ id: string; title: string; description: string | null; status: string; created_at: string }[]>([]);
  const [redline, setRedline] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [outcomeDialogOpen, setOutcomeDialogOpen] = useState(false);
  const [selectedAppointmentId, setSelectedAppointmentId] = useState<string | null>(null);
  
  // Lead detail states
  const [leadSources, setLeadSources] = useState<{ id: string; name: string }[]>([]);
  const [leadNotes, setLeadNotes] = useState("");
  const [leadAvgBill, setLeadAvgBill] = useState("");
  const [leadUtilityUrl, setLeadUtilityUrl] = useState<string | null>(null);
  const [leadActivityId, setLeadActivityId] = useState<string | null>(null);
  const [editLeadStatus, setEditLeadStatus] = useState("");
  const [editLeadSourceId, setEditLeadSourceId] = useState("");
  const [savingLead, setSavingLead] = useState(false);
  const [uploadingBill, setUploadingBill] = useState(false);
  
  const { user } = useAuth();
  const { toast } = useToast();

  useEffect(() => {
    fetchData();
  }, [customerId]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [custRes, projRes, apptRes, tasksRes, leadSourcesRes, activityRes] = await Promise.all([
        supabase.from('customers').select('*').eq('id', customerId).maybeSingle(),
        supabase.from('projects').select('*').eq('customer_id', customerId),
        supabase.from('appointments').select('*').eq('customer_id', customerId).order('scheduled_at', { ascending: false }),
        supabase.from('project_tasks').select('id, title, description, status, created_at').eq('customer_id', customerId).in('status', ['open', 'in_progress']).order('created_at', { ascending: true }),
        supabase.from('lead_sources').select('id, name').eq('is_active', true),
        supabase.from('activities').select('id, content, metadata').eq('customer_id', customerId).eq('activity_type', 'lead_created').order('created_at', { ascending: false }).limit(1),
      ]);

      const cust = custRes.data;
      setCustomer(cust);
      setProjects(projRes.data || []);
      setAppointments(apptRes.data || []);
      setCustomerTasks(tasksRes.data || []);
      setLeadSources(leadSourcesRes.data || []);

      // Set lead detail states from customer + activity
      if (cust) {
        setEditLeadStatus(cust.lead_status || '');
        setEditLeadSourceId(cust.lead_source_id || '');
      }
      const activity = (activityRes.data || [])[0];
      if (activity) {
        setLeadActivityId(activity.id);
        const meta = activity.metadata as any;
        setLeadNotes(meta?.notes || '');
        setLeadAvgBill(meta?.avg_utility_bill || '');
        setLeadUtilityUrl(meta?.utility_bill_url || null);
      }

      // Fetch redline from sales rep
      const proj = (projRes.data || [])[0];
      if (proj?.sales_rep_name || proj?.sales_rep_email) {
        const { data: reps } = await supabase.from('sales_reps').select('name, email, redline, sales_org_id');
        const { data: orgs } = await supabase.from('sales_orgs').select('id, redline');
        const rep = (reps || []).find((r: any) => 
          (r.name && proj.sales_rep_name && r.name.toLowerCase() === proj.sales_rep_name.toLowerCase()) ||
          (r.email && proj.sales_rep_email && r.email.toLowerCase() === proj.sales_rep_email.toLowerCase())
        );
        let rl = (rep as any)?.redline || 0;
        if (!rl && (rep as any)?.sales_org_id) {
          const org = (orgs || []).find((o: any) => o.id === (rep as any).sales_org_id);
          rl = (org as any)?.redline || 0;
        }
        setRedline(rl || null);
      }

      // Fetch events for projects
      const projectIds = (projRes.data || []).map(p => p.id);
      if (projectIds.length > 0) {
        const { data: eventsData } = await supabase
          .from('project_events')
          .select('*')
          .in('project_id', projectIds)
          .order('scheduled_start', { ascending: true });
        setEvents(eventsData || []);
      }
    } catch (err) {
      console.error('Error fetching customer data:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleRequestReschedule = async (appointmentId: string) => {
    if (!user) return;
    try {
      const { error } = await supabase.from("reschedule_requests").insert({
        appointment_id: appointmentId,
        customer_id: customerId,
        requested_by: user.id,
        requested_by_email: user.email || null,
        reason: "Reschedule requested by sales rep",
        status: "pending",
      });
      if (error) throw error;
      toast({ title: "Reschedule request sent", description: "The setter team will be notified." });
    } catch (err: any) {
      console.error("Error creating reschedule request:", err);
      toast({ title: "Failed to send request", description: err.message, variant: "destructive" });
    }
  };

  const LEAD_STATUSES = ['New Lead', 'Scheduled', 'Re-Scheduled', 'Virtual', 'Sat', 'Credit Fail', 'DQ', 'No Show', 'No Sale', 'Canceled', 'Sale'];

  const handleSaveLeadDetails = async () => {
    if (!customer) return;
    setSavingLead(true);
    try {
      // Update customer status & lead source
      await supabase.from('customers').update({
        lead_status: editLeadStatus || null,
        lead_source_id: editLeadSourceId || null,
      }).eq('id', customer.id);

      // Update or create activity with notes/utility info
      const meta = {
        notes: leadNotes.trim() || null,
        avg_utility_bill: leadAvgBill.trim() || null,
        utility_bill_url: leadUtilityUrl,
      };
      const content = [
        leadNotes.trim() ? `Notes: ${leadNotes.trim()}` : null,
        leadAvgBill.trim() ? `Avg Utility Bill: ${leadAvgBill.trim()}` : null,
        leadUtilityUrl ? `Utility Bill: ${leadUtilityUrl}` : null,
      ].filter(Boolean).join(' | ');

      if (leadActivityId) {
        await supabase.from('activities').update({
          content: content || 'Lead details updated.',
          metadata: meta,
        }).eq('id', leadActivityId);
      } else if (content) {
        const { data: newAct } = await supabase.from('activities').insert({
          customer_id: customer.id,
          user_id: user!.id,
          activity_type: 'lead_created',
          content: content || 'Lead details added.',
          metadata: meta,
        }).select('id').single();
        if (newAct) setLeadActivityId(newAct.id);
      }

      toast({ title: "Lead details saved" });
      fetchData();
    } catch (err: any) {
      toast({ title: "Error saving", description: err.message, variant: "destructive" });
    } finally {
      setSavingLead(false);
    }
  };

  const handleUploadUtilityBill = async (file: File) => {
    if (!customer) return;
    setUploadingBill(true);
    try {
      const ext = file.name.split('.').pop();
      const filePath = `utility-bills/${customer.id}/${Date.now()}.${ext}`;
      const { error } = await supabase.storage.from('checkout-uploads').upload(filePath, file);
      if (error) throw error;
      const { data: urlData } = supabase.storage.from('checkout-uploads').getPublicUrl(filePath);
      setLeadUtilityUrl(urlData.publicUrl);
      toast({ title: "Utility bill uploaded" });
    } catch (err: any) {
      toast({ title: "Upload failed", description: err.message, variant: "destructive" });
    } finally {
      setUploadingBill(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4 p-4">
        <button onClick={onBack} className="text-sm text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1">
          <ArrowLeft className="w-4 h-4" /> Back
        </button>
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-muted rounded w-48" />
          <div className="h-64 bg-muted rounded" />
        </div>
      </div>
    );
  }

  if (!customer) {
    return (
      <div className="p-4">
        <button onClick={onBack} className="text-sm text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1">
          <ArrowLeft className="w-4 h-4" /> Back
        </button>
        <p className="text-muted-foreground mt-4">Customer not found.</p>
      </div>
    );
  }

  const project = projects[0]; // Primary project

  // Compute status ring data
  const installProgress = project ? getInstallProgress(project.install_status || '') : 0;
  const installLabel = project ? getInstallStatusLabel(project.install_status || '') : 'N/A';
  const permittingProgress = project ? getPermittingProgress(project.permitting_status || '') : 0;
  const permittingLabel = project ? getPermittingStatusLabel(project.permitting_status || '') : 'N/A';

  // Funding
  let fundingProgress = 0;
  let fundingLabel = 'N/A';
  if (project) {
    const track = (project.finance_type || 'lightreach').toLowerCase();
    const fundingStatusesMap = getFundingStatuses(track as any);
    const statusKeys = Object.keys(fundingStatusesMap);
    const currentFunding = project.funding_milestone || getInitialFundingStatus(track as any);
    const fundingIdx = statusKeys.indexOf(currentFunding);
    fundingProgress = fundingIdx >= 0 ? Math.round(((fundingIdx + 1) / statusKeys.length) * 100) : 0;
    const fundingStatusObj = fundingStatusesMap[currentFunding];
    fundingLabel = fundingStatusObj?.label || currentFunding;
  }

  // Customer milestone for overview
  const milestoneIdx = project ? getCustomerMilestoneIndex(project.install_status, project.permitting_status) : 0;
  const progress = getCustomerProgress(milestoneIdx);
  const currentMilestone = CUSTOMER_MILESTONES[milestoneIdx];
  const estimate = project ? getEstimatedCompletion(milestoneIdx, project.last_status_change, project.scheduled_survey_date, project.scheduled_install_date, project.customer_estimated_completion) : 'TBD';

  const upcomingEvents = events.filter(e => new Date(e.scheduled_start) >= new Date() && e.status !== 'Cancelled');
  const pastEvents = events.filter(e => new Date(e.scheduled_start) < new Date() || e.status === 'Cancelled');

  const leadDetailsCardJsx = (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <FileText className="w-4 h-4 text-primary" /> Lead Details
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Status</Label>
            <Select value={editLeadStatus} onValueChange={setEditLeadStatus}>
              <SelectTrigger>
                <SelectValue placeholder="Select status" />
              </SelectTrigger>
              <SelectContent>
                {LEAD_STATUSES.map(s => (
                  <SelectItem key={s} value={s}>{s}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Lead Source</Label>
            <Select value={editLeadSourceId} onValueChange={setEditLeadSourceId}>
              <SelectTrigger>
                <SelectValue placeholder="Select source" />
              </SelectTrigger>
              <SelectContent>
                {leadSources.map(s => (
                  <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Avg. Utility Bill</Label>
          <Input value={leadAvgBill} onChange={e => setLeadAvgBill(e.target.value)} placeholder="$150/mo" />
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Notes</Label>
          <Textarea value={leadNotes} onChange={e => setLeadNotes(e.target.value)} placeholder="Lead notes..." rows={3} />
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Utility Bill</Label>
          {leadUtilityUrl ? (
            <div className="flex items-center gap-2 p-2 bg-muted rounded-md text-sm">
              <a href={leadUtilityUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-primary hover:underline truncate flex-1">
                <ExternalLink className="w-3 h-3 flex-shrink-0" /> View uploaded bill
              </a>
              <Button variant="ghost" size="icon" className="h-6 w-6 flex-shrink-0" onClick={() => setLeadUtilityUrl(null)}>
                <X className="w-4 h-4" />
              </Button>
            </div>
          ) : (
            <label className="flex items-center gap-2 p-3 border border-dashed border-border rounded-md cursor-pointer hover:bg-muted/50 transition-colors">
              <Upload className="w-4 h-4 text-muted-foreground" />
              <span className="text-sm text-muted-foreground">{uploadingBill ? 'Uploading...' : 'Click to upload'}</span>
              <input
                type="file"
                className="hidden"
                accept="image/*,.pdf"
                disabled={uploadingBill}
                onChange={e => {
                  const file = e.target.files?.[0];
                  if (file) handleUploadUtilityBill(file);
                }}
              />
            </label>
          )}
        </div>

        <Button className="w-full gap-2" onClick={handleSaveLeadDetails} disabled={savingLead}>
          <Save className="w-4 h-4" />
          {savingLead ? "Saving..." : "Save Lead Details"}
        </Button>
      </CardContent>
    </Card>
  );

  return (
    <div className="space-y-4 p-4 md:p-6 max-w-5xl mx-auto">
      <button onClick={onBack} className="text-sm text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1">
        <ArrowLeft className="w-4 h-4" /> Back
      </button>

      {/* Header */}
      <div>
        <h2 className="text-xl font-bold">{customer.first_name} {customer.last_name}</h2>
        <p className="text-muted-foreground flex items-center gap-1">
          <MapPin className="w-3 h-3" />
          {(() => {
            const addr = customer.address;
            const isTbd = !addr || addr.trim().toUpperCase() === 'TBD';
            const displayAddr = isTbd && appointments.length > 0
              ? appointments.find(a => a.location && a.location !== 'TBD')?.location || addr
              : addr;
            return `${displayAddr}${customer.city ? `, ${customer.city}` : ''}${customer.state ? `, ${customer.state}` : ''} ${customer.zip || ''}`;
          })()}
        </p>
        {customer.is_lead && (
          <Badge variant="outline" className="mt-1 capitalize">{customer.lead_status || 'Lead'}</Badge>
        )}
      </div>

      <Tabs defaultValue={initialTab} className="space-y-4">
        <TabsList className="w-full justify-start">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="events">Events</TabsTrigger>
          <TabsTrigger value="contact">Contact</TabsTrigger>
        </TabsList>

        {/* OVERVIEW TAB */}
        <TabsContent value="overview" className="space-y-4">
          {project ? (
            <>
              {/* Status Rings */}
              <Card>
                <CardContent className="p-2">
                  <ConcentricStatusRings
                    installProgress={installProgress}
                    permittingProgress={permittingProgress}
                    fundingProgress={fundingProgress}
                    installStatus={installLabel}
                    permittingStatus={permittingLabel}
                    fundingStatus={fundingLabel}
                  />
                </CardContent>
              </Card>

              {/* Current Milestone */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Current Milestone</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-2 text-sm">
                    <div className="w-3 h-3 rounded-full bg-sky-400 animate-pulse flex-shrink-0" />
                    <span className="font-semibold text-base">{currentMilestone?.label}</span>
                  </div>
                  <div className="mt-4 text-sm">
                    <p className="text-muted-foreground">Estimated Completion</p>
                    <p className="font-semibold">{estimate}</p>
                  </div>
                </CardContent>
              </Card>

              {/* System Info */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Zap className="w-4 h-4 text-sky-400" /> System Details
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-sm space-y-2">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <p className="text-muted-foreground">System Size</p>
                      <p className="font-semibold">{project.system_size ? `${project.system_size} kW` : '—'}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Panel Count</p>
                      <p className="font-semibold">{project.panel_count || '—'}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Panels</p>
                      <p className="font-semibold">{project.panel_name || '—'}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Inverter</p>
                      <p className="font-semibold">{project.inverter_name || '—'}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Finance Type</p>
                      <p className="font-semibold capitalize">{project.finance_type || '—'}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Sold Date</p>
                      <p className="font-semibold">{project.sold_date ? format(parseISO(project.sold_date), 'MMM d, yyyy') : '—'}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Financials & Commission */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <FileText className="w-4 h-4 text-primary" /> Financials & Commission
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-sm space-y-2">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <p className="text-muted-foreground">System Size</p>
                      <p className="font-semibold">{project.system_size ? `${project.system_size} kW` : '—'}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Contract Value</p>
                      <p className="font-semibold">{project.contract_value ? `$${project.contract_value.toLocaleString()}` : '—'}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Net PPW</p>
                      <p className="font-semibold">{project.net_ppw ? `$${project.net_ppw.toFixed(2)}` : '—'}</p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Redline</p>
                      <p className="font-semibold">{redline ? `$${redline.toFixed(2)}` : '—'}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
              {/* Tasks Card */}
              {customerTasks.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base flex items-center gap-2">
                      <ListTodo className="w-4 h-4" /> Tasks
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {customerTasks.map(task => (
                      <div key={task.id} className="flex items-start gap-3 p-3 rounded-lg bg-muted/30">
                        <Clock className="w-4 h-4 text-muted-foreground mt-0.5 flex-shrink-0" />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium">{task.title}</p>
                          {task.description && <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{task.description}</p>}
                          <p className="text-xs text-muted-foreground mt-1">{format(parseISO(task.created_at), 'MMM d, yyyy')}</p>
                        </div>
                        <Badge variant="outline" className="capitalize text-xs flex-shrink-0">{task.status.replace('_', ' ')}</Badge>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}
              {/* Lead Details Card - shown for all leads */}
              {customer.is_lead && leadDetailsCardJsx}
            </>
          ) : (
            <>
              <Card>
                <CardContent className="py-8 text-center text-muted-foreground">
                  No project found for this customer. This is a lead without an active project yet.
                </CardContent>
              </Card>
              {/* Lead Details Card for leads without projects */}
              {customer.is_lead && leadDetailsCardJsx}
              {/* Tasks Card even for leads without project */}
              {customerTasks.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base flex items-center gap-2">
                      <ListTodo className="w-4 h-4" /> Tasks
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {customerTasks.map(task => (
                      <div key={task.id} className="flex items-start gap-3 p-3 rounded-lg bg-muted/30">
                        <Clock className="w-4 h-4 text-muted-foreground mt-0.5 flex-shrink-0" />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium">{task.title}</p>
                          {task.description && <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{task.description}</p>}
                          <p className="text-xs text-muted-foreground mt-1">{format(parseISO(task.created_at), 'MMM d, yyyy')}</p>
                        </div>
                        <Badge variant="outline" className="capitalize text-xs flex-shrink-0">{task.status.replace('_', ' ')}</Badge>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}
            </>
          )}
        </TabsContent>

        {/* EVENTS TAB */}
        <TabsContent value="events" className="space-y-4">
          {/* Appointments */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Calendar className="w-4 h-4" /> Appointments
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {appointments.length === 0 ? (
                <p className="text-sm text-muted-foreground">No appointments</p>
              ) : appointments.map(apt => (
                <div key={apt.id} className="flex items-start gap-3 p-3 rounded-lg bg-muted/30">
                  <div className="w-12 h-12 rounded-lg bg-primary/20 flex flex-col items-center justify-center flex-shrink-0">
                    <span className="text-[10px] text-muted-foreground">{format(parseISO(apt.scheduled_at), 'MMM')}</span>
                    <span className="text-lg font-bold text-primary">{format(parseISO(apt.scheduled_at), 'd')}</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="capitalize text-xs">{apt.status || 'Scheduled'}</Badge>
                      {apt.lead_source && <span className="text-xs text-muted-foreground">{apt.lead_source}</span>}
                    </div>
                    <p className="text-sm mt-1 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {(() => {
                        const d = parseISO(apt.scheduled_at);
                        const h = d.getUTCHours();
                        const m = d.getUTCMinutes();
                        if (h === 0 && m === 0) return 'Time TBD';
                        const hour12 = h % 12 || 12;
                        const ampm = h >= 12 ? 'PM' : 'AM';
                        return `${hour12}:${m.toString().padStart(2, '0')} ${ampm}`;
                      })()}
                    </p>
                    {apt.location && <p className="text-xs text-muted-foreground mt-0.5">{apt.location}</p>}
                    {apt.call_center_notes && <p className="text-xs text-muted-foreground mt-1 italic">Notes: {apt.call_center_notes}</p>}
                    {apt.assigned_rep && <p className="text-xs text-muted-foreground mt-0.5">Rep: {apt.assigned_rep}</p>}
                    <div className="flex gap-2 mt-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedAppointmentId(apt.id);
                          setOutcomeDialogOpen(true);
                        }}
                      >
                        <FileText className="w-3 h-3 mr-1" /> Log Outcome
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRequestReschedule(apt.id);
                        }}
                      >
                        <Clock className="w-3 h-3 mr-1" /> Request Reschedule
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Project Events */}
          {events.length > 0 && (
            <>
              {upcomingEvents.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Upcoming Events</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {upcomingEvents.map(ev => (
                      <div key={ev.id} className="flex items-start gap-3 p-3 rounded-lg bg-muted/30">
                        <div className="w-12 h-12 rounded-lg bg-sky-500/20 flex flex-col items-center justify-center flex-shrink-0">
                          <span className="text-[10px] text-muted-foreground">{format(parseISO(ev.scheduled_start), 'MMM')}</span>
                          <span className="text-lg font-bold text-sky-400">{format(parseISO(ev.scheduled_start), 'd')}</span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-sm capitalize">{ev.event_type.replace(/_/g, ' ')}</p>
                          <p className="text-xs text-muted-foreground">
                            {format(parseISO(ev.scheduled_start), 'h:mm a')} – {format(parseISO(ev.scheduled_end), 'h:mm a')}
                          </p>
                          <Badge variant="outline" className="text-xs mt-1">{ev.status || 'Scheduled'}</Badge>
                          {ev.notes && <p className="text-xs text-muted-foreground mt-1">{ev.notes}</p>}
                        </div>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}

              {pastEvents.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base text-muted-foreground">Past Events</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {pastEvents.map(ev => (
                      <div key={ev.id} className="flex items-start gap-3 p-3 rounded-lg bg-muted/20 opacity-60">
                        <div className="w-12 h-12 rounded-lg bg-muted flex flex-col items-center justify-center flex-shrink-0">
                          <span className="text-[10px] text-muted-foreground">{format(parseISO(ev.scheduled_start), 'MMM')}</span>
                          <span className="text-lg font-bold">{format(parseISO(ev.scheduled_start), 'd')}</span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-sm capitalize">{ev.event_type.replace(/_/g, ' ')}</p>
                          <Badge variant="outline" className="text-xs mt-1">{ev.status || 'Completed'}</Badge>
                        </div>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}
            </>
          )}

          {events.length === 0 && appointments.length === 0 && (
            <Card>
              <CardContent className="py-8 text-center text-muted-foreground">
                No events or appointments found.
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* CONTACT TAB */}
        <TabsContent value="contact" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <User className="w-4 h-4" /> Contact Information
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-3">
                {customer.phone && (
                  <a href={`tel:${customer.phone}`} className="flex items-center gap-3 p-3 rounded-lg bg-muted/30 hover:bg-muted/50 transition-colors">
                    <div className="w-10 h-10 rounded-full bg-green-500/20 flex items-center justify-center">
                      <Phone className="w-5 h-5 text-green-400" />
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Phone</p>
                      <p className="font-semibold">{customer.phone}</p>
                    </div>
                  </a>
                )}
                {customer.email && (
                  <a href={`mailto:${customer.email}`} className="flex items-center gap-3 p-3 rounded-lg bg-muted/30 hover:bg-muted/50 transition-colors">
                    <div className="w-10 h-10 rounded-full bg-blue-500/20 flex items-center justify-center">
                      <Mail className="w-5 h-5 text-blue-400" />
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Email</p>
                      <p className="font-semibold">{customer.email}</p>
                    </div>
                  </a>
                )}
                <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/30">
                  <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center">
                    <MapPin className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Address</p>
                    <p className="font-semibold">{customer.address}</p>
                    <p className="text-sm text-muted-foreground">
                      {[customer.city, customer.state, customer.zip].filter(Boolean).join(', ')}
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {selectedAppointmentId && (
        <LogOutcomeDialog
          open={outcomeDialogOpen}
          onOpenChange={setOutcomeDialogOpen}
          appointmentId={selectedAppointmentId}
          customerId={customerId}
          onSuccess={fetchData}
        />
      )}
    </div>
  );
}
