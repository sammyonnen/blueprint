import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { MainLayout } from "@/components/layout/MainLayout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Progress } from "@/components/ui/progress";
import { 
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { 
  User, 
  Phone, 
  Mail, 
  MapPin, 
  Building,
  MessageSquare,
  Clock,
  Send,
  ArrowLeft,
  Wrench,
  DollarSign,
  AlertCircle,
  CheckCircle2,
  Edit,
  ExternalLink,
  Package,
  Receipt,
  Wallet,
  Gift,
  UserCheck,
  Calendar,
  History,
  Plus,
  Loader2,
  Trash2,
  Link2,
  Upload
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { PieChart, Pie, Cell, ResponsiveContainer } from "recharts";
import { DeleteConfirmDialog } from "@/components/shared/DeleteConfirmDialog";
import { ConcentricStatusRings } from "@/components/customer/ConcentricStatusRings";
import { CustomerPortalActions } from "@/components/customer/CustomerPortalActions";
import { MilestoneRequirementsCard } from "@/components/customer/MilestoneRequirementsCard";
import { useStatusEngine } from "@/hooks/useStatusEngine";
import { getInitialFundingStatus } from "@/lib/fundingWorkflow";
import { mapLegacyInstallStatus } from "@/lib/installWorkflow";

interface Customer {
  id: string;
  first_name: string;
  last_name: string;
  email: string | null;
  phone: string | null;
  address: string;
  city: string | null;
  state: string | null;
  zip: string | null;
  office: string | null;
  lead_source_id: string | null;
  assigned_rep_id: string | null;
  lead_status: string | null;
  is_lead: boolean | null;
}

interface Project {
  id: string;
  install_status: string;
  permitting_status: string;
  funding_milestone: string;
  finance_type: string;
  system_size: number | null;
  contract_value: number | null;
  opensolar_url: string | null;
  open_solar_project_id: string | null;
  sold_date: string | null;
  type: string | null;
  assigned_subcontractor_id: string | null;
  // Project-level address fields
  address: string | null;
  city: string | null;
  state: string | null;
  zip: string | null;
  gross_cost: number | null;
  gross_ppw: number | null;
  discounts: number | null;
  dealer_fees: number | null;
  dealer_fee_percent: number | null;
  net_cost_with_adders: number | null;
  adders_total: number | null;
  net_cost: number | null;
  net_ppw: number | null;
  equipment: unknown;
  adders: unknown;
  financing: unknown;
  rebates: unknown;
  sales_rep_name: string | null;
  sales_rep_phone: string | null;
  sales_rep_email: string | null;
  sales_company: string | null;
  design_document_url: string | null;
}

interface ProjectEvent {
  id: string;
  event_type: string;
  scheduled_start: string;
  scheduled_end: string;
  inspection_required: boolean | null;
  notes: string | null;
  subcontractor_id: string | null;
}

interface Appointment {
  id: string;
  scheduled_at: string;
  status: string | null;
  assigned_rep: string | null;
  location: string | null;
  lead_source: string | null;
  notes: string | null;
  call_center_notes: string | null;
}

interface AppointmentStatusHistory {
  id: string;
  status: string;
  previous_status: string | null;
  changed_at: string;
}

interface CallLog {
  id: string;
  call_type: string;
  script_type: string | null;
  called_at: string | null;
  notes: string | null;
  called_by_id: string | null;
}

interface Activity {
  id: string;
  activity_type: string;
  content: string;
  created_at: string;
  user_id: string | null;
  project_id: string | null;
  metadata: unknown;
  user_name?: string;
}

interface Profile {
  id: string;
  first_name: string | null;
  last_name: string | null;
  email: string;
}

interface Subcontractor {
  id: string;
  company_name: string;
}

const activityIcons: Record<string, React.ReactNode> = {
  note: <MessageSquare className="w-4 h-4" />,
  status_change: <AlertCircle className="w-4 h-4" />,
  call: <Phone className="w-4 h-4" />,
  email: <Mail className="w-4 h-4" />,
  payment: <DollarSign className="w-4 h-4" />,
  system: <CheckCircle2 className="w-4 h-4" />
};

const activityColors: Record<string, string> = {
  note: "bg-blue-600/20 text-blue-400",
  status_change: "bg-amber-600/20 text-amber-400",
  call: "bg-green-600/20 text-green-400",
  email: "bg-purple-600/20 text-purple-400",
  payment: "bg-valoa-gold/20 text-valoa-gold",
  system: "bg-muted text-muted-foreground"
};

const LEAD_STATUSES = ['Scheduled', 'Sat', 'Canceled', 'DQ', 'Credit Fail', 'No Sale', 'No Show', 'Reschedule - Call Center'];

const INSTALL_STATUSES = [
  'PENDING WELCOME CALL', 'READY FOR SITE SURVEY', 'SITE SURVEY SCHEDULED', 'REVIEW SITE SURVEY',
  'READY FOR DESIGN', 'SUBMITTED TO DESIGN', 'PENDING CUSTOMER APPROVAL', 'PENDING PERMIT',
  'ASSIGN & SCHEDULE INSTALL', 'ORDER MATERIALS', 'INSTALL SCHEDULED', 'INSTALL IN PROGRESS',
  'READY FOR INSPECTION', 'AHJ INSPECTION SCHEDULED', 'PENDING CONTRACT APPROVAL',
  'AHJ INSPECTION FAILED', 'AHJ RE-INSP. SCHEDULED', 'PENDING UTILITY SUBMISSION',
  'UTILITY INSP. REQUESTED', 'UTILITY INSPECTION FAILED', 'UTILITY RE-INSP. SCHEDULED',
  'PENDING PTO', 'PENDING FUNDING (M3)', 'COMPLETE'
];

const PERMITTING_STATUSES = [
  'Verify Approved System Size', 'AHJ Discovery', 'Pending Design', 'Submit to Utility',
  'Submit Permit Application', 'Permit Application Submitted', 'Permit Approved',
  'Schedule Shut-Off', 'Pending Install', 'Verify/Schedule AHJ Inspection',
  'Request Utility Inspection', 'Utility Inspection Requested', 'Utility Inspection Failed', 'PTO Granted'
];

const FUNDING_MILESTONES: Record<string, string[]> = {
  lightreach: ['Intake', 'Ready for NTP Submission', 'Submitted for NTP', 'Pending Install', 'Submit Install Package (M2)', 'Install Package Submitted', 'Pending PTO', 'Submit Activation Package (M3)', 'Activation Package Submitted', 'Complete'],
  enfin: ['Submit Contract', 'Ready for M1', 'M1 Submitted', 'Ready for M2', 'M2 Submitted', 'Ready for M3', 'M3 Submitted', 'M3 Complete'],
  cash: ['60% Due (Sale)', 'Pending Install', '30% Due (Ready for Install)', 'Pending PTO', '10% Due (PTO)', 'Complete']
};

const PROJECT_TYPES = ['valoa', 'subcontract', 'service'];

// Status progress calculation
const getStatusProgress = (currentStatus: string, statusList: string[]): number => {
  const index = statusList.indexOf(currentStatus);
  if (index === -1) return 0;
  return Math.round(((index + 1) / statusList.length) * 100);
};

// Donut chart component
function StatusDonut({ progress, color, label }: { progress: number; color: string; label: string }) {
  const data = [
    { value: progress, color },
    { value: 100 - progress, color: 'hsl(var(--muted))' }
  ];

  return (
    <div className="flex flex-col items-center">
      <div className="w-20 h-20 relative">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              innerRadius={25}
              outerRadius={35}
              paddingAngle={2}
              dataKey="value"
              startAngle={90}
              endAngle={-270}
            >
              {data.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={entry.color} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-sm font-bold">{progress}%</span>
        </div>
      </div>
      <span className="text-xs text-muted-foreground mt-1">{label}</span>
    </div>
  );
}

export default function CustomerRecord() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, isAdmin, roles } = useAuth();
  const { toast } = useToast();

  const [customer, setCustomer] = useState<Customer | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [events, setEvents] = useState<ProjectEvent[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [callLogs, setCallLogs] = useState<CallLog[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [allProfiles, setAllProfiles] = useState<Profile[]>([]);
  const [subcontractors, setSubcontractors] = useState<Subcontractor[]>([]);
  const [proposals, setProposals] = useState<any[]>([]);
  const [ahjRecords, setAhjRecords] = useState<Array<{ id: string; city: string; county: string; state: string }>>([]);
  
  // Cancel event dialog
  const [cancelEventDialogOpen, setCancelEventDialogOpen] = useState(false);
  const [selectedEventToCancel, setSelectedEventToCancel] = useState<ProjectEvent | null>(null);
  const [cancelingEvent, setCancelingEvent] = useState(false);
  const [newNote, setNewNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  
  // Status update dialog
  const [statusDialogOpen, setStatusDialogOpen] = useState(false);
  const [statusType, setStatusType] = useState<'install' | 'permitting' | 'funding' | 'lead'>('install');
  const [newStatus, setNewStatus] = useState("");

  // OpenSolar URL edit dialog
  const [openSolarDialogOpen, setOpenSolarDialogOpen] = useState(false);
  const [openSolarUrl, setOpenSolarUrl] = useState("");

  // Project type edit dialog
  const [projectTypeDialogOpen, setProjectTypeDialogOpen] = useState(false);
  const [newProjectType, setNewProjectType] = useState("");
  const [newSubcontractorId, setNewSubcontractorId] = useState("");

  // Delete dialogs (admin only)
  const [deleteCustomerOpen, setDeleteCustomerOpen] = useState(false);
  const [deleteProjectOpen, setDeleteProjectOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Appointment edit/delete dialogs
  const [editAppointmentDialogOpen, setEditAppointmentDialogOpen] = useState(false);
  const [deleteAppointmentDialogOpen, setDeleteAppointmentDialogOpen] = useState(false);
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);
  const [editAppointmentDate, setEditAppointmentDate] = useState("");
  const [editAppointmentTime, setEditAppointmentTime] = useState("");
  const [editAppointmentStatus, setEditAppointmentStatus] = useState("");
  const [editAppointmentRep, setEditAppointmentRep] = useState("");
  const [editAppointmentLocation, setEditAppointmentLocation] = useState("");
  const [editAppointmentNotes, setEditAppointmentNotes] = useState("");

  // Status engine hook
  const statusEngine = useStatusEngine(selectedProjectId);

  useEffect(() => {
    if (id) fetchData();
  }, [id]);

  useEffect(() => {
    if (projects.length > 0 && !selectedProjectId) {
      setSelectedProjectId(projects[0].id);
    }
  }, [projects, selectedProjectId]);

  // Map legacy permitting status strings to new status keys
  const mapLegacyPermittingStatus = (status: string): string => {
    const map: Record<string, string> = {
      'Verify Approved System Size': 'VERIFY_APPROVED_SYSTEM_SIZE',
      'AHJ Discovery': 'AHJ_DISCOVERY',
      'Pending Design': 'PENDING_DESIGN',
      'Submit to Utility': 'SUBMIT_TO_UTILITY',
      'Submit Permit Application': 'SUBMIT_PERMIT_APPLICATION',
      'Permit Application Submitted': 'PERMIT_APPLICATION_SUBMITTED',
      'Permit Approved': 'PERMIT_APPROVED',
      'Schedule Shut-Off': 'SCHEDULE_SHUTOFF',
      'Pending Install': 'PENDING_INSTALL',
      'Verify/Schedule AHJ Inspection': 'VERIFY_SCHEDULE_AHJ_INSPECTION',
      'Request Utility Inspection': 'REQUEST_UTILITY_INSPECTION',
      'Utility Inspection Requested': 'UTILITY_INSPECTION_REQUESTED',
      'Utility Inspection Failed': 'UTILITY_INSPECTION_FAILED',
      'PTO Granted': 'PTO_GRANTED',
    };
    return map[status] || 'VERIFY_APPROVED_SYSTEM_SIZE';
  };

  // Initialize department statuses when project is selected and no statuses exist
  useEffect(() => {
    if (selectedProjectId && !statusEngine.loading && !loading) {
      const selectedProj = projects.find(p => p.id === selectedProjectId);
      if (selectedProj) {
        // Initialize Install if not exists
        if (!statusEngine.getDepartmentStatus('Install')) {
          const installStatusKey = mapLegacyInstallStatus(selectedProj.install_status || 'PENDING WELCOME CALL');
          statusEngine.initializeDepartment('Install', installStatusKey);
        }
        // Initialize Permitting if not exists
        if (!statusEngine.getDepartmentStatus('Permitting')) {
          const permStatusKey = mapLegacyPermittingStatus(selectedProj.permitting_status);
          statusEngine.initializeDepartment('Permitting', permStatusKey);
        }
        // Initialize Funding if not exists and track is known
        if (!statusEngine.getDepartmentStatus('Funding') && statusEngine.fundingTrack !== 'unknown') {
          statusEngine.initializeDepartment('Funding', getInitialFundingStatus(statusEngine.fundingTrack));
        }
      }
    }
  }, [selectedProjectId, statusEngine.loading, loading, statusEngine.departmentStatuses.length, statusEngine.fundingTrack]);

  const fetchData = async () => {
    setLoading(true);
    try {
      // Fetch customer
      const { data: customerData, error: customerError } = await supabase
        .from('customers')
        .select('*')
        .eq('id', id)
        .maybeSingle();

      if (customerError) throw customerError;
      if (!customerData) {
        navigate('/');
        return;
      }
      setCustomer(customerData);

      // Fetch projects
      const { data: projectsData, error: projectsError } = await supabase
        .from('projects')
        .select('*')
        .eq('customer_id', id);

      if (projectsError) throw projectsError;
      setProjects(projectsData || []);

      // Get project IDs for related queries
      const projectIds = (projectsData || []).map(p => p.id);

      // Fetch events
      if (projectIds.length > 0) {
        const { data: eventsData, error: eventsError } = await supabase
          .from('project_events')
          .select('*')
          .in('project_id', projectIds)
          .order('scheduled_start', { ascending: true });

        if (eventsError) throw eventsError;
        setEvents(eventsData || []);

        // Fetch call logs
        const { data: logsData, error: logsError } = await supabase
          .from('call_logs')
          .select('*')
          .eq('customer_id', id)
          .order('called_at', { ascending: false });

        if (logsError) throw logsError;
        setCallLogs(logsData || []);
      }

      // Fetch appointments for this customer
      const { data: appointmentsData, error: appointmentsError } = await supabase
        .from('appointments')
        .select('id, scheduled_at, status, assigned_rep, location, lead_source, notes, call_center_notes')
        .eq('customer_id', id)
        .order('scheduled_at', { ascending: false });

      if (appointmentsError) throw appointmentsError;
      setAppointments(appointmentsData || []);

      // Fetch all profiles for tagging
      const { data: profilesData, error: profilesError } = await supabase
        .from('profiles')
        .select('id, first_name, last_name, email')
        .eq('is_active', true);

      if (profilesError) throw profilesError;
      setAllProfiles(profilesData || []);

      // Fetch subcontractors
      const { data: subsData, error: subsError } = await supabase
        .from('subcontractors')
        .select('id, company_name')
        .eq('is_active', true);

      if (subsError) throw subsError;
      setSubcontractors(subsData || []);

      // Fetch activities
      const { data: activitiesData, error: activitiesError } = await supabase
        .from('activities')
        .select('*')
        .eq('customer_id', id)
        .order('created_at', { ascending: false });

      if (activitiesError) throw activitiesError;
      
      const profileMap = new Map(profilesData?.map(p => [p.id, `${p.first_name || ''} ${p.last_name || ''}`.trim()]) || []);
      const transformedActivities = (activitiesData || []).map(a => ({
        ...a,
        user_name: a.user_id ? profileMap.get(a.user_id) || 'Unknown' : 'System'
      }));
      setActivities(transformedActivities);

      // Fetch proposals for projects (include effective_event_id for linking to events)
      if (projectIds.length > 0) {
        const { data: proposalsData } = await supabase
          .from('pay_proposals')
          .select(`
            id,
            project_id,
            proposed_amount,
            status,
            created_at,
            effective_event_id,
            assigned_subcontractor_company_id,
            subcontractors:assigned_subcontractor_company_id(company_name)
          `)
          .in('project_id', projectIds)
          .order('created_at', { ascending: false });

        setProposals(proposalsData || []);
      }

      // Fetch AHJ records for jurisdiction dropdown
      const { data: ahjData } = await supabase
        .from('ahj_records')
        .select('id, city, county, state')
        .order('state', { ascending: true });
      setAhjRecords(ahjData || []);
    } catch (error) {
      console.error('Error fetching data:', error);
      toast({ title: "Error loading customer", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleAddNote = async () => {
    if (!newNote.trim() || !user) return;

    setSubmitting(true);
    try {
      const { error } = await supabase
        .from('activities')
        .insert({
          customer_id: id,
          project_id: selectedProjectId,
          user_id: user.id,
          activity_type: 'note',
          content: newNote.trim()
        });

      if (error) throw error;

      toast({ title: "Note added", description: "Your note has been saved" });
      setNewNote("");
      fetchData();
    } catch (error) {
      console.error('Error adding note:', error);
      toast({ title: "Error adding note", variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateStatus = async () => {
    if (!newStatus) return;

    try {
      if (statusType === 'lead') {
        const { error } = await supabase
          .from('customers')
          .update({ lead_status: newStatus })
          .eq('id', id);
        if (error) throw error;
      } else if (selectedProjectId) {
        const updateData = statusType === 'install' 
          ? { install_status: newStatus }
          : statusType === 'permitting'
          ? { permitting_status: newStatus }
          : { funding_milestone: newStatus };

        const { error } = await supabase
          .from('projects')
          .update(updateData)
          .eq('id', selectedProjectId);
        if (error) throw error;
      }

      toast({ title: "Status updated successfully" });
      setStatusDialogOpen(false);
      setNewStatus("");
      fetchData();
    } catch (error) {
      console.error('Error updating status:', error);
      toast({ title: "Error updating status", variant: "destructive" });
    }
  };

  const handleUpdateOpenSolarUrl = async () => {
    if (!selectedProjectId) return;

    try {
      const { error } = await supabase
        .from('projects')
        .update({ opensolar_url: openSolarUrl || null })
        .eq('id', selectedProjectId);

      if (error) throw error;

      toast({ title: "OpenSolar URL updated" });
      setOpenSolarDialogOpen(false);
      fetchData();
    } catch (error) {
      console.error('Error updating OpenSolar URL:', error);
      toast({ title: "Error updating OpenSolar URL", variant: "destructive" });
    }
  };

  const handleUpdateProjectType = async () => {
    if (!selectedProjectId || !newProjectType) return;

    try {
      const updateData: Record<string, unknown> = { 
        type: newProjectType
      };

      const { error } = await supabase
        .from('projects')
        .update(updateData)
        .eq('id', selectedProjectId);

      if (error) throw error;

      toast({ title: "Project type updated" });
      setProjectTypeDialogOpen(false);
      fetchData();
    } catch (error) {
      console.error('Error updating project type:', error);
      toast({ title: "Error updating project type", variant: "destructive" });
    }
  };

  const openStatusDialog = (type: 'install' | 'permitting' | 'funding' | 'lead') => {
    setStatusType(type);
    if (type === 'lead') {
      setNewStatus(customer?.lead_status || 'Scheduled');
    } else {
      const currentProject = projects.find(p => p.id === selectedProjectId);
      if (type === 'install') setNewStatus(currentProject?.install_status || '');
      else if (type === 'permitting') setNewStatus(currentProject?.permitting_status || '');
      else setNewStatus(currentProject?.funding_milestone || '');
    }
    setStatusDialogOpen(true);
  };

  const getStatusOptions = () => {
    if (statusType === 'lead') return LEAD_STATUSES;
    if (statusType === 'install') return INSTALL_STATUSES;
    if (statusType === 'permitting') return PERMITTING_STATUSES;
    const currentProject = projects.find(p => p.id === selectedProjectId);
    const financeType = (currentProject?.finance_type || 'lightreach') as keyof typeof FUNDING_MILESTONES;
    return FUNDING_MILESTONES[financeType] || FUNDING_MILESTONES.lightreach;
  };

  // Delete handlers (admin only)
  const handleDeleteCustomer = async () => {
    if (!id) return;
    setDeleting(true);
    try {
      const { error } = await supabase
        .from('customers')
        .delete()
        .eq('id', id);

      if (error) throw error;

      toast({ title: "Customer deleted successfully" });
      navigate('/sales');
    } catch (error: any) {
      console.error('Error deleting customer:', error);
      toast({ title: "Error deleting customer", description: error.message, variant: "destructive" });
    } finally {
      setDeleting(false);
      setDeleteCustomerOpen(false);
    }
  };

  const handleDeleteProject = async () => {
    if (!selectedProjectId) return;
    setDeleting(true);
    try {
      const { error } = await supabase
        .from('projects')
        .delete()
        .eq('id', selectedProjectId);

      if (error) throw error;

      toast({ title: "Project deleted successfully" });
      setSelectedProjectId(null);
      fetchData();
    } catch (error: any) {
      console.error('Error deleting project:', error);
      toast({ title: "Error deleting project", description: error.message, variant: "destructive" });
    } finally {
      setDeleting(false);
      setDeleteProjectOpen(false);
    }
  };

  // Appointment edit/delete handlers
  const openEditAppointmentDialog = (appt: Appointment) => {
    setSelectedAppointment(appt);
    const date = new Date(appt.scheduled_at);
    setEditAppointmentDate(format(date, 'yyyy-MM-dd'));
    const hours = date.getUTCHours();
    const minutes = date.getUTCMinutes();
    const hasTime = hours !== 0 || minutes !== 0;
    setEditAppointmentTime(hasTime ? `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}` : '');
    setEditAppointmentStatus(appt.status || 'Scheduled');
    setEditAppointmentRep(appt.assigned_rep || '');
    setEditAppointmentLocation(appt.location || '');
    setEditAppointmentNotes(appt.call_center_notes || '');
    setEditAppointmentDialogOpen(true);
  };

  const openDeleteAppointmentDialog = (appointmentId: string) => {
    const appt = appointments.find(a => a.id === appointmentId);
    if (appt) {
      setSelectedAppointment(appt);
      setDeleteAppointmentDialogOpen(true);
    }
  };

  const handleUpdateAppointment = async () => {
    if (!selectedAppointment) return;
    setSubmitting(true);
    try {
      // Combine date and time
      let scheduledAt = `${editAppointmentDate}T00:00:00Z`;
      if (editAppointmentTime) {
        scheduledAt = `${editAppointmentDate}T${editAppointmentTime}:00Z`;
      }

      const { error } = await supabase
        .from('appointments')
        .update({
          scheduled_at: scheduledAt,
          status: editAppointmentStatus,
          assigned_rep: editAppointmentRep || null,
          location: editAppointmentLocation || null,
          call_center_notes: editAppointmentNotes || null,
        })
        .eq('id', selectedAppointment.id);

      if (error) throw error;

      toast({ title: "Appointment updated successfully" });
      setEditAppointmentDialogOpen(false);
      setSelectedAppointment(null);
      fetchData();
    } catch (error) {
      console.error('Error updating appointment:', error);
      toast({ title: "Error updating appointment", variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteAppointment = async () => {
    if (!selectedAppointment) return;
    setDeleting(true);
    try {
      const { error } = await supabase
        .from('appointments')
        .delete()
        .eq('id', selectedAppointment.id);

      if (error) throw error;

      toast({ title: "Appointment deleted successfully" });
      setDeleteAppointmentDialogOpen(false);
      setSelectedAppointment(null);
      fetchData();
    } catch (error) {
      console.error('Error deleting appointment:', error);
      toast({ title: "Error deleting appointment", variant: "destructive" });
    } finally {
      setDeleting(false);
    }
  };

  // Cancel event handler - deletes event and associated proposal
  const handleCancelEvent = async () => {
    if (!selectedEventToCancel) return;
    setCancelingEvent(true);
    try {
      // First delete any associated pay_proposals
      const { error: proposalError } = await supabase
        .from('pay_proposals')
        .delete()
        .eq('effective_event_id', selectedEventToCancel.id);

      if (proposalError) throw proposalError;

      // Then delete the event itself
      const { error: eventError } = await supabase
        .from('project_events')
        .delete()
        .eq('id', selectedEventToCancel.id);

      if (eventError) throw eventError;

      toast({ title: "Event canceled", description: "The event and any associated proposals have been removed." });
      setCancelEventDialogOpen(false);
      setSelectedEventToCancel(null);
      fetchData();
    } catch (error: any) {
      console.error('Error canceling event:', error);
      toast({ title: "Error canceling event", description: error.message, variant: "destructive" });
    } finally {
      setCancelingEvent(false);
    }
  };

  const APPOINTMENT_STATUSES = ['Scheduled', 'Sat', 'Sold', 'Canceled', 'No Show', 'DQ', 'Credit Fail', 'No Sale', 'Re-Scheduled', 'Reschedule - CC', 'Reschedule - SR', 'Virtual'];

  const getSubcontractorName = (subId: string | null) => {
    if (!subId) return null;
    return subcontractors.find(s => s.id === subId)?.company_name;
  };

  const parseNoteContent = (content: string) => {
    const mentionRegex = /@(\w+\s\w+)/g;
    const parts = content.split(mentionRegex);
    
    return parts.map((part, index) => {
      const isMatch = allProfiles.some(p => `${p.first_name} ${p.last_name}` === part);
      if (isMatch) {
        return <span key={index} className="text-valoa-teal font-medium">@{part}</span>;
      }
      return part;
    });
  };

  const projectActivities = selectedProjectId 
    ? activities.filter(a => a.project_id === selectedProjectId || a.project_id === null)
    : activities;

  const isLead = customer?.is_lead !== false && projects.length === 0;
  const selectedProject = projects.find(p => p.id === selectedProjectId);

  // Progress calculations
  const installProgress = selectedProject ? getStatusProgress(selectedProject.install_status, INSTALL_STATUSES) : 0;
  const permittingProgress = selectedProject ? getStatusProgress(selectedProject.permitting_status, PERMITTING_STATUSES) : 0;
  const fundingMilestones = FUNDING_MILESTONES[(selectedProject?.finance_type || 'lightreach') as keyof typeof FUNDING_MILESTONES] || FUNDING_MILESTONES.lightreach;
  const fundingProgress = selectedProject ? getStatusProgress(selectedProject.funding_milestone, fundingMilestones) : 0;

  if (loading) {
    return (
      <MainLayout>
        <div className="flex items-center justify-center h-64">
          <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
        </div>
      </MainLayout>
    );
  }

  if (!customer) {
    return (
      <MainLayout>
        <div className="flex items-center justify-center h-64">
          <p className="text-muted-foreground">Customer not found</p>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout title={`${customer.first_name} ${customer.last_name}`}>
      <div className="space-y-6">
        {/* Header with back button */}
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-bold">
                  {customer.first_name} {customer.last_name}
                </h1>
                <Badge variant="outline" className={isLead ? "bg-valoa-gold/20 text-valoa-gold border-valoa-gold/30" : "bg-valoa-teal/20 text-valoa-teal border-valoa-teal/30"}>
                  {isLead ? 'Lead' : 'Customer'}
                </Badge>
                {projects.length > 1 && (
                  <Badge variant="secondary">{projects.length} projects</Badge>
                )}
              </div>
              {/* Show selected project address if available, otherwise customer contact */}
              {selectedProject?.address ? (
                <p className="text-muted-foreground flex items-center gap-1">
                  <MapPin className="w-3 h-3" />
                  {selectedProject.address}
                  {selectedProject.city && `, ${selectedProject.city}`}
                  {selectedProject.state && `, ${selectedProject.state}`}
                  {selectedProject.zip && ` ${selectedProject.zip}`}
                </p>
              ) : (
                <p className="text-muted-foreground">{customer.email || customer.phone || 'No contact info'}</p>
              )}
            </div>
          </div>
          
          <div className="flex items-center gap-2 flex-wrap">
            {/* Customer Portal admin actions */}
            {isAdmin() && (
              <CustomerPortalActions
                customerId={id!}
                customerEmail={customer.email}
                customerName={`${customer.first_name} ${customer.last_name}`}
                projectId={selectedProjectId}
                designDocumentUrl={(selectedProject as any)?.design_document_url || null}
                onRefresh={fetchData}
              />
            )}

            {selectedProject?.opensolar_url && (
              <a 
                href={selectedProject.opensolar_url} 
                target="_blank" 
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-primary hover:underline"
              >
                <ExternalLink className="w-4 h-4" />
                View in OpenSolar
              </a>
            )}
            
            {/* Admin-only delete buttons */}
            {isAdmin() && (
              <div className="flex items-center gap-2 ml-4">
                {selectedProject && (
                  <Button 
                    variant="outline" 
                    size="sm" 
                    className="text-destructive border-destructive/50 hover:bg-destructive/10"
                    onClick={() => setDeleteProjectOpen(true)}
                  >
                    <Trash2 className="w-4 h-4 mr-1" />
                    Delete Project
                  </Button>
                )}
                <Button 
                  variant="outline" 
                  size="sm"
                  className="text-destructive border-destructive/50 hover:bg-destructive/10"
                  onClick={() => setDeleteCustomerOpen(true)}
                >
                  <Trash2 className="w-4 h-4 mr-1" />
                  Delete Customer
                </Button>
              </div>
            )}
          </div>
        </div>

        {/* Project Status + Milestone Requirements Side by Side */}
        {selectedProject && (
          <div className="grid lg:grid-cols-2 gap-6">
            {/* Status Rings Card */}
            <Card className="border-2 border-valoa-teal/20 h-fit">
              <CardHeader className="pb-1 pt-3 px-4">
                <CardTitle className="text-base font-semibold">Project Status</CardTitle>
              </CardHeader>
              <CardContent className="pt-0 px-4 pb-3">
                <ConcentricStatusRings
                  installProgress={installProgress}
                  permittingProgress={permittingProgress}
                  fundingProgress={fundingProgress}
                  installStatus={selectedProject.install_status}
                  permittingStatus={selectedProject.permitting_status}
                  fundingStatus={selectedProject.funding_milestone}
                  onUpdateInstall={() => openStatusDialog('install')}
                  onUpdatePermitting={() => openStatusDialog('permitting')}
                  onUpdateFunding={() => openStatusDialog('funding')}
                  compact
                />
              </CardContent>
            </Card>

            {/* Milestone Requirements Card */}
            <MilestoneRequirementsCard
              department={statusEngine.selectedDepartment}
              statusKey={statusEngine.getDepartmentStatus(statusEngine.selectedDepartment)?.current_status_key}
              requirements={statusEngine.getDepartmentRequirements(
                statusEngine.selectedDepartment,
                statusEngine.getDepartmentStatus(statusEngine.selectedDepartment)?.current_status_key || ''
              )}
              canEdit={statusEngine.canEdit(statusEngine.selectedDepartment)}
              transitioning={statusEngine.transitioning}
              onUpdateRequirement={statusEngine.updateRequirement}
              onComplete={() => statusEngine.completeAndAdvance(statusEngine.selectedDepartment)}
              onDepartmentChange={statusEngine.setSelectedDepartment}
              ahjRecords={ahjRecords}
              fundingTrack={statusEngine.fundingTrack}
            />
          </div>
        )}

        <div className="grid lg:grid-cols-3 gap-6">
          {/* Main Content */}
          <div className="lg:col-span-2 space-y-6">
            {/* Project Selector (if multiple projects) */}
            {projects.length > 1 && (
              <Card className="bg-muted/30">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium flex items-center gap-2">
                    <MapPin className="w-4 h-4" />
                    Select Project Location
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-0">
                  <Select value={selectedProjectId || ''} onValueChange={setSelectedProjectId}>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {projects.map(p => (
                        <SelectItem key={p.id} value={p.id}>
                          <div className="flex flex-col items-start">
                            <span className="font-medium">{p.address || 'No address'}</span>
                            <span className="text-xs text-muted-foreground">
                              {p.city}{p.city && p.state ? ', ' : ''}{p.state} {p.zip}
                            </span>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </CardContent>
              </Card>
            )}

            {/* Tabs: Overview, Events, Calls, History */}
            <Tabs defaultValue="overview" className="space-y-4">
              <TabsList>
                <TabsTrigger value="overview">Overview</TabsTrigger>
                <TabsTrigger value="events">Events</TabsTrigger>
                <TabsTrigger value="calls">Calls</TabsTrigger>
                <TabsTrigger value="history">History</TabsTrigger>
              </TabsList>

              {/* Overview Tab */}
              <TabsContent value="overview" className="space-y-4">
                {/* Project Info */}
                {selectedProject && (
                  <>
                    {/* Project Type & Subcontractor */}
                    <Card>
                      <CardHeader className="pb-3">
                        <CardTitle className="flex items-center justify-between text-lg">
                          <span className="flex items-center gap-2">
                            <Wrench className="w-5 h-5" />
                            Project Details
                          </span>
                          <Button variant="outline" size="sm" onClick={() => {
                            setNewProjectType(selectedProject.type || 'valoa');
                            setNewSubcontractorId(selectedProject.assigned_subcontractor_id || '');
                            setProjectTypeDialogOpen(true);
                          }}>
                            <Edit className="w-4 h-4 mr-1" /> Edit
                          </Button>
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="grid sm:grid-cols-3 gap-4">
                        <div>
                          <p className="text-sm text-muted-foreground">Project Type</p>
                          <Badge variant="outline" className="capitalize mt-1">{selectedProject.type || 'valoa'}</Badge>
                        </div>
                        <div>
                          <p className="text-sm text-muted-foreground">Finance Type</p>
                          <p className="font-medium capitalize">{selectedProject.finance_type}</p>
                        </div>
                        <div>
                          <p className="text-sm text-muted-foreground">System Size</p>
                          <p className="font-medium">{selectedProject.system_size} kW</p>
                        </div>
                        <div className="sm:col-span-3">
                          <p className="text-sm text-muted-foreground">Assigned Subcontractor</p>
                          <p className="font-medium">{getSubcontractorName(selectedProject.assigned_subcontractor_id) || 'Not assigned'}</p>
                        </div>
                      </CardContent>
                    </Card>

                    {/* OpenSolar Link */}
                    <Card>
                      <CardHeader className="pb-3">
                        <CardTitle className="flex items-center justify-between text-lg">
                          <span className="flex items-center gap-2">
                            <ExternalLink className="w-5 h-5" />
                            OpenSolar Project
                          </span>
                          <Button variant="outline" size="sm" onClick={() => {
                            setOpenSolarUrl(selectedProject.opensolar_url || '');
                            setOpenSolarDialogOpen(true);
                          }}>
                            <Edit className="w-4 h-4 mr-1" /> {selectedProject.opensolar_url ? 'Edit' : 'Add'}
                          </Button>
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        {selectedProject.opensolar_url ? (
                          <a 
                            href={selectedProject.opensolar_url} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-2 text-primary hover:underline"
                          >
                            <ExternalLink className="w-4 h-4" />
                            View in OpenSolar
                          </a>
                        ) : (
                          <p className="text-muted-foreground text-sm">No OpenSolar link added</p>
                        )}
                      </CardContent>
                    </Card>

                    {/* Scheduled Dates & Appointments */}
                    <Card>
                      <CardHeader className="pb-3">
                        <CardTitle className="flex items-center gap-2 text-lg">
                          <Calendar className="w-5 h-5" />
                          Events & Appointments
                        </CardTitle>
                        <CardDescription>All current, previous, and upcoming appointments</CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        {/* Appointments */}
                        {appointments.length > 0 && (
                          <div className="space-y-3">
                            <p className="text-sm font-medium text-muted-foreground">Appointments</p>
                            {appointments.map(appt => (
                              <div key={appt.id} className="border rounded-lg p-3 bg-muted/30">
                                <div className="flex items-center justify-between mb-2">
                                  <div>
                                    <p className="font-medium">
                                      {format(new Date(appt.scheduled_at), 'MMM d, yyyy')} at {format(new Date(appt.scheduled_at), 'h:mm a')}
                                    </p>
                                    {appt.assigned_rep && (
                                      <p className="text-sm text-muted-foreground">Rep: {appt.assigned_rep}</p>
                                    )}
                                    {appt.location && (
                                      <p className="text-xs text-muted-foreground mt-1">{appt.location}</p>
                                    )}
                                  </div>
                                  <Badge variant="outline">{appt.status || 'Scheduled'}</Badge>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                        
                        {/* Project Events */}
                        {events.length > 0 && (
                          <div className="space-y-2">
                            <p className="text-sm font-medium text-muted-foreground">Project Events</p>
                            {events.map(event => {
                              // Find proposal linked to this event
                              const eventProposal = proposals.find(p => p.effective_event_id === event.id);
                              const proposalStatus = eventProposal?.status;
                              
                              return (
                                <div key={event.id} className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                                  <div className="flex-1">
                                    <p className="font-medium capitalize">{event.event_type.replace('_', ' ')}</p>
                                    <p className="text-sm text-muted-foreground">
                                      {format(new Date(event.scheduled_start), 'MMM d, yyyy h:mm a')}
                                    </p>
                                    {event.notes && <p className="text-xs text-muted-foreground">{event.notes}</p>}
                                  </div>
                                  <div className="flex items-center gap-3">
                                    <div className="text-right space-y-1">
                                      <div className="flex items-center gap-2 justify-end">
                                        {event.inspection_required && <Badge variant="outline" className="text-xs">Inspection</Badge>}
                                        {proposalStatus && (
                                          <Badge 
                                            variant={proposalStatus === 'Accepted' ? 'default' : proposalStatus === 'Rejected' ? 'destructive' : 'secondary'}
                                            className="text-xs"
                                          >
                                            {proposalStatus === 'Proposed' ? 'Pending Approval' : proposalStatus}
                                          </Badge>
                                        )}
                                      </div>
                                      {event.subcontractor_id && (
                                        <p className="text-xs text-muted-foreground">
                                          {getSubcontractorName(event.subcontractor_id)}
                                        </p>
                                      )}
                                    </div>
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
                                      onClick={() => {
                                        setSelectedEventToCancel(event);
                                        setCancelEventDialogOpen(true);
                                      }}
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </Button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                        
                        {events.length === 0 && appointments.length === 0 && (
                          <p className="text-muted-foreground text-sm">No events or appointments</p>
                        )}
                      </CardContent>
                    </Card>

                    {/* Proposal status is now shown on project events instead of a separate card */}

                    {/* Accordion for detailed project data */}
                    <Accordion type="multiple" className="space-y-2">
                      {/* Costs */}
                      <AccordionItem value="costs" className="border rounded-lg px-4 bg-card">
                        <AccordionTrigger className="hover:no-underline">
                          <div className="flex items-center gap-2">
                            <DollarSign className="w-5 h-5 text-valoa-gold" />
                            <span className="font-semibold">Costs</span>
                          </div>
                        </AccordionTrigger>
                        <AccordionContent className="space-y-3 pt-2">
                          <div className="grid grid-cols-2 gap-3 text-sm">
                            <div className="flex justify-between"><span className="text-muted-foreground">Gross Cost</span><span className="font-medium">{selectedProject.gross_cost ? `$${selectedProject.gross_cost.toLocaleString()}` : '-'}</span></div>
                            <div className="flex justify-between"><span className="text-muted-foreground">Gross PPW</span><span className="font-medium">{selectedProject.gross_ppw ? `$${selectedProject.gross_ppw.toFixed(2)}` : '-'}</span></div>
                            <div className="flex justify-between"><span className="text-muted-foreground">Discounts</span><span className="font-medium">{selectedProject.discounts !== null ? `$${selectedProject.discounts.toLocaleString()}` : '$0'}</span></div>
                            <div className="flex justify-between"><span className="text-muted-foreground">Dealer Fees ({selectedProject.dealer_fee_percent || 0}%)</span><span className="font-medium">{selectedProject.dealer_fees !== null ? `$${selectedProject.dealer_fees.toLocaleString()}` : '$0'}</span></div>
                            <div className="flex justify-between"><span className="text-muted-foreground">Net Cost with Adders</span><span className="font-medium">{selectedProject.net_cost_with_adders ? `$${selectedProject.net_cost_with_adders.toLocaleString()}` : '-'}</span></div>
                            <div className="flex justify-between"><span className="text-muted-foreground">Adders Total</span><span className="font-medium text-valoa-teal">{selectedProject.adders_total ? `-$${Math.abs(selectedProject.adders_total).toLocaleString()}` : '-'}</span></div>
                            <div className="flex justify-between font-semibold border-t pt-2"><span>Net Cost</span><span>{selectedProject.net_cost ? `$${selectedProject.net_cost.toLocaleString()}` : '-'}</span></div>
                            <div className="flex justify-between font-semibold border-t pt-2"><span>Net PPW</span><span>{selectedProject.net_ppw ? `$${selectedProject.net_ppw.toFixed(2)}` : '-'}</span></div>
                          </div>
                        </AccordionContent>
                      </AccordionItem>

                      {/* Equipment */}
                      <AccordionItem value="equipment" className="border rounded-lg px-4 bg-card">
                        <AccordionTrigger className="hover:no-underline">
                          <div className="flex items-center gap-2">
                            <Package className="w-5 h-5 text-valoa-teal" />
                            <span className="font-semibold">Equipment</span>
                          </div>
                        </AccordionTrigger>
                        <AccordionContent className="space-y-4 pt-2 text-sm">
                          {selectedProject.equipment && typeof selectedProject.equipment === 'object' ? (
                            <>
                              {/* Panels Section */}
                              {(selectedProject.equipment as Record<string, unknown>).panel && (
                                <div className="space-y-1">
                                  <p className="font-medium text-muted-foreground">Panels</p>
                                  <div className="pl-2 space-y-1">
                                    <div className="flex justify-between"><span className="text-muted-foreground">Model</span><span className="font-medium">{String((selectedProject.equipment as Record<string, unknown>).panel)}</span></div>
                                    {(selectedProject.equipment as Record<string, unknown>).panel_count && <div className="flex justify-between"><span className="text-muted-foreground">Count</span><span className="font-medium">{String((selectedProject.equipment as Record<string, unknown>).panel_count)}</span></div>}
                                    {(selectedProject.equipment as Record<string, unknown>).panel_wattage && <div className="flex justify-between"><span className="text-muted-foreground">Wattage</span><span className="font-medium">{String((selectedProject.equipment as Record<string, unknown>).panel_wattage)}W</span></div>}
                                  </div>
                                </div>
                              )}
                              
                              {/* Inverter Section */}
                              {(selectedProject.equipment as Record<string, unknown>).inverter && (
                                <div className="space-y-1">
                                  <p className="font-medium text-muted-foreground">Inverter</p>
                                  <div className="pl-2 space-y-1">
                                    <div className="flex justify-between"><span className="text-muted-foreground">Model</span><span className="font-medium">{String((selectedProject.equipment as Record<string, unknown>).inverter)}</span></div>
                                    {(selectedProject.equipment as Record<string, unknown>).inverter_count && <div className="flex justify-between"><span className="text-muted-foreground">Count</span><span className="font-medium">{String((selectedProject.equipment as Record<string, unknown>).inverter_count)}</span></div>}
                                  </div>
                                </div>
                              )}
                              
                              {/* Battery Section */}
                              {(selectedProject.equipment as Record<string, unknown>).battery && (
                                <div className="space-y-1">
                                  <p className="font-medium text-muted-foreground">Battery Storage</p>
                                  <div className="pl-2 space-y-1">
                                    <div className="flex justify-between"><span className="text-muted-foreground">Model</span><span className="font-medium">{String((selectedProject.equipment as Record<string, unknown>).battery)}</span></div>
                                    {(selectedProject.equipment as Record<string, unknown>).battery_count && <div className="flex justify-between"><span className="text-muted-foreground">Count</span><span className="font-medium">{String((selectedProject.equipment as Record<string, unknown>).battery_count)}</span></div>}
                                    {(selectedProject.equipment as Record<string, unknown>).battery_capacity && <div className="flex justify-between"><span className="text-muted-foreground">Capacity</span><span className="font-medium">{String((selectedProject.equipment as Record<string, unknown>).battery_capacity)} kWh</span></div>}
                                    {(selectedProject.equipment as Record<string, unknown>).battery_manufacturer && <div className="flex justify-between"><span className="text-muted-foreground">Manufacturer</span><span className="font-medium">{String((selectedProject.equipment as Record<string, unknown>).battery_manufacturer)}</span></div>}
                                  </div>
                                </div>
                              )}
                              
                              {/* Show message if no equipment */}
                              {!(selectedProject.equipment as Record<string, unknown>).panel && 
                               !(selectedProject.equipment as Record<string, unknown>).inverter && 
                               !(selectedProject.equipment as Record<string, unknown>).battery && (
                                <p className="text-muted-foreground">No equipment data</p>
                              )}
                            </>
                          ) : (
                            <p className="text-muted-foreground">No equipment data</p>
                          )}
                        </AccordionContent>
                      </AccordionItem>

                      {/* Adders */}
                      <AccordionItem value="adders" className="border rounded-lg px-4 bg-card">
                        <AccordionTrigger className="hover:no-underline">
                          <div className="flex items-center gap-2">
                            <Receipt className="w-5 h-5 text-valoa-orange" />
                            <span className="font-semibold">Adders</span>
                          </div>
                        </AccordionTrigger>
                        <AccordionContent className="space-y-2 pt-2 text-sm">
                          {Array.isArray(selectedProject.adders) && selectedProject.adders.length > 0 ? (
                            <>
                              {selectedProject.adders.map((adder, index) => {
                                const adderObj = adder as { name?: string; amount?: number };
                                return <div key={index} className="flex justify-between"><span className="text-muted-foreground">{adderObj.name || 'Unknown'}</span><span className="font-medium">${(adderObj.amount || 0).toLocaleString()}</span></div>;
                              })}
                              <div className="flex justify-between font-semibold border-t pt-2"><span>Total</span><span>${Math.abs(selectedProject.adders_total || 0).toLocaleString()}</span></div>
                            </>
                          ) : (
                            <p className="text-muted-foreground">No adders</p>
                          )}
                        </AccordionContent>
                      </AccordionItem>

                      {/* Financing */}
                      <AccordionItem value="financing" className="border rounded-lg px-4 bg-card">
                        <AccordionTrigger className="hover:no-underline">
                          <div className="flex items-center gap-2">
                            <Wallet className="w-5 h-5 text-primary" />
                            <span className="font-semibold">Financing</span>
                          </div>
                        </AccordionTrigger>
                        <AccordionContent className="space-y-2 pt-2 text-sm">
                          {selectedProject.financing && typeof selectedProject.financing === 'object' ? (
                            <>
                              {(selectedProject.financing as Record<string, unknown>).lender && <div className="flex justify-between"><span className="text-muted-foreground">Lender</span><span className="font-medium">{String((selectedProject.financing as Record<string, unknown>).lender)}</span></div>}
                              {(selectedProject.financing as Record<string, unknown>).term && <div className="flex justify-between"><span className="text-muted-foreground">Term</span><span className="font-medium">{String((selectedProject.financing as Record<string, unknown>).term)}</span></div>}
                              {(selectedProject.financing as Record<string, unknown>).rate && <div className="flex justify-between"><span className="text-muted-foreground">Rate</span><span className="font-medium">{String((selectedProject.financing as Record<string, unknown>).rate)}</span></div>}
                            </>
                          ) : (
                            <p className="text-muted-foreground">No financing data</p>
                          )}
                        </AccordionContent>
                      </AccordionItem>

                      {/* Rebates */}
                      <AccordionItem value="rebates" className="border rounded-lg px-4 bg-card">
                        <AccordionTrigger className="hover:no-underline">
                          <div className="flex items-center gap-2">
                            <Gift className="w-5 h-5 text-green-500" />
                            <span className="font-semibold">Rebates</span>
                          </div>
                        </AccordionTrigger>
                        <AccordionContent className="space-y-2 pt-2 text-sm">
                          {Array.isArray(selectedProject.rebates) && selectedProject.rebates.length > 0 ? (
                            <>
                              {selectedProject.rebates.map((rebate, index) => {
                                const rebateObj = rebate as { name?: string; amount?: number };
                                return <div key={index} className="flex justify-between"><span className="text-muted-foreground">{rebateObj.name || 'Unknown'}</span><span className="font-medium text-green-500">${(rebateObj.amount || 0).toLocaleString()}</span></div>;
                              })}
                            </>
                          ) : (
                            <p className="text-muted-foreground">No rebates</p>
                          )}
                        </AccordionContent>
                      </AccordionItem>

                      {/* Sales Dealer Info */}
                      <AccordionItem value="sales" className="border rounded-lg px-4 bg-card">
                        <AccordionTrigger className="hover:no-underline">
                          <div className="flex items-center gap-2">
                            <UserCheck className="w-5 h-5 text-primary" />
                            <span className="font-semibold">Sales Dealer Info</span>
                          </div>
                        </AccordionTrigger>
                        <AccordionContent className="space-y-4 pt-2 text-sm">
                          <div>
                            <p className="font-medium mb-2">Sales Rep</p>
                            <div className="space-y-1 pl-2">
                              <div className="flex justify-between"><span className="text-muted-foreground">Name</span><span className="font-medium">{selectedProject.sales_rep_name || '-'}</span></div>
                              <div className="flex justify-between"><span className="text-muted-foreground">Phone</span><span className="font-medium">{selectedProject.sales_rep_phone || '-'}</span></div>
                              <div className="flex justify-between"><span className="text-muted-foreground">Email</span><span className="font-medium">{selectedProject.sales_rep_email || '-'}</span></div>
                            </div>
                          </div>
                          <div>
                            <p className="font-medium mb-2">Sales Company</p>
                            <div className="pl-2"><span className="font-medium">{selectedProject.sales_company || '-'}</span></div>
                          </div>
                        </AccordionContent>
                      </AccordionItem>
                    </Accordion>
                  </>
                )}

                {/* Lead Status Section */}
                {isLead && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center justify-between">
                        <span className="flex items-center gap-2"><Clock className="w-5 h-5" />Lead Status</span>
                        <Button variant="outline" size="sm" onClick={() => openStatusDialog('lead')}><Edit className="w-4 h-4 mr-1" />Update Status</Button>
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <Badge variant="outline" className="text-lg px-4 py-2 bg-valoa-gold/20 text-valoa-gold border-valoa-gold/30">
                        {customer.lead_status || 'Scheduled'}
                      </Badge>
                    </CardContent>
                  </Card>
                )}
              </TabsContent>

              {/* Events Tab */}
              <TabsContent value="events">
                {/* Appointments Section */}
                {appointments.length > 0 && (
                  <Card className="mb-4">
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <Calendar className="w-5 h-5" />
                        Appointments
                      </CardTitle>
                      <CardDescription>Sales appointments and consultations</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-3">
                        {appointments.map(appt => (
                          <div key={appt.id} className="flex items-start justify-between p-4 rounded-lg border bg-muted/30">
                            <div className="space-y-1">
                              <p className="font-medium">
                                {format(new Date(appt.scheduled_at), 'MMM d, yyyy')}
                                {(() => {
                                  const date = new Date(appt.scheduled_at);
                                  const hours = date.getUTCHours();
                                  const minutes = date.getUTCMinutes();
                                  const hasTime = hours !== 0 || minutes !== 0;
                                  if (!hasTime) return '';
                                  const hour12 = hours % 12 || 12;
                                  const ampm = hours >= 12 ? 'PM' : 'AM';
                                  const minuteStr = minutes.toString().padStart(2, '0');
                                  return ` at ${hour12}:${minuteStr} ${ampm}`;
                                })()}
                              </p>
                              {appt.assigned_rep && (
                                <p className="text-sm text-muted-foreground">Rep: {appt.assigned_rep}</p>
                              )}
                              {appt.location && (
                                <p className="text-sm text-muted-foreground">{appt.location}</p>
                              )}
                              {appt.lead_source && (
                                <p className="text-xs text-muted-foreground">Source: {appt.lead_source}</p>
                              )}
                              {appt.call_center_notes && (
                                <p className="text-sm mt-2 italic">{appt.call_center_notes}</p>
                              )}
                            </div>
                            <div className="flex items-center gap-2">
                              <Badge variant="outline">{appt.status || 'Scheduled'}</Badge>
                              <Button 
                                variant="ghost" 
                                size="icon"
                                onClick={() => openEditAppointmentDialog(appt)}
                              >
                                <Edit className="w-4 h-4" />
                              </Button>
                              <Button 
                                variant="ghost" 
                                size="icon"
                                className="text-destructive hover:text-destructive"
                                onClick={() => openDeleteAppointmentDialog(appt.id)}
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* Project Events Section */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Wrench className="w-5 h-5" />
                      Project Events
                    </CardTitle>
                    <CardDescription>Site surveys, installs, and inspections</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {events.length === 0 ? (
                      <div className="text-center py-8">
                        <Calendar className="w-12 h-12 mx-auto text-muted-foreground mb-2" />
                        <p className="text-muted-foreground">No project events scheduled</p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {events.map(event => (
                          <div key={event.id} className="flex items-start justify-between p-4 rounded-lg border">
                            <div className="space-y-1">
                              <p className="font-medium capitalize">{event.event_type.replace('_', ' ')}</p>
                              <p className="text-sm text-muted-foreground">
                                Start: {format(new Date(event.scheduled_start), 'MMM d, yyyy h:mm a')}
                              </p>
                              <p className="text-sm text-muted-foreground">
                                End: {format(new Date(event.scheduled_end), 'MMM d, yyyy h:mm a')}
                              </p>
                              {event.notes && <p className="text-sm">{event.notes}</p>}
                            </div>
                            <div className="text-right space-y-1">
                              {event.inspection_required && <Badge>Inspection Required</Badge>}
                              {event.subcontractor_id && (
                                <p className="text-sm text-muted-foreground">{getSubcontractorName(event.subcontractor_id)}</p>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Empty state if no appointments and no events */}
                {appointments.length === 0 && events.length === 0 && (
                  <div className="text-center py-8 text-muted-foreground">
                    <Calendar className="w-12 h-12 mx-auto mb-2 opacity-50" />
                    <p>No appointments or events scheduled</p>
                  </div>
                )}
              </TabsContent>

              {/* Calls Tab */}
              <TabsContent value="calls">
                <Card>
                  <CardHeader>
                    <CardTitle>Call Logs</CardTitle>
                    <CardDescription>Outbound and incoming call history</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {callLogs.length === 0 ? (
                      <div className="text-center py-8">
                        <Phone className="w-12 h-12 mx-auto text-muted-foreground mb-2" />
                        <p className="text-muted-foreground">No calls logged</p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {callLogs.map(log => (
                          <div key={log.id} className="flex items-start justify-between p-4 rounded-lg border">
                            <div className="space-y-1">
                              <div className="flex items-center gap-2">
                                <Badge variant="outline" className="capitalize">{log.call_type}</Badge>
                                {log.script_type && <Badge variant="secondary" className="capitalize">{log.script_type.replace('_', ' ')}</Badge>}
                              </div>
                              {log.notes && <p className="text-sm">{log.notes}</p>}
                            </div>
                            <p className="text-sm text-muted-foreground">
                              {log.called_at ? format(new Date(log.called_at), 'MMM d, yyyy h:mm a') : '-'}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>

              {/* History Tab */}
              <TabsContent value="history">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <History className="w-5 h-5" />
                      Status History
                    </CardTitle>
                    <CardDescription>Timeline of status changes</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      {activities.filter(a => a.activity_type === 'status_change').length === 0 ? (
                        <p className="text-center text-muted-foreground py-4">No status changes recorded</p>
                      ) : (
                        activities.filter(a => a.activity_type === 'status_change').map(activity => (
                          <div key={activity.id} className="flex items-start gap-3 p-3 rounded-lg bg-muted/50">
                            <div className="w-8 h-8 rounded-full bg-amber-600/20 text-amber-400 flex items-center justify-center">
                              <AlertCircle className="w-4 h-4" />
                            </div>
                            <div className="flex-1">
                              <p className="text-sm">{activity.content}</p>
                              <p className="text-xs text-muted-foreground mt-1">
                                {format(new Date(activity.created_at), 'MMM d, yyyy h:mm a')} • {activity.user_name}
                              </p>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </div>

          {/* Sidebar: Activity Feed + Contact */}
          <div className="space-y-6">
            {/* Activity Feed */}
            <Card className="h-fit">
              <CardHeader className="pb-2 pt-3 px-4">
                <CardTitle className="flex items-center gap-2 text-base">
                  <MessageSquare className="w-4 h-4" />
                  Activity Feed
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 px-4 pb-3">
                <div className="space-y-2">
                  <Textarea
                    id="add-note-input"
                    placeholder="Add a note... Use @name to mention"
                    value={newNote}
                    onChange={(e) => setNewNote(e.target.value)}
                    className="min-h-[60px] text-sm"
                  />
                  <Button 
                    className="w-full gradient-valoa text-primary-foreground h-8 text-sm"
                    onClick={handleAddNote}
                    disabled={submitting || !newNote.trim()}
                  >
                    <Send className="w-3 h-3 mr-2" />
                    {submitting ? "Adding..." : "Add Note"}
                  </Button>
                </div>

                <ScrollArea className="h-[200px] pr-2 border rounded-lg p-2">
                  {projectActivities.length === 0 ? (
                    <p className="text-center text-muted-foreground py-4">No activity yet</p>
                  ) : (
                    <div className="space-y-4">
                      {projectActivities.map((activity) => (
                        <div key={activity.id} className="flex gap-3">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${activityColors[activity.activity_type] || activityColors.system}`}>
                            {activityIcons[activity.activity_type] || activityIcons.system}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              <span className="font-medium text-sm">{activity.user_name || 'System'}</span>
                              <span className="text-xs text-muted-foreground">
                                {format(new Date(activity.created_at), 'MMM d, h:mm a')}
                              </span>
                            </div>
                            <p className="text-sm text-muted-foreground break-words">
                              {parseNoteContent(activity.content)}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </ScrollArea>
              </CardContent>
            </Card>

            {/* Contact Card */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-lg">
                  <User className="w-5 h-5" />
                  Contact
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center gap-3">
                  <Phone className="w-4 h-4 text-muted-foreground" />
                  <a href={`tel:${customer.phone}`} className="hover:text-primary">{customer.phone || 'No phone'}</a>
                </div>
                <div className="flex items-center gap-3">
                  <Mail className="w-4 h-4 text-muted-foreground" />
                  <a href={`mailto:${customer.email}`} className="hover:text-primary truncate">{customer.email || 'No email'}</a>
                </div>
                <div className="flex items-start gap-3">
                  <MapPin className="w-4 h-4 text-muted-foreground mt-0.5" />
                  <div>
                    <p>{customer.address}</p>
                    <p className="text-sm text-muted-foreground">
                      {customer.city}, {customer.state} {customer.zip}
                    </p>
                  </div>
                </div>
                {customer.office && (
                  <div className="flex items-center gap-3">
                    <Building className="w-4 h-4 text-muted-foreground" />
                    <span>{customer.office}</span>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      {/* Status Update Dialog */}
      <Dialog open={statusDialogOpen} onOpenChange={setStatusDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Update {statusType === 'lead' ? 'Lead' : statusType === 'install' ? 'Install' : statusType === 'permitting' ? 'Permitting' : 'Funding'} Status
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>New Status</Label>
              <Select value={newStatus} onValueChange={setNewStatus}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {getStatusOptions().map(status => (
                    <SelectItem key={status} value={status}>{status}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex justify-end gap-3">
              <Button variant="outline" onClick={() => setStatusDialogOpen(false)}>Cancel</Button>
              <Button className="gradient-valoa text-primary-foreground" onClick={handleUpdateStatus}>Update Status</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* OpenSolar URL Dialog */}
      <Dialog open={openSolarDialogOpen} onOpenChange={setOpenSolarDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit OpenSolar URL</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>OpenSolar Project URL</Label>
              <Input 
                placeholder="https://app.opensolar.com/..."
                value={openSolarUrl}
                onChange={(e) => setOpenSolarUrl(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-3">
              <Button variant="outline" onClick={() => setOpenSolarDialogOpen(false)}>Cancel</Button>
              <Button className="gradient-valoa text-primary-foreground" onClick={handleUpdateOpenSolarUrl}>Save</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Project Type Dialog */}
      <Dialog open={projectTypeDialogOpen} onOpenChange={setProjectTypeDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Project Type</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Project Type</Label>
              <Select value={newProjectType} onValueChange={setNewProjectType}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {PROJECT_TYPES.map(type => (
                    <SelectItem key={type} value={type} className="capitalize">{type}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <p className="text-xs text-muted-foreground">
              Note: Subcontractor assignment is done via the "Schedule Event" function on the Installs page.
            </p>
            <div className="flex justify-end gap-3">
              <Button variant="outline" onClick={() => setProjectTypeDialogOpen(false)}>Cancel</Button>
              <Button className="gradient-valoa text-primary-foreground" onClick={handleUpdateProjectType}>Save</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Appointment Dialog */}
      <Dialog open={editAppointmentDialogOpen} onOpenChange={setEditAppointmentDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Appointment</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Date</Label>
                <Input 
                  type="date" 
                  value={editAppointmentDate} 
                  onChange={(e) => setEditAppointmentDate(e.target.value)} 
                />
              </div>
              <div className="space-y-2">
                <Label>Time</Label>
                <Input 
                  type="time" 
                  value={editAppointmentTime} 
                  onChange={(e) => setEditAppointmentTime(e.target.value)} 
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Status</Label>
              <Select value={editAppointmentStatus} onValueChange={setEditAppointmentStatus}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {APPOINTMENT_STATUSES.map(status => (
                    <SelectItem key={status} value={status}>{status}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Assigned Rep</Label>
              <Input 
                value={editAppointmentRep} 
                onChange={(e) => setEditAppointmentRep(e.target.value)} 
                placeholder="Rep name"
              />
            </div>
            <div className="space-y-2">
              <Label>Location</Label>
              <Input 
                value={editAppointmentLocation} 
                onChange={(e) => setEditAppointmentLocation(e.target.value)} 
                placeholder="Address"
              />
            </div>
            <div className="space-y-2">
              <Label>Call Center Notes</Label>
              <Textarea 
                value={editAppointmentNotes} 
                onChange={(e) => setEditAppointmentNotes(e.target.value)} 
                placeholder="Notes..."
                rows={3}
              />
            </div>
            <div className="flex justify-end gap-3">
              <Button variant="outline" onClick={() => setEditAppointmentDialogOpen(false)}>Cancel</Button>
              <Button 
                className="gradient-valoa text-primary-foreground" 
                onClick={handleUpdateAppointment}
                disabled={submitting}
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                Save Changes
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Appointment Confirmation */}
      <DeleteConfirmDialog
        open={deleteAppointmentDialogOpen}
        onOpenChange={setDeleteAppointmentDialogOpen}
        onConfirm={handleDeleteAppointment}
        title="Delete Appointment"
        description="Are you sure you want to delete this appointment? This action cannot be undone."
        loading={deleting}
      />

      {/* Delete Confirmation Dialogs */}
      <DeleteConfirmDialog
        open={deleteCustomerOpen}
        onOpenChange={setDeleteCustomerOpen}
        onConfirm={handleDeleteCustomer}
        title="Delete Customer"
        description={`Are you sure you want to delete ${customer.first_name} ${customer.last_name}? This will also delete all associated projects, activities, and call logs. This action cannot be undone.`}
        loading={deleting}
      />

      <DeleteConfirmDialog
        open={deleteProjectOpen}
        onOpenChange={setDeleteProjectOpen}
        onConfirm={handleDeleteProject}
        title="Delete Project"
        description="Are you sure you want to delete this project? This will also delete all associated events and activities. This action cannot be undone."
        loading={deleting}
      />

      {/* Cancel Event Confirmation */}
      <DeleteConfirmDialog
        open={cancelEventDialogOpen}
        onOpenChange={setCancelEventDialogOpen}
        onConfirm={handleCancelEvent}
        title="Cancel Event"
        description={`Are you sure you want to cancel this ${selectedEventToCancel?.event_type.replace('_', ' ')} event? This will also remove any associated subcontractor proposals. This action cannot be undone.`}
        loading={cancelingEvent}
      />
    </MainLayout>
  );
}
