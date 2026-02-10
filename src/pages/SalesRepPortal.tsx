import { useState, useEffect, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  Search,
  Phone,
  Mail,
  DollarSign,
  TrendingUp,
  Award,
  Users,
  Calendar as CalendarIcon,
  Briefcase,
  Clock,
  MapPin
} from "lucide-react";
import { format, startOfMonth, startOfYear, isAfter, isBefore, parseISO, isSameMonth, isSameYear } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { SalesPortalLayout } from "@/components/sales-portal/SalesPortalLayout";
import { useNavigate } from "react-router-dom";
import { useToast } from "@/hooks/use-toast";
import { 
  getCustomerMilestoneIndex, 
  getCustomerProgress,
  getEstimatedCompletion,
  CUSTOMER_MILESTONES 
} from "@/lib/customerMilestones";
import { Progress } from "@/components/ui/progress";

// Commission calculation helpers (matching Accounting page logic)
const INSTALL_STATUSES_FOR_M1 = [
  'PENDING WELCOME CALL', 'READY FOR SITE SURVEY', 'SITE SURVEY SCHEDULED', 'REVIEW SITE SURVEY',
  'READY FOR DESIGN', 'SUBMITTED TO DESIGN', 'PENDING PERMIT', 'ASSIGN & SCHEDULE INSTALL',
  'ORDER MATERIALS', 'INSTALL SCHEDULED', 'INSTALL IN PROGRESS', 'READY FOR INSPECTION',
  'AHJ INSPECTION SCHEDULED', 'PENDING CONTRACT APPROVAL', 'AHJ INSPECTION FAILED',
  'AHJ RE-INSP. SCHEDULED', 'PENDING UTILITY SUBMISSION', 'UTILITY INSP. REQUESTED',
  'UTILITY INSPECTION FAILED', 'UTILITY RE-INSP. SCHEDULED', 'PENDING PTO',
  'PENDING FUNDING (M3)', 'COMPLETE'
];

interface RepProject {
  id: string;
  customer_id: string;
  install_status: string | null;
  permitting_status: string | null;
  system_size: number | null;
  panel_count: number | null;
  panel_name: string | null;
  inverter_name: string | null;
  inverter_count: number | null;
  finance_type: string | null;
  contract_value: number | null;
  net_ppw: number | null;
  lender: string | null;
  sold_date: string | null;
  last_status_change: string | null;
  scheduled_survey_date: string | null;
  scheduled_install_date: string | null;
  customer_estimated_completion: string | null;
  deal_status: string | null;
  sales_rep_name: string | null;
  sales_rep_email: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  equipment: any;
  adders: any;
  customer: {
    id: string;
    first_name: string;
    last_name: string;
    email: string | null;
    phone: string | null;
    address: string;
  } | null;
}

interface RepLead {
  id: string;
  first_name: string;
  last_name: string;
  email: string | null;
  phone: string | null;
  address: string;
  lead_status: string | null;
  created_at: string | null;
  last_contacted_at: string | null;
  is_lead: boolean | null;
}

interface RepAppointment {
  id: string;
  scheduled_at: string;
  status: string | null;
  type: string | null;
  duration: number | null;
  notes: string | null;
  customer: {
    id: string;
    first_name: string;
    last_name: string;
    address: string;
    phone: string | null;
  } | null;
}

interface RepEvent {
  id: string;
  event_type: string;
  scheduled_start: string;
  scheduled_end: string;
  status: string | null;
  notes: string | null;
  project: {
    id: string;
    address: string | null;
    customer: {
      first_name: string;
      last_name: string;
    } | null;
  } | null;
}

export default function SalesRepPortal() {
  const { user, profile, signOut, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [activeTab, setActiveTab] = useState("leads");
  const [loading, setLoading] = useState(true);

  // Data states
  const [leads, setLeads] = useState<RepLead[]>([]);
  const [appointments, setAppointments] = useState<RepAppointment[]>([]);
  const [projects, setProjects] = useState<RepProject[]>([]);
  const [events, setEvents] = useState<RepEvent[]>([]);
  const [salesReps, setSalesReps] = useState<{ name: string; redline: number | null; sales_org_id: string | null }[]>([]);
  const [salesOrgs, setSalesOrgs] = useState<{ id: string; redline: number | null }[]>([]);
  const [payments, setPayments] = useState<{ project_id: string; milestone: string; payment_status: string }[]>([]);

  // Search states
  const [leadSearch, setLeadSearch] = useState("");
  const [projectSearch, setProjectSearch] = useState("");

  // Selected project for detail view
  const [selectedProject, setSelectedProject] = useState<RepProject | null>(null);

  const repEmail = user?.email || "";
  const repName = profile ? `${profile.first_name || ''} ${profile.last_name || ''}`.trim() : repEmail;

  useEffect(() => {
    if (!authLoading && repEmail) {
      fetchAllData();
    }
  }, [authLoading, repEmail]);

  const fetchAllData = async () => {
    setLoading(true);
    try {
      const [leadsRes, appointmentsRes, projectsRes, eventsRes, repsRes, orgsRes, paymentsRes] = await Promise.all([
        // Leads: customers assigned to this rep via email match on sales_reps
        supabase
          .from('customers')
          .select('id, first_name, last_name, email, phone, address, lead_status, created_at, last_contacted_at, is_lead')
          .eq('is_lead', true)
          .order('created_at', { ascending: false }),

        // Appointments for this rep
        supabase
          .from('appointments')
          .select('id, scheduled_at, status, type, duration, notes, customer:customers(id, first_name, last_name, address, phone)')
          .order('scheduled_at', { ascending: false }),

        // Projects where sales_rep_email matches
        supabase
          .from('projects')
          .select(`
            id, customer_id, install_status, permitting_status, system_size, panel_count, panel_name,
            inverter_name, inverter_count, finance_type, contract_value, net_ppw, lender,
            sold_date, last_status_change, scheduled_survey_date, scheduled_install_date,
            customer_estimated_completion, deal_status, sales_rep_name, sales_rep_email,
            address, city, state, equipment, adders,
            customer:customers(id, first_name, last_name, email, phone, address)
          `)
          .eq('sales_rep_email', repEmail)
          .order('sold_date', { ascending: false, nullsFirst: false }),

        // Calendar events for rep's projects
        supabase
          .from('project_events')
          .select('id, event_type, scheduled_start, scheduled_end, status, notes, project:projects(id, address, customer:customers(first_name, last_name))')
          .order('scheduled_start', { ascending: true }),

        supabase.from('sales_reps').select('name, redline, sales_org_id'),
        supabase.from('sales_orgs').select('id, redline'),
        supabase.from('project_payments').select('project_id, milestone, payment_status'),
      ]);

      // Filter leads by assigned rep (match through appointments or sales_rep_email)
      setLeads(leadsRes.data || []);

      // Filter appointments by matching rep email
      setAppointments((appointmentsRes.data || []).map(a => ({
        ...a,
        customer: Array.isArray(a.customer) ? a.customer[0] : a.customer,
      })));

      // Process projects  
      const processedProjects = (projectsRes.data || []).map(p => ({
        ...p,
        customer: Array.isArray(p.customer) ? p.customer[0] : p.customer,
      }));
      setProjects(processedProjects);

      // Filter events to only rep's projects
      const repProjectIds = new Set(processedProjects.map(p => p.id));
      const repEvents = (eventsRes.data || [])
        .map(e => ({
          ...e,
          project: Array.isArray(e.project) ? e.project[0] : e.project,
        }))
        .filter(e => e.project && repProjectIds.has(e.project.id));
      setEvents(repEvents);

      setSalesReps(repsRes.data || []);
      setSalesOrgs(orgsRes.data || []);
      setPayments(paymentsRes.data || []);
    } catch (error) {
      console.error('Error fetching rep data:', error);
      toast({ title: "Error loading data", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  // Active projects = sold, not Complete
  const activeProjects = useMemo(() => 
    projects.filter(p => p.deal_status !== 'Complete' && p.deal_status !== 'Cancelled' && p.deal_status !== 'Voided'),
    [projects]
  );

  // Commission calculations (matching Accounting logic)
  const commissionData = useMemo(() => {
    const installScheduledIdx = INSTALL_STATUSES_FOR_M1.indexOf('INSTALL SCHEDULED');
    let mtd = 0, ytd = 0;
    const now = new Date();

    projects.forEach(p => {
      const rep = salesReps.find(r => r.name?.toLowerCase() === p.sales_rep_name?.toLowerCase());
      let redline = rep?.redline || 0;
      if (!redline && rep?.sales_org_id) {
        const org = salesOrgs.find(o => o.id === rep.sales_org_id);
        redline = org?.redline || 0;
      }

      const netPpw = p.net_ppw || 0;
      const systemSize = p.system_size || 0;
      const totalCommission = (netPpw - redline) * systemSize * 1000;
      if (totalCommission <= 0) return;

      // M1 (80%) is owed when past install scheduled
      const currentIdx = INSTALL_STATUSES_FOR_M1.indexOf(p.install_status || '');
      const m1Paid = payments.find(pay => pay.project_id === p.id && pay.milestone === 'Commission M1' && pay.payment_status === 'paid');
      
      if (currentIdx >= installScheduledIdx && currentIdx !== -1) {
        const m1Amount = totalCommission * 0.8;
        if (m1Paid && p.sold_date) {
          const soldDate = parseISO(p.sold_date);
          if (isSameMonth(soldDate, now) && isSameYear(soldDate, now)) mtd += m1Amount;
          if (isSameYear(soldDate, now)) ytd += m1Amount;
        }
      }

      // M2 (20%) at completion
      const m2Paid = payments.find(pay => pay.project_id === p.id && pay.milestone === 'Commission M2' && pay.payment_status === 'paid');
      if (p.install_status === 'COMPLETE' && m2Paid && p.sold_date) {
        const m2Amount = totalCommission * 0.2;
        const soldDate = parseISO(p.sold_date);
        if (isSameMonth(soldDate, now) && isSameYear(soldDate, now)) mtd += m2Amount;
        if (isSameYear(soldDate, now)) ytd += m2Amount;
      }
    });

    return { mtd, ytd };
  }, [projects, salesReps, salesOrgs, payments]);

  // Estimated M1/M2 for a project
  const getProjectCommission = (p: RepProject) => {
    const rep = salesReps.find(r => r.name?.toLowerCase() === p.sales_rep_name?.toLowerCase());
    let redline = rep?.redline || 0;
    if (!redline && rep?.sales_org_id) {
      const org = salesOrgs.find(o => o.id === rep.sales_org_id);
      redline = org?.redline || 0;
    }
    const total = ((p.net_ppw || 0) - redline) * (p.system_size || 0) * 1000;
    return { m1: total * 0.8, m2: total * 0.2, total };
  };

  // Filtered leads
  const filteredLeads = useMemo(() => {
    if (!leadSearch) return leads;
    const s = leadSearch.toLowerCase();
    return leads.filter(l =>
      `${l.first_name} ${l.last_name}`.toLowerCase().includes(s) ||
      l.email?.toLowerCase().includes(s) ||
      l.address?.toLowerCase().includes(s)
    );
  }, [leads, leadSearch]);

  // Filtered projects
  const filteredProjects = useMemo(() => {
    if (!projectSearch) return activeProjects;
    const s = projectSearch.toLowerCase();
    return activeProjects.filter(p =>
      `${p.customer?.first_name} ${p.customer?.last_name}`.toLowerCase().includes(s) ||
      p.customer?.address?.toLowerCase().includes(s)
    );
  }, [activeProjects, projectSearch]);

  // Calendar items (appointments + project events)
  const calendarItems = useMemo(() => {
    const items: { date: string; label: string; type: 'appointment' | 'event'; id: string; detail: string }[] = [];
    
    appointments.forEach(a => {
      if (a.customer) {
        items.push({
          date: a.scheduled_at,
          label: `${a.customer.first_name} ${a.customer.last_name}`,
          type: 'appointment',
          id: a.id,
          detail: a.type?.replace('_', ' ') || 'Appointment',
        });
      }
    });

    events.forEach(e => {
      if (e.project?.customer) {
        items.push({
          date: e.scheduled_start,
          label: `${e.project.customer.first_name} ${e.project.customer.last_name}`,
          type: 'event',
          id: e.id,
          detail: e.event_type.replace('_', ' '),
        });
      }
    });

    items.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    return items;
  }, [appointments, events]);

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Skeleton className="h-8 w-48" />
      </div>
    );
  }

  const renderProjectDetail = (p: RepProject) => {
    const milestoneIdx = getCustomerMilestoneIndex(p.install_status, p.permitting_status);
    const progress = getCustomerProgress(milestoneIdx);
    const currentMilestone = CUSTOMER_MILESTONES[milestoneIdx];
    const estimate = getEstimatedCompletion(milestoneIdx, p.last_status_change, p.scheduled_survey_date, p.scheduled_install_date, p.customer_estimated_completion);
    const commission = getProjectCommission(p);

    return (
      <div className="space-y-6 p-4 md:p-6">
        <button onClick={() => setSelectedProject(null)} className="text-sm text-muted-foreground hover:text-foreground transition-colors">
          ← Back to Active Projects
        </button>

        <div>
          <h2 className="text-xl font-bold">{p.customer?.first_name} {p.customer?.last_name}</h2>
          <p className="text-muted-foreground">{p.customer?.address}</p>
        </div>

        {/* Status Timeline */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Project Status</CardTitle>
            <CardDescription>{currentMilestone?.label || 'Unknown'}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Progress value={progress} className="h-3" />
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Progress</span>
              <span className="font-semibold">{progress}%</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Est. Completion</span>
              <span className="font-semibold">{estimate}</span>
            </div>

            {/* Milestone list */}
            <div className="space-y-1 pt-2">
              {CUSTOMER_MILESTONES.map((m, idx) => (
                <div key={m.label} className={`flex items-center gap-2 text-sm py-1 ${idx <= milestoneIdx ? 'text-foreground' : 'text-muted-foreground/50'}`}>
                  <div className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${
                    idx < milestoneIdx ? 'bg-green-500' : idx === milestoneIdx ? 'bg-valoa-gold' : 'bg-muted'
                  }`} />
                  <span>{m.label}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Customer Info */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Customer Info</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between"><span className="text-muted-foreground">Name</span><span>{p.customer?.first_name} {p.customer?.last_name}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Phone</span><span>{p.customer?.phone || '—'}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Email</span><span>{p.customer?.email || '—'}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Address</span><span>{p.customer?.address}</span></div>
          </CardContent>
        </Card>

        {/* System Details */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">System Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between"><span className="text-muted-foreground">System Size</span><span>{p.system_size ? `${p.system_size} kW` : '—'}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Panels</span><span>{p.panel_count ? `${p.panel_count}x ${p.panel_name || ''}` : '—'}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Inverter</span><span>{p.inverter_count ? `${p.inverter_count}x ${p.inverter_name || ''}` : '—'}</span></div>
          </CardContent>
        </Card>

        {/* Financials */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Financials</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between"><span className="text-muted-foreground">Finance Type</span><span>{p.finance_type || '—'}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Lender</span><span>{p.lender || '—'}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Contract Value</span><span>{p.contract_value ? `$${p.contract_value.toLocaleString()}` : '—'}</span></div>
          </CardContent>
        </Card>

        {/* Commission Estimates */}
        <Card className="border-valoa-gold/30">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <DollarSign className="w-4 h-4 text-valoa-gold" />
              Estimated Commission
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between"><span className="text-muted-foreground">Est. M1 (80%)</span><span className="font-semibold text-valoa-gold">{commission.m1 > 0 ? `$${commission.m1.toLocaleString(undefined, { maximumFractionDigits: 2 })}` : '—'}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Est. M2 (20%)</span><span className="font-semibold">{commission.m2 > 0 ? `$${commission.m2.toLocaleString(undefined, { maximumFractionDigits: 2 })}` : '—'}</span></div>
          </CardContent>
        </Card>
      </div>
    );
  };

  return (
    <SalesPortalLayout
      activeTab={activeTab}
      setActiveTab={(tab) => { setActiveTab(tab); setSelectedProject(null); }}
      repName={repName}
      onSignOut={signOut}
    >
      <div className="p-4 md:p-6 space-y-6 max-w-5xl mx-auto">
        {loading ? (
          <div className="space-y-4">
            <Skeleton className="h-32 w-full" />
            <Skeleton className="h-64 w-full" />
          </div>
        ) : (
          <>
            {/* ============ LEADS TAB ============ */}
            {activeTab === "leads" && (
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <Users className="w-5 h-5 text-primary" />
                  <h2 className="text-xl font-bold">My Leads</h2>
                  <Badge variant="secondary">{leads.length}</Badge>
                </div>

                <div className="relative max-w-md">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input placeholder="Search leads..." value={leadSearch} onChange={e => setLeadSearch(e.target.value)} className="pl-10" />
                </div>

                <Card>
                  <CardContent className="p-0">
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Customer</TableHead>
                            <TableHead className="hidden md:table-cell">Status</TableHead>
                            <TableHead className="hidden lg:table-cell">Created</TableHead>
                            <TableHead className="text-right">Contact</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {filteredLeads.length === 0 ? (
                            <TableRow>
                              <TableCell colSpan={4} className="text-center text-muted-foreground py-8">No leads found</TableCell>
                            </TableRow>
                          ) : filteredLeads.map(lead => (
                            <TableRow key={lead.id}>
                              <TableCell>
                                <p className="font-semibold">{lead.first_name} {lead.last_name}</p>
                                <p className="text-xs text-muted-foreground">{lead.address}</p>
                              </TableCell>
                              <TableCell className="hidden md:table-cell">
                                <Badge variant="outline" className="capitalize">{lead.lead_status?.replace('_', ' ') || 'New'}</Badge>
                              </TableCell>
                              <TableCell className="hidden lg:table-cell text-muted-foreground">
                                {lead.created_at ? format(parseISO(lead.created_at), 'MMM d, yyyy') : '—'}
                              </TableCell>
                              <TableCell className="text-right">
                                <div className="flex items-center justify-end gap-1">
                                  {lead.phone && (
                                    <a href={`tel:${lead.phone}`} className="p-2 hover:bg-muted rounded-md">
                                      <Phone className="w-4 h-4" />
                                    </a>
                                  )}
                                  {lead.email && (
                                    <a href={`mailto:${lead.email}`} className="p-2 hover:bg-muted rounded-md">
                                      <Mail className="w-4 h-4" />
                                    </a>
                                  )}
                                </div>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}

            {/* ============ APPOINTMENTS TAB ============ */}
            {activeTab === "appointments" && (
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <CalendarIcon className="w-5 h-5 text-primary" />
                  <h2 className="text-xl font-bold">Appointments</h2>
                  <Badge variant="secondary">{appointments.length}</Badge>
                </div>

                <div className="grid gap-3">
                  {appointments.length === 0 ? (
                    <Card>
                      <CardContent className="py-8 text-center text-muted-foreground">No appointments found</CardContent>
                    </Card>
                  ) : appointments.map(apt => {
                    if (!apt.customer) return null;
                    return (
                      <Card key={apt.id}>
                        <CardContent className="p-4">
                          <div className="flex items-center justify-between gap-4">
                            <div className="flex items-center gap-4 min-w-0">
                              <div className="w-14 h-14 rounded-lg bg-primary/20 flex flex-col items-center justify-center flex-shrink-0">
                                <span className="text-xs text-muted-foreground">{format(parseISO(apt.scheduled_at), 'MMM')}</span>
                                <span className="text-xl font-bold text-primary">{format(parseISO(apt.scheduled_at), 'd')}</span>
                              </div>
                              <div className="min-w-0">
                                <p className="font-semibold truncate">{apt.customer.first_name} {apt.customer.last_name}</p>
                                <p className="text-sm text-muted-foreground truncate">{apt.customer.address}</p>
                                <div className="flex items-center gap-2 mt-1">
                                  {apt.type && <Badge variant="outline" className="text-xs capitalize">{apt.type.replace('_', ' ')}</Badge>}
                                  <span className="text-xs text-muted-foreground flex items-center gap-1">
                                    <Clock className="w-3 h-3" />
                                    {format(parseISO(apt.scheduled_at), 'h:mm a')}
                                    {apt.duration && ` (${apt.duration} min)`}
                                  </span>
                                </div>
                              </div>
                            </div>
                            <Badge variant="outline" className="capitalize flex-shrink-0">{apt.status || 'Scheduled'}</Badge>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ============ ACTIVE PROJECTS TAB ============ */}
            {activeTab === "projects" && (
              selectedProject ? renderProjectDetail(selectedProject) : (
                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    <Briefcase className="w-5 h-5 text-primary" />
                    <h2 className="text-xl font-bold">Active Projects</h2>
                    <Badge variant="secondary">{activeProjects.length}</Badge>
                  </div>

                  <div className="relative max-w-md">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input placeholder="Search projects..." value={projectSearch} onChange={e => setProjectSearch(e.target.value)} className="pl-10" />
                  </div>

                  <div className="grid gap-3">
                    {filteredProjects.length === 0 ? (
                      <Card>
                        <CardContent className="py-8 text-center text-muted-foreground">No active projects</CardContent>
                      </Card>
                    ) : filteredProjects.map(p => {
                      const milestoneIdx = getCustomerMilestoneIndex(p.install_status, p.permitting_status);
                      const progress = getCustomerProgress(milestoneIdx);
                      const milestone = CUSTOMER_MILESTONES[milestoneIdx];
                      return (
                        <Card 
                          key={p.id} 
                          className="cursor-pointer hover:border-valoa-gold/50 transition-colors"
                          onClick={() => setSelectedProject(p)}
                        >
                          <CardContent className="p-4">
                            <div className="flex items-center justify-between gap-4">
                              <div className="min-w-0 flex-1">
                                <p className="font-semibold truncate">{p.customer?.first_name} {p.customer?.last_name}</p>
                                <p className="text-sm text-muted-foreground truncate flex items-center gap-1">
                                  <MapPin className="w-3 h-3 flex-shrink-0" />
                                  {p.customer?.address}
                                </p>
                                <div className="flex items-center gap-2 mt-2">
                                  <Badge variant="outline" className="text-xs">{milestone?.label || 'Unknown'}</Badge>
                                  {p.system_size && <span className="text-xs text-muted-foreground">{p.system_size} kW</span>}
                                </div>
                              </div>
                              <div className="text-right flex-shrink-0">
                                <div className="text-sm font-semibold text-valoa-gold">{progress}%</div>
                                <Progress value={progress} className="h-1.5 w-16 mt-1" />
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      );
                    })}
                  </div>
                </div>
              )
            )}

            {/* ============ CALENDAR TAB ============ */}
            {activeTab === "calendar" && (
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <CalendarIcon className="w-5 h-5 text-primary" />
                  <h2 className="text-xl font-bold">Calendar</h2>
                </div>

                <div className="grid gap-3">
                  {calendarItems.length === 0 ? (
                    <Card>
                      <CardContent className="py-8 text-center text-muted-foreground">No upcoming events</CardContent>
                    </Card>
                  ) : calendarItems.map(item => (
                    <Card key={`${item.type}-${item.id}`}>
                      <CardContent className="p-4">
                        <div className="flex items-center gap-4">
                          <div className="w-14 h-14 rounded-lg bg-primary/20 flex flex-col items-center justify-center flex-shrink-0">
                            <span className="text-xs text-muted-foreground">{format(parseISO(item.date), 'MMM')}</span>
                            <span className="text-xl font-bold text-primary">{format(parseISO(item.date), 'd')}</span>
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="font-semibold truncate">{item.label}</p>
                            <div className="flex items-center gap-2 mt-1">
                              <Badge variant={item.type === 'appointment' ? 'default' : 'outline'} className="text-xs capitalize">
                                {item.detail}
                              </Badge>
                              <span className="text-xs text-muted-foreground">
                                {format(parseISO(item.date), 'h:mm a')}
                              </span>
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            )}

            {/* ============ COMMISSIONS TAB ============ */}
            {activeTab === "commissions" && (
              <div className="space-y-6">
                <div className="flex items-center gap-3">
                  <Award className="w-5 h-5 text-valoa-gold" />
                  <h2 className="text-xl font-bold">Commissions</h2>
                </div>

                {/* Summary Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Card className="border-valoa-gold/30">
                    <CardContent className="p-4">
                      <p className="text-sm text-muted-foreground">Month to Date</p>
                      <p className="text-2xl font-bold text-valoa-gold">
                        ${commissionData.mtd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </p>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="p-4">
                      <p className="text-sm text-muted-foreground">Year to Date</p>
                      <p className="text-2xl font-bold text-foreground">
                        ${commissionData.ytd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </p>
                    </CardContent>
                  </Card>
                </div>

                {/* Project-level commission view */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Project Commissions</CardTitle>
                    <CardDescription>Estimated payouts by project</CardDescription>
                  </CardHeader>
                  <CardContent className="p-0">
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Customer</TableHead>
                            <TableHead className="hidden md:table-cell">Status</TableHead>
                            <TableHead className="text-right">Est. M1</TableHead>
                            <TableHead className="text-right hidden sm:table-cell">Est. M2</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {projects.filter(p => {
                            const c = getProjectCommission(p);
                            return c.total > 0;
                          }).map(p => {
                            const c = getProjectCommission(p);
                            const milestoneIdx = getCustomerMilestoneIndex(p.install_status, p.permitting_status);
                            const milestone = CUSTOMER_MILESTONES[milestoneIdx];
                            return (
                              <TableRow key={p.id}>
                                <TableCell>
                                  <p className="font-semibold">{p.customer?.first_name} {p.customer?.last_name}</p>
                                  <p className="text-xs text-muted-foreground truncate max-w-[200px]">{p.customer?.address}</p>
                                </TableCell>
                                <TableCell className="hidden md:table-cell">
                                  <Badge variant="outline" className="text-xs">{milestone?.label || '—'}</Badge>
                                </TableCell>
                                <TableCell className="text-right font-semibold text-valoa-gold">
                                  ${c.m1.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                                </TableCell>
                                <TableCell className="text-right hidden sm:table-cell">
                                  ${c.m2.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                                </TableCell>
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}
          </>
        )}
      </div>
    </SalesPortalLayout>
  );
}
