import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { MainLayout } from "@/components/layout/MainLayout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CheckCircle2, ClipboardList, Search, Building2, Plus, Edit } from "lucide-react";
import { AHJDetailPanel } from "@/components/permitting/AHJDetailPanel";
import { TaskDetailDialog } from "@/components/shared/TaskDetailDialog";
import { useAuth } from "@/hooks/useAuth";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { isActiveProject, ACTIVE_PROJECT_CUTOFF_DATE } from "@/lib/projectFilters";
import { cn } from "@/lib/utils";
import { UTILITY_STATUS_OPTIONS } from "@/lib/constants";
import { CollapsibleSection } from "@/components/shared/CollapsibleSection";
import { useIsMobile } from "@/hooks/use-mobile";
import { differenceInDays } from "date-fns";

type PermittingStatus = 
  | 'Verify Approved System Size'
  | 'AHJ Discovery'
  | 'Pending Design'
  | 'Submit to Utility'
  | 'Submit Permit Application'
  | 'Permit Application Submitted'
  | 'Permit Approved'
  | 'Schedule Shut-Off'
  | 'Pending Install'
  | 'Ready for AHJ Inspection'
  | 'AHJ Inspection Scheduled'
  | 'AHJ Inspection Failed'
  | 'AHJ Re-Insp. Scheduled'
  | 'Request Utility Inspection'
  | 'Utility Inspection Requested'
  | 'Utility Inspection Failed'
  | 'Utility Inspection Re-Requested'
  | 'PTO Granted';

const PERMITTING_STATUS_SEQUENCE: PermittingStatus[] = [
  'Verify Approved System Size',
  'AHJ Discovery',
  'Pending Design',
  'Submit to Utility',
  'Submit Permit Application',
  'Permit Application Submitted',
  'Permit Approved',
  'Schedule Shut-Off',
  'Pending Install',
  'Ready for AHJ Inspection',
  'AHJ Inspection Scheduled',
  'AHJ Inspection Failed',
  'AHJ Re-Insp. Scheduled',
  'Request Utility Inspection',
  'Utility Inspection Requested',
  'Utility Inspection Failed',
  'Utility Inspection Re-Requested',
  'PTO Granted',
];

// Utility status sequence for the utility tab
const UTILITY_STATUS_SEQUENCE = [
  'Ready to Submit',
  'Submitted',
  'Rejected',
  'Approved',
  'Attention',
  'Pending Payment',
  'Scheduling Witness Test',
  'Construction',
];

interface Project {
  id: string;
  customer_id: string;
  permitting_status: string | null;
  install_status: string | null;
  days_in_status: number | null;
  sold_date: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  utility_company_name: string | null;
  utility_status?: string | null;
  last_status_change: string | null;
  customer?: {
    id: string;
    first_name: string;
    last_name: string;
    address: string;
    city: string | null;
    state: string | null;
  };
  ahj?: {
    county: string | null;
  } | null;
}

interface AHJRecord {
  id: string;
  city: string;
  county: string;
  state: string;
  contact_name: string | null;
  contact_phone: string | null;
  contact_email: string | null;
  inspection_requirements: string | null;
  licensing_rules: string | null;
  average_permit_days: number | null;
  compliance_status: string | null;
  notes: string | null;
  ahj_name?: string | null;
  ahj_type?: string | null;
  portal?: string | null;
  contact_department?: string | null;
  contact_extension?: string | null;
  biz_lic_required?: string | null;
  active_biz_lic?: string | null;
  biz_lic_exp_date?: string | null;
  contractor_lic_required?: string | null;
  active_contractor_lic?: string | null;
  contractor_lic_exp_date?: string | null;
  building_permit_required?: string | null;
  electrical_permit_required?: string | null;
  other_permit_requirements?: string | null;
  ibc?: string | null;
  nec?: string | null;
  structural_stamp?: string | null;
  electrical_stamp?: string | null;
  plan_set_requirements?: string | null;
  site_map_placard?: string | null;
  inspection_contact?: string | null;
  inspection_attendees?: string | null;
  rough_inspection?: string | null;
  final_inspection?: string | null;
  timeline?: string | null;
}

export default function Permitting() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user } = useAuth();
  const isMobile = useIsMobile();
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState("permit");
  const [ahjSearch, setAhjSearch] = useState("");
  const [selectedAHJ, setSelectedAHJ] = useState<AHJRecord | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [ahjRecords, setAhjRecords] = useState<AHJRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [personalTasks, setPersonalTasks] = useState<any[]>([]);
  const [deptTasks, setDeptTasks] = useState<any[]>([]);
  const [selectedTask, setSelectedTask] = useState<any | null>(null);
  
  // New AHJ dialog state
  const [newAhjDialogOpen, setNewAhjDialogOpen] = useState(false);
  const [existingCounties, setExistingCounties] = useState<string[]>([]);
  const [newAhjForm, setNewAhjForm] = useState({
    city: '', county: '', state: 'IL', contact_name: '', contact_phone: '',
    contact_email: '', inspection_requirements: '', licensing_rules: '', average_permit_days: '', notes: ''
  });

  useEffect(() => {
    fetchData();
    fetchTasks();
  }, [user]);

  const fetchTasks = async () => {
    if (!user) return;
    const [personalRes, deptRes] = await Promise.all([
      supabase.from('project_tasks').select(`id, title, description, status, created_at, customer:customers(id, first_name, last_name), created_by:profiles!project_tasks_created_by_id_fkey(first_name, last_name)`).eq('assigned_to_id', user.id).eq('status', 'open').order('created_at', { ascending: false }),
      supabase.from('project_tasks').select(`id, title, description, status, assigned_department, created_at, customer:customers(id, first_name, last_name), created_by:profiles!project_tasks_created_by_id_fkey(first_name, last_name)`).eq('assigned_department', 'permitting').eq('status', 'open').order('created_at', { ascending: false })
    ]);
    setPersonalTasks(personalRes.data || []);
    setDeptTasks(deptRes.data || []);
  };

  const handleCompleteTask = async (taskId: string) => {
    await supabase.from('project_tasks').update({ status: 'completed', completed_at: new Date().toISOString() }).eq('id', taskId);
    fetchTasks();
    toast({ title: 'Task marked complete' });
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const { data: projectsData, error: projectsError } = await supabase
        .from('projects')
        .select(`
          id,
          customer_id,
          permitting_status,
          install_status,
          deal_status,
          days_in_status,
          sold_date,
          address,
          city,
          state,
          utility_company_name,
          utility_status,
          ahj_id,
          data_source,
          last_status_change,
          project_type,
          customer:customers(id, first_name, last_name, address, city, state),
          ahj:ahj_records(county)
        `)
        .eq('deal_status', 'Active')
        .or(`sold_date.gte.${ACTIVE_PROJECT_CUTOFF_DATE},sold_date.is.null`);

      if (projectsError) throw projectsError;
      
      const transformedProjects = (projectsData || []).map(p => ({
        ...p,
        customer: Array.isArray(p.customer) ? p.customer[0] : p.customer,
        ahj: Array.isArray(p.ahj) ? p.ahj[0] : p.ahj,
        utility_status: (p as any).utility_status || 'Ready to Submit'
      })).filter(isActiveProject)
        .filter(p => (p.install_status || '').toLowerCase() !== 'service')
        .filter(p => !['partner', 'subcontract'].includes((p.project_type || '').toLowerCase()));
      setProjects(transformedProjects);

      const { data: ahjData, error: ahjError } = await supabase
        .from('ahj_records')
        .select('*')
        .order('city');

      if (ahjError) throw ahjError;
      setAhjRecords(ahjData || []);
      
      const counties = [...new Set((ahjData || []).map(a => a.county))];
      setExistingCounties(counties);
    } catch (error) {
      console.error('Error fetching data:', error);
      toast({ title: "Error loading data", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const filteredAHJ = ahjRecords.filter(ahj => {
    if (!ahjSearch) return true;
    const searchLower = ahjSearch.toLowerCase();
    return ahj.city.toLowerCase().includes(searchLower) || ahj.county.toLowerCase().includes(searchLower);
  });

  const getComplianceColor = (status: string | null) => {
    switch (status) {
      case 'compliant': return 'bg-green-500/20 text-green-500';
      case 'pending': return 'bg-valoa-gold/20 text-valoa-gold';
      case 'issue': return 'bg-destructive/20 text-destructive';
      default: return 'bg-muted text-muted-foreground';
    }
  };

  const handleCreateAHJ = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAhjForm.city.trim() || !newAhjForm.county.trim() || !newAhjForm.state.trim()) {
      toast({ title: "City, County, and State are required", variant: "destructive" });
      return;
    }
    try {
      const { error } = await supabase.from('ahj_records').insert({
        city: newAhjForm.city.trim(),
        county: newAhjForm.county.trim(),
        state: newAhjForm.state.trim(),
        contact_name: newAhjForm.contact_name || null,
        contact_phone: newAhjForm.contact_phone || null,
        contact_email: newAhjForm.contact_email || null,
        inspection_requirements: newAhjForm.inspection_requirements || null,
        licensing_rules: newAhjForm.licensing_rules || null,
        average_permit_days: newAhjForm.average_permit_days ? parseInt(newAhjForm.average_permit_days) : null,
        notes: newAhjForm.notes || null,
        compliance_status: 'pending'
      });
      if (error) throw error;
      toast({ title: "AHJ Record created successfully" });
      setNewAhjDialogOpen(false);
      setNewAhjForm({ city: '', county: '', state: 'IL', contact_name: '', contact_phone: '', contact_email: '', inspection_requirements: '', licensing_rules: '', average_permit_days: '', notes: '' });
      fetchData();
    } catch (error) {
      console.error('Error creating AHJ:', error);
      toast({ title: "Error creating AHJ record", variant: "destructive" });
    }
  };

  // Filter projects by search
  const filterProjects = (projectList: Project[]) => {
    if (!search) return projectList;
    const searchLower = search.toLowerCase();
    return projectList.filter(p => {
      const name = `${p.customer?.first_name} ${p.customer?.last_name}`.toLowerCase();
      return name.includes(searchLower) || (p.address || '').toLowerCase().includes(searchLower);
    });
  };

  const calculateDaysInStatus = (lastChange: string | null, daysStored: number | null): number => {
    if (lastChange) return differenceInDays(new Date(), new Date(lastChange));
    return daysStored || 0;
  };

  // Get existing permitting statuses from data
  const getExistingPermittingStatuses = (projectList: Project[]) => {
    const filtered = filterProjects(projectList);
    const existing = new Set(filtered.map(p => p.permitting_status || 'Verify Approved System Size'));
    const knownOrder = PERMITTING_STATUS_SEQUENCE.filter(s => existing.has(s));
    const extras = Array.from(existing).filter(s => !PERMITTING_STATUS_SEQUENCE.includes(s as PermittingStatus)).sort();
    return [...knownOrder, ...extras];
  };

  // Get existing utility statuses from data
  const getExistingUtilityStatuses = (projectList: Project[]) => {
    const filtered = filterProjects(projectList);
    const existing = new Set(filtered.map(p => p.utility_status || 'Ready to Submit'));
    const knownOrder = UTILITY_STATUS_SEQUENCE.filter(s => existing.has(s));
    const extras = Array.from(existing).filter(s => !UTILITY_STATUS_SEQUENCE.includes(s)).sort();
    return [...knownOrder, ...extras];
  };

  // Priority card data
  const rejectedProjects = projects.filter(p => 
    ['Utility Inspection Failed', 'AHJ Inspection Failed'].includes(p.permitting_status || '') ||
    (p.utility_status || '').toLowerCase() === 'rejected'
  );
  const readyToSubmitProjects = projects.filter(p => 
    ['Submit Permit Application', 'Submit to Utility'].includes(p.permitting_status || '')
  );
  const pendingDesignProjects = projects.filter(p => p.permitting_status === 'Pending Design');
  const pendingInstallProjects = projects.filter(p => p.permitting_status === 'Pending Install');
  const readyForInspectionProjects = projects.filter(p => 
    ['Ready for AHJ Inspection', 'Request Utility Inspection', 'Verify/Schedule AHJ Inspection'].includes(p.permitting_status || '')
  );
  const inspectionFailedProjects = projects.filter(p => 
    ['AHJ Inspection Failed', 'Utility Inspection Failed', 'AHJ Re-Insp. Scheduled', 'Utility Inspection Re-Requested'].includes(p.permitting_status || '')
  );

  const renderPriorityList = (list: Project[]) => list.length === 0 
    ? <p className="text-xs text-muted-foreground">None</p> 
    : list.map(p => (
      <Link key={p.id} to={`/customers/${p.customer?.id || p.customer_id}`} className="block text-xs hover:text-primary transition-colors py-0.5 truncate">
        {p.customer ? `${p.customer.first_name} ${p.customer.last_name}` : '—'}
        <span className="text-muted-foreground ml-1">{p.address || ''}</span>
      </Link>
    ));

  // Collapsible table section for Permit tab (grouped by permitting_status)
  const PermitTableSection = ({ status, projectList }: { status: string; projectList: Project[] }) => {
    const statusProjects = filterProjects(projectList).filter(p => p.permitting_status === status);
    if (statusProjects.length === 0) return null;

    return (
      <CollapsibleSection title={status} count={statusProjects.length}>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Customer</TableHead>
                <TableHead className="hidden md:table-cell">Address</TableHead>
                <TableHead className="hidden md:table-cell">Utility</TableHead>
                <TableHead className="hidden lg:table-cell">County</TableHead>
                <TableHead className="hidden md:table-cell">Install Milestone</TableHead>
                <TableHead className="text-right">Days</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {statusProjects.map(project => {
                const days = calculateDaysInStatus(project.last_status_change, project.days_in_status);
                return (
                  <TableRow key={project.id}>
                    <TableCell>
                      <Link to={`/customers/${project.customer_id}`} className="block hover:text-valoa-teal transition-colors">
                        <div className="font-medium">
                          {project.customer?.first_name} {project.customer?.last_name}
                        </div>
                        <div className="text-xs text-muted-foreground md:hidden">
                          {project.city || ''}{project.city && project.state ? ', ' : ''}{project.state || ''}
                        </div>
                      </Link>
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      <div>{project.address || '-'}</div>
                      <div className="text-xs text-muted-foreground">
                        {project.city || ''}{project.city && project.state ? ', ' : ''}{project.state || ''}
                      </div>
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      <span className="text-sm">{project.utility_company_name || '-'}</span>
                    </TableCell>
                    <TableCell className="hidden lg:table-cell">
                      {project.ahj?.county || '-'}
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      <span className="text-sm text-muted-foreground">{project.install_status || 'PENDING WELCOME CALL'}</span>
                    </TableCell>
                    <TableCell className="text-right">
                      <Badge variant={days > 7 ? "destructive" : "secondary"}>{days}</Badge>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </CollapsibleSection>
    );
  };

  // Collapsible table section for Utility tab (grouped by utility_status)
  const UtilityTableSection = ({ status, projectList }: { status: string; projectList: Project[] }) => {
    const statusProjects = filterProjects(projectList).filter(p => (p.utility_status || 'Ready to Submit') === status);
    if (statusProjects.length === 0) return null;

    return (
      <CollapsibleSection title={status} count={statusProjects.length}>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Customer</TableHead>
                <TableHead className="hidden md:table-cell">Address</TableHead>
                <TableHead className="hidden md:table-cell">Utility Company</TableHead>
                <TableHead className="hidden lg:table-cell">Permitting Status</TableHead>
                <TableHead className="hidden md:table-cell">Install Milestone</TableHead>
                <TableHead className="text-right">Days</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {statusProjects.map(project => {
                const days = calculateDaysInStatus(project.last_status_change, project.days_in_status);
                return (
                  <TableRow key={project.id}>
                    <TableCell>
                      <Link to={`/customers/${project.customer_id}`} className="block hover:text-valoa-teal transition-colors">
                        <div className="font-medium">
                          {project.customer?.first_name} {project.customer?.last_name}
                        </div>
                        <div className="text-xs text-muted-foreground md:hidden">
                          {project.city || ''}{project.city && project.state ? ', ' : ''}{project.state || ''}
                        </div>
                      </Link>
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      <div>{project.address || '-'}</div>
                      <div className="text-xs text-muted-foreground">
                        {project.city || ''}{project.city && project.state ? ', ' : ''}{project.state || ''}
                      </div>
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      <span className="text-sm">{project.utility_company_name || '-'}</span>
                    </TableCell>
                    <TableCell className="hidden lg:table-cell">
                      <Badge variant="outline">{project.permitting_status || '-'}</Badge>
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      <span className="text-sm text-muted-foreground">{project.install_status || 'PENDING WELCOME CALL'}</span>
                    </TableCell>
                    <TableCell className="text-right">
                      <Badge variant={days > 7 ? "destructive" : "secondary"}>{days}</Badge>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </CollapsibleSection>
    );
  };

  if (loading) {
    return (
      <MainLayout title="Permitting">
        <div className="flex items-center justify-center h-64">
          <div className="animate-pulse text-muted-foreground">Loading...</div>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout title="Permitting">
      <div className="p-4 md:p-8 space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-2xl md:text-3xl font-bold">Permitting</h1>
          <p className="text-muted-foreground">Track permits and manage AHJ relationships</p>
        </div>

        {/* Priority Cards - 3 across */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Rejected */}
          <Card className={rejectedProjects.length > 0 ? "border-destructive/40 bg-destructive/5" : ""}>
            <CardHeader className="pb-2 pt-3 px-4">
              <CardTitle className="text-sm font-semibold flex items-center justify-between">
                <span className="text-destructive">Rejected</span>
                <Badge variant="destructive">{rejectedProjects.length}</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-3">
              <div className="space-y-1 max-h-40 overflow-y-auto">{renderPriorityList(rejectedProjects)}</div>
            </CardContent>
          </Card>

          {/* Ready to Submit */}
          <Card className={readyToSubmitProjects.length > 0 ? "border-valoa-teal/40 bg-valoa-teal/5" : ""}>
            <CardHeader className="pb-2 pt-3 px-4">
              <CardTitle className="text-sm font-semibold flex items-center justify-between">
                <span className="text-valoa-teal">Ready to Submit</span>
                <Badge variant="secondary">{readyToSubmitProjects.length}</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-3">
              <div className="space-y-1 max-h-40 overflow-y-auto">{renderPriorityList(readyToSubmitProjects)}</div>
            </CardContent>
          </Card>

          {/* Pending Design */}
          <Card className={pendingDesignProjects.length > 0 ? "border-valoa-gold/40 bg-valoa-gold/5" : ""}>
            <CardHeader className="pb-2 pt-3 px-4">
              <CardTitle className="text-sm font-semibold flex items-center justify-between">
                <span>Pending Design</span>
                <Badge variant="secondary">{pendingDesignProjects.length}</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-3">
              <div className="space-y-1 max-h-40 overflow-y-auto">{renderPriorityList(pendingDesignProjects)}</div>
            </CardContent>
          </Card>

          {/* Pending Install */}
          <Card>
            <CardHeader className="pb-2 pt-3 px-4">
              <CardTitle className="text-sm font-semibold flex items-center justify-between">
                <span>Pending Install</span>
                <Badge variant="secondary">{pendingInstallProjects.length}</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-3">
              <div className="space-y-1 max-h-40 overflow-y-auto">{renderPriorityList(pendingInstallProjects)}</div>
            </CardContent>
          </Card>

          {/* Ready for Inspection */}
          <Card className={readyForInspectionProjects.length > 0 ? "border-primary/40 bg-primary/5" : ""}>
            <CardHeader className="pb-2 pt-3 px-4">
              <CardTitle className="text-sm font-semibold flex items-center justify-between">
                <span>Ready for Inspection</span>
                <Badge variant="secondary">{readyForInspectionProjects.length}</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-3">
              <div className="space-y-1 max-h-40 overflow-y-auto">{renderPriorityList(readyForInspectionProjects)}</div>
            </CardContent>
          </Card>

          {/* Inspection Failed */}
          <Card className={inspectionFailedProjects.length > 0 ? "border-valoa-orange/40 bg-valoa-orange/5" : ""}>
            <CardHeader className="pb-2 pt-3 px-4">
              <CardTitle className="text-sm font-semibold flex items-center justify-between">
                <span className="text-valoa-orange">Inspection Failed</span>
                <Badge variant="outline" className="border-valoa-orange/50 text-valoa-orange">{inspectionFailedProjects.length}</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-3">
              <div className="space-y-1 max-h-40 overflow-y-auto">{renderPriorityList(inspectionFailedProjects)}</div>
            </CardContent>
          </Card>
        </div>

        {/* Assigned Tasks Card */}
        <Card className="border-primary/20 bg-primary/5">
          <CardHeader className="pb-2 pt-3 px-4">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <ClipboardList className="w-4 h-4 text-primary" />
              Assigned Tasks
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-3 grid md:grid-cols-2 gap-4">
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Department Tasks (Permitting)</p>
              <div className="space-y-1">
                {deptTasks.length === 0 ? <p className="text-xs text-muted-foreground">No department tasks</p> : deptTasks.map(task => {
                  const cust = task.customer as any;
                  const createdBy = (task as any).created_by;
                  return (
                    <div key={task.id} className="flex items-center justify-between p-2 rounded-md bg-background/60 border gap-2 cursor-pointer hover:bg-muted/60 transition-colors" onClick={() => setSelectedTask(task)}>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-medium truncate">{task.title}</p>
                        {cust && <p className="text-xs text-muted-foreground">{cust.first_name} {cust.last_name}</p>}
                        {createdBy && (createdBy.first_name || createdBy.last_name) && <p className="text-[10px] text-muted-foreground/70">by {[createdBy.first_name, createdBy.last_name].filter(Boolean).join(' ')}</p>}
                      </div>
                      <Button variant="ghost" size="icon" className="h-6 w-6 shrink-0" onClick={(e) => { e.stopPropagation(); handleCompleteTask(task.id); }} title="Mark complete">
                        <CheckCircle2 className="w-3.5 h-3.5 text-green-500" />
                      </Button>
                    </div>
                  );
                })}
              </div>
            </div>
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">My Personal Tasks</p>
              <div className="space-y-1">
                {personalTasks.length === 0 ? <p className="text-xs text-muted-foreground">No personal tasks</p> : personalTasks.map(task => {
                  const cust = task.customer as any;
                  return (
                    <div key={task.id} className="flex items-center justify-between p-2 rounded-md bg-background/60 border gap-2 cursor-pointer hover:bg-muted/60 transition-colors" onClick={() => setSelectedTask(task)}>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-medium truncate">{task.title}</p>
                        {cust && <p className="text-xs text-muted-foreground">{cust.first_name} {cust.last_name}</p>}
                      </div>
                      <Button variant="ghost" size="icon" className="h-6 w-6 shrink-0" onClick={(e) => { e.stopPropagation(); handleCompleteTask(task.id); }} title="Mark complete">
                        <CheckCircle2 className="w-3.5 h-3.5 text-green-500" />
                      </Button>
                    </div>
                  );
                })}
              </div>
            </div>
          </CardContent>
        </Card>

        <TaskDetailDialog
          task={selectedTask}
          open={!!selectedTask}
          onOpenChange={(open) => { if (!open) setSelectedTask(null); }}
          onComplete={handleCompleteTask}
        />

        {/* Search */}
        <div className="flex items-center gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search by name or address..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
        </div>

        {/* Tabs: Permit, Utility, AHJ */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
          <TabsList>
            <TabsTrigger value="permit">
              Permit ({filterProjects(projects).length})
            </TabsTrigger>
            <TabsTrigger value="utility">
              Utility ({filterProjects(projects).length})
            </TabsTrigger>
            <TabsTrigger value="ahj">
              AHJ Database
            </TabsTrigger>
          </TabsList>

          {/* Permit Tab - grouped by permitting_status */}
          <TabsContent value="permit">
            <Card>
              <CardHeader>
                <CardTitle>Permit Pipeline</CardTitle>
                <CardDescription>Projects grouped by permitting status</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {getExistingPermittingStatuses(projects).map(status => (
                  <PermitTableSection key={status} status={status} projectList={projects} />
                ))}
                {filterProjects(projects).length === 0 && (
                  <p className="text-center text-muted-foreground py-8">No projects found</p>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Utility Tab - grouped by utility_status */}
          <TabsContent value="utility">
            <Card>
              <CardHeader>
                <CardTitle>Utility Pipeline</CardTitle>
                <CardDescription>Projects grouped by utility status</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {getExistingUtilityStatuses(projects).map(status => (
                  <UtilityTableSection key={status} status={status} projectList={projects} />
                ))}
                {filterProjects(projects).length === 0 && (
                  <p className="text-center text-muted-foreground py-8">No projects found</p>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* AHJ Database Tab */}
          <TabsContent value="ahj" className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
              <div className="relative max-w-md flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  placeholder="Search AHJ by city or county..."
                  value={ahjSearch}
                  onChange={(e) => setAhjSearch(e.target.value)}
                  className="pl-9"
                />
              </div>
              <Dialog open={newAhjDialogOpen} onOpenChange={setNewAhjDialogOpen}>
                <DialogTrigger asChild>
                  <Button className="gradient-valoa text-primary-foreground">
                    <Plus className="w-4 h-4 mr-2" />
                    Add AHJ Record
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
                  <DialogHeader>
                    <DialogTitle>Add New AHJ Record</DialogTitle>
                  </DialogHeader>
                  <form onSubmit={handleCreateAHJ} className="space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-2">
                        <Label>City *</Label>
                        <Input value={newAhjForm.city} onChange={(e) => setNewAhjForm(p => ({ ...p, city: e.target.value }))} placeholder="City name" />
                      </div>
                      <div className="space-y-2">
                        <Label>County *</Label>
                        <Input value={newAhjForm.county} onChange={(e) => setNewAhjForm(p => ({ ...p, county: e.target.value }))} placeholder="County name" list="counties-list" />
                        <datalist id="counties-list">
                          {existingCounties.map(c => <option key={c} value={c} />)}
                        </datalist>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-2">
                        <Label>State *</Label>
                        <Select value={newAhjForm.state} onValueChange={(v) => setNewAhjForm(p => ({ ...p, state: v }))}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="IL">Illinois</SelectItem>
                            <SelectItem value="KS">Kansas</SelectItem>
                            <SelectItem value="MO">Missouri</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label>Avg Permit Days</Label>
                        <Input type="number" value={newAhjForm.average_permit_days} onChange={(e) => setNewAhjForm(p => ({ ...p, average_permit_days: e.target.value }))} placeholder="14" />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label>Contact Name</Label>
                      <Input value={newAhjForm.contact_name} onChange={(e) => setNewAhjForm(p => ({ ...p, contact_name: e.target.value }))} />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-2">
                        <Label>Contact Phone</Label>
                        <Input value={newAhjForm.contact_phone} onChange={(e) => setNewAhjForm(p => ({ ...p, contact_phone: e.target.value }))} />
                      </div>
                      <div className="space-y-2">
                        <Label>Contact Email</Label>
                        <Input type="email" value={newAhjForm.contact_email} onChange={(e) => setNewAhjForm(p => ({ ...p, contact_email: e.target.value }))} />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label>Inspection Requirements</Label>
                      <Textarea value={newAhjForm.inspection_requirements} onChange={(e) => setNewAhjForm(p => ({ ...p, inspection_requirements: e.target.value }))} rows={2} />
                    </div>
                    <div className="space-y-2">
                      <Label>Licensing Rules</Label>
                      <Textarea value={newAhjForm.licensing_rules} onChange={(e) => setNewAhjForm(p => ({ ...p, licensing_rules: e.target.value }))} rows={2} />
                    </div>
                    <div className="space-y-2">
                      <Label>Notes</Label>
                      <Textarea value={newAhjForm.notes} onChange={(e) => setNewAhjForm(p => ({ ...p, notes: e.target.value }))} rows={2} />
                    </div>
                    <div className="flex justify-end gap-2 pt-4">
                      <Button type="button" variant="outline" onClick={() => setNewAhjDialogOpen(false)}>Cancel</Button>
                      <Button type="submit" className="gradient-valoa text-primary-foreground">Create AHJ Record</Button>
                    </div>
                  </form>
                </DialogContent>
              </Dialog>
            </div>

            {/* AHJ List on Left, Details on Right */}
            <div className="grid lg:grid-cols-3 gap-6">
              {isMobile ? (
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-lg">Select City</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <Select
                      value={selectedAHJ?.id || ""}
                      onValueChange={(id) => {
                        const ahj = filteredAHJ.find(a => a.id === id);
                        if (ahj) setSelectedAHJ(ahj);
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Choose a city..." />
                      </SelectTrigger>
                      <SelectContent>
                        {filteredAHJ.map((ahj) => (
                          <SelectItem key={ahj.id} value={ahj.id}>
                            {ahj.city} ({ahj.county} County)
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </CardContent>
                </Card>
              ) : (
                <Card className="lg:col-span-1">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-lg">Cities</CardTitle>
                  </CardHeader>
                  <CardContent className="p-0">
                    <ScrollArea className="h-[500px]">
                      <div className="space-y-1 p-3">
                        {filteredAHJ.map((ahj) => {
                          const ahjType = ahj.ahj_type || 'City';
                          return (
                          <button
                            key={ahj.id}
                            onClick={() => setSelectedAHJ(ahj)}
                            className={`w-full text-left px-3 py-2 rounded-lg transition-colors ${
                              selectedAHJ?.id === ahj.id ? 'bg-valoa-teal/20 text-valoa-teal' : 'hover:bg-muted'
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <p className="font-medium">{ahj.city}</p>
                                <Badge variant="outline" className={cn(
                                  "text-[10px] px-1.5 py-0 h-4 font-medium",
                                  ahjType === 'City' && "bg-blue-500/10 text-blue-600 border-blue-300",
                                  ahjType === 'County' && "bg-amber-500/10 text-amber-600 border-amber-300",
                                  ahjType === 'Village' && "bg-emerald-500/10 text-emerald-600 border-emerald-300",
                                )}>
                                  {ahjType}
                                </Badge>
                              </div>
                            </div>
                          </button>
                          );
                        })}
                        {filteredAHJ.length === 0 && (
                          <p className="text-center text-muted-foreground py-8">No AHJ records found</p>
                        )}
                      </div>
                    </ScrollArea>
                  </CardContent>
                </Card>
              )}

              <AHJDetailPanel ahj={selectedAHJ} onUpdated={async () => {
                // Refetch AHJ records without resetting loading state
                const { data: ahjData } = await supabase
                  .from('ahj_records')
                  .select('*')
                  .order('city');
                if (ahjData) {
                  setAhjRecords(ahjData);
                  // Update selectedAHJ with fresh data
                  if (selectedAHJ) {
                    const updated = ahjData.find(a => a.id === selectedAHJ.id);
                    if (updated) setSelectedAHJ(updated);
                  }
                }
              }} />
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </MainLayout>
  );
}
