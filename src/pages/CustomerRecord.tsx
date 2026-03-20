import { useState, useEffect } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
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
  Upload,
  FileText,
  Paperclip,
  X,
  Image as ImageIcon,
  FolderOpen
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { PieChart, Pie, Cell, ResponsiveContainer } from "recharts";
import { DeleteConfirmDialog } from "@/components/shared/DeleteConfirmDialog";
import { MentionTextarea } from "@/components/shared/MentionTextarea";
import { ProposalDetailDialog } from "@/components/shared/ProposalDetailDialog";
import { ConcentricStatusRings } from "@/components/customer/ConcentricStatusRings";
import { SubcontractorMessagesCard } from "@/components/customer-record/SubcontractorMessagesCard";
import { CustomerPortalActions } from "@/components/customer/CustomerPortalActions";
import { getFundingStatus, getFundingStatuses, mapFundingMilestoneToKey, getFundingProgress as getFundingProgressFromWorkflow, normalizeFundingMilestone } from "@/lib/fundingWorkflow";
import { getInstallProgress, getInstallStatusLabel, INSTALL_STATUS_KEYS, mapLegacyInstallStatus } from "@/lib/installWorkflow";
import { getPermittingProgress, getPermittingStatusLabel, PERMITTING_STATUS_KEYS } from "@/lib/permittingWorkflow";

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
  next_call_needed: string | null;
  next_call_notes: string | null;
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
  lender: string | null;
  panel_name: string | null;
  panel_count: number | null;
  inverter_name: string | null;
  inverter_count: number | null;
  monthly_payment_initial: number | null;
  term: number | null;
  tpo_rate: number | null;
  tpo_escalator: number | null;
  deal_status: string | null;
  utility_company_name: string | null;
  county: string | null;
  roof_material: string | null;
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
  language: string | null;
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
  phone: string | null;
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

/**
 * Funding labels in Customer Record include legacy strings that do not always
 * match the key format used by Notification Settings subscriptions.
 * Normalize them so every funding status change maps to the same webhook keys.
 */
const FUNDING_STATUS_KEY_MAP: Record<string, string> = {
  // Lightreach aliases
  'Intake': 'SUBMIT_FOR_NTP',
  'Ready for NTP Submission': 'SUBMIT_FOR_NTP',
  'Submit for NTP': 'SUBMIT_FOR_NTP',
  'Submitted for NTP': 'NTP_SUBMITTED',
  'NTP Submitted': 'NTP_SUBMITTED',
  'NTP Rejected': 'NTP_REJECTED',
  'Pending Install': 'PENDING_INSTALL',
  'Submit Install Package (M2)': 'SUBMIT_INSTALL_PACKAGE',
  'Submit Install Package': 'SUBMIT_INSTALL_PACKAGE',
  'Install Package Submitted': 'INSTALL_PACKAGE_SUBMITTED',
  'Install Package Rejected': 'INSTALL_PACKAGE_REJECTED',
  'Pending PTO': 'PENDING_PTO',
  'Submit Activation Package (M3)': 'SUBMIT_ACTIVATION_PACKAGE',
  'Submit Activation Package': 'SUBMIT_ACTIVATION_PACKAGE',
  'Activation Package Submitted': 'ACTIVATION_PACKAGE_SUBMITTED',
  'Activation Package Rejected': 'ACTIVATION_PACKAGE_REJECTED',
  'Complete': 'COMPLETE',

  // EnFin aliases
  'Submit Contract': 'SUBMIT_CONTRACT',
  'Pending Design': 'PENDING_DESIGN',
  'Ready for M1': 'READY_FOR_M1',
  'M1 Submitted': 'M1_SUBMITTED',
  'M1 Rejected': 'M1_REJECTED',
  'Ready for M2': 'READY_FOR_M2',
  'M2 Submitted': 'M2_SUBMITTED',
  'M2 Rejected': 'M2_REJECTED',
  'Ready for M3': 'READY_FOR_M3',
  'M3 Submitted': 'M3_SUBMITTED',
  'M3 Rejected': 'M3_REJECTED',
  'M3 Complete': 'COMPLETE',
};

const normalizeFundingStatusKey = (statusValue: string): string => {
  return (
    FUNDING_STATUS_KEY_MAP[statusValue] ||
    statusValue
      .toUpperCase()
      .replace(/[()%]/g, '')
      .replace(/[^A-Z0-9 ]/g, '')
      .replace(/\s+/g, '_')
      .replace(/__+/g, '_')
  );
};

/**
 * Convert a display status string + department into a prefixed milestone key.
 */
const buildMilestoneKey = (
  department: 'Install' | 'Permitting' | 'Funding',
  statusValue: string,
  financeType?: string
): string => {
  if (department === 'Install') {
    const key = statusValue.toUpperCase()
      .replace(/&/g, 'AND')
      .replace(/[^A-Z0-9 ]/g, '')
      .replace(/\s+/g, '_')
      .replace(/__+/g, '_');
    return `INSTALL_${key}`;
  }
  if (department === 'Permitting') {
    const key = statusValue.toUpperCase()
      .replace(/\//g, '_')
      .replace(/[^A-Z0-9 _]/g, '')
      .replace(/\s+/g, '_')
      .replace(/__+/g, '_');
    return `PERMITTING_${key}`;
  }

  const ft = (financeType || 'lightreach').toLowerCase();
  const prefix = ft.includes('enfin') ? 'FUNDING_EF_' : 'FUNDING_LR_';
  return `${prefix}${normalizeFundingStatusKey(statusValue)}`;
};

const PROJECT_TYPES = ['valoa', 'partner', 'subcontract', 'service'];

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
  const [searchParams] = useSearchParams();
  const initialTab = searchParams.get("tab") || "overview";
  const { user, isAdmin, roles, hasRole } = useAuth();
  const { toast } = useToast();

  const [customer, setCustomer] = useState<Customer | null>(null);
  const [projects, setProjects] = useState<any[]>([]);
  const [events, setEvents] = useState<ProjectEvent[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [callLogs, setCallLogs] = useState<CallLog[]>([]);
  const [cxTasks, setCxTasks] = useState<any[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [allProfiles, setAllProfiles] = useState<Profile[]>([]);
  const [subcontractors, setSubcontractors] = useState<Subcontractor[]>([]);
  const [proposals, setProposals] = useState<any[]>([]);
  const [viewingProposal, setViewingProposal] = useState<any>(null);
  const [serviceCases, setServiceCases] = useState<Array<{
    id: string;
    status: string;
    requested_date: string;
    description: string;
    last_status_changed_at: string;
    completed_at: string | null;
  }>>([]);
  const [serviceCaseDetailOpen, setServiceCaseDetailOpen] = useState(false);
  const [selectedServiceCase, setSelectedServiceCase] = useState<any>(null);
  const [serviceCaseStatus, setServiceCaseStatus] = useState("");
  const [updatingServiceCase, setUpdatingServiceCase] = useState(false);
  const [ahjRecords, setAhjRecords] = useState<Array<{ id: string; city: string; county: string; state: string }>>([]);
  
  // Cancel event dialog
  const [cancelEventDialogOpen, setCancelEventDialogOpen] = useState(false);
  const [selectedEventToCancel, setSelectedEventToCancel] = useState<ProjectEvent | null>(null);
  const [cancelingEvent, setCancelingEvent] = useState(false);
  const [newNote, setNewNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [attachedImages, setAttachedImages] = useState<File[]>([]);
  const [enlargedImage, setEnlargedImage] = useState<string | null>(null);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  
  // Status change dialog state
  const [statusDialogOpen, setStatusDialogOpen] = useState(false);
  const [statusDepartment, setStatusDepartment] = useState<'Install' | 'Permitting' | 'Funding'>('Install');
  const [newStatusValue, setNewStatusValue] = useState("");
  const [skipReason, setSkipReason] = useState("");
  const [updatingStatus, setUpdatingStatus] = useState(false);

  // Assign Task dialog state
  const [assignTaskOpen, setAssignTaskOpen] = useState(false);
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDescription, setTaskDescription] = useState("");
  const [taskAssignType, setTaskAssignType] = useState<'person' | 'department'>('person');
  const [taskAssigneeId, setTaskAssigneeId] = useState("");
  const [taskAssignedDept, setTaskAssignedDept] = useState("");
  const [taskDueDate, setTaskDueDate] = useState("");
  const [submittingTask, setSubmittingTask] = useState(false);

  // Subcontractor Hub URL edit dialog
  const [openSolarDialogOpen, setOpenSolarDialogOpen] = useState(false);
  const [openSolarUrl, setOpenSolarUrl] = useState("");

  // Drive folder URL edit
  const [driveFolderDialogOpen, setDriveFolderDialogOpen] = useState(false);
  const [driveFolderUrl, setDriveFolderUrl] = useState("");

  // Project type edit dialog
  const [projectTypeDialogOpen, setProjectTypeDialogOpen] = useState(false);
  const [newProjectType, setNewProjectType] = useState("");
  const [newSubcontractorId, setNewSubcontractorId] = useState("");

  // Delete dialogs (admin only)
  const [deleteCustomerOpen, setDeleteCustomerOpen] = useState(false);
  const [deleteProjectOpen, setDeleteProjectOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Upload plans dialog state
  const [uploadPlansDialogOpen, setUploadPlansDialogOpen] = useState(false);
  const [selectedPlanFile, setSelectedPlanFile] = useState<File | null>(null);
  const [uploadingPlan, setUploadingPlan] = useState(false);

  // Admin edit customer dialog
  const [editCustomerOpen, setEditCustomerOpen] = useState(false);
  const [editCustomerData, setEditCustomerData] = useState({
    first_name: '', last_name: '', email: '', phone: '', address: '', city: '', state: '', zip: '', office: ''
  });
  const [savingCustomer, setSavingCustomer] = useState(false);

  // Admin edit project dialog
  const [editProjectOpen, setEditProjectOpen] = useState(false);
  const [editProjectData, setEditProjectData] = useState<Record<string, any>>({});
  const [savingProject, setSavingProject] = useState(false);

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

  useEffect(() => {
    if (id) fetchData();
  }, [id]);

  useEffect(() => {
    if (projects.length > 0 && !selectedProjectId) {
      setSelectedProjectId(projects[0].id);
    }
  }, [projects, selectedProjectId]);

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

        // Fetch CX tasks for this customer
        const { data: cxTasksData } = await supabase
          .from('project_tasks')
          .select('*')
          .eq('customer_id', id)
          .or('assigned_department.eq.customer_service,assigned_department.eq.CX')
          .neq('status', 'completed')
          .order('due_date', { ascending: true, nullsFirst: false })
          .order('created_at', { ascending: true });
        
        setCxTasks(cxTasksData || []);
      }

      // Fetch appointments for this customer
      const { data: appointmentsData, error: appointmentsError } = await supabase
        .from('appointments')
        .select('id, scheduled_at, status, assigned_rep, location, lead_source, notes, call_center_notes, language')
        .eq('customer_id', id)
        .order('scheduled_at', { ascending: false });

      if (appointmentsError) throw appointmentsError;
      setAppointments(appointmentsData || []);

      // Fetch all profiles for tagging
      const { data: profilesData, error: profilesError } = await supabase
        .from('profiles')
        .select('id, first_name, last_name, email, phone')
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
            updated_at,
            effective_event_id,
            assigned_subcontractor_company_id,
            line_items,
            rejection_notes,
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

      // Fetch service cases for this customer
      const { data: scData } = await supabase
        .from('service_cases')
        .select('id, status, requested_date, description, last_status_changed_at, completed_at')
        .eq('customer_id', id)
        .order('created_at', { ascending: false });
      setServiceCases((scData as any) || []);
    } catch (error) {
      console.error('Error fetching data:', error);
      toast({ title: "Error loading customer", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleAddNote = async () => {
    if ((!newNote.trim() && attachedImages.length === 0) || !user) return;

    setSubmitting(true);
    try {
      // Upload attached images
      let imageUrls: string[] = [];
      if (attachedImages.length > 0) {
        const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
        for (const file of attachedImages) {
          const ext = file.name.split('.').pop() || 'jpg';
          const filePath = `${id}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
          const { error: uploadErr } = await supabase.storage
            .from('activity-attachments')
            .upload(filePath, file);
          if (uploadErr) throw uploadErr;
          imageUrls.push(`${supabaseUrl}/storage/v1/object/public/activity-attachments/${filePath}`);
        }
      }

      const noteContent = newNote.trim() || (imageUrls.length > 0 ? '📎 Attached image(s)' : '');
      const metadata: any = imageUrls.length > 0 ? { image_urls: imageUrls } : null;
      const { error } = await supabase
        .from('activities')
        .insert({
          customer_id: id,
          project_id: selectedProjectId,
          user_id: user.id,
          activity_type: 'note',
          content: noteContent,
          metadata
        });

      if (error) throw error;

      // Check for mentions and send webhook
      // Match @Name by finding all profiles whose full name appears after an @
      const mentions: string[] = [];
      for (const p of allProfiles) {
        const fullName = `${p.first_name || ''} ${p.last_name || ''}`.trim();
        if (fullName && noteContent.includes(`@${fullName}`)) {
          mentions.push(fullName);
        } else if (p.email && noteContent.includes(`@${p.email}`)) {
          mentions.push(p.email);
        }
      }

      if (mentions.length > 0 && customer) {
        const commenterProfile = allProfiles.find(p => p.id === user.id);
        const commenterName = commenterProfile 
          ? `${commenterProfile.first_name || ''} ${commenterProfile.last_name || ''}`.trim() 
          : user.email || '';

        for (const mentionName of mentions) {
          const mentionedUser = allProfiles.find(p => {
            const fullName = `${p.first_name || ''} ${p.last_name || ''}`.trim();
            return fullName.toLowerCase() === mentionName.toLowerCase() || p.email.toLowerCase() === mentionName.toLowerCase();
          });

          if (mentionedUser) {
            // Fire and forget webhook
            fetch('https://hooks.zapier.com/hooks/catch/20977365/u0kj05t/', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              mode: 'no-cors',
              body: JSON.stringify({
                customer_id: customer.id,
                customer_name: `${customer.first_name} ${customer.last_name}`,
                mentioned_user_name: `${mentionedUser.first_name || ''} ${mentionedUser.last_name || ''}`.trim(),
                mentioned_user_email: mentionedUser.email,
                mentioned_user_phone: mentionedUser.phone || '',
                commenter_name: commenterName,
                commenter_email: commenterProfile?.email || user.email || '',
                commenter_phone: commenterProfile?.phone || '',
                message_text: noteContent,
                sent_datetime: new Date().toISOString(),
              }),
            }).catch(err => console.error('Webhook error:', err));
          }
        }
      }

      // Check for @sub mention — bridge to subcontractor project_messages
      if (noteContent.toLowerCase().includes('@sub') && selectedProjectId) {
        // Find subcontractor assigned to this project
        const selectedProj = projects.find(p => p.id === selectedProjectId);
        if (selectedProj?.assigned_subcontractor_id) {
          await supabase.from('project_messages').insert({
            project_id: selectedProjectId,
            author_id: user.id,
            author_type: 'internal',
            content: noteContent,
            is_visible_to_subcontractor: true,
          });
        }
      }

      toast({ title: "Note added", description: "Your note has been saved" });
      setNewNote("");
      setAttachedImages([]);
      fetchData();
    } catch (error) {
      console.error('Error adding note:', error);
      toast({ title: "Error adding note", variant: "destructive" });
    } finally {
      setSubmitting(false);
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

      toast({ title: "Subcontractor Hub URL updated" });
      setOpenSolarDialogOpen(false);
      fetchData();
    } catch (error) {
      console.error('Error updating Subcontractor Hub URL:', error);
      toast({ title: "Error updating Subcontractor Hub URL", variant: "destructive" });
    }
  };

  const handleUpdateProjectType = async () => {
    if (!selectedProjectId || !newProjectType) return;

    try {
      const updateData: Record<string, unknown> = { 
        type: newProjectType,
        project_type: newProjectType,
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

  // Admin: open edit customer dialog
  const openEditCustomerDialog = () => {
    if (!customer) return;
    setEditCustomerData({
      first_name: customer.first_name || '',
      last_name: customer.last_name || '',
      email: customer.email || '',
      phone: customer.phone || '',
      address: customer.address || '',
      city: customer.city || '',
      state: customer.state || '',
      zip: customer.zip || '',
      office: customer.office || '',
    });
    setEditCustomerOpen(true);
  };

  const handleSaveCustomer = async () => {
    if (!id) return;
    setSavingCustomer(true);
    try {
      const { error } = await supabase.from('customers').update({
        first_name: editCustomerData.first_name,
        last_name: editCustomerData.last_name,
        email: editCustomerData.email || null,
        phone: editCustomerData.phone || null,
        address: editCustomerData.address,
        city: editCustomerData.city || null,
        state: editCustomerData.state || null,
        zip: editCustomerData.zip || null,
        office: editCustomerData.office || null,
      }).eq('id', id);
      if (error) throw error;
      // Sync address fields to all projects for this customer
      await supabase.from('projects').update({
        address: editCustomerData.address,
        city: editCustomerData.city || null,
        state: editCustomerData.state || null,
        zip: editCustomerData.zip || null,
      }).eq('customer_id', id);
      toast({ title: "Customer updated" });
      setEditCustomerOpen(false);
      fetchData();
    } catch (err: any) {
      toast({ title: "Error updating customer", description: err.message, variant: "destructive" });
    } finally {
      setSavingCustomer(false);
    }
  };

  // Admin: open edit project dialog
  const openEditProjectDialog = () => {
    if (!selectedProject) return;
    const eq = selectedProject.equipment as Record<string, any> || {};
    const fin = selectedProject.financing as Record<string, any> || {};
    const rawAdders = Array.isArray(selectedProject.adders) ? selectedProject.adders : [];
    const existingAdders = rawAdders.map((a: any) => {
      if (typeof a === 'object' && a !== null) return { name: a.name || '', amount: a.amount ?? '' };
      return { name: String(a), amount: '' };
    });
    setEditProjectData({
      address: selectedProject.address || '',
      city: selectedProject.city || '',
      state: selectedProject.state || '',
      zip: selectedProject.zip || '',
      county: selectedProject.county || '',
      utility_company_name: selectedProject.utility_company_name || '',
      system_size: selectedProject.system_size ?? '',
      contract_value: selectedProject.contract_value ?? '',
      finance_type: selectedProject.finance_type || '',
      lender: selectedProject.lender || '',
      term: selectedProject.term ?? '',
      tpo_rate: selectedProject.tpo_rate ?? '',
      tpo_escalator: selectedProject.tpo_escalator ?? '',
      monthly_payment_initial: selectedProject.monthly_payment_initial ?? '',
      panel_name: eq.panel || selectedProject.panel_name || '',
      panel_count: eq.panel_count || (selectedProject.panel_count ?? ''),
      inverter_name: eq.inverter || selectedProject.inverter_name || '',
      inverter_count: eq.inverter_count || (selectedProject.inverter_count ?? ''),
      sales_rep_name: selectedProject.sales_rep_name || '',
      sales_rep_email: selectedProject.sales_rep_email || '',
      sales_rep_phone: selectedProject.sales_rep_phone || '',
      sales_company: selectedProject.sales_company || '',
      adders: existingAdders,
      newAdderName: '',
      newAdderAmount: '',
      roof_material: selectedProject.roof_material || '',
    });
    setEditProjectOpen(true);
  };

  const handleSaveProject = async () => {
    if (!selectedProjectId) return;
    setSavingProject(true);
    try {
      const d = editProjectData;
      const addersList = (Array.isArray(d.adders) ? d.adders : [])
        .filter((a: any) => a.name?.trim())
        .map((a: any) => ({ name: a.name.trim(), amount: a.amount !== '' ? Number(a.amount) : 0 }));
      const addersTotal = addersList.reduce((sum: number, a: any) => sum + (a.amount || 0), 0);
      const { error } = await supabase.from('projects').update({
        address: d.address || null,
        city: d.city || null,
        state: d.state || null,
        zip: d.zip || null,
        county: d.county || null,
        utility_company_name: d.utility_company_name || null,
        system_size: d.system_size !== '' ? Number(d.system_size) : null,
        contract_value: d.contract_value !== '' ? Number(d.contract_value) : null,
        gross_ppw: d.gross_ppw !== '' ? Number(d.gross_ppw) : null,
        net_ppw: d.net_ppw !== '' ? Number(d.net_ppw) : null,
        finance_type: d.finance_type || null,
        lender: d.lender || null,
        term: d.term !== '' ? Number(d.term) : null,
        tpo_rate: d.tpo_rate !== '' ? Number(d.tpo_rate) : null,
        tpo_escalator: d.tpo_escalator !== '' ? Number(d.tpo_escalator) : null,
        monthly_payment_initial: d.monthly_payment_initial !== '' ? Number(d.monthly_payment_initial) : null,
        panel_name: d.panel_name || null,
        panel_count: d.panel_count !== '' ? Number(d.panel_count) : null,
        inverter_name: d.inverter_name || null,
        inverter_count: d.inverter_count !== '' ? Number(d.inverter_count) : null,
        sales_rep_name: d.sales_rep_name || null,
        sales_rep_email: d.sales_rep_email || null,
        sales_rep_phone: d.sales_rep_phone || null,
        sales_company: d.sales_company || null,
        adders: addersList,
        adders_total: addersTotal || null,
        roof_material: d.roof_material || null,
      }).eq('id', selectedProjectId);
      if (error) throw error;
      toast({ title: "Project updated" });
      setEditProjectOpen(false);
      fetchData();
    } catch (err: any) {
      toast({ title: "Error updating project", description: err.message, variant: "destructive" });
    } finally {
      setSavingProject(false);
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

  const handleUploadPlans = async () => {
    if (!selectedPlanFile || !selectedProjectId) return;
    setUploadingPlan(true);
    try {
      const fileExt = selectedPlanFile.name.split(".").pop();
      const filePath = `${selectedProjectId}/design-document.${fileExt}`;
      const { error: uploadError } = await supabase.storage
        .from("design-documents")
        .upload(filePath, selectedPlanFile, { upsert: true });
      if (uploadError) throw uploadError;
      const { data: urlData } = supabase.storage
        .from("design-documents")
        .getPublicUrl(filePath);
      const { error: updateError } = await supabase
        .from("projects")
        .update({ design_document_url: urlData.publicUrl })
        .eq("id", selectedProjectId);
      if (updateError) throw updateError;
      
      // Fire PLANS_UPLOADED milestone notification
      import('@/lib/milestoneNotifications').then(({ fireMilestoneNotification }) => {
        fireMilestoneNotification('PLANS_UPLOADED', customer.id, selectedProjectId);
      });
      // Fire Zapier webhook for plan upload
      try {
        const uploadProject = projects.find((p: any) => p.id === selectedProjectId);
        await fetch("https://hooks.zapier.com/hooks/catch/20977365/ux2kvzg/", {
          method: "POST",
          mode: "no-cors",
          body: JSON.stringify({
            customer_name: `${customer.first_name} ${customer.last_name}`,
            customer_address: [customer.address, customer.city, customer.state, customer.zip].filter(Boolean).join(', '),
            customer_email: customer.email,
            customer_phone: customer.phone,
            project_type: uploadProject?.project_type || 'unknown',
            file_uploaded: urlData.publicUrl,
          }),
        });
      } catch (_) {}
      
      // Notify assigned subcontractor via inbox message
      const uploadProject = projects.find((p: any) => p.id === selectedProjectId);
      if (uploadProject?.assigned_subcontractor_id && user) {
        supabase.from('project_messages').insert({
          project_id: selectedProjectId,
          author_id: user.id,
          author_type: 'internal',
          content: `📋 New design plans have been uploaded for ${customer.first_name} ${customer.last_name} at ${customer.address}${customer.city ? `, ${customer.city}` : ''}.`,
          is_visible_to_subcontractor: true,
        }).then(({ error: msgErr }) => {
          if (msgErr) console.error('Error notifying sub about plans:', msgErr);
        });
      }
      toast({ title: "Plans uploaded!" });
      setUploadPlansDialogOpen(false);
      setSelectedPlanFile(null);
      fetchData();
    } catch (error: any) {
      toast({ title: "Error uploading plans", description: error.message, variant: "destructive" });
    } finally {
      setUploadingPlan(false);
    }
  };

  const handleRemovePlans = async () => {
    if (!selectedProjectId) return;
    try {
      const { error } = await supabase
        .from("projects")
        .update({ design_document_url: null })
        .eq("id", selectedProjectId);
      if (error) throw error;
      toast({ title: "Plans removed" });
      fetchData();
    } catch (error: any) {
      toast({ title: "Error removing plans", variant: "destructive" });
    }
  };

  const projectActivities = selectedProjectId
    ? activities.filter(a => a.project_id === selectedProjectId || a.project_id === null)
    : activities;

  const isLead = customer?.is_lead !== false && projects.length === 0;
  const selectedProject = projects.find(p => p.id === selectedProjectId);

  // Progress calculations from raw project data
  const installStatusRaw = selectedProject?.install_status || '';
  const permittingStatusRaw = selectedProject?.permitting_status || '';
  const fundingMilestoneRaw = selectedProject?.funding_milestone || '';
  const financeTypeRaw = selectedProject?.finance_type || 'lightreach';

  const getInstallProgressFromRaw = (raw: string): number => {
    if (!raw) return 0;
    // Try direct match first (new-style key)
    let idx = INSTALL_STATUS_KEYS.indexOf(raw as any);
    // Fall back: try mapping from legacy label to key
    if (idx < 0) {
      const mapped = mapLegacyInstallStatus(raw);
      idx = INSTALL_STATUS_KEYS.indexOf(mapped as any);
    }
    if (idx >= 0) return Math.round(((idx + 1) / INSTALL_STATUS_KEYS.length) * 100);
    // Last fallback: match by label in INSTALL_STATUSES
    const matchByLabel = INSTALL_STATUSES.indexOf(raw);
    if (matchByLabel >= 0) return Math.round(((matchByLabel + 1) / INSTALL_STATUSES.length) * 100);
    return 0;
  };

  const getPermittingProgressFromRaw = (raw: string): number => {
    if (!raw) return 0;
    let idx = PERMITTING_STATUS_KEYS.indexOf(raw as any);
    if (idx < 0) {
      // Match by label in PERMITTING_STATUSES
      idx = PERMITTING_STATUSES.indexOf(raw);
      if (idx >= 0) return Math.round(((idx + 1) / PERMITTING_STATUSES.length) * 100);
    }
    if (idx >= 0) return Math.round(((idx + 1) / PERMITTING_STATUS_KEYS.length) * 100);
    return 0;
  };

  const getFundingProgressFromRaw = (track: string, milestone: string): number => {
    if (!milestone) return 0;
    const fundingTrack = (track || 'lightreach') as any;
    const key = mapFundingMilestoneToKey(milestone, fundingTrack);
    return getFundingProgressFromWorkflow(fundingTrack, key);
  };

  const installProgress = getInstallProgressFromRaw(installStatusRaw);
  const permittingProgress = getPermittingProgressFromRaw(permittingStatusRaw);
  const fundingProgress = getFundingProgressFromRaw(financeTypeRaw, fundingMilestoneRaw);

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
              {/* Deal Status - visible to all, editable by admins */}
              {selectedProject && (
                <div className="flex items-center gap-2 mt-1">
                  {isAdmin() ? (
                    <Select
                      value={selectedProject.deal_status || 'Active'}
                      onValueChange={async (value) => {
                        const { error } = await supabase
                          .from('projects')
                          .update({ deal_status: value })
                          .eq('id', selectedProject.id);
                        if (error) {
                          toast({ title: "Failed to update status", description: error.message, variant: "destructive" });
                        } else {
                          toast({ title: `Deal status changed to ${value}` });
                          fetchData();
                        }
                      }}
                    >
                      <SelectTrigger className="w-[130px] h-6 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Active">Active</SelectItem>
                        <SelectItem value="Voided">Voided</SelectItem>
                        <SelectItem value="Cancelled">Cancelled</SelectItem>
                        <SelectItem value="Complete">Complete</SelectItem>
                      </SelectContent>
                    </Select>
                  ) : (
                    <Badge 
                      variant="outline" 
                      className={cn(
                        "text-xs",
                        (selectedProject.deal_status || 'Active') === 'Active' && "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
                        (selectedProject.deal_status || 'Active') === 'Voided' && "bg-destructive/20 text-destructive border-destructive/30",
                        (selectedProject.deal_status || 'Active') === 'Cancelled' && "bg-orange-500/20 text-orange-400 border-orange-500/30",
                        (selectedProject.deal_status || 'Active') === 'Complete' && "bg-blue-500/20 text-blue-400 border-blue-500/30",
                      )}
                    >
                      {selectedProject.deal_status || 'Active'}
                    </Badge>
                  )}
                </div>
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
                customerPhone={customer.phone}
                customerAddress={[customer.address, customer.city, customer.state, customer.zip].filter(Boolean).join(', ')}
                projectId={selectedProjectId}
                projectType={(selectedProject as any)?.project_type || null}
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
                View in Subcontractor Hub
              </a>
            )}

            {selectedProject?.drive_folder_url && (
              <a 
                href={selectedProject.drive_folder_url} 
                target="_blank" 
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-primary hover:underline"
              >
                <ExternalLink className="w-4 h-4" />
                View Project Folder
              </a>
            )}

            {/* Admin-only deal status + delete buttons */}
            {isAdmin() && (
              <div className="flex items-center gap-2 ml-4">
                {selectedProject && (
                  <Select
                    value={selectedProject.deal_status || 'Active'}
                    onValueChange={async (value) => {
                      const { error } = await supabase
                        .from('projects')
                        .update({ deal_status: value })
                        .eq('id', selectedProject.id);
                      if (error) {
                        toast({ title: "Failed to update status", description: error.message, variant: "destructive" });
                      } else {
                        toast({ title: `Deal status changed to ${value}` });
                        fetchData();
                      }
                    }}
                  >
                    <SelectTrigger className="w-[140px] h-8 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Active">Active</SelectItem>
                      <SelectItem value="Voided">Voided</SelectItem>
                      <SelectItem value="Cancelled">Cancelled</SelectItem>
                      <SelectItem value="Complete">Complete</SelectItem>
                    </SelectContent>
                  </Select>
                )}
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

        {/* Project Status */}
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
                  installStatus={installStatusRaw || 'Not Started'}
                  permittingStatus={permittingStatusRaw || 'Not Started'}
                  fundingStatus={normalizeFundingMilestone(fundingMilestoneRaw, financeTypeRaw) || 'Not Started'}
                  compact
                />
              </CardContent>
            </Card>

            {/* Status Change Card - role restricted */}
             {(() => {
               const canSeeInstall = isAdmin() || hasRole('field_ops');
               const canSeePermitting = isAdmin() || hasRole('permitting');
               const canSeeFunding = isAdmin() || hasRole('funding');
               const allowedDepts = ((['Install', 'Permitting', 'Funding'] as const).filter(d =>
                 d === 'Install' ? canSeeInstall :
                 d === 'Permitting' ? canSeePermitting :
                 canSeeFunding
               ));
               if (allowedDepts.length === 0) return null;
               // Auto-select first allowed department if current selection isn't allowed
               const effectiveDept = allowedDepts.includes(statusDepartment) ? statusDepartment : allowedDepts[0];
               if (effectiveDept !== statusDepartment) {
                 // Schedule state update for next render
                 setTimeout(() => {
                   setStatusDepartment(effectiveDept);
                   setNewStatusValue(
                     effectiveDept === 'Install' ? (selectedProject.install_status || '') :
                     effectiveDept === 'Permitting' ? (selectedProject.permitting_status || '') :
                     (selectedProject.funding_milestone || '')
                   );
                 }, 0);
               }
               const activeDept = effectiveDept;
               return (
            <Card className="h-fit">
              <CardHeader className="pb-2 pt-3 px-4">
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <Edit className="w-4 h-4" />
                  Update Status
                </CardTitle>
              </CardHeader>
              <CardContent className="px-4 pb-4 space-y-3">
                {/* Department tabs */}
                <div className="flex gap-1">
                  {allowedDepts.map(dept => (
                    <button
                      key={dept}
                      onClick={() => {
                        setStatusDepartment(dept);
                        setNewStatusValue(
                          dept === 'Install' ? (selectedProject.install_status || '') :
                          dept === 'Permitting' ? (selectedProject.permitting_status || '') :
                          (selectedProject.funding_milestone || '')
                        );
                      }}
                      className={`flex-1 text-xs py-1.5 px-2 rounded-md font-medium transition-colors ${
                        activeDept === dept
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-muted text-muted-foreground hover:bg-muted/80'
                      }`}
                    >
                      {dept}
                    </button>
                  ))}
                </div>

                {/* Current status */}
                <div className="text-xs text-muted-foreground">
                   Current: <span className="font-medium text-foreground">
                    {activeDept === 'Install' ? installStatusRaw :
                     activeDept === 'Permitting' ? permittingStatusRaw :
                     fundingMilestoneRaw || 'Not set'}
                  </span>
                </div>

                {/* Status selector */}
                <Select value={newStatusValue} onValueChange={setNewStatusValue}>
                  <SelectTrigger className="text-sm">
                    <SelectValue placeholder="Select new status..." />
                  </SelectTrigger>
                  <SelectContent>
                    {activeDept === 'Install' && INSTALL_STATUSES.map(s => (
                      <SelectItem key={s} value={s}>{s}</SelectItem>
                    ))}
                    {activeDept === 'Permitting' && PERMITTING_STATUSES.map(s => (
                      <SelectItem key={s} value={s}>{s}</SelectItem>
                    ))}
                    {activeDept === 'Funding' && (() => {
                      const milestones = FUNDING_MILESTONES[financeTypeRaw] || FUNDING_MILESTONES.lightreach;
                      return milestones.map(s => (
                        <SelectItem key={s} value={s}>{s}</SelectItem>
                      ));
                    })()}
                  </SelectContent>
                </Select>

                {/* Optional skip reason */}
                <Input
                  placeholder="Reason / notes (optional)"
                  value={skipReason}
                  onChange={e => setSkipReason(e.target.value)}
                  className="text-sm"
                />

                <Button
                  className="w-full gradient-valoa text-primary-foreground"
                  disabled={!newStatusValue || updatingStatus}
                  onClick={async () => {
                    if (!selectedProjectId || !newStatusValue) return;
                    setUpdatingStatus(true);
                    try {
                      const field = activeDept === 'Install' ? 'install_status'
                        : activeDept === 'Permitting' ? 'permitting_status'
                        : 'funding_milestone';
                      const previousStatusValue = activeDept === 'Install'
                        ? selectedProject.install_status
                        : activeDept === 'Permitting'
                          ? selectedProject.permitting_status
                          : selectedProject.funding_milestone;

                      const { error } = await supabase.from('projects').update({
                        [field]: newStatusValue,
                        last_status_change: new Date().toISOString(),
                      }).eq('id', selectedProjectId);
                      if (error) throw error;

                      // Log activity
                      await supabase.from('activities').insert({
                        customer_id: id,
                        project_id: selectedProjectId,
                        user_id: user?.id,
                        activity_type: 'status_change',
                        content: `${activeDept} status updated to "${newStatusValue}"${skipReason ? ` — ${skipReason}` : ''}`,
                      });

                      const didStatusChange = previousStatusValue !== newStatusValue;
                      if (didStatusChange && id) {
                        const finType = selectedProject.finance_type || selectedProject.lender || 'lightreach';
                        const milestoneKey = buildMilestoneKey(activeDept, newStatusValue, finType);
                        import('@/lib/milestoneNotifications').then(({ fireMilestoneNotification }) => {
                          void fireMilestoneNotification(milestoneKey, id, selectedProjectId, {
                            department: activeDept,
                            previous_status: previousStatusValue || null,
                            new_status: newStatusValue,
                            source: 'customer_record_status_update',
                          });
                        });
                      }

                      toast({ title: "Status updated" });
                      setSkipReason("");
                      fetchData();
                    } catch (err: any) {
                      toast({ title: "Error updating status", description: err.message, variant: "destructive" });
                    } finally {
                      setUpdatingStatus(false);
                    }
                  }}
                >
                  {updatingStatus ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                  Apply Status Change
                </Button>
              </CardContent>
            </Card>
              );
            })()}
          </div>
        )}

        <div className="grid lg:grid-cols-2 gap-6">
          {/* Main Content */}
          <div className="space-y-6">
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
            <Tabs defaultValue={initialTab} className="space-y-4">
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
                    {/* Plans & Project Folder Cards */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* Plans Card */}
                      <Card>
                        <CardHeader className="pb-3">
                          <CardTitle className="flex items-center gap-2 text-lg">
                            <Upload className="w-5 h-5" />
                            Plans
                          </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-3">
                          {selectedProjectId && (
                            <Button
                              variant="outline"
                              size="sm"
                              className="w-full"
                              onClick={() => {
                                setSelectedPlanFile(null);
                                setUploadPlansDialogOpen(true);
                              }}
                            >
                              {selectedProject.design_document_url ? (
                                <>
                                  <FileText className="w-4 h-4 mr-1" />
                                  Manage Plans
                                </>
                              ) : (
                                <>
                                  <Upload className="w-4 h-4 mr-1" />
                                  Upload Plans
                                </>
                              )}
                            </Button>
                          )
                        </CardHeader>
                        <CardContent className="space-y-3">
                          {selectedProject.design_document_url ? (
                            <>
                              <a 
                                href={selectedProject.design_document_url} 
                                target="_blank" 
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-2 text-primary hover:underline"
                              >
                                <ExternalLink className="w-4 h-4" />
                                View Uploaded Plans
                              </a>
                              <div className="flex items-center gap-2">
                                <span className="text-sm text-muted-foreground">Status:</span>
                                {(!selectedProject.design_approval_status || selectedProject.design_approval_status === 'pending') && (
                                  <Badge variant="outline" className="bg-amber-600/20 text-amber-400 border-amber-600/30">
                                    <Clock className="w-3 h-3 mr-1" /> Pending
                                  </Badge>
                                )}
                                {selectedProject.design_approval_status === 'approved' && (
                                  <Badge variant="outline" className="bg-green-600/20 text-green-400 border-green-600/30">
                                    <CheckCircle2 className="w-3 h-3 mr-1" /> Approved
                                  </Badge>
                                )}
                                {selectedProject.design_approval_status === 'rejected' && (
                                  <Badge variant="destructive">
                                    <AlertCircle className="w-3 h-3 mr-1" /> Rejected
                                  </Badge>
                                )}
                              </div>
                              {selectedProject.design_approval_status === 'rejected' && selectedProject.design_rejection_reason && (
                                <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20">
                                  <p className="text-sm font-medium text-destructive mb-1">Rejection Notes:</p>
                                  <p className="text-sm text-foreground">{selectedProject.design_rejection_reason}</p>
                                </div>
                              )}
                            </>
                          ) : (
                            <p className="text-muted-foreground text-sm">No plans uploaded yet</p>
                          )}
                        </CardContent>
                      </Card>

                      {/* Drive Folder Card */}
                      <Card>
                        <CardHeader className="pb-3">
                          <CardTitle className="flex items-center gap-2 text-lg">
                            <FolderOpen className="w-5 h-5" />
                            Drive Folder
                          </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-3">
                          {selectedProjectId && (
                            <div className="flex items-center gap-1">
                              {selectedProject.drive_folder_url && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="text-destructive hover:text-destructive hover:bg-destructive/10"
                                  onClick={async () => {
                                    try {
                                      const { error } = await supabase.functions.invoke('update-drive-link', {
                                        body: { project_id: selectedProjectId, drive_folder_url: null }
                                      });
                                      if (error) throw error;
                                      toast({ title: "Drive folder link removed" });
                                      fetchData();
                                    } catch {
                                      toast({ title: "Error removing link", variant: "destructive" });
                                    }
                                  }}
                                >
                                  <Trash2 className="w-4 h-4" />
                                </Button>
                              )}
                              <Button
                                variant="outline"
                                size="sm"
                                className="flex-1"
                                onClick={() => {
                                  const url = prompt(
                                    selectedProject.drive_folder_url ? "Edit Google Drive folder URL:" : "Enter Google Drive folder URL:",
                                    selectedProject.drive_folder_url || ""
                                  );
                                  if (url !== null) {
                                    supabase.functions.invoke('update-drive-link', {
                                      body: { project_id: selectedProjectId, drive_folder_url: url.trim() || null }
                                    }).then(({ error }) => {
                                      if (error) {
                                        toast({ title: "Error saving link", variant: "destructive" });
                                      } else {
                                        toast({ title: url.trim() ? "Drive folder link saved" : "Drive folder link removed" });
                                        fetchData();
                                      }
                                    });
                                  }
                                }}
                              >
                                <Edit className="w-4 h-4 mr-1" />
                                {selectedProject.drive_folder_url ? 'Edit' : 'Add'}
                              </Button>
                            </div>
                          )}
                            {selectedProjectId && (
                              <div className="flex items-center gap-1">
                                {selectedProject.drive_folder_url && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className="text-destructive hover:text-destructive hover:bg-destructive/10"
                                    onClick={async () => {
                                      try {
                                        const { error } = await supabase.functions.invoke('update-drive-link', {
                                          body: { project_id: selectedProjectId, drive_folder_url: null }
                                        });
                                        if (error) throw error;
                                        toast({ title: "Project folder link removed" });
                                        fetchData();
                                      } catch {
                                        toast({ title: "Error removing link", variant: "destructive" });
                                      }
                                    }}
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </Button>
                                )}
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => {
                                    const url = prompt(
                                      selectedProject.drive_folder_url ? "Edit Google Drive folder URL:" : "Enter Google Drive folder URL:",
                                      selectedProject.drive_folder_url || ""
                                    );
                                    if (url !== null) {
                                      supabase.functions.invoke('update-drive-link', {
                                        body: { project_id: selectedProjectId, drive_folder_url: url.trim() || null }
                                      }).then(({ error }) => {
                                        if (error) {
                                          toast({ title: "Error saving link", variant: "destructive" });
                                        } else {
                                          toast({ title: url.trim() ? "Project folder link saved" : "Project folder link removed" });
                                          fetchData();
                                        }
                                      });
                                    }
                                  }}
                                >
                                  <Edit className="w-4 h-4 mr-1" />
                                  {selectedProject.drive_folder_url ? 'Edit' : 'Add'}
                                </Button>
                              </div>
                            )}
                          </div>
                        </CardHeader>
                        <CardContent>
                          {selectedProject.drive_folder_url ? (
                            <a
                              href={selectedProject.drive_folder_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-2 text-primary hover:underline"
                            >
                              <ExternalLink className="w-4 h-4" />
                              Open Project Folder
                            </a>
                          ) : (
                            <p className="text-muted-foreground text-sm">No folder linked yet. Click "Add" to set one.</p>
                          )}
                        </CardContent>
                      </Card>
                    </div>

                    {/* Events & Appointments */}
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
                                    {appt.language && (
                                      <p className="text-xs text-muted-foreground">Language: {appt.language}</p>
                                    )}
                                    {appt.location && (
                                      <p className="text-xs text-muted-foreground mt-1">{appt.location}</p>
                                    )}
                                    {appt.call_center_notes && (
                                      <p className="text-xs text-muted-foreground mt-1 italic">Notes: {appt.call_center_notes}</p>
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
                                <div 
                                  key={event.id} 
                                  className={cn(
                                    "flex items-center justify-between p-3 rounded-lg bg-muted/50",
                                    eventProposal && "cursor-pointer hover:bg-muted transition-colors"
                                  )}
                                  onClick={() => {
                                    if (eventProposal) {
                                      setViewingProposal({
                                        ...eventProposal,
                                        event: {
                                          event_type: event.event_type,
                                          inspection_required: event.inspection_required,
                                          scheduled_start: event.scheduled_start,
                                          scheduled_end: event.scheduled_end,
                                        }
                                      });
                                    }
                                  }}
                                >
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
                                    {isAdmin() && (
                                      <Button
                                        variant="ghost"
                                        size="icon"
                                        className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setSelectedEventToCancel(event);
                                          setCancelEventDialogOpen(true);
                                        }}
                                      >
                                        <Trash2 className="w-4 h-4" />
                                      </Button>
                                    )}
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

                    {/* Project Details */}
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
                          <p className="text-sm text-muted-foreground">Lender</p>
                          <p className="font-medium">{selectedProject.lender || '-'}</p>
                        </div>
                        <div>
                          <p className="text-sm text-muted-foreground">System Size</p>
                          <p className="font-medium">{selectedProject.system_size ? `${selectedProject.system_size} kW` : '-'}</p>
                        </div>
                        <div>
                          <p className="text-sm text-muted-foreground">Roof Type</p>
                          <p className="font-medium">{selectedProject.roof_material || '-'}</p>
                        </div>
                        <div>
                          <p className="text-sm text-muted-foreground">Utility</p>
                          <p className="font-medium">{selectedProject.utility_company_name || '-'}</p>
                        </div>
                        <div className="sm:col-span-3">
                          <p className="text-sm text-muted-foreground">Assigned Subcontractor</p>
                          <p className="font-medium">{getSubcontractorName(selectedProject.assigned_subcontractor_id) || 'Not assigned'}</p>
                        </div>
                      </CardContent>
                    </Card>

                    {/* Subcontractor Hub Link */}
                    <Card>
                      <CardHeader className="pb-3">
                        <CardTitle className="flex items-center justify-between text-lg">
                          <span className="flex items-center gap-2">
                            <ExternalLink className="w-5 h-5" />
                            Subcontractor Hub Project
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
                            View in Subcontractor Hub
                          </a>
                        ) : (
                          <p className="text-muted-foreground text-sm">No Subcontractor Hub link added</p>
                        )}
                      </CardContent>
                    </Card>

                    {/* Service Cases */}
                    {serviceCases.length > 0 && (
                      <Card>
                        <CardHeader className="pb-3">
                          <CardTitle className="flex items-center gap-2 text-lg">
                            <Wrench className="w-5 h-5" />
                            Service Cases
                          </CardTitle>
                          <CardDescription>Active and completed service requests</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-2">
                          {serviceCases.map(sc => {
                            const daysIdle = Math.floor((new Date().getTime() - new Date(sc.last_status_changed_at).getTime()) / (1000 * 60 * 60 * 24));
                            const isIdle = daysIdle >= 4 && sc.status !== 'Complete';
                            return (
                              <div
                                key={sc.id}
                                className={`p-3 rounded-lg border cursor-pointer hover:bg-muted/60 transition-colors ${isIdle ? 'border-destructive/40 bg-destructive/5' : 'bg-muted/30'}`}
                                onClick={() => {
                                  setSelectedServiceCase(sc);
                                  setServiceCaseStatus(sc.status);
                                  setServiceCaseDetailOpen(true);
                                }}
                              >
                                <div className="flex items-center justify-between">
                                  <Badge variant="outline">{sc.status}</Badge>
                                  {isIdle && <Badge variant="destructive" className="text-[10px]">{daysIdle}d idle</Badge>}
                                </div>
                                <p className="text-xs text-muted-foreground mt-1">
                                  Requested: {format(new Date(sc.requested_date), 'MMM d, yyyy')}
                                </p>
                                {sc.description && (
                                  <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{sc.description}</p>
                                )}
                                <p className="text-xs text-muted-foreground mt-1">
                                  Last change: {format(new Date(sc.last_status_changed_at), 'MMM d, yyyy')}
                                </p>
                              </div>
                            );
                          })}
                        </CardContent>
                      </Card>
                    )}

                    {/* Proposal status is now shown on project events instead of a separate card */}

                    {/* Admin Edit Project button */}
                    {isAdmin() && (
                      <div className="flex justify-end">
                        <Button variant="outline" size="sm" onClick={openEditProjectDialog}>
                          <Edit className="w-4 h-4 mr-1" /> Edit Project Info
                        </Button>
                      </div>
                    )}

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
                            <div className="flex justify-between"><span className="text-muted-foreground">Net PPW</span><span className="font-medium">{selectedProject.net_ppw ? `$${selectedProject.net_ppw.toFixed(2)}` : '-'}</span></div>
                            <div className="flex justify-between"><span className="text-muted-foreground">Contract Amount</span><span className="font-medium">{selectedProject.contract_value ? `$${selectedProject.contract_value.toLocaleString()}` : '-'}</span></div>
                            <div className="flex justify-between"><span className="text-muted-foreground">Gross Cost</span><span className="font-medium">{selectedProject.gross_cost ? `$${selectedProject.gross_cost.toLocaleString()}` : '-'}</span></div>
                            <div className="flex justify-between"><span className="text-muted-foreground">Gross PPW</span><span className="font-medium">{selectedProject.gross_ppw ? `$${selectedProject.gross_ppw.toFixed(2)}` : '-'}</span></div>
                            <div className="flex justify-between"><span className="text-muted-foreground">Discounts</span><span className="font-medium">{selectedProject.discounts !== null ? `$${selectedProject.discounts.toLocaleString()}` : '$0'}</span></div>
                            <div className="flex justify-between"><span className="text-muted-foreground">Dealer Fees ({selectedProject.dealer_fee_percent || 0}%)</span><span className="font-medium">{selectedProject.dealer_fees !== null ? `$${selectedProject.dealer_fees.toLocaleString()}` : '$0'}</span></div>
                            <div className="flex justify-between"><span className="text-muted-foreground">Net Cost with Adders</span><span className="font-medium">{selectedProject.net_cost_with_adders ? `$${selectedProject.net_cost_with_adders.toLocaleString()}` : '-'}</span></div>
                            <div className="flex justify-between"><span className="text-muted-foreground">Adders Total</span><span className="font-medium text-valoa-teal">{selectedProject.adders_total ? `-$${Math.abs(selectedProject.adders_total).toLocaleString()}` : '-'}</span></div>
                            <div className="flex justify-between font-semibold border-t pt-2"><span>Net Cost</span><span>{selectedProject.net_cost ? `$${selectedProject.net_cost.toLocaleString()}` : '-'}</span></div>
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
                          {(() => {
                            const eq = selectedProject.equipment as Record<string, unknown> | null;
                            const panelName = eq?.panel as string || selectedProject.panel_name || null;
                            const panelCount = eq?.panel_count as number || selectedProject.panel_count || null;
                            const panelWattage = eq?.panel_wattage as number || null;
                            const panelManufacturer = eq?.panel_manufacturer as string || null;
                            const inverterName = eq?.inverter as string || selectedProject.inverter_name || null;
                            const inverterCount = eq?.inverter_count as number || selectedProject.inverter_count || null;
                            const inverterManufacturer = eq?.inverter_manufacturer as string || null;
                            const batteryName = eq?.battery as string || null;
                            const batteryManufacturer = eq?.battery_manufacturer as string || null;
                            const batteryCount = eq?.battery_count as number || null;
                            const batteryCapacity = eq?.battery_capacity as number || null;
                            const batteryPrice = eq?.battery_price as number || null;
                            const hasPanel = panelName || panelCount;
                            const hasInverter = inverterName || inverterCount;
                            const hasBattery = batteryName || batteryCount;

                            if (!hasPanel && !hasInverter && !hasBattery) {
                              return <p className="text-muted-foreground">No equipment data</p>;
                            }

                            return (
                              <>
                                {hasPanel && (
                                  <div className="space-y-1">
                                    <p className="font-medium text-muted-foreground">Panels</p>
                                    <div className="pl-2 space-y-1">
                                      {panelName && <div className="flex justify-between"><span className="text-muted-foreground">Model</span><span className="font-medium">{panelName}</span></div>}
                                      {panelManufacturer && <div className="flex justify-between"><span className="text-muted-foreground">Manufacturer</span><span className="font-medium">{panelManufacturer}</span></div>}
                                      {panelWattage != null && <div className="flex justify-between"><span className="text-muted-foreground">Wattage</span><span className="font-medium">{panelWattage}W</span></div>}
                                      {panelCount != null && <div className="flex justify-between"><span className="text-muted-foreground">Count</span><span className="font-medium">{panelCount}</span></div>}
                                    </div>
                                  </div>
                                )}
                                {hasInverter && (
                                  <div className="space-y-1">
                                    <p className="font-medium text-muted-foreground">Inverter</p>
                                    <div className="pl-2 space-y-1">
                                      {inverterName && <div className="flex justify-between"><span className="text-muted-foreground">Model</span><span className="font-medium">{inverterName}</span></div>}
                                      {inverterManufacturer && <div className="flex justify-between"><span className="text-muted-foreground">Manufacturer</span><span className="font-medium">{inverterManufacturer}</span></div>}
                                      {inverterCount != null && <div className="flex justify-between"><span className="text-muted-foreground">Count</span><span className="font-medium">{inverterCount}</span></div>}
                                    </div>
                                  </div>
                                )}
                                {hasBattery && (
                                  <div className="space-y-1">
                                    <p className="font-medium text-muted-foreground">Battery Storage</p>
                                    <div className="pl-2 space-y-1">
                                      {batteryName && <div className="flex justify-between"><span className="text-muted-foreground">Model</span><span className="font-medium">{batteryName}</span></div>}
                                      {batteryManufacturer && <div className="flex justify-between"><span className="text-muted-foreground">Manufacturer</span><span className="font-medium">{batteryManufacturer}</span></div>}
                                      {batteryCount != null && <div className="flex justify-between"><span className="text-muted-foreground">Count</span><span className="font-medium">{batteryCount}</span></div>}
                                      {batteryCapacity != null && <div className="flex justify-between"><span className="text-muted-foreground">Capacity</span><span className="font-medium">{batteryCapacity} kWh</span></div>}
                                      {batteryPrice != null && <div className="flex justify-between"><span className="text-muted-foreground">Price</span><span className="font-medium">${batteryPrice.toLocaleString()}</span></div>}
                                    </div>
                                  </div>
                                )}
                              </>
                            );
                          })()}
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
                          {(() => {
                            const fin = selectedProject.financing as Record<string, unknown> | null;
                            const lender = fin?.lender as string || selectedProject.lender || null;
                            const finType = fin?.finance_type as string || selectedProject.finance_type || null;
                            const contractType = fin?.contract_type as string || null;
                            const term = fin?.term as number || selectedProject.term || null;
                            const rate = fin?.rate as number || selectedProject.tpo_rate || null;
                            const escalator = fin?.escalator as number || selectedProject.tpo_escalator || null;
                            const ppw = fin?.ppw as number || null;
                            const monthlyPayment = fin?.monthly_payment as number || selectedProject.monthly_payment_initial || null;
                            const hasData = lender || term || rate || monthlyPayment;

                            if (!hasData) return <p className="text-muted-foreground">No financing data</p>;

                            return (
                              <>
                                {finType && <div className="flex justify-between"><span className="text-muted-foreground">Finance Type</span><span className="font-medium">{finType}</span></div>}
                                {contractType && <div className="flex justify-between"><span className="text-muted-foreground">Contract Type</span><span className="font-medium">{contractType}</span></div>}
                                {lender && <div className="flex justify-between"><span className="text-muted-foreground">Finance Partner</span><span className="font-medium">{lender}</span></div>}
                                {term != null && <div className="flex justify-between"><span className="text-muted-foreground">Term (Years)</span><span className="font-medium">{term}</span></div>}
                                {rate != null && <div className="flex justify-between"><span className="text-muted-foreground">Rate</span><span className="font-medium">{rate}%</span></div>}
                                {escalator != null && <div className="flex justify-between"><span className="text-muted-foreground">Escalator Rate</span><span className="font-medium">{escalator}%</span></div>}
                                {ppw != null && <div className="flex justify-between"><span className="text-muted-foreground">PPW</span><span className="font-medium">${ppw}</span></div>}
                                {monthlyPayment != null && <div className="flex justify-between"><span className="text-muted-foreground">Monthly Payment</span><span className="font-medium">${monthlyPayment.toLocaleString()}</span></div>}
                              </>
                            );
                          })()}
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
                      <CardTitle className="flex items-center gap-2">
                        <Clock className="w-5 h-5" />Lead Status
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <Select
                        value={customer.lead_status || 'Scheduled'}
                        onValueChange={async (val) => {
                          try {
                            await supabase.from('customers').update({ lead_status: val }).eq('id', id);
                            toast({ title: "Lead status updated" });
                            fetchData();
                          } catch { toast({ title: "Error updating status", variant: "destructive" }); }
                        }}
                      >
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {LEAD_STATUSES.map(s => (
                            <SelectItem key={s} value={s}>{s}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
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
                <div className="space-y-6">
                  {/* Requested Calls */}
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <Clock className="w-5 h-5" />
                        Requested
                      </CardTitle>
                      <CardDescription>Calls that are due or requested</CardDescription>
                    </CardHeader>
                    <CardContent>
                      {(() => {
                        // Derive automated call requests from install_status
                        const CX_CALL_TYPES = [
                          { label: "Welcome Call", statuses: ["PENDING WELCOME CALL"] },
                          { label: "Schedule Site Survey", statuses: ["READY FOR SITE SURVEY"] },
                          { label: "Request Design Approval", statuses: ["PENDING CUSTOMER APPROVAL", "SUBMITTED TO DESIGN", "READY FOR DESIGN"] },
                          { label: "Schedule Install", statuses: ["ASSIGN & SCHEDULE INSTALL"] },
                          { label: "Mid-Install Update", statuses: ["INSTALL IN PROGRESS"] },
                          { label: "Post-Install Survey", statuses: ["READY FOR INSPECTION", "AHJ INSPECTION SCHEDULED"] },
                          { label: "Inspection Notification", statuses: ["AHJ INSPECTION FAILED", "UTILITY INSPECTION FAILED", "AHJ RE-INSP. SCHEDULED", "UTILITY INSP. RE-REQUESTED"] },
                          { label: "PTO", statuses: ["PENDING PTO", "PENDING UTILITY SUBMISSION", "UTILITY INSP. REQUESTED"] },
                        ];

                        // Build set of script_types that already have a completed call log
                        const completedScriptTypes = new Set(
                          callLogs
                            .filter(log => log.script_type)
                            .map(log => log.script_type!.toLowerCase().replace(/ /g, '_'))
                        );

                        const autoCallRequests = projects.flatMap(proj => {
                          const status = proj.install_status;
                          if (!status) return [];
                          return CX_CALL_TYPES
                            .filter(ct => ct.statuses.includes(status))
                            // Skip if a call log already exists for this script type
                            .filter(ct => !completedScriptTypes.has(ct.label.toLowerCase().replace(/ /g, '_')))
                            .map(ct => ({ label: ct.label, projectStatus: status, projectId: proj.id }));
                        });

                        const hasNextCall = customer?.next_call_needed;
                        const hasTasks = cxTasks.length > 0;
                        const hasAnything = hasNextCall || hasTasks || autoCallRequests.length > 0;
                        
                        const handleCompleteTask = async (taskId: string) => {
                          await supabase.from('project_tasks').update({ status: 'completed', completed_at: new Date().toISOString() }).eq('id', taskId);
                          toast({ title: 'Task completed' });
                          setCxTasks(prev => prev.filter(t => t.id !== taskId));
                        };

                        const handleClearNextCall = async () => {
                          if (!customer) return;
                          await supabase.from('customers').update({ next_call_needed: null, next_call_notes: null }).eq('id', customer.id);
                          toast({ title: 'Call request cleared' });
                          setCustomer(prev => prev ? { ...prev, next_call_needed: null, next_call_notes: null } : prev);
                        };

                        const handleDismissAuto = async (label: string) => {
                          if (!customer) return;
                          // Set next_call_needed to a dismiss marker so it won't show again
                          // We use a convention: store "dismissed:<label>" 
                          // Actually, just clear it if it matches, or set a dismiss flag
                          // Simplest: log it as completed call and set next_call_needed to null
                          await supabase.from('call_logs').insert({
                            customer_id: customer.id,
                            call_type: 'outbound',
                            script_type: label.toLowerCase().replace(/ /g, '_'),
                            called_by_id: user?.id,
                            called_at: new Date().toISOString(),
                            notes: `${label} — marked complete`,
                          });
                          await supabase.from('customers').update({ 
                            next_call_needed: null, 
                            next_call_notes: null,
                            last_contacted_at: new Date().toISOString()
                          }).eq('id', customer.id);
                          toast({ title: `${label} marked complete` });
                          // Refresh call logs
                          const { data: logsData } = await supabase
                            .from('call_logs')
                            .select('*')
                            .eq('customer_id', customer.id)
                            .order('called_at', { ascending: false });
                          setCallLogs(logsData || []);
                          setCustomer(prev => prev ? { ...prev, next_call_needed: null, next_call_notes: null } : prev);
                        };
                        
                        return (
                          <div className="space-y-3">
                            {/* Automated call requests derived from install_status */}
                            {autoCallRequests.map((req, i) => (
                              <div key={`auto-${i}`} className="flex items-start justify-between p-4 rounded-lg border border-amber-500/30 bg-amber-500/5">
                                <div className="space-y-1">
                                  <div className="flex items-center gap-2">
                                    <Badge variant="outline" className="bg-amber-500/10 text-amber-500 border-amber-500/30">
                                      {req.label}
                                    </Badge>
                                    <Badge variant="secondary" className="text-xs">Auto</Badge>
                                  </div>
                                  <p className="text-xs text-muted-foreground">Based on status: {req.projectStatus}</p>
                                </div>
                                <Button size="sm" variant="ghost" onClick={() => handleDismissAuto(req.label)}>
                                  <CheckCircle2 className="w-4 h-4 text-green-500" />
                                </Button>
                              </div>
                            ))}

                            {/* Manual next_call_needed flag (if set and not already covered by auto) */}
                            {hasNextCall && !autoCallRequests.some(r => r.label === customer.next_call_needed) && (
                              <div className="flex items-start justify-between p-4 rounded-lg border border-amber-500/30 bg-amber-500/5">
                                <div className="space-y-1">
                                  <div className="flex items-center gap-2">
                                    <Badge variant="outline" className="bg-amber-500/10 text-amber-500 border-amber-500/30">
                                      {customer.next_call_needed}
                                    </Badge>
                                    <Badge variant="secondary" className="text-xs">Requested</Badge>
                                  </div>
                                  {customer.next_call_notes && (
                                    <p className="text-sm text-muted-foreground">{customer.next_call_notes}</p>
                                  )}
                                </div>
                                <Button size="sm" variant="ghost" onClick={handleClearNextCall}>
                                  <CheckCircle2 className="w-4 h-4 text-green-500" />
                                </Button>
                              </div>
                            )}

                            {/* Manual CX tasks from project_tasks */}
                            {cxTasks.map(task => (
                              <div key={task.id} className="flex items-start justify-between p-4 rounded-lg border">
                                <div className="space-y-1">
                                  <div className="flex items-center gap-2">
                                    <Badge variant="outline">{task.title}</Badge>
                                    <Badge variant="secondary" className="text-xs">Task</Badge>
                                  </div>
                                  {task.description && (
                                    <p className="text-sm text-muted-foreground">{task.description}</p>
                                  )}
                                  {task.due_date && (
                                    <p className="text-xs text-muted-foreground">Due: {format(new Date(task.due_date + 'T00:00:00'), 'MMM d, yyyy')}</p>
                                  )}
                                  {task.created_at && (
                                    <p className="text-xs text-muted-foreground">
                                      Created: {format(new Date(task.created_at), 'MMM d, yyyy')}
                                      {task.created_by_id && (() => {
                                        const creator = allProfiles.find(p => p.id === task.created_by_id);
                                        return creator ? ` by ${creator.first_name || ''} ${creator.last_name || ''}`.trim() : '';
                                      })()}
                                    </p>
                                  )}
                                </div>
                                <Button size="sm" variant="ghost" onClick={() => handleCompleteTask(task.id)}>
                                  <CheckCircle2 className="w-4 h-4 text-green-500" />
                                </Button>
                              </div>
                            ))}

                            {!hasAnything && (
                              <div className="text-center py-6">
                                <CheckCircle2 className="w-8 h-8 mx-auto text-muted-foreground mb-2" />
                                <p className="text-sm text-muted-foreground">No pending call requests</p>
                              </div>
                            )}
                          </div>
                        );
                      })()}
                    </CardContent>
                  </Card>

                  {/* Completed Calls */}
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <Phone className="w-5 h-5" />
                        Completed
                      </CardTitle>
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
                                <p className="text-xs text-muted-foreground">
                                  Logged by: {log.called_by_id ? (() => {
                                    const p = allProfiles.find(pr => pr.id === log.called_by_id);
                                    return p ? `${p.first_name || ''} ${p.last_name || ''}`.trim() : 'Unknown';
                                  })() : 'Unknown'}
                                </p>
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
                </div>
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
            <Card className="h-fit overflow-hidden">
              <CardHeader className="pb-2 pt-3 px-4">
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <MessageSquare className="w-4 h-4" />
                    Activity Feed
                  </CardTitle>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 text-xs gap-1"
                    onClick={() => {
                      setTaskTitle("");
                      setTaskDescription("");
                      setTaskAssigneeId("");
                      setAssignTaskOpen(true);
                    }}
                  >
                    <Plus className="w-3 h-3" />
                    Assign Task
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 px-4 pb-3">
                <div className="space-y-2">
                  <MentionTextarea
                    id="add-note-input"
                    placeholder="Add a note... Use @name to mention"
                    value={newNote}
                    onChange={setNewNote}
                    users={allProfiles}
                  />
                  {/* Attached image previews */}
                  {attachedImages.length > 0 && (
                    <div className="flex gap-2 flex-wrap">
                      {attachedImages.map((file, idx) => (
                        <div key={idx} className="relative group w-16 h-16 rounded-md overflow-hidden border border-border">
                          <img src={URL.createObjectURL(file)} alt="" className="w-full h-full object-cover" />
                          <button
                            type="button"
                            className="absolute top-0 right-0 bg-destructive text-destructive-foreground rounded-bl-md p-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
                            onClick={() => setAttachedImages(prev => prev.filter((_, i) => i !== idx))}
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="flex gap-2">
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      id="activity-image-input"
                      className="hidden"
                      onChange={(e) => {
                        if (e.target.files) {
                          setAttachedImages(prev => [...prev, ...Array.from(e.target.files!)]);
                          e.target.value = '';
                        }
                      }}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-8 px-2"
                      onClick={() => document.getElementById('activity-image-input')?.click()}
                    >
                      <Paperclip className="w-4 h-4" />
                    </Button>
                    <Button 
                      className="flex-1 gradient-valoa text-primary-foreground h-8 text-sm"
                      onClick={handleAddNote}
                      disabled={submitting || (!newNote.trim() && attachedImages.length === 0)}
                    >
                      <Send className="w-3 h-3 mr-2" />
                      {submitting ? "Adding..." : "Add Note"}
                    </Button>
                  </div>
                </div>

                <ScrollArea className="h-[400px] pr-2 border rounded-lg p-2 overflow-hidden">
                  {projectActivities.length === 0 ? (
                    <p className="text-center text-muted-foreground py-4">No activity yet</p>
                  ) : (
                    <div className="space-y-4">
                      {projectActivities.map((activity) => (
                        <div key={activity.id} className="flex gap-3 overflow-hidden">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${activityColors[activity.activity_type] || activityColors.system}`}>
                            {activityIcons[activity.activity_type] || activityIcons.system}
                          </div>
                          <div className="flex-1 min-w-0 overflow-hidden">
                            <div className="flex items-center gap-2 mb-1">
                              <span className="font-medium text-sm">{(activity.metadata as any)?.commenter || activity.user_name || 'System'}</span>
                              <span className="text-xs text-muted-foreground">
                                {format(new Date(activity.created_at), 'MMM d, h:mm a')}
                              </span>
                            </div>
                            <p className="text-sm text-muted-foreground whitespace-pre-wrap break-words" style={{ overflowWrap: 'anywhere' }}>
                              {parseNoteContent(activity.content)}
                            </p>
                            {/* Attached images */}
                            {(activity.metadata as any)?.image_urls?.length > 0 && (
                              <div className="flex gap-2 flex-wrap mt-2">
                                {((activity.metadata as any).image_urls as string[]).map((url, imgIdx) => (
                                  <button
                                    key={imgIdx}
                                    type="button"
                                    className="w-20 h-20 rounded-md overflow-hidden border border-border hover:ring-2 hover:ring-primary transition-all cursor-pointer"
                                    onClick={() => setEnlargedImage(url)}
                                  >
                                    <img src={url} alt="attachment" className="w-full h-full object-cover" />
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </ScrollArea>
              </CardContent>
            </Card>

            {/* Subcontractor Messages */}
            {selectedProjectId && selectedProject?.assigned_subcontractor_id && (
              <SubcontractorMessagesCard
                projectId={selectedProjectId}
                customerId={customer.id}
                customerName={`${customer.first_name} ${customer.last_name}`}
              />
            )}

            {/* Contact Card */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center justify-between text-lg">
                  <span className="flex items-center gap-2">
                    <User className="w-5 h-5" />
                    Contact
                  </span>
                  {isAdmin() && (
                    <Button variant="outline" size="sm" onClick={openEditCustomerDialog}>
                      <Edit className="w-4 h-4 mr-1" /> Edit
                    </Button>
                  )}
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


      {/* Subcontractor Hub URL Dialog */}
      <Dialog open={openSolarDialogOpen} onOpenChange={setOpenSolarDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Subcontractor Hub URL</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Subcontractor Hub Project URL</Label>
              <Input 
                placeholder="https://..."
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

      {/* Assign Task Dialog */}
      <Dialog open={assignTaskOpen} onOpenChange={setAssignTaskOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Assign Task</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {/* Assign to type - FIRST */}
            <div className="space-y-2">
              <Label>Assign To Type *</Label>
              <div className="flex gap-2">
                <button
                  onClick={() => { setTaskAssignType('person'); setTaskAssignedDept(""); }}
                  className={`flex-1 text-sm py-2 px-3 rounded-md border font-medium transition-colors ${taskAssignType === 'person' ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted text-muted-foreground border-transparent hover:bg-muted/80'}`}
                >
                  Person
                </button>
                <button
                  onClick={() => { setTaskAssignType('department'); setTaskAssigneeId(""); }}
                  className={`flex-1 text-sm py-2 px-3 rounded-md border font-medium transition-colors ${taskAssignType === 'department' ? 'bg-primary text-primary-foreground border-primary' : 'bg-muted text-muted-foreground border-transparent hover:bg-muted/80'}`}
                >
                  Department
                </button>
              </div>
            </div>
            {taskAssignType === 'person' ? (
              <div className="space-y-2">
                <Label>Assign To User *</Label>
                <Select value={taskAssigneeId} onValueChange={setTaskAssigneeId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select user..." />
                  </SelectTrigger>
                  <SelectContent>
                    {allProfiles.map(p => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.first_name} {p.last_name} — {p.email}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : (
              <div className="space-y-2">
                <Label>Assign To Department *</Label>
                <Select value={taskAssignedDept} onValueChange={setTaskAssignedDept}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select department..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="field_ops">Field Ops (Installs)</SelectItem>
                    <SelectItem value="permitting">Permitting</SelectItem>
                    <SelectItem value="funding">Funding</SelectItem>
                    <SelectItem value="customer_service">Customer Service (CX)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Show task fields only after assignment is selected */}
            {(taskAssignType === 'person' ? taskAssigneeId : taskAssignedDept) && (
              <>
                {/* CX-specific: Call Type + Notes */}
                {taskAssignedDept === 'customer_service' ? (
                  <>
                    <div className="space-y-2">
                      <Label>Call Type *</Label>
                      <Select value={taskTitle} onValueChange={setTaskTitle}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select call type..." />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Welcome Call">Welcome Call</SelectItem>
                          <SelectItem value="Schedule Site Survey">Schedule Site Survey</SelectItem>
                          <SelectItem value="Request Design Approval">Request Design Approval</SelectItem>
                          <SelectItem value="Schedule Install">Schedule Install</SelectItem>
                          <SelectItem value="Mid-Install Update">Mid-Install Update</SelectItem>
                          <SelectItem value="Post-Install Survey">Post-Install Survey</SelectItem>
                          <SelectItem value="Inspection Notification">Inspection Notification</SelectItem>
                          <SelectItem value="PTO">PTO</SelectItem>
                          <SelectItem value="Callback">Callback</SelectItem>
                          <SelectItem value="Other">Other</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Notes</Label>
                      <Textarea
                        placeholder="Additional notes for the CX agent..."
                        value={taskDescription}
                        onChange={e => setTaskDescription(e.target.value)}
                        rows={2}
                      />
                    </div>
                  </>
                ) : (
                  <>
                    <div className="space-y-2">
                      <Label>Task Name *</Label>
                      <Input
                        placeholder="e.g. Call customer about permit"
                        value={taskTitle}
                        onChange={e => setTaskTitle(e.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Description (optional)</Label>
                      <Textarea
                        placeholder="Additional details..."
                        value={taskDescription}
                        onChange={e => setTaskDescription(e.target.value)}
                        rows={2}
                      />
                    </div>
                  </>
                )}
                <div className="space-y-2">
                  <Label>Due Date (optional)</Label>
                  <Input type="date" value={taskDueDate} onChange={e => setTaskDueDate(e.target.value)} />
                </div>
              </>
            )}

            <div className="flex justify-end gap-3">
              <Button variant="outline" onClick={() => setAssignTaskOpen(false)}>Cancel</Button>
              <Button
                className="gradient-valoa text-primary-foreground"
                disabled={!taskTitle.trim() || (taskAssignType === 'person' ? !taskAssigneeId : !taskAssignedDept) || submittingTask}
                onClick={async () => {
                  const isValid = taskTitle.trim() && (taskAssignType === 'person' ? taskAssigneeId : taskAssignedDept);
                  if (!isValid) return;
                  setSubmittingTask(true);
                  try {
                    const isCxTask = taskAssignedDept === 'customer_service';
                    
                    // If CX department task, also set next_call_needed on the customer
                    if (isCxTask && id) {
                      await supabase.from('customers').update({
                        next_call_needed: taskTitle.trim(),
                        next_call_notes: taskDescription.trim() || null,
                      }).eq('id', id);
                    }

                    const { error } = await supabase.from('project_tasks').insert({
                      project_id: selectedProjectId,
                      customer_id: id,
                      assigned_to_id: taskAssignType === 'person' ? taskAssigneeId : null,
                      assigned_department: taskAssignType === 'department' ? taskAssignedDept : null,
                      created_by_id: user?.id,
                      title: taskTitle.trim(),
                      description: taskDescription.trim() || null,
                      department: taskAssignType === 'department' ? taskAssignedDept : null,
                      due_date: taskDueDate || null,
                    });
                    if (error) throw error;

                    // Send task webhook (same as sales portal)
                    const assigneeName = taskAssignType === 'person'
                      ? (() => { const p = allProfiles.find(p => p.id === taskAssigneeId); return p ? `${p.first_name || ''} ${p.last_name || ''}`.trim() : ''; })()
                      : taskAssignedDept;
                    const assigneeEmail = taskAssignType === 'person'
                      ? (allProfiles.find(p => p.id === taskAssigneeId)?.email || '')
                      : '';
                    const assignerProfile = allProfiles.find(p => p.id === user?.id);
                    const assignerName = assignerProfile ? `${assignerProfile.first_name || ''} ${assignerProfile.last_name || ''}`.trim() : (user?.email || '');

                    try {
                      await fetch('https://hooks.zapier.com/hooks/catch/20977365/u0vmpkw/', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        mode: 'no-cors',
                        body: JSON.stringify({
                          assigner_name: assignerName,
                          assignee_name: assigneeName,
                          assignee_email: assigneeEmail,
                          assignee_type: taskAssignType === 'person' ? 'User' : 'Department',
                          department_name: taskAssignType === 'department' ? taskAssignedDept : 'sales',
                          task_title: taskTitle.trim(),
                          task_description: taskDescription.trim() || '',
                          due_date: taskDueDate || '',
                          customer_attached: customer ? 'Yes' : 'No',
                          customer_name: customer ? `${customer.first_name} ${customer.last_name}` : '',
                          customer_address: customer?.address || '',
                        }),
                      });
                    } catch (e) {
                      console.warn('Task webhook failed:', e);
                    }

                    toast({ title: "Task assigned successfully" });
                    setAssignTaskOpen(false);
                    setTaskTitle("");
                    setTaskDescription("");
                    setTaskAssigneeId("");
                    setTaskAssignedDept("");
                    setTaskAssignType('person');
                    setTaskDueDate("");
                  } catch (err: any) {
                    toast({ title: "Error assigning task", description: err.message, variant: "destructive" });
                  } finally {
                    setSubmittingTask(false);
                  }
                }}
              >
                {submittingTask ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                Assign Task
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Service Case Detail Dialog */}
      <Dialog open={serviceCaseDetailOpen} onOpenChange={setServiceCaseDetailOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Service Case</DialogTitle>
          </DialogHeader>
          {selectedServiceCase && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <Label className="text-xs text-muted-foreground">Requested</Label>
                  <p>{format(new Date(selectedServiceCase.requested_date), 'MMM d, yyyy')}</p>
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">Last Status Change</Label>
                  <p>{format(new Date(selectedServiceCase.last_status_changed_at), 'MMM d, yyyy')}</p>
                </div>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Description</Label>
                <p className="text-sm whitespace-pre-wrap mt-1">{selectedServiceCase.description || '—'}</p>
              </div>
              <div>
                <Label>Status</Label>
                <Select value={serviceCaseStatus} onValueChange={setServiceCaseStatus}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {['Request Received', 'Site Visit Scheduled', 'Order Materials', 'Materials Ordered', 'Service Scheduled', 'Complete'].map(s => (
                      <SelectItem key={s} value={s}>{s}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setServiceCaseDetailOpen(false)}>Cancel</Button>
                <Button
                  disabled={updatingServiceCase}
                  onClick={async () => {
                    setUpdatingServiceCase(true);
                    try {
                      const updates: Record<string, unknown> = {
                        status: serviceCaseStatus,
                        last_status_changed_at: new Date().toISOString(),
                      };
                      if (serviceCaseStatus === 'Complete') updates.completed_at = new Date().toISOString();
                      await supabase.from('service_cases').update(updates).eq('id', selectedServiceCase.id);
                      toast({ title: "Service case updated" });
                      setServiceCaseDetailOpen(false);
                      fetchData();
                    } catch (err: any) {
                      toast({ title: "Error", description: err.message, variant: "destructive" });
                    } finally {
                      setUpdatingServiceCase(false);
                    }
                  }}
                >
                  {updatingServiceCase && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
                  Save
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Admin Edit Customer Dialog */}
      <Dialog open={editCustomerOpen} onOpenChange={setEditCustomerOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Customer Info</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 max-h-[70vh] overflow-y-auto pr-1">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>First Name</Label>
                <Input value={editCustomerData.first_name} onChange={e => setEditCustomerData(p => ({ ...p, first_name: e.target.value }))} />
              </div>
              <div className="space-y-2">
                <Label>Last Name</Label>
                <Input value={editCustomerData.last_name} onChange={e => setEditCustomerData(p => ({ ...p, last_name: e.target.value }))} />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Email</Label>
              <Input type="email" value={editCustomerData.email} onChange={e => setEditCustomerData(p => ({ ...p, email: e.target.value }))} />
            </div>
            <div className="space-y-2">
              <Label>Phone</Label>
              <Input value={editCustomerData.phone} onChange={e => setEditCustomerData(p => ({ ...p, phone: e.target.value }))} />
            </div>
            <div className="space-y-2">
              <Label>Address</Label>
              <Input value={editCustomerData.address} onChange={e => setEditCustomerData(p => ({ ...p, address: e.target.value }))} />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-2">
                <Label>City</Label>
                <Input value={editCustomerData.city} onChange={e => setEditCustomerData(p => ({ ...p, city: e.target.value }))} />
              </div>
              <div className="space-y-2">
                <Label>State</Label>
                <Input value={editCustomerData.state} onChange={e => setEditCustomerData(p => ({ ...p, state: e.target.value }))} />
              </div>
              <div className="space-y-2">
                <Label>Zip</Label>
                <Input value={editCustomerData.zip} onChange={e => setEditCustomerData(p => ({ ...p, zip: e.target.value }))} />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Office</Label>
              <Select value={editCustomerData.office} onValueChange={v => setEditCustomerData(p => ({ ...p, office: v }))}>
                <SelectTrigger><SelectValue placeholder="Select office..." /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Kansas City">Kansas City</SelectItem>
                  <SelectItem value="STL">STL</SelectItem>
                  <SelectItem value="Wichita">Wichita</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <Button variant="outline" onClick={() => setEditCustomerOpen(false)}>Cancel</Button>
              <Button className="gradient-valoa text-primary-foreground" onClick={handleSaveCustomer} disabled={savingCustomer}>
                {savingCustomer && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
                Save
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Admin Edit Project Dialog */}
      <Dialog open={editProjectOpen} onOpenChange={setEditProjectOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit Project Info</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 max-h-[70vh] overflow-y-auto pr-1">
            <p className="text-sm font-medium text-muted-foreground">Address</p>
            <div className="space-y-2">
              <Input placeholder="Address" value={editProjectData.address || ''} onChange={e => setEditProjectData(p => ({ ...p, address: e.target.value }))} />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <Input placeholder="City" value={editProjectData.city || ''} onChange={e => setEditProjectData(p => ({ ...p, city: e.target.value }))} />
              <Input placeholder="State" value={editProjectData.state || ''} onChange={e => setEditProjectData(p => ({ ...p, state: e.target.value }))} />
              <Input placeholder="Zip" value={editProjectData.zip || ''} onChange={e => setEditProjectData(p => ({ ...p, zip: e.target.value }))} />
            </div>
            <Input placeholder="County" value={editProjectData.county || ''} onChange={e => setEditProjectData(p => ({ ...p, county: e.target.value }))} />

            <div className="space-y-2">
              <Label>Utility Company</Label>
              <Input placeholder="Utility company" value={editProjectData.utility_company_name || ''} onChange={e => setEditProjectData(p => ({ ...p, utility_company_name: e.target.value }))} />
            </div>

            <div className="space-y-2">
              <Label>Roof Type</Label>
              <Input placeholder="e.g. Asphalt Shingles" value={editProjectData.roof_material || ''} onChange={e => setEditProjectData(p => ({ ...p, roof_material: e.target.value }))} />
            </div>

            <Separator />
            <p className="text-sm font-medium text-muted-foreground">Equipment</p>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Panel Model</Label>
                <Input value={editProjectData.panel_name || ''} onChange={e => setEditProjectData(p => ({ ...p, panel_name: e.target.value }))} />
              </div>
              <div className="space-y-2">
                <Label>Panel Count</Label>
                <Input type="number" value={editProjectData.panel_count ?? ''} onChange={e => setEditProjectData(p => ({ ...p, panel_count: e.target.value }))} />
              </div>
              <div className="space-y-2">
                <Label>Inverter Model</Label>
                <Input value={editProjectData.inverter_name || ''} onChange={e => setEditProjectData(p => ({ ...p, inverter_name: e.target.value }))} />
              </div>
              <div className="space-y-2">
                <Label>Inverter Count</Label>
                <Input type="number" value={editProjectData.inverter_count ?? ''} onChange={e => setEditProjectData(p => ({ ...p, inverter_count: e.target.value }))} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>System Size (kW)</Label>
                <Input type="number" step="0.01" value={editProjectData.system_size ?? ''} onChange={e => setEditProjectData(p => ({ ...p, system_size: e.target.value }))} />
              </div>
              <div className="space-y-2">
                <Label>Contract Value</Label>
                <Input type="number" step="0.01" value={editProjectData.contract_value ?? ''} onChange={e => setEditProjectData(p => ({ ...p, contract_value: e.target.value }))} />
              </div>
            </div>

            <Separator />
            <p className="text-sm font-medium text-muted-foreground">Pricing</p>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Sold PPW (Gross)</Label>
                <Input type="number" step="0.01" value={editProjectData.gross_ppw ?? ''} onChange={e => setEditProjectData(p => ({ ...p, gross_ppw: e.target.value }))} />
              </div>
              <div className="space-y-2">
                <Label>Net PPW</Label>
                <Input type="number" step="0.01" value={editProjectData.net_ppw ?? ''} onChange={e => setEditProjectData(p => ({ ...p, net_ppw: e.target.value }))} />
              </div>
            </div>

            <Separator />
            <p className="text-sm font-medium text-muted-foreground">Financing</p>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Finance Type</Label>
                <Select value={editProjectData.finance_type || ''} onValueChange={v => setEditProjectData(p => ({ ...p, finance_type: v }))}>
                  <SelectTrigger><SelectValue placeholder="Select..." /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="lightreach">Lightreach</SelectItem>
                    <SelectItem value="enfin">EnFin</SelectItem>
                    <SelectItem value="cash">Cash</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Lender</Label>
                <Input value={editProjectData.lender || ''} onChange={e => setEditProjectData(p => ({ ...p, lender: e.target.value }))} />
              </div>
              <div className="space-y-2">
                <Label>Term (Years)</Label>
                <Input type="number" value={editProjectData.term ?? ''} onChange={e => setEditProjectData(p => ({ ...p, term: e.target.value }))} />
              </div>
              <div className="space-y-2">
                <Label>Rate (%)</Label>
                <Input type="number" step="0.01" value={editProjectData.tpo_rate ?? ''} onChange={e => setEditProjectData(p => ({ ...p, tpo_rate: e.target.value }))} />
              </div>
              <div className="space-y-2">
                <Label>Escalator (%)</Label>
                <Input type="number" step="0.01" value={editProjectData.tpo_escalator ?? ''} onChange={e => setEditProjectData(p => ({ ...p, tpo_escalator: e.target.value }))} />
              </div>
              <div className="space-y-2">
                <Label>Monthly Payment</Label>
                <Input type="number" step="0.01" value={editProjectData.monthly_payment_initial ?? ''} onChange={e => setEditProjectData(p => ({ ...p, monthly_payment_initial: e.target.value }))} />
              </div>
            </div>

            <Separator />
            <p className="text-sm font-medium text-muted-foreground">Adders</p>
            <div className="space-y-2">
              {(Array.isArray(editProjectData.adders) ? editProjectData.adders : []).map((adder: any, idx: number) => (
                <div key={idx} className="flex items-center gap-2">
                  <Input
                    placeholder="Adder name"
                    value={adder.name || ''}
                    onChange={e => {
                      const updated = [...(editProjectData.adders || [])];
                      updated[idx] = { ...updated[idx], name: e.target.value };
                      setEditProjectData(p => ({ ...p, adders: updated }));
                    }}
                    className="flex-1"
                  />
                  <Input
                    placeholder="Price"
                    type="number"
                    step="0.01"
                    value={adder.amount ?? ''}
                    onChange={e => {
                      const updated = [...(editProjectData.adders || [])];
                      updated[idx] = { ...updated[idx], amount: e.target.value };
                      setEditProjectData(p => ({ ...p, adders: updated }));
                    }}
                    className="w-28"
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-destructive"
                    onClick={() => {
                      const updated = (editProjectData.adders || []).filter((_: any, i: number) => i !== idx);
                      setEditProjectData(p => ({ ...p, adders: updated }));
                    }}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              ))}
              <div className="flex items-center gap-2">
                <Input
                  placeholder="New adder name"
                  value={editProjectData.newAdderName || ''}
                  onChange={e => setEditProjectData(p => ({ ...p, newAdderName: e.target.value }))}
                  onKeyDown={e => {
                    if (e.key === 'Enter' && editProjectData.newAdderName?.trim()) {
                      e.preventDefault();
                      setEditProjectData(p => ({
                        ...p,
                        adders: [...(p.adders || []), { name: p.newAdderName.trim(), amount: p.newAdderAmount || '' }],
                        newAdderName: '',
                        newAdderAmount: '',
                      }));
                    }
                  }}
                  className="flex-1"
                />
                <Input
                  placeholder="Price"
                  type="number"
                  step="0.01"
                  value={editProjectData.newAdderAmount || ''}
                  onChange={e => setEditProjectData(p => ({ ...p, newAdderAmount: e.target.value }))}
                  className="w-28"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="h-8 w-8"
                  disabled={!editProjectData.newAdderName?.trim()}
                  onClick={() => {
                    if (editProjectData.newAdderName?.trim()) {
                      setEditProjectData(p => ({
                        ...p,
                        adders: [...(p.adders || []), { name: p.newAdderName.trim(), amount: p.newAdderAmount || '' }],
                        newAdderName: '',
                        newAdderAmount: '',
                      }));
                    }
                  }}
                >
                  <Plus className="w-4 h-4" />
                </Button>
              </div>
              <div className="text-sm text-muted-foreground pt-1">
                Adders Total: <span className="font-semibold text-foreground">
                  ${((Array.isArray(editProjectData.adders) ? editProjectData.adders : [])
                    .reduce((sum: number, a: any) => sum + (a.amount !== '' ? Number(a.amount) || 0 : 0), 0)).toLocaleString()}
                </span>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Rep Name</Label>
                <Input value={editProjectData.sales_rep_name || ''} onChange={e => setEditProjectData(p => ({ ...p, sales_rep_name: e.target.value }))} />
              </div>
              <div className="space-y-2">
                <Label>Rep Email</Label>
                <Input value={editProjectData.sales_rep_email || ''} onChange={e => setEditProjectData(p => ({ ...p, sales_rep_email: e.target.value }))} />
              </div>
              <div className="space-y-2">
                <Label>Rep Phone</Label>
                <Input value={editProjectData.sales_rep_phone || ''} onChange={e => setEditProjectData(p => ({ ...p, sales_rep_phone: e.target.value }))} />
              </div>
              <div className="space-y-2">
                <Label>Sales Company</Label>
                <Input value={editProjectData.sales_company || ''} onChange={e => setEditProjectData(p => ({ ...p, sales_company: e.target.value }))} />
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <Button variant="outline" onClick={() => setEditProjectOpen(false)}>Cancel</Button>
              <Button className="gradient-valoa text-primary-foreground" onClick={handleSaveProject} disabled={savingProject}>
                {savingProject && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
                Save
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Upload Plans Dialog */}
      <Dialog open={uploadPlansDialogOpen} onOpenChange={setUploadPlansDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {selectedProject?.design_document_url ? "Manage Plans" : "Upload Plans"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {selectedProject?.design_document_url && (
              <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
                <div className="flex items-center gap-2">
                  <FileText className="w-5 h-5 text-primary" />
                  <span className="text-sm">Current plans uploaded</span>
                </div>
                <div className="flex gap-2">
                  <a
                    href={selectedProject.design_document_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm text-primary hover:underline"
                  >
                    View
                  </a>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-destructive h-auto p-1"
                    onClick={handleRemovePlans}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="plan-file">
                {selectedProject?.design_document_url ? "Replace with new file" : "Select PDF file"}
              </Label>
              <Input
                id="plan-file"
                type="file"
                accept=".pdf"
                onChange={(e) => setSelectedPlanFile(e.target.files?.[0] || null)}
              />
            </div>
            <Button
              className="w-full gradient-valoa text-primary-foreground"
              onClick={handleUploadPlans}
              disabled={uploadingPlan || !selectedPlanFile}
            >
              {uploadingPlan ? (
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
              ) : (
                <Upload className="w-4 h-4 mr-2" />
              )}
              {uploadingPlan ? "Uploading..." : "Upload Plans"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      {/* Proposal Detail Dialog */}
      <ProposalDetailDialog
        open={!!viewingProposal}
        onOpenChange={(open) => !open && setViewingProposal(null)}
        proposal={viewingProposal ? {
          ...viewingProposal,
          customerName: customer ? `${customer.first_name} ${customer.last_name}` : undefined,
          address: selectedProject?.address || undefined,
          city: selectedProject?.city || undefined,
          state: selectedProject?.state || undefined,
          system_size: selectedProject?.system_size,
          panel_count: selectedProject?.panel_count,
          panel_name: selectedProject?.panel_name,
          subcontractorName: viewingProposal.subcontractors?.company_name,
        } : null}
      />

      {/* Enlarged image dialog */}
      <Dialog open={!!enlargedImage} onOpenChange={() => setEnlargedImage(null)}>
        <DialogContent className="max-w-3xl p-2">
          {enlargedImage && (
            <img src={enlargedImage} alt="Enlarged attachment" className="w-full h-auto rounded-md" />
          )}
        </DialogContent>
      </Dialog>
    </MainLayout>
  );
}
