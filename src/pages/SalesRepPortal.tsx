import { useState, useEffect, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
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
  MapPin,
  ExternalLink,
  Zap,
  FileText,
  X,
  Pencil,
  Trash2
} from "lucide-react";
import { format, startOfMonth, startOfYear, isAfter, isBefore, parseISO, isSameMonth, isSameYear, isToday, startOfWeek, endOfWeek, addWeeks } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { SalesPortalLayout } from "@/components/sales-portal/SalesPortalLayout";
import { ManagerDashboard } from "@/components/sales-portal/ManagerDashboard";
import { ManagerCalendar } from "@/components/sales-portal/ManagerCalendar";
import { ManagerReassign } from "@/components/sales-portal/ManagerReassign";
import { ManagerTeamTasks } from "@/components/sales-portal/ManagerTeamTasks";
import { SetterActivityPage } from "@/components/sales-portal/SetterActivityPage";
import { RepCustomerDetail } from "@/components/sales-portal/RepCustomerDetail";
import { RepTaskCard } from "@/components/sales-portal/RepTaskCard";
import { AddRepTaskDialog } from "@/components/sales-portal/AddRepTaskDialog";
import { LogOutcomeDialog } from "@/components/sales-portal/LogOutcomeDialog";
import { SetterAllLeads } from "@/components/sales-portal/SetterAllLeads";
import { CreateLeadDialog } from "@/components/sales-portal/CreateLeadDialog";
import { BookAppointmentDialog } from "@/components/sales-portal/BookAppointmentDialog";
import { SetterDashboardPage } from "@/components/sales-portal/SetterDashboardPage";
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
  city: string | null;
  state: string | null;
  zip: string | null;
  lead_status: string | null;
  created_at: string | null;
  last_contacted_at: string | null;
  is_lead: boolean | null;
  setter_id: string | null;
}

// Inline Edit Lead component
function EditLeadInline({ lead, onClose, onSaved }: { lead: RepLead; onClose: () => void; onSaved: () => void }) {
  const [firstName, setFirstName] = useState(lead.first_name);
  const [lastName, setLastName] = useState(lead.last_name);
  const [email, setEmail] = useState(lead.email || "");
  const [phone, setPhone] = useState(lead.phone || "");
  const [address, setAddress] = useState(lead.address || "");
  const [city, setCity] = useState(lead.city || "");
  const [state, setState] = useState(lead.state || "");
  const [zip, setZip] = useState(lead.zip || "");
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  const handleSave = async () => {
    if (!firstName.trim() || !lastName.trim()) return;
    setSaving(true);
    const { error } = await supabase.from('customers').update({
      first_name: firstName.trim(),
      last_name: lastName.trim(),
      email: email.trim() || null,
      phone: phone.trim() || null,
      address: address.trim(),
      city: city.trim() || null,
      state: state.trim() || null,
      zip: zip.trim() || null,
    }).eq('id', lead.id);
    setSaving(false);
    if (error) {
      toast({ title: "Error updating lead", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Lead updated" });
      onSaved();
    }
  };

  return (
    <Dialog open onOpenChange={() => onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Edit Lead</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>First Name</Label>
              <Input value={firstName} onChange={e => setFirstName(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Last Name</Label>
              <Input value={lastName} onChange={e => setLastName(e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>Email</Label>
              <Input value={email} onChange={e => setEmail(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Phone</Label>
              <Input value={phone} onChange={e => setPhone(e.target.value)} />
            </div>
          </div>
          <div className="space-y-1">
            <Label>Address</Label>
            <Input value={address} onChange={e => setAddress(e.target.value)} />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1">
              <Label>City</Label>
              <Input value={city} onChange={e => setCity(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>State</Label>
              <Input value={state} onChange={e => setState(e.target.value)} maxLength={2} />
            </div>
            <div className="space-y-1">
              <Label>Zip</Label>
              <Input value={zip} onChange={e => setZip(e.target.value)} maxLength={10} />
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSave} disabled={saving}>{saving ? "Saving..." : "Save"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// Inline Delete Lead confirm
function DeleteLeadConfirm({ leadId, onClose, onDeleted }: { leadId: string; onClose: () => void; onDeleted: () => void }) {
  const [deleting, setDeleting] = useState(false);
  const { toast } = useToast();

  const handleDelete = async () => {
    setDeleting(true);
    const { error } = await supabase.from('customers').delete().eq('id', leadId);
    setDeleting(false);
    if (error) {
      toast({ title: "Error deleting lead", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Lead deleted" });
      onDeleted();
    }
  };

  return (
    <AlertDialog open onOpenChange={() => onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete Lead</AlertDialogTitle>
          <AlertDialogDescription>Are you sure? This will permanently remove this lead and any associated data.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={onClose}>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={handleDelete} disabled={deleting} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
            {deleting ? "Deleting..." : "Delete"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

interface RepAppointment {
  id: string;
  scheduled_at: string;
  status: string | null;
  type: string | null;
  duration: number | null;
  notes: string | null;
  assigned_rep: string | null;
  location: string | null;
  customer: {
    id: string;
    first_name: string;
    last_name: string;
    address: string;
    phone: string | null;
  } | null;
}

export default function SalesRepPortal() {
  const { user, profile, signOut, loading: authLoading, hasRole } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  const isManager = hasRole('sales_rep_manager') || hasRole('admin');
  const isRep = hasRole('sales_rep') || hasRole('sales_admin') || hasRole('admin');
  const isSetter = hasRole('setter');

  const [activeTab, setActiveTab] = useState(isSetter ? "setter-dashboard" : isRep ? "dashboard" : "manager-dashboard");
  const [loading, setLoading] = useState(true);

  // Data states
  const [leads, setLeads] = useState<RepLead[]>([]);
  const [appointments, setAppointments] = useState<RepAppointment[]>([]);
  const [projects, setProjects] = useState<RepProject[]>([]);
  const [salesReps, setSalesReps] = useState<{ name: string; email: string | null; redline: number | null; sales_org_id: string | null }[]>([]);
  const [salesOrgs, setSalesOrgs] = useState<{ id: string; redline: number | null }[]>([]);
  const [payments, setPayments] = useState<{ project_id: string; milestone: string; payment_status: string }[]>([]);

  // Manager data states
  const [managerAssignments, setManagerAssignments] = useState<{ rep_email: string; active: boolean }[]>([]);
  const [allAppointments, setAllAppointments] = useState<any[]>([]);
  const [managerProjects, setManagerProjects] = useState<RepProject[]>([]);
  const [projectEvents, setProjectEvents] = useState<any[]>([]);

  // Search states
  const [leadSearch, setLeadSearch] = useState("");
  const [leadStatusFilter, setLeadStatusFilter] = useState("all");
  const [leadDateSort, setLeadDateSort] = useState<"asc" | "desc">("desc");
  const [apptStatusFilter, setApptStatusFilter] = useState("all");
  const [apptDateSort, setApptDateSort] = useState<"asc" | "desc">("asc");
  const [projectSearch, setProjectSearch] = useState("");
  const [editingLead, setEditingLead] = useState<RepLead | null>(null);
  const [deletingLeadId, setDeletingLeadId] = useState<string | null>(null);

  // Manager All Appointments filters
  const [mgrApptSearch, setMgrApptSearch] = useState("");
  const [mgrApptStatusFilter, setMgrApptStatusFilter] = useState("all");
  const [mgrApptRepFilter, setMgrApptRepFilter] = useState("all");
  const [mgrApptDateStart, setMgrApptDateStart] = useState("");
  const [mgrApptDateEnd, setMgrApptDateEnd] = useState("");
  const [mgrApptPage, setMgrApptPage] = useState(1);
  const [reassignAppt, setReassignAppt] = useState<any>(null);
  const [reassignApptDialogOpen, setReassignApptDialogOpen] = useState(false);

  // Selected project for detail view (used in both projects and commissions tabs)
  const [selectedProject, setSelectedProject] = useState<RepProject | null>(null);
  const [detailSourceTab, setDetailSourceTab] = useState<string>("projects");
  
  // In-portal customer detail view
  const [viewingCustomerId, setViewingCustomerId] = useState<string | null>(null);
  const [viewingCustomerTab, setViewingCustomerTab] = useState<string>("overview");
  const [addTaskOpen, setAddTaskOpen] = useState(false);
  const [taskRefreshKey, setTaskRefreshKey] = useState(0);
  const [bookingDialogOpen, setBookingDialogOpen] = useState(false);
  const [bookingDialogLead, setBookingDialogLead] = useState<RepLead | null>(null);
  const repEmail = user?.email || "";
  const repName = profile ? `${profile.first_name || ''} ${profile.last_name || ''}`.trim() : repEmail;

  // Manager: assigned rep emails
  const assignedRepEmails = useMemo(() => 
    managerAssignments.filter(a => a.active).map(a => a.rep_email.toLowerCase()),
    [managerAssignments]
  );

  // Manager: rep email -> name map
  const repNameMap = useMemo(() => {
    const map = new Map<string, string>();
    salesReps.forEach(r => {
      if (r.email) map.set(r.email.toLowerCase(), r.name);
    });
    return map;
  }, [salesReps]);

  // Manager: filtered appointments for team (includes manager's own + unassigned + reps)
  const teamAppointments = useMemo(() => {
    const managerNameLower = repName.toLowerCase().trim();
    const managerEmailLower = repEmail.toLowerCase().trim();
    
    return allAppointments.filter(a => {
      const rep = a.assigned_rep?.toLowerCase()?.trim() || '';
      
      // Include unassigned
      if (!rep || rep === 'unassigned') return true;
      
      // Include manager's own
      if (rep === managerNameLower || rep === managerEmailLower) return true;
      
      // Include reps under this manager
      return assignedRepEmails.some(email => {
        const name = repNameMap.get(email)?.toLowerCase()?.trim() || '';
        return rep === name || rep === email;
      });
    });
  }, [allAppointments, assignedRepEmails, repNameMap, repName, repEmail]);

  // Manager All Appointments: unique statuses & reps
  const mgrApptStatuses = useMemo(() =>
    [...new Set(allAppointments.map((a: any) => a.status).filter(Boolean))] as string[],
    [allAppointments]
  );
  const mgrApptReps = useMemo(() =>
    ([...new Set(allAppointments.map((a: any) => a.assigned_rep).filter(Boolean))] as string[]).sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' })),
    [allAppointments]
  );

  // Manager All Appointments: filtered + paginated
  const mgrApptFiltered = useMemo(() => {
    let result = allAppointments.filter((a: any) => a.customer);
    if (mgrApptSearch) {
      const s = mgrApptSearch.toLowerCase();
      result = result.filter((a: any) =>
        `${a.customer?.first_name} ${a.customer?.last_name}`.toLowerCase().includes(s) ||
        a.assigned_rep?.toLowerCase().includes(s) ||
        a.location?.toLowerCase().includes(s)
      );
    }
    if (mgrApptStatusFilter !== "all") result = result.filter((a: any) => a.status === mgrApptStatusFilter);
    if (mgrApptRepFilter !== "all") result = result.filter((a: any) => a.assigned_rep === mgrApptRepFilter);
    if (mgrApptDateStart) result = result.filter((a: any) => a.scheduled_at >= `${mgrApptDateStart}T00:00:00`);
    if (mgrApptDateEnd) result = result.filter((a: any) => a.scheduled_at <= `${mgrApptDateEnd}T23:59:59`);
    return result.sort((a: any, b: any) => b.scheduled_at.localeCompare(a.scheduled_at));
  }, [allAppointments, mgrApptSearch, mgrApptStatusFilter, mgrApptRepFilter, mgrApptDateStart, mgrApptDateEnd]);

  const mgrApptTotalPages = Math.ceil(mgrApptFiltered.length / 20);
  const mgrApptPaginated = mgrApptFiltered.slice((mgrApptPage - 1) * 20, mgrApptPage * 20);

  useEffect(() => {
    if (!authLoading && repEmail) {
      fetchAllData();
    }
  }, [authLoading, repEmail]);

  const fetchAllData = async () => {
    setLoading(true);
    try {
      // First, look up rep name(s) from sales_reps by email to match assigned_rep field
      const { data: repRecord } = await supabase
        .from('sales_reps')
        .select('name')
        .eq('email', repEmail)
        .maybeSingle();

      const repMatchName = repRecord?.name || repName;

      const [appointmentsRes, projectsRes, repsRes, orgsRes, paymentsRes] = await Promise.all([
        supabase
          .from('appointments')
          .select('id, scheduled_at, status, type, duration, notes, assigned_rep, location, customer:customers(id, first_name, last_name, address, phone)')
          .order('scheduled_at', { ascending: true }),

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

        supabase.from('sales_reps').select('name, email, redline, sales_org_id'),
        supabase.from('sales_orgs').select('id, redline'),
        supabase.from('project_payments').select('project_id, milestone, payment_status'),
      ]);

      // Filter appointments assigned to this rep
      const allAppointments = (appointmentsRes.data || []).map(a => ({
        ...a,
        customer: Array.isArray(a.customer) ? a.customer[0] : a.customer,
      }));
      
      const myAppointments = allAppointments.filter(a => {
        const assignedRep = a.assigned_rep?.toLowerCase()?.trim() || '';
        const matchName = repMatchName.toLowerCase().trim();
        const profileName = repName.toLowerCase().trim();
        return assignedRep === matchName || assignedRep === profileName;
      });
      setAppointments(myAppointments);

      // Filter leads to only customers linked to this rep's appointments (deduplicated by customer ID)
      // Build a map of customer ID -> best appointment location for address fallback
      // Check ALL appointments (not just this rep's) for location data
      const customerLocationMap = new Map<string, string>();
      allAppointments.forEach(a => {
        const custId = a.customer?.id;
        if (custId && a.location && a.location !== 'TBD' && !customerLocationMap.has(custId)) {
          customerLocationMap.set(custId, a.location);
        }
      });

      // Also check monday_appointments for location data
      const { data: mondayAppts } = await supabase
        .from('monday_appointments')
        .select('customer_id, location')
        .not('customer_id', 'is', null)
        .not('location', 'is', null);
      (mondayAppts || []).forEach(ma => {
        if (ma.customer_id && ma.location && ma.location !== 'TBD' && !customerLocationMap.has(ma.customer_id)) {
          customerLocationMap.set(ma.customer_id, ma.location);
        }
      });

      const repCustomerIds = new Set(myAppointments.map(a => a.customer?.id).filter(Boolean));
      
      // Also fetch leads created by this user (setter_id or assigned_rep_id)
      const { data: createdLeads } = await supabase
        .from('customers')
        .select('id, first_name, last_name, email, phone, address, city, state, zip, lead_status, created_at, last_contacted_at, is_lead, setter_id')
        .or(`setter_id.eq.${user!.id},assigned_rep_id.eq.${user!.id}`)
        .eq('is_lead', true);
      
      (createdLeads || []).forEach(l => repCustomerIds.add(l.id));

      if (repCustomerIds.size > 0) {
        const { data: leadsData } = await supabase
          .from('customers')
          .select('id, first_name, last_name, email, phone, address, city, state, zip, lead_status, created_at, last_contacted_at, is_lead, setter_id')
          .in('id', Array.from(repCustomerIds))
          .order('created_at', { ascending: false });
        
        // Enrich address: if customer address is TBD/empty, use appointment location
        const enrichedLeads = (leadsData || []).map(lead => {
          const isTbd = !lead.address || lead.address.trim().toUpperCase() === 'TBD';
          const apptLocation = customerLocationMap.get(lead.id);
          if (isTbd && apptLocation) {
            return { ...lead, address: apptLocation };
          }
          return lead;
        });
        
        setLeads(enrichedLeads);
      } else {
        setLeads([]);
      }

      const processedProjects = (projectsRes.data || []).map(p => ({
        ...p,
        customer: Array.isArray(p.customer) ? p.customer[0] : p.customer,
      }));
      setProjects(processedProjects);

      setSalesReps(repsRes.data || []);
      setSalesOrgs(orgsRes.data || []);
      setPayments(paymentsRes.data || []);

      // Fetch manager data if user is a manager
      if (isManager) {
        const { data: assignments } = await supabase
          .from('rep_manager_assignments')
          .select('rep_email, active')
          .eq('manager_email', repEmail);
        setManagerAssignments(assignments || []);

        const activeRepEmails = (assignments || []).filter(a => a.active).map(a => a.rep_email.toLowerCase());

        // Fetch all appointments for team view (unfiltered)
        setAllAppointments(allAppointments.length ? allAppointments : (appointmentsRes.data || []).map(a => ({
          ...a,
          customer: Array.isArray(a.customer) ? a.customer[0] : a.customer,
        })));

        // Fetch projects for all assigned reps
        if (activeRepEmails.length > 0) {
          const repSalesReps = (repsRes.data || []).filter(r => r.email && activeRepEmails.includes(r.email.toLowerCase()));
          const repEmails = repSalesReps.map(r => r.email!.toLowerCase());
          
          const { data: mgrProjects } = await supabase
            .from('projects')
            .select(`id, customer_id, install_status, permitting_status, system_size, panel_count, panel_name,
              inverter_name, inverter_count, finance_type, contract_value, net_ppw, lender,
              sold_date, last_status_change, scheduled_survey_date, scheduled_install_date,
              customer_estimated_completion, deal_status, sales_rep_name, sales_rep_email,
              address, city, state, equipment, adders,
              customer:customers(id, first_name, last_name, email, phone, address)`)
            .in('sales_rep_email', [...activeRepEmails, ...repEmails]);
          
          setManagerProjects((mgrProjects || []).map(p => ({
            ...p,
            customer: Array.isArray(p.customer) ? p.customer[0] : p.customer,
          })));

          // Fetch project events for team calendar
          const projectIds = (mgrProjects || []).map(p => p.id);
          if (projectIds.length > 0) {
            const { data: events } = await supabase
              .from('project_events')
              .select('id, project_id, event_type, scheduled_start, scheduled_end, status, notes')
              .in('project_id', projectIds);
            setProjectEvents(events || []);
          }
        }

        // Also store all appointments unfiltered for manager views
        const { data: allApptsRaw } = await supabase
          .from('appointments')
          .select('id, scheduled_at, status, type, duration, notes, assigned_rep, location, customer_id, monday_item_id, customer:customers(id, first_name, last_name, address, phone)')
          .order('scheduled_at', { ascending: true });
        setAllAppointments((allApptsRaw || []).map(a => ({
          ...a,
          customer: Array.isArray(a.customer) ? a.customer[0] : a.customer,
        })));
      }
    } catch (error) {
      console.error('Error fetching rep data:', error);
      toast({ title: "Error loading data", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  // Active projects = not Cancelled/Voided
  const activeProjects = useMemo(() => 
    projects.filter(p => p.deal_status !== 'Cancelled' && p.deal_status !== 'Voided'),
    [projects]
  );

  // Commission projects = Active or Complete deal_status
  const commissionProjects = useMemo(() =>
    projects.filter(p => p.deal_status === 'Active' || p.deal_status === 'Complete' || 
      (!p.deal_status && p.install_status) // include projects without explicit deal_status that have install status
    ),
    [projects]
  );

  // Commission calculations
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

  // Get redline + commission for a project
  const getProjectCommission = (p: RepProject) => {
    const rep = salesReps.find(r => r.name?.toLowerCase() === p.sales_rep_name?.toLowerCase());
    let redline = rep?.redline || 0;
    if (!redline && rep?.sales_org_id) {
      const org = salesOrgs.find(o => o.id === rep.sales_org_id);
      redline = org?.redline || 0;
    }
    const total = ((p.net_ppw || 0) - redline) * (p.system_size || 0) * 1000;
    return { m1: total * 0.8, m2: total * 0.2, total, redline };
  };

  // kW sold this month
  const kwSoldThisMonth = useMemo(() => {
    const now = new Date();
    return projects
      .filter(p => p.sold_date && isSameMonth(parseISO(p.sold_date), now) && isSameYear(parseISO(p.sold_date), now))
      .reduce((sum, p) => sum + (p.system_size || 0), 0);
  }, [projects]);

  // Next appointment
  const nextAppointment = useMemo(() => {
    const now = new Date();
    return appointments.find(a => a.customer && isAfter(parseISO(a.scheduled_at), now));
  }, [appointments]);

  // Unique lead statuses
  const leadStatuses = useMemo(() =>
    [...new Set(leads.map(l => l.lead_status).filter(Boolean))] as string[],
    [leads]
  );

  // Unique appointment statuses
  const apptStatuses = useMemo(() =>
    [...new Set(appointments.map(a => a.status).filter(Boolean))] as string[],
    [appointments]
  );

  // Filtered leads
  const filteredLeads = useMemo(() => {
    let result = leads;
    if (leadSearch) {
      const s = leadSearch.toLowerCase();
      result = result.filter(l =>
        `${l.first_name} ${l.last_name}`.toLowerCase().includes(s) ||
        l.email?.toLowerCase().includes(s) ||
        l.address?.toLowerCase().includes(s)
      );
    }
    if (leadStatusFilter !== "all") {
      result = result.filter(l => l.lead_status === leadStatusFilter);
    }
    result = [...result].sort((a, b) => {
      const aDate = a.created_at || "";
      const bDate = b.created_at || "";
      return leadDateSort === "asc" ? aDate.localeCompare(bDate) : bDate.localeCompare(aDate);
    });
    return result;
  }, [leads, leadSearch, leadStatusFilter, leadDateSort]);

  // Filtered appointments
  const filteredAppointments = useMemo(() => {
    let result = appointments;
    if (apptStatusFilter !== "all") {
      result = result.filter(a => a.status === apptStatusFilter);
    }
    result = [...result].sort((a, b) => {
      return apptDateSort === "asc"
        ? a.scheduled_at.localeCompare(b.scheduled_at)
        : b.scheduled_at.localeCompare(a.scheduled_at);
    });
    return result;
  }, [appointments, apptStatusFilter, apptDateSort]);

  // Grouped appointments for display (use filtered)
  const groupedAppointments = useMemo(() => {
    const now = new Date();
    const weekEnd = endOfWeek(now, { weekStartsOn: 1 });
    
    const today: RepAppointment[] = [];
    const thisWeek: RepAppointment[] = [];
    const upcoming: RepAppointment[] = [];
    const past: RepAppointment[] = [];

    filteredAppointments.forEach(a => {
      if (!a.customer) return;
      const date = parseISO(a.scheduled_at);
      if (isBefore(date, now) && !isToday(date)) {
        past.push(a);
      } else if (isToday(date)) {
        today.push(a);
      } else if (isBefore(date, weekEnd) || isToday(date)) {
        thisWeek.push(a);
      } else {
        upcoming.push(a);
      }
    });

    past.sort((a, b) => parseISO(b.scheduled_at).getTime() - parseISO(a.scheduled_at).getTime());

    return { today, thisWeek, upcoming, past };
  }, [filteredAppointments]);

  // Filtered projects
  const filteredProjects = useMemo(() => {
    if (!projectSearch) return activeProjects;
    const s = projectSearch.toLowerCase();
    return activeProjects.filter(p =>
      `${p.customer?.first_name} ${p.customer?.last_name}`.toLowerCase().includes(s) ||
      p.customer?.address?.toLowerCase().includes(s)
    );
  }, [activeProjects, projectSearch]);

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Skeleton className="h-8 w-48" />
      </div>
    );
  }

  // === Shared project detail view (used from projects and commissions tabs) ===
  const renderProjectDetail = (p: RepProject) => {
    const milestoneIdx = getCustomerMilestoneIndex(p.install_status, p.permitting_status);
    const progress = getCustomerProgress(milestoneIdx);
    const currentMilestone = CUSTOMER_MILESTONES[milestoneIdx];
    const estimate = getEstimatedCompletion(milestoneIdx, p.last_status_change, p.scheduled_survey_date, p.scheduled_install_date, p.customer_estimated_completion);
    const commission = getProjectCommission(p);
    const isComplete = milestoneIdx === 11;

    // SVG ring properties (matching customer portal style)
    const size = 180;
    const strokeWidth = 12;
    const radius = (size - strokeWidth) / 2;
    const circumference = 2 * Math.PI * radius;
    const strokeDashoffset = circumference - (progress / 100) * circumference;

    const backLabel = detailSourceTab === "commissions" ? "← Back to Commissions" : "← Back to Active Projects";

    return (
      <div className="space-y-6 p-4 md:p-6 max-w-5xl mx-auto">
        <button onClick={() => setSelectedProject(null)} className="text-sm text-muted-foreground hover:text-foreground transition-colors">
          {backLabel}
        </button>

        <div>
          <h2 className="text-xl font-bold">{p.customer?.first_name} {p.customer?.last_name}</h2>
          <p className="text-muted-foreground">{p.customer?.address}</p>
        </div>

        {/* Status Ring (light blue, matching customer portal) */}
        <Card>
          <CardContent className="p-6">
            <div className="flex flex-col lg:flex-row items-center gap-8">
              <div className="relative flex-shrink-0">
                <svg width={size} height={size} className="transform -rotate-90">
                  <circle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="none"
                    stroke="hsl(var(--muted))"
                    strokeWidth={strokeWidth}
                  />
                  <circle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="none"
                    stroke={isComplete ? "hsl(142, 71%, 45%)" : "hsl(199, 89%, 58%)"}
                    strokeWidth={strokeWidth}
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeDashoffset}
                    className="transition-all duration-1000 ease-out"
                  />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center">
                  <div className="text-center">
                    <span className="text-3xl font-bold text-foreground">{progress}%</span>
                    <p className="text-xs text-muted-foreground mt-1">Complete</p>
                  </div>
                </div>
              </div>

              <div className="flex-1 text-center lg:text-left space-y-3">
                <div>
                  <p className="text-sm text-muted-foreground mb-1">Current Milestone</p>
                  <h3 className="text-lg font-bold text-foreground">{currentMilestone?.label}</h3>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Est. Completion</p>
                  <p className="font-semibold text-foreground">{estimate}</p>
                </div>
                {/* Current milestone only for reps */}
                <div className="flex items-center gap-2 text-sm pt-2">
                  <div className="w-2.5 h-2.5 rounded-full bg-sky-400 animate-pulse flex-shrink-0" />
                  <span className="font-medium">{currentMilestone?.label}</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Financial Details: M1/M2, PPW, Redline */}
        <Card className="border-sky-500/30">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <DollarSign className="w-4 h-4 text-sky-400" />
              Financials & Commission
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-muted-foreground">Sold PPW</p>
                <p className="text-lg font-bold">{p.net_ppw ? `$${p.net_ppw.toFixed(2)}` : '—'}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Redline</p>
                <p className="text-lg font-bold">{commission.redline ? `$${commission.redline.toFixed(2)}` : '—'}</p>
              </div>
            </div>
            <div className="border-t border-border pt-3 space-y-2">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Expected M1 (80%)</span>
                <span className="font-semibold text-sky-400">{commission.m1 > 0 ? `$${commission.m1.toLocaleString(undefined, { maximumFractionDigits: 2 })}` : '—'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Expected M2 (20%)</span>
                <span className="font-semibold">{commission.m2 > 0 ? `$${commission.m2.toLocaleString(undefined, { maximumFractionDigits: 2 })}` : '—'}</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  };

  // === Appointment card renderer ===
  const renderAppointmentCard = (apt: RepAppointment) => {
    if (!apt.customer) return null;
    return (
      <Card key={apt.id} className="cursor-pointer hover:border-primary/50 transition-colors" onClick={() => { if (apt.customer) { setViewingCustomerId(apt.customer.id); setViewingCustomerTab("events"); } }}>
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
                <div className="flex items-center gap-2 mt-1 flex-wrap">
                  {apt.type && <Badge variant="outline" className="text-xs capitalize">{apt.type.replace('_', ' ')}</Badge>}
                  {apt.assigned_rep && (
                    <span className="text-xs text-muted-foreground">Rep: {apt.assigned_rep}</span>
                  )}
                  <span className="text-xs text-muted-foreground flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {(() => {
                      const d = parseISO(apt.scheduled_at);
                      const h = d.getUTCHours();
                      const m = d.getUTCMinutes();
                      if (h === 0 && m === 0) return 'TBD';
                      const hour12 = h % 12 || 12;
                      const ampm = h >= 12 ? 'PM' : 'AM';
                      return `${hour12}:${m.toString().padStart(2, '0')} ${ampm}`;
                    })()}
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
  };

  // === Appointment section renderer ===
  const renderAppointmentSection = (title: string, items: RepAppointment[]) => {
    if (items.length === 0) return null;
    return (
      <div className="space-y-2">
        <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">{title}</h3>
        <div className="grid gap-2">
          {items.map(renderAppointmentCard)}
        </div>
      </div>
    );
  };

  return (
    <>
    <SalesPortalLayout
      activeTab={activeTab}
      setActiveTab={(tab) => { setActiveTab(tab); setSelectedProject(null); setViewingCustomerId(null); }}
      repName={repName}
      onSignOut={signOut}
      isManager={isManager}
      isRep={isRep}
      isSetter={isSetter}
    >
      <div className="p-4 md:p-6 space-y-6 max-w-5xl mx-auto w-full overflow-x-hidden">
        {/* Setter Dashboard — productivity page */}
        {isSetter && activeTab === "setter-dashboard" ? (
          <SetterDashboardPage userId={user?.id || ''} userEmail={user?.email || ''} />
        ) : isSetter && activeTab === "all-leads" ? (
          <SetterAllLeads userId={user?.id || ''} userEmail={user?.email || ''} />
        ) : viewingCustomerId ? (
          <RepCustomerDetail
            customerId={viewingCustomerId}
            initialTab={viewingCustomerTab}
            onBack={() => setViewingCustomerId(null)}
          />
        ) : loading ? (
          <div className="space-y-4">
            <Skeleton className="h-32 w-full" />
            <Skeleton className="h-64 w-full" />
          </div>
        ) : (
          <>
            {/* ============ DASHBOARD TAB ============ */}
            {activeTab === "dashboard" && (
              <div className="space-y-6">
                <h2 className="text-xl font-bold">Welcome, {profile?.first_name || 'Rep'}!</h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {/* Next Appointment */}
                  <Card className="cursor-pointer hover:border-primary/50 transition-colors" onClick={() => setActiveTab("appointments")}>
                    <CardContent className="p-5">
                      <div className="flex items-center gap-3 mb-3">
                        <div className="w-10 h-10 rounded-lg bg-primary/20 flex items-center justify-center">
                          <CalendarIcon className="w-5 h-5 text-primary" />
                        </div>
                        <p className="text-sm text-muted-foreground">Next Appointment</p>
                      </div>
                      {nextAppointment && nextAppointment.customer ? (
                        <div>
                          <p className="font-semibold truncate">{nextAppointment.customer.first_name} {nextAppointment.customer.last_name}</p>
                          <p className="text-sm text-muted-foreground">
                            {(() => {
                              const d = parseISO(nextAppointment.scheduled_at);
                              const h = d.getUTCHours();
                              const m = d.getUTCMinutes();
                              const timeStr = (h === 0 && m === 0) ? '' : `, ${h % 12 || 12}:${m.toString().padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
                              return `${format(d, 'MMM d')}${timeStr}`;
                            })()}
                          </p>
                        </div>
                      ) : (
                        <p className="text-muted-foreground text-sm">No upcoming appointments</p>
                      )}
                    </CardContent>
                  </Card>

                  {/* kW Sold This Month */}
                  <Card>
                    <CardContent className="p-5">
                      <div className="flex items-center gap-3 mb-3">
                        <div className="w-10 h-10 rounded-lg bg-sky-500/20 flex items-center justify-center">
                          <Zap className="w-5 h-5 text-sky-400" />
                        </div>
                        <p className="text-sm text-muted-foreground">kW Sold This Month</p>
                      </div>
                      <p className="text-2xl font-bold">{kwSoldThisMonth.toFixed(1)} kW</p>
                    </CardContent>
                  </Card>

                  {/* New Proposal */}
                  <Card 
                    className="cursor-pointer hover:border-sisu-orange/50 transition-colors"
                    onClick={() => window.open("https://app.subcontractorhub.com/valoa-solar-llc/home", "_blank")}
                  >
                    <CardContent className="p-5">
                      <div className="flex items-center gap-3 mb-3">
                        <div className="w-10 h-10 rounded-lg bg-sisu-orange/20 flex items-center justify-center">
                          <ExternalLink className="w-5 h-5 text-sisu-orange" />
                        </div>
                        <p className="text-sm text-muted-foreground">Create New Proposal</p>
                      </div>
                      <p className="font-semibold text-sisu-orange flex items-center gap-1">
                        Open Subcontractor Hub <ExternalLink className="w-3 h-3" />
                      </p>
                    </CardContent>
                  </Card>
                </div>

                {/* Quick stats */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <Card>
                    <CardContent className="p-4 text-center">
                      <p className="text-2xl font-bold">{activeProjects.length}</p>
                      <p className="text-xs text-muted-foreground">Active Projects</p>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="p-4 text-center">
                      <p className="text-2xl font-bold">{leads.length}</p>
                      <p className="text-xs text-muted-foreground">Leads</p>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="p-4 text-center">
                      <p className="text-2xl font-bold text-sisu-orange">
                        ${commissionData.mtd.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                      </p>
                      <p className="text-xs text-muted-foreground">MTD Commission</p>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="p-4 text-center">
                      <p className="text-2xl font-bold">
                        ${commissionData.ytd.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                      </p>
                      <p className="text-xs text-muted-foreground">YTD Commission</p>
                    </CardContent>
                  </Card>
                </div>
                {/* Tasks Card */}
                <RepTaskCard key={taskRefreshKey} onAddTask={() => setAddTaskOpen(true)} />
              </div>
            )}

            {/* ============ LEADS TAB ============ */}
            {activeTab === "leads" && (
              <div className="space-y-4">
                <div className="flex items-center gap-3 flex-wrap">
                  <Users className="w-5 h-5 text-primary" />
                  <h2 className="text-xl font-bold">My Leads</h2>
                  <Badge variant="secondary">{leads.length}</Badge>
                  <div className="ml-auto flex items-center gap-2">
                    <CreateLeadDialog userId={user?.id} onLeadCreated={() => fetchAllData()} />
                    <Button size="sm" variant="outline" onClick={() => {
                      if (leads.length > 0) {
                        setBookingDialogLead(leads[0]);
                        setBookingDialogOpen(true);
                      } else {
                        toast({ title: "No leads available" });
                      }
                    }}>
                      <CalendarIcon className="w-4 h-4 mr-1" /> Book Appointment
                    </Button>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-3 flex-wrap">
                  <div className="relative flex-1 min-w-[180px]">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input placeholder="Search leads..." value={leadSearch} onChange={e => setLeadSearch(e.target.value)} className="pl-10" />
                  </div>
                  <Select value={leadStatusFilter} onValueChange={setLeadStatusFilter}>
                    <SelectTrigger className="w-[160px]">
                      <SelectValue placeholder="All Statuses" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Statuses</SelectItem>
                      {leadStatuses.sort().map(s => (
                        <SelectItem key={s} value={s}>{s}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button variant="outline" size="sm" onClick={() => setLeadDateSort(d => d === "asc" ? "desc" : "asc")}>
                    Date {leadDateSort === "asc" ? "↑" : "↓"}
                  </Button>
                </div>

                <Card>
                  <CardContent className="p-0">
                    <div className="overflow-x-auto max-h-[calc(100vh-280px)] overflow-y-auto">
                      <Table>
                        <TableHeader className="sticky top-0 bg-card z-10">
                          <TableRow>
                            <TableHead>Customer</TableHead>
                            <TableHead className="hidden md:table-cell">Status</TableHead>
                            <TableHead className="hidden lg:table-cell">Created</TableHead>
                            <TableHead className="text-right">Actions</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {filteredLeads.length === 0 ? (
                            <TableRow>
                              <TableCell colSpan={4} className="text-center text-muted-foreground py-8">No leads found</TableCell>
                            </TableRow>
                          ) : filteredLeads.map(lead => (
                            <TableRow key={lead.id} className="cursor-pointer hover:bg-muted/50" onClick={() => { setViewingCustomerId(lead.id); setViewingCustomerTab("overview"); }}>
                              <TableCell>
                                <p className="font-semibold">{lead.first_name} {lead.last_name}</p>
                                <p className="text-xs text-muted-foreground">
                                  {lead.address}{lead.city ? `, ${lead.city}` : ''}{lead.state ? `, ${lead.state}` : ''} {lead.zip || ''}
                                </p>
                              </TableCell>
                              <TableCell className="hidden md:table-cell">
                                <Badge variant="outline" className="capitalize">{lead.lead_status?.replace('_', ' ') || 'New'}</Badge>
                              </TableCell>
                              <TableCell className="hidden lg:table-cell text-muted-foreground">
                                {lead.created_at ? format(parseISO(lead.created_at), 'MMM d, yyyy') : '—'}
                              </TableCell>
                              <TableCell className="text-right">
                                <div className="flex items-center justify-end gap-1" onClick={e => e.stopPropagation()}>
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
                                  {(lead as any).setter_id === user?.id && (
                                    <>
                                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setEditingLead(lead)}>
                                        <Pencil className="w-4 h-4" />
                                      </Button>
                                      <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive" onClick={() => setDeletingLeadId(lead.id)}>
                                        <Trash2 className="w-4 h-4" />
                                      </Button>
                                    </>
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

                {/* Edit Lead Dialog */}
                {editingLead && (
                  <EditLeadInline
                    lead={editingLead}
                    onClose={() => setEditingLead(null)}
                    onSaved={() => { setEditingLead(null); fetchAllData(); }}
                  />
                )}

                {/* Delete Lead Confirm */}
                {deletingLeadId && (
                  <DeleteLeadConfirm
                    leadId={deletingLeadId}
                    onClose={() => setDeletingLeadId(null)}
                    onDeleted={() => { setDeletingLeadId(null); fetchAllData(); }}
                  />
                )}
              </div>
            )}

            {/* ============ APPOINTMENTS TAB ============ */}
            {activeTab === "appointments" && (
              <div className="space-y-4 w-full max-w-full overflow-hidden">
                <div className="flex items-center gap-3 flex-wrap">
                  <CalendarIcon className="w-5 h-5 text-primary" />
                  <h2 className="text-xl font-bold">Appointments</h2>
                  <Badge variant="secondary">{filteredAppointments.length}</Badge>
                  <div className="ml-auto">
                    <Button size="sm" onClick={() => {
                      // Open book appointment dialog - need a lead selected
                      // Use the first available lead or prompt selection
                      if (leads.length > 0) {
                        setBookingDialogLead(leads[0]);
                        setBookingDialogOpen(true);
                      } else {
                        toast({ title: "No leads available to book an appointment for" });
                      }
                    }}>
                      <CalendarIcon className="w-4 h-4 mr-1" /> Book Appointment
                    </Button>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-3 flex-wrap">
                  <Select value={apptStatusFilter} onValueChange={setApptStatusFilter}>
                    <SelectTrigger className="w-[160px]">
                      <SelectValue placeholder="All Statuses" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Statuses</SelectItem>
                      {apptStatuses.sort().map(s => (
                        <SelectItem key={s} value={s}>{s}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button variant="outline" size="sm" onClick={() => setApptDateSort(d => d === "asc" ? "desc" : "asc")}>
                    Date {apptDateSort === "asc" ? "↑ Oldest" : "↓ Newest"}
                  </Button>
                </div>

                <div className="space-y-6 w-full max-h-[calc(100vh-280px)] overflow-y-auto pr-1">
                  {groupedAppointments.today.length === 0 && groupedAppointments.thisWeek.length === 0 && 
                   groupedAppointments.upcoming.length === 0 && groupedAppointments.past.length === 0 ? (
                    <Card>
                      <CardContent className="py-8 text-center text-muted-foreground">No appointments found</CardContent>
                    </Card>
                  ) : (
                    <>
                      {renderAppointmentSection("Today", groupedAppointments.today)}
                      {renderAppointmentSection("This Week", groupedAppointments.thisWeek)}
                      {renderAppointmentSection("Upcoming", groupedAppointments.upcoming)}
                      {renderAppointmentSection("Past", groupedAppointments.past)}
                    </>
                  )}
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
                          className="cursor-pointer hover:border-sky-500/50 transition-colors"
                          onClick={() => { setSelectedProject(p); setDetailSourceTab("projects"); }}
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
                                <div className="text-sm font-semibold text-sky-400">{progress}%</div>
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

            {/* ============ COMMISSIONS TAB ============ */}
            {activeTab === "commissions" && (
              selectedProject ? renderProjectDetail(selectedProject) : (
                <div className="space-y-6">
                  <div className="flex items-center gap-3">
                    <Award className="w-5 h-5 text-sisu-orange" />
                    <h2 className="text-xl font-bold">Commissions</h2>
                  </div>

                  {/* Summary Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Card className="border-sisu-orange/30">
                      <CardContent className="p-4">
                        <p className="text-sm text-muted-foreground">Month to Date</p>
                        <p className="text-2xl font-bold text-sisu-orange">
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
                      <CardDescription>Click a project to see details</CardDescription>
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
                            {commissionProjects.map(p => {
                              const c = getProjectCommission(p);
                              const milestoneIdx = getCustomerMilestoneIndex(p.install_status, p.permitting_status);
                              const milestone = CUSTOMER_MILESTONES[milestoneIdx];
                              return (
                                <TableRow 
                                  key={p.id} 
                                  className="cursor-pointer hover:bg-muted/50"
                                  onClick={() => { setSelectedProject(p); setDetailSourceTab("commissions"); }}
                                >
                                  <TableCell>
                                    <p className="font-semibold">{p.customer?.first_name} {p.customer?.last_name}</p>
                                    <p className="text-xs text-muted-foreground truncate max-w-[200px]">{p.customer?.address}</p>
                                  </TableCell>
                                  <TableCell className="hidden md:table-cell">
                                    <Badge variant="outline" className="text-xs">{milestone?.label || '—'}</Badge>
                                  </TableCell>
                                  <TableCell className="text-right font-semibold text-sisu-orange">
                                    {c.m1 > 0 ? `$${c.m1.toLocaleString(undefined, { maximumFractionDigits: 2 })}` : '—'}
                                  </TableCell>
                                  <TableCell className="text-right hidden sm:table-cell">
                                    {c.m2 > 0 ? `$${c.m2.toLocaleString(undefined, { maximumFractionDigits: 2 })}` : '—'}
                                  </TableCell>
                                </TableRow>
                              );
                            })}
                            {commissionProjects.length === 0 && (
                              <TableRow>
                                <TableCell colSpan={4} className="text-center text-muted-foreground py-8">No projects found</TableCell>
                              </TableRow>
                            )}
                          </TableBody>
                        </Table>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              )
            )}

            {/* ============ MANAGER ALL LEADS TAB ============ */}
            {activeTab === "manager-leads" && isManager && (
              <SetterAllLeads userId={user?.id || ''} userEmail={user?.email || ''} />
            )}

            {/* ============ MANAGER ALL APPOINTMENTS TAB ============ */}
            {activeTab === "manager-appointments" && isManager && (
              <div className="space-y-4 w-full max-w-full overflow-hidden">
                <div className="flex items-center gap-3">
                  <CalendarIcon className="w-5 h-5 text-primary" />
                  <h2 className="text-xl font-bold">All Appointments</h2>
                  <Badge variant="secondary">{allAppointments.length}</Badge>
                </div>

                {/* Filters */}
                <div className="flex flex-col sm:flex-row gap-3 flex-wrap">
                  <div className="relative flex-1 min-w-[200px]">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                      placeholder="Search by name, location, or rep..."
                      value={mgrApptSearch}
                      onChange={e => { setMgrApptSearch(e.target.value); setMgrApptPage(1); }}
                      className="pl-9"
                    />
                  </div>
                  <Select value={mgrApptStatusFilter} onValueChange={v => { setMgrApptStatusFilter(v); setMgrApptPage(1); }}>
                    <SelectTrigger className="w-full sm:w-[180px]">
                      <SelectValue placeholder="All Statuses" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Statuses</SelectItem>
                      {mgrApptStatuses.map(s => (
                        <SelectItem key={s} value={s}>{s}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select value={mgrApptRepFilter} onValueChange={v => { setMgrApptRepFilter(v); setMgrApptPage(1); }}>
                    <SelectTrigger className="w-full sm:w-[180px]">
                      <SelectValue placeholder="All Reps" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Reps</SelectItem>
                      {mgrApptReps.map(r => (
                        <SelectItem key={r} value={r}>{r}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Input type="date" value={mgrApptDateStart} onChange={e => { setMgrApptDateStart(e.target.value); setMgrApptPage(1); }} className="w-[150px]" />
                  <Input type="date" value={mgrApptDateEnd} onChange={e => { setMgrApptDateEnd(e.target.value); setMgrApptPage(1); }} className="w-[150px]" />
                </div>

                {/* Table */}
                <Card>
                  <CardContent className="p-0">
                    <div className="overflow-x-auto max-h-[calc(100vh-340px)] overflow-y-auto">
                      <Table>
                        <TableHeader className="sticky top-0 bg-card z-10">
                          <TableRow>
                            <TableHead>Customer</TableHead>
                            <TableHead>Date / Time</TableHead>
                            <TableHead>Assigned Rep</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead className="hidden md:table-cell">Location</TableHead>
                            <TableHead>Action</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {mgrApptPaginated.length === 0 ? (
                            <TableRow>
                              <TableCell colSpan={6} className="text-center text-muted-foreground py-8">No appointments found</TableCell>
                            </TableRow>
                          ) : mgrApptPaginated.map((a: any) => (
                            <TableRow key={a.id} className="cursor-pointer hover:bg-muted/50" onClick={() => { if (a.customer?.id) { setViewingCustomerId(a.customer.id); setViewingCustomerTab("events"); } }}>
                              <TableCell>
                                <p className="font-semibold">{a.customer?.first_name} {a.customer?.last_name}</p>
                              </TableCell>
                              <TableCell className="whitespace-nowrap text-sm">
                                {(() => {
                                  try {
                                    const d = parseISO(a.scheduled_at);
                                    const h = d.getUTCHours();
                                    const m = d.getUTCMinutes();
                                    const timeStr = (h === 0 && m === 0) ? '' : ` ${h % 12 || 12}:${m.toString().padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
                                    return `${format(d, 'MMM d, yyyy')}${timeStr}`;
                                  } catch { return '—'; }
                                })()}
                              </TableCell>
                              <TableCell className="text-sm">{a.assigned_rep || '—'}</TableCell>
                              <TableCell>
                                <Badge variant="outline" className="text-xs">{a.status || 'Scheduled'}</Badge>
                              </TableCell>
                              <TableCell className="hidden md:table-cell text-sm text-muted-foreground max-w-[180px] truncate">
                                {a.location || '—'}
                              </TableCell>
                              <TableCell onClick={e => e.stopPropagation()}>
                                <Button size="sm" variant="outline" className="text-xs h-8" onClick={() => {
                                  setReassignAppt(a);
                                  setReassignApptDialogOpen(true);
                                }}>
                                  Reassign
                                </Button>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  </CardContent>
                </Card>

                {/* Pagination */}
                {mgrApptTotalPages > 1 && (
                  <div className="flex items-center justify-between">
                    <p className="text-sm text-muted-foreground">
                      Showing {((mgrApptPage - 1) * 20) + 1}-{Math.min(mgrApptPage * 20, mgrApptFiltered.length)} of {mgrApptFiltered.length}
                    </p>
                    <div className="flex items-center gap-2">
                      <Button variant="outline" size="sm" onClick={() => setMgrApptPage(p => Math.max(1, p - 1))} disabled={mgrApptPage === 1}>Prev</Button>
                      <span className="text-sm">Page {mgrApptPage} of {mgrApptTotalPages}</span>
                      <Button variant="outline" size="sm" onClick={() => setMgrApptPage(p => Math.min(mgrApptTotalPages, p + 1))} disabled={mgrApptPage === mgrApptTotalPages}>Next</Button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ============ MANAGER DASHBOARD TAB ============ */}
            {activeTab === "manager-dashboard" && isManager && (
              <ManagerDashboard
                appointments={teamAppointments}
                projects={managerProjects}
                assignedRepEmails={assignedRepEmails}
                repNames={repNameMap}
                salesReps={salesReps}
                salesOrgs={salesOrgs}
                payments={payments}
              />
            )}

            {/* ============ MANAGER CALENDAR TAB ============ */}
            {activeTab === "manager-calendar" && isManager && (
              <ManagerCalendar
                appointments={allAppointments}
                projectEvents={projectEvents}
                repNames={repNameMap}
                assignedRepEmails={assignedRepEmails}
                onAppointmentClick={(customerId) => { setViewingCustomerId(customerId); setViewingCustomerTab("events"); }}
                onProjectClick={(projectId) => {
                  // Find the project and show its customer detail
                  const proj = managerProjects.find(p => p.id === projectId);
                  if (proj?.customer?.id) { setViewingCustomerId(proj.customer.id); setViewingCustomerTab("overview"); }
                }}
              />
            )}

            {/* ============ MANAGER TEAM TASKS TAB ============ */}
            {activeTab === "manager-tasks" && isManager && (
              <ManagerTeamTasks
                assignedRepEmails={assignedRepEmails}
                repNames={repNameMap}
              />
            )}

            {/* ============ MANAGER SETTER ACTIVITY TAB ============ */}
            {activeTab === "manager-setter-activity" && isManager && (
              <SetterActivityPage managerEmail={repEmail} />
            )}
            {/* ============ MANAGER REASSIGN TAB ============ */}
            {activeTab === "manager-reassign" && isManager && (
              <ManagerReassign
                appointments={allAppointments}
                allAppointments={allAppointments}
                repNames={repNameMap}
                assignedRepEmails={assignedRepEmails}
                userId={user?.id || ''}
                managerEmail={repEmail}
                managerName={repName}
                onRefresh={fetchAllData}
              />
            )}
          </>
        )}
      </div>
    </SalesPortalLayout>

    <AddRepTaskDialog
      open={addTaskOpen}
      onOpenChange={setAddTaskOpen}
      onSuccess={() => setTaskRefreshKey(k => k + 1)}
    />

    <BookAppointmentDialog
      open={bookingDialogOpen}
      onOpenChange={(v) => { setBookingDialogOpen(v); if (!v) setBookingDialogLead(null); }}
      lead={bookingDialogLead}
      userId={user?.id || ''}
      onSuccess={fetchAllData}
    />

    {/* Reassign Appointment Dialog for Manager All Appointments */}
    {reassignAppt && (
      <ReassignApptDialog
        open={reassignApptDialogOpen}
        onOpenChange={(v) => { setReassignApptDialogOpen(v); if (!v) setReassignAppt(null); }}
        appointment={reassignAppt}
        assignedRepEmails={assignedRepEmails}
        repNames={repNameMap}
        userId={user?.id || ''}
        onReassigned={fetchAllData}
      />
    )}
    </>
  );
}

// Inline reassign appointment dialog for manager
function ReassignApptDialog({
  open, onOpenChange, appointment, assignedRepEmails, repNames, userId, onReassigned
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  appointment: any;
  assignedRepEmails: string[];
  repNames: Map<string, string>;
  userId: string;
  onReassigned: () => void;
}) {
  const { toast } = useToast();
  const [selectedRepEmail, setSelectedRepEmail] = useState("");
  const [reason, setReason] = useState("");
  const [processing, setProcessing] = useState(false);
  const [allReps, setAllReps] = useState<{ name: string; email: string }[]>([]);

  useEffect(() => {
    if (open) {
      supabase.from("sales_reps").select("name, email").eq("is_active", true).not("email", "is", null)
        .then(({ data }) => setAllReps((data || []).filter(r => r.email) as { name: string; email: string }[]));
      setSelectedRepEmail("");
      setReason("");
    }
  }, [open]);

  const handleReassign = async () => {
    if (!selectedRepEmail) return;
    setProcessing(true);
    const rep = allReps.find(r => r.email === selectedRepEmail);
    const repName = rep?.name || selectedRepEmail;
    try {
      await supabase.from('appointments').update({ assigned_rep: repName }).eq('id', appointment.id);
      if (appointment.monday_item_id) {
        await supabase.from('monday_appointments').update({ assigned_rep: repName }).eq('monday_item_id', appointment.monday_item_id);
      }
      await supabase.from('appointment_reassignment_log').insert({
        appointment_id: appointment.id,
        from_rep_email: appointment.assigned_rep || null,
        to_rep_email: selectedRepEmail,
        reassigned_by: userId,
        reason: reason || null,
      });
      toast({ title: "Appointment reassigned", description: `Assigned to ${repName}` });
      onReassigned();
      onOpenChange(false);
    } catch (error) {
      toast({ title: "Error reassigning", variant: "destructive" });
    } finally {
      setProcessing(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Reassign Appointment</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="text-sm">
            <p><span className="font-medium">Customer:</span> {appointment.customer?.first_name} {appointment.customer?.last_name}</p>
            <p><span className="font-medium">Current Rep:</span> {appointment.assigned_rep || 'Unassigned'}</p>
            <p><span className="font-medium">Date:</span> {(() => { try { return format(parseISO(appointment.scheduled_at), 'MMM d, yyyy'); } catch { return '—'; } })()}</p>
          </div>
          <div>
            <p className="text-sm font-medium mb-2">Assign to</p>
            <Select value={selectedRepEmail} onValueChange={setSelectedRepEmail}>
              <SelectTrigger>
                <SelectValue placeholder="Choose a rep..." />
              </SelectTrigger>
              <SelectContent>
                {allReps.filter(r => r.name !== appointment.assigned_rep).sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })).map(r => (
                  <SelectItem key={r.email} value={r.email}>{r.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <p className="text-sm font-medium mb-1">Reason (optional)</p>
            <Textarea value={reason} onChange={e => setReason(e.target.value)} placeholder="Reason..." rows={2} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handleReassign} disabled={processing || !selectedRepEmail}>
            {processing ? "Reassigning..." : "Reassign"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
