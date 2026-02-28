import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { MainLayout } from "@/components/layout/MainLayout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CheckCircle2, ClipboardList, Search, Building2, Phone, Mail, Clock, Plus, Edit } from "lucide-react";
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
import { UTILITY_STATUS_OPTIONS } from "@/lib/constants";
import { CollapsibleSection } from "@/components/shared/CollapsibleSection";
import { useIsMobile } from "@/hooks/use-mobile";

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

type SortField = 'name' | 'permitting_status' | 'utility_status' | 'updated';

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
}

export default function Permitting() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user } = useAuth();
  const isMobile = useIsMobile();
  const [search, setSearch] = useState("");
  const [ahjSearch, setAhjSearch] = useState("");
  const [selectedAHJ, setSelectedAHJ] = useState<AHJRecord | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [ahjRecords, setAhjRecords] = useState<AHJRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [personalTasks, setPersonalTasks] = useState<any[]>([]);
  const [deptTasks, setDeptTasks] = useState<any[]>([]);
  const [selectedTask, setSelectedTask] = useState<any | null>(null);
  
  // Master-detail state
  const [selectedProjectForDetail, setSelectedProjectForDetail] = useState<Project | null>(null);
  const [sortField, setSortField] = useState<SortField>('name');
  const [sortAsc, setSortAsc] = useState(true);
  
  // Activity feed for selected project
  const [activities, setActivities] = useState<any[]>([]);
  
  // Status update dialog state
  const [statusDialogOpen, setStatusDialogOpen] = useState(false);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [newStatus, setNewStatus] = useState<string>("");
  const [newUtilityStatus, setNewUtilityStatus] = useState<string>("");
  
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
      supabase.from('project_tasks').select(`id, title, status, created_at, customer:customers(id, first_name, last_name)`).eq('assigned_to_id', user.id).eq('status', 'open').order('created_at', { ascending: false }),
      supabase.from('project_tasks').select(`id, title, status, assigned_department, created_at, customer:customers(id, first_name, last_name)`).eq('assigned_department', 'permitting').eq('status', 'open').order('created_at', { ascending: false })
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
      // Fetch projects with customers - filter for active projects sold after Jan 1 2025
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
          ahj_id,
          data_source,
          last_status_change,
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
        utility_status: 'Ready to Submit' // Default utility status
      })).filter(isActiveProject)
        .filter(p => (p.install_status || '').toLowerCase() !== 'service');
      setProjects(transformedProjects);

      // Fetch AHJ records
      const { data: ahjData, error: ahjError } = await supabase
        .from('ahj_records')
        .select('*')
        .order('city');

      if (ahjError) throw ahjError;
      setAhjRecords(ahjData || []);
      
      // Get unique counties for dropdown
      const counties = [...new Set((ahjData || []).map(a => a.county))];
      setExistingCounties(counties);
    } catch (error) {
      console.error('Error fetching data:', error);
      toast({ title: "Error loading data", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  // Filter AHJ records
  const filteredAHJ = ahjRecords.filter(ahj => {
    if (!ahjSearch) return true;
    const searchLower = ahjSearch.toLowerCase();
    return (
      ahj.city.toLowerCase().includes(searchLower) ||
      ahj.county.toLowerCase().includes(searchLower)
    );
  });

  const getComplianceColor = (status: string | null) => {
    switch (status) {
      case 'compliant': return 'bg-green-500/20 text-green-500';
      case 'pending': return 'bg-valoa-gold/20 text-valoa-gold';
      case 'issue': return 'bg-destructive/20 text-destructive';
      default: return 'bg-muted text-muted-foreground';
    }
  };

  const handleUpdateStatus = async () => {
    if (!selectedProject || !newStatus) return;
    
    try {
      const { error } = await supabase
        .from('projects')
        .update({ permitting_status: newStatus })
        .eq('id', selectedProject.id);

      if (error) throw error;

      toast({ title: "Status updated successfully" });
      setStatusDialogOpen(false);
      setSelectedProject(null);
      setNewStatus("");
      setNewUtilityStatus("");
      fetchData();
    } catch (error) {
      console.error('Error updating status:', error);
      toast({ title: "Error updating status", variant: "destructive" });
    }
  };

  const handleCreateAHJ = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!newAhjForm.city.trim() || !newAhjForm.county.trim() || !newAhjForm.state.trim()) {
      toast({ title: "City, County, and State are required", variant: "destructive" });
      return;
    }

    try {
      const { error } = await supabase
        .from('ahj_records')
        .insert({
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
      setNewAhjForm({
        city: '',
        county: '',
        state: 'IL',
        contact_name: '',
        contact_phone: '',
        contact_email: '',
        inspection_requirements: '',
        licensing_rules: '',
        average_permit_days: '',
        notes: ''
      });
      fetchData();
    } catch (error) {
      console.error('Error creating AHJ:', error);
      toast({ title: "Error creating AHJ record", variant: "destructive" });
    }
  };

  const fetchActivities = async (projectId: string) => {
    const { data } = await supabase
      .from('activities')
      .select('*')
      .eq('project_id', projectId)
      .order('created_at', { ascending: false })
      .limit(10);
    setActivities(data || []);
  };

  const handleSelectProjectForDetail = (project: Project) => {
    setSelectedProjectForDetail(project);
    fetchActivities(project.id);
  };

  const openStatusDialog = (project: Project) => {
    setSelectedProject(project);
    setNewStatus(project.permitting_status || '');
    setNewUtilityStatus(project.utility_status || 'Ready to Submit');
    setStatusDialogOpen(true);
  };

  // Sort projects
  const sortedFilteredProjects = (() => {
    let filtered = projects.filter(p => {
      if (!search) return true;
      const name = `${p.customer?.first_name} ${p.customer?.last_name}`.toLowerCase();
      return name.includes(search.toLowerCase()) || (p.address || '').toLowerCase().includes(search.toLowerCase());
    });
    
    filtered.sort((a, b) => {
      let cmp = 0;
      switch (sortField) {
        case 'name':
          cmp = `${a.customer?.first_name} ${a.customer?.last_name}`.localeCompare(`${b.customer?.first_name} ${b.customer?.last_name}`);
          break;
        case 'permitting_status':
          cmp = PERMITTING_STATUS_SEQUENCE.indexOf(a.permitting_status as PermittingStatus) - PERMITTING_STATUS_SEQUENCE.indexOf(b.permitting_status as PermittingStatus);
          break;
        case 'utility_status':
          cmp = (a.utility_company_name || '').localeCompare(b.utility_company_name || '');
          break;
        case 'updated':
          cmp = new Date(b.last_status_change || 0).getTime() - new Date(a.last_status_change || 0).getTime();
          break;
      }
      return sortAsc ? cmp : -cmp;
    });
    return filtered;
  })();

  // Collapsible table section with customer name as first column
  const PermittingTableSection = ({ 
    status, 
    projectList
  }: { 
    status: PermittingStatus;
    projectList: Project[];
  }) => {
    const statusProjects = projectList.filter(p => p.permitting_status === status);
    if (statusProjects.length === 0) return null;
    
    return (
      <CollapsibleSection title={status} count={statusProjects.length}>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Customer Name</TableHead>
                <TableHead>Utility</TableHead>
                <TableHead>Utility Status</TableHead>
                <TableHead>Full Address</TableHead>
                <TableHead>County</TableHead>
                <TableHead>Install Milestone</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {statusProjects.map(project => {
                const fullAddress = [
                  project.address || project.customer?.address,
                  project.city || project.customer?.city,
                  project.state || project.customer?.state
                ].filter(Boolean).join(', ');
                
                return (
                  <TableRow key={project.id}>
                    <TableCell>
                      <button
                        onClick={() => navigate(`/customers/${project.customer_id}`)}
                        className="font-medium hover:text-valoa-teal transition-colors text-left"
                      >
                        {project.customer?.first_name} {project.customer?.last_name}
                      </button>
                    </TableCell>
                    <TableCell>
                      <span className="font-medium">
                        {project.utility_company_name || '-'}
                      </span>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">
                        {project.utility_status || 'Ready to Submit'}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <span className="text-sm">{fullAddress || '-'}</span>
                    </TableCell>
                    <TableCell>
                      {project.ahj?.county || '-'}
                    </TableCell>
                    <TableCell>
                      <span className="text-sm text-muted-foreground">
                        {project.install_status || 'PENDING WELCOME CALL'}
                      </span>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button 
                        variant="ghost" 
                        size="sm"
                        onClick={() => openStatusDialog(project)}
                      >
                        <Edit className="w-4 h-4" />
                      </Button>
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
      <div className="space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-2xl font-bold">Permitting</h1>
          <p className="text-muted-foreground">
            Track permits and manage AHJ relationships
          </p>
        </div>

        {/* Priority Cards - 3 across with project lists */}
        {(() => {
          const overdue = projects.filter(p => (p.days_in_status || 0) > 7);
          const pendingDesign = projects.filter(p => p.permitting_status === 'Pending Design');
          const readyToSubmit = projects.filter(p => ['Submit Permit Application', 'Submit to Utility'].includes(p.permitting_status || ''));
          const pendingInstall = projects.filter(p => p.permitting_status === 'Pending Install');
          const readyForInspection = projects.filter(p => p.permitting_status === 'Verify/Schedule AHJ Inspection');
          const permitRejected = projects.filter(p => p.permitting_status === 'Utility Inspection Failed');
          const renderList = (list: Project[]) => list.length === 0 ? <p className="text-xs text-muted-foreground">None</p> : list.map(p => (
            <button key={p.id} onClick={() => navigate(`/customers/${p.customer_id}`)} className="block w-full text-left text-xs hover:text-primary transition-colors py-0.5 truncate">
              {p.customer?.first_name} {p.customer?.last_name}
              <span className="text-muted-foreground ml-1">{p.address || ''}</span>
            </button>
          ));
          return (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Card className={overdue.length > 0 ? "border-destructive/40 bg-destructive/5" : ""}><CardHeader className="pb-2 pt-3 px-4"><CardTitle className="text-sm font-semibold flex items-center justify-between"><span className="text-destructive">Overdue</span><Badge variant="destructive">{overdue.length}</Badge></CardTitle></CardHeader><CardContent className="px-4 pb-3"><div className="max-h-40 overflow-y-auto space-y-0.5">{renderList(overdue)}</div></CardContent></Card>
              <Card className={pendingDesign.length > 0 ? "border-valoa-gold/40 bg-valoa-gold/5" : ""}><CardHeader className="pb-2 pt-3 px-4"><CardTitle className="text-sm font-semibold flex items-center justify-between"><span>Pending Design</span><Badge variant="secondary">{pendingDesign.length}</Badge></CardTitle></CardHeader><CardContent className="px-4 pb-3"><div className="max-h-40 overflow-y-auto space-y-0.5">{renderList(pendingDesign)}</div></CardContent></Card>
              <Card className={readyToSubmit.length > 0 ? "border-valoa-teal/40 bg-valoa-teal/5" : ""}><CardHeader className="pb-2 pt-3 px-4"><CardTitle className="text-sm font-semibold flex items-center justify-between"><span className="text-valoa-teal">Ready to Submit</span><Badge variant="secondary">{readyToSubmit.length}</Badge></CardTitle></CardHeader><CardContent className="px-4 pb-3"><div className="max-h-40 overflow-y-auto space-y-0.5">{renderList(readyToSubmit)}</div></CardContent></Card>
              <Card><CardHeader className="pb-2 pt-3 px-4"><CardTitle className="text-sm font-semibold flex items-center justify-between"><span>Pending Install</span><Badge variant="secondary">{pendingInstall.length}</Badge></CardTitle></CardHeader><CardContent className="px-4 pb-3"><div className="max-h-40 overflow-y-auto space-y-0.5">{renderList(pendingInstall)}</div></CardContent></Card>
              <Card className={readyForInspection.length > 0 ? "border-primary/40 bg-primary/5" : ""}><CardHeader className="pb-2 pt-3 px-4"><CardTitle className="text-sm font-semibold flex items-center justify-between"><span>Ready for Inspection</span><Badge variant="secondary">{readyForInspection.length}</Badge></CardTitle></CardHeader><CardContent className="px-4 pb-3"><div className="max-h-40 overflow-y-auto space-y-0.5">{renderList(readyForInspection)}</div></CardContent></Card>
              <Card className={permitRejected.length > 0 ? "border-valoa-orange/40 bg-valoa-orange/5" : ""}><CardHeader className="pb-2 pt-3 px-4"><CardTitle className="text-sm font-semibold flex items-center justify-between"><span className="text-valoa-orange">Failed / Rejected</span><Badge variant="outline" className="border-valoa-orange/50 text-valoa-orange">{permitRejected.length}</Badge></CardTitle></CardHeader><CardContent className="px-4 pb-3"><div className="max-h-40 overflow-y-auto space-y-0.5">{renderList(permitRejected)}</div></CardContent></Card>
            </div>
          );
        })()}

        {/* Assigned Tasks Card - always visible */}
        <Card className="border-primary/20 bg-primary/5">
          <CardHeader className="pb-2 pt-3 px-4"><CardTitle className="text-sm font-semibold flex items-center gap-2"><ClipboardList className="w-4 h-4 text-primary" />Assigned Tasks</CardTitle></CardHeader>
          <CardContent className="px-4 pb-3 grid md:grid-cols-2 gap-4">
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Department Tasks (Permitting)</p>
              <div className="space-y-1">{deptTasks.length === 0 ? <p className="text-xs text-muted-foreground">No department tasks</p> : deptTasks.map(task => { const cust = task.customer as any; return (<div key={task.id} className="flex items-center justify-between p-2 rounded-md bg-background/60 border gap-2 cursor-pointer hover:bg-muted/60 transition-colors" onClick={() => setSelectedTask(task)}><div className="flex-1 min-w-0"><p className="text-xs font-medium truncate">{task.title}</p>{cust && <p className="text-xs text-muted-foreground">{cust.first_name} {cust.last_name}</p>}</div><Button variant="ghost" size="icon" className="h-6 w-6 shrink-0" onClick={(e) => { e.stopPropagation(); handleCompleteTask(task.id); }}><CheckCircle2 className="w-3.5 h-3.5 text-green-500" /></Button></div>); })}</div>
            </div>
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">My Personal Tasks</p>
              <div className="space-y-1">{personalTasks.length === 0 ? <p className="text-xs text-muted-foreground">No personal tasks</p> : personalTasks.map(task => { const cust = task.customer as any; return (<div key={task.id} className="flex items-center justify-between p-2 rounded-md bg-background/60 border gap-2 cursor-pointer hover:bg-muted/60 transition-colors" onClick={() => setSelectedTask(task)}><div className="flex-1 min-w-0"><p className="text-xs font-medium truncate">{task.title}</p>{cust && <p className="text-xs text-muted-foreground">{cust.first_name} {cust.last_name}</p>}</div><Button variant="ghost" size="icon" className="h-6 w-6 shrink-0" onClick={(e) => { e.stopPropagation(); handleCompleteTask(task.id); }}><CheckCircle2 className="w-3.5 h-3.5 text-green-500" /></Button></div>); })}</div>
            </div>
          </CardContent>
        </Card>

        <TaskDetailDialog
          task={selectedTask}
          open={!!selectedTask}
          onOpenChange={(open) => { if (!open) setSelectedTask(null); }}
          onComplete={handleCompleteTask}
        />

        <Tabs defaultValue="pipeline" className="space-y-4">
          <TabsList>
            <TabsTrigger value="pipeline">Pipeline by Status</TabsTrigger>
            <TabsTrigger value="ahj">AHJ Database</TabsTrigger>
          </TabsList>

          {/* Pipeline View - Master-Detail Layout */}
          <TabsContent value="pipeline" className="space-y-4">
            <div className="grid lg:grid-cols-5 gap-6">
              {/* Left Card - Customer List with Sort */}
              <Card className="lg:col-span-2">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-lg">Customers ({sortedFilteredProjects.length})</CardTitle>
                  </div>
                  <div className="flex flex-col gap-2 mt-2">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <Input
                        placeholder="Search..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="pl-9 h-8"
                      />
                    </div>
                    <Select value={sortField} onValueChange={(v) => { setSortField(v as SortField); setSortAsc(true); }}>
                      <SelectTrigger className="h-8 text-xs">
                        <SelectValue placeholder="Sort by..." />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="name">Customer Name</SelectItem>
                        <SelectItem value="permitting_status">Permitting Status</SelectItem>
                        <SelectItem value="utility_status">Utility Status</SelectItem>
                        <SelectItem value="updated">Date Last Updated</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </CardHeader>
                <CardContent className="p-0">
                  <ScrollArea className="h-[600px]">
                    <div className="space-y-1 p-3">
                      {sortedFilteredProjects.map(project => (
                        <button
                          key={project.id}
                          onClick={() => handleSelectProjectForDetail(project)}
                          className={`w-full text-left px-3 py-2 rounded-lg transition-colors ${
                            selectedProjectForDetail?.id === project.id
                              ? 'bg-valoa-teal/20 text-valoa-teal'
                              : 'hover:bg-muted'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <div className="min-w-0 flex-1">
                              <p className="font-medium text-sm truncate">{project.customer?.first_name} {project.customer?.last_name}</p>
                              <p className="text-xs text-muted-foreground truncate">{project.permitting_status || 'No Status'}</p>
                            </div>
                            <Badge variant="outline" className="text-[10px] shrink-0 ml-2">
                              {project.utility_company_name || '—'}
                            </Badge>
                          </div>
                        </button>
                      ))}
                      {sortedFilteredProjects.length === 0 && (
                        <p className="text-center text-muted-foreground py-8">No projects found</p>
                      )}
                    </div>
                  </ScrollArea>
                </CardContent>
              </Card>

              {/* Right Card - Customer Preview */}
              <Card className="lg:col-span-3">
                <CardHeader>
                  <CardTitle className="text-lg">
                    {selectedProjectForDetail
                      ? `${selectedProjectForDetail.customer?.first_name} ${selectedProjectForDetail.customer?.last_name}`
                      : 'Select a Customer'}
                  </CardTitle>
                  {selectedProjectForDetail && (
                    <CardDescription>
                      {[selectedProjectForDetail.address || selectedProjectForDetail.customer?.address,
                        selectedProjectForDetail.city || selectedProjectForDetail.customer?.city,
                        selectedProjectForDetail.state || selectedProjectForDetail.customer?.state
                      ].filter(Boolean).join(', ')}
                    </CardDescription>
                  )}
                </CardHeader>
                <CardContent>
                  {selectedProjectForDetail ? (
                    <div className="space-y-6">
                      {/* Status Controls */}
                      <div className="grid sm:grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label className="text-sm font-medium text-muted-foreground">Permitting Status</Label>
                          <Select
                            value={selectedProjectForDetail.permitting_status || ''}
                            onValueChange={async (v) => {
                              await supabase.from('projects').update({ permitting_status: v }).eq('id', selectedProjectForDetail.id);
                              toast({ title: "Permitting status updated" });
                              fetchData();
                              setSelectedProjectForDetail({ ...selectedProjectForDetail, permitting_status: v });
                            }}
                          >
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                              {PERMITTING_STATUS_SEQUENCE.map(s => (
                                <SelectItem key={s} value={s}>{s}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <Label className="text-sm font-medium text-muted-foreground">Utility Status</Label>
                          <Select
                            value={selectedProjectForDetail.utility_company_name || ''}
                            onValueChange={async (v) => {
                              await supabase.from('projects').update({ utility_company_name: v }).eq('id', selectedProjectForDetail.id);
                              toast({ title: "Utility status updated" });
                              fetchData();
                              setSelectedProjectForDetail({ ...selectedProjectForDetail, utility_company_name: v });
                            }}
                          >
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                              {UTILITY_STATUS_OPTIONS.map(s => (
                                <SelectItem key={s} value={s}>{s}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>

                      {/* Info */}
                      <div className="grid sm:grid-cols-2 gap-4">
                        <div className="space-y-1">
                          <p className="text-xs text-muted-foreground">County</p>
                          <p className="text-sm font-medium">{selectedProjectForDetail.ahj?.county || '—'}</p>
                        </div>
                        <div className="space-y-1">
                          <p className="text-xs text-muted-foreground">Install Milestone</p>
                          <p className="text-sm font-medium">{selectedProjectForDetail.install_status || '—'}</p>
                        </div>
                      </div>

                      {/* Activity Feed */}
                      <div className="space-y-2">
                        <h4 className="text-sm font-medium text-muted-foreground">Recent Activity</h4>
                        <div className="space-y-2 max-h-48 overflow-y-auto">
                          {activities.length === 0 ? (
                            <p className="text-xs text-muted-foreground">No activity recorded</p>
                          ) : activities.map(a => (
                            <div key={a.id} className="text-xs p-2 rounded bg-muted/50 border">
                              <p>{a.content}</p>
                              <p className="text-muted-foreground mt-1">{new Date(a.created_at).toLocaleDateString()}</p>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Link to full record */}
                      <Button variant="outline" asChild>
                        <Link to={`/customers/${selectedProjectForDetail.customer_id}`}>
                          View Full Customer Record →
                        </Link>
                      </Button>
                    </div>
                  ) : (
                    <div className="flex items-center justify-center h-64 text-muted-foreground">
                      <div className="text-center">
                        <Building2 className="w-12 h-12 mx-auto mb-3 opacity-50" />
                        <p>Select a customer from the list to view details</p>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* AHJ Database - List on left, details on right */}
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
                        <Input
                          value={newAhjForm.city}
                          onChange={(e) => setNewAhjForm(p => ({ ...p, city: e.target.value }))}
                          placeholder="City name"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>County *</Label>
                        <Input
                          value={newAhjForm.county}
                          onChange={(e) => setNewAhjForm(p => ({ ...p, county: e.target.value }))}
                          placeholder="County name"
                          list="counties-list"
                        />
                        <datalist id="counties-list">
                          {existingCounties.map(c => (
                            <option key={c} value={c} />
                          ))}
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
                        <Input
                          type="number"
                          value={newAhjForm.average_permit_days}
                          onChange={(e) => setNewAhjForm(p => ({ ...p, average_permit_days: e.target.value }))}
                          placeholder="14"
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label>Contact Name</Label>
                      <Input
                        value={newAhjForm.contact_name}
                        onChange={(e) => setNewAhjForm(p => ({ ...p, contact_name: e.target.value }))}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-2">
                        <Label>Contact Phone</Label>
                        <Input
                          value={newAhjForm.contact_phone}
                          onChange={(e) => setNewAhjForm(p => ({ ...p, contact_phone: e.target.value }))}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Contact Email</Label>
                        <Input
                          type="email"
                          value={newAhjForm.contact_email}
                          onChange={(e) => setNewAhjForm(p => ({ ...p, contact_email: e.target.value }))}
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label>Inspection Requirements</Label>
                      <Textarea
                        value={newAhjForm.inspection_requirements}
                        onChange={(e) => setNewAhjForm(p => ({ ...p, inspection_requirements: e.target.value }))}
                        rows={2}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Licensing Rules</Label>
                      <Textarea
                        value={newAhjForm.licensing_rules}
                        onChange={(e) => setNewAhjForm(p => ({ ...p, licensing_rules: e.target.value }))}
                        rows={2}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Notes</Label>
                      <Textarea
                        value={newAhjForm.notes}
                        onChange={(e) => setNewAhjForm(p => ({ ...p, notes: e.target.value }))}
                        rows={2}
                      />
                    </div>
                    <div className="flex justify-end gap-2 pt-4">
                      <Button type="button" variant="outline" onClick={() => setNewAhjDialogOpen(false)}>
                        Cancel
                      </Button>
                      <Button type="submit" className="gradient-valoa text-primary-foreground">
                        Create AHJ Record
                      </Button>
                    </div>
                  </form>
                </DialogContent>
              </Dialog>
            </div>

            {/* AHJ List on Left, Details on Right */}
            <div className="grid lg:grid-cols-3 gap-6">
              {/* City Selection - Dropdown on mobile, list on desktop */}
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
                        {filteredAHJ.map((ahj) => (
                          <button
                            key={ahj.id}
                            onClick={() => setSelectedAHJ(ahj)}
                            className={`w-full text-left px-3 py-2 rounded-lg transition-colors ${
                              selectedAHJ?.id === ahj.id 
                                ? 'bg-valoa-teal/20 text-valoa-teal' 
                                : 'hover:bg-muted'
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <div>
                                <p className="font-medium">{ahj.city}</p>
                                <p className="text-xs text-muted-foreground">{ahj.county} County</p>
                              </div>
                              <Badge className={`text-xs ${getComplianceColor(ahj.compliance_status)}`}>
                                {ahj.compliance_status || 'unknown'}
                              </Badge>
                            </div>
                          </button>
                        ))}
                        {filteredAHJ.length === 0 && (
                          <p className="text-center text-muted-foreground py-8">No AHJ records found</p>
                        )}
                      </div>
                    </ScrollArea>
                  </CardContent>
                </Card>
              )}

              {/* Details Panel */}
              <Card className="lg:col-span-2">
                <CardHeader>
                  <CardTitle className="text-lg">
                    {selectedAHJ ? `${selectedAHJ.city}, ${selectedAHJ.state}` : 'Select a City'}
                  </CardTitle>
                  {selectedAHJ && (
                    <CardDescription>{selectedAHJ.county} County</CardDescription>
                  )}
                </CardHeader>
                <CardContent>
                  {selectedAHJ ? (
                    <div className="space-y-6">
                      {/* Contact Info */}
                      <div className="grid sm:grid-cols-2 gap-4">
                        <div className="space-y-3">
                          <h4 className="font-medium text-sm text-muted-foreground">Contact Information</h4>
                          {selectedAHJ.contact_name && (
                            <div className="flex items-center gap-2 text-sm">
                              <Building2 className="w-4 h-4 text-muted-foreground" />
                              <span>{selectedAHJ.contact_name}</span>
                            </div>
                          )}
                          {selectedAHJ.contact_phone && (
                            <div className="flex items-center gap-2 text-sm">
                              <Phone className="w-4 h-4 text-muted-foreground" />
                              <span>{selectedAHJ.contact_phone}</span>
                            </div>
                          )}
                          {selectedAHJ.contact_email && (
                            <div className="flex items-center gap-2 text-sm">
                              <Mail className="w-4 h-4 text-muted-foreground" />
                              <span>{selectedAHJ.contact_email}</span>
                            </div>
                          )}
                          {!selectedAHJ.contact_name && !selectedAHJ.contact_phone && !selectedAHJ.contact_email && (
                            <p className="text-sm text-muted-foreground">No contact information</p>
                          )}
                        </div>
                        <div className="space-y-3">
                          <h4 className="font-medium text-sm text-muted-foreground">Permit Details</h4>
                          {selectedAHJ.average_permit_days && (
                            <div className="flex items-center gap-2 text-sm">
                              <Clock className="w-4 h-4 text-muted-foreground" />
                              <span>Average {selectedAHJ.average_permit_days} days</span>
                            </div>
                          )}
                          <Badge className={getComplianceColor(selectedAHJ.compliance_status)}>
                            {selectedAHJ.compliance_status || 'unknown'}
                          </Badge>
                        </div>
                      </div>

                      {/* Requirements */}
                      {selectedAHJ.inspection_requirements && (
                        <div className="space-y-2">
                          <h4 className="font-medium text-sm text-muted-foreground">Inspection Requirements</h4>
                          <p className="text-sm bg-muted p-3 rounded-lg">{selectedAHJ.inspection_requirements}</p>
                        </div>
                      )}

                      {selectedAHJ.licensing_rules && (
                        <div className="space-y-2">
                          <h4 className="font-medium text-sm text-muted-foreground">Licensing Rules</h4>
                          <p className="text-sm bg-muted p-3 rounded-lg">{selectedAHJ.licensing_rules}</p>
                        </div>
                      )}

                      {selectedAHJ.notes && (
                        <div className="space-y-2">
                          <h4 className="font-medium text-sm text-muted-foreground">Notes</h4>
                          <p className="text-sm bg-muted p-3 rounded-lg">{selectedAHJ.notes}</p>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="flex items-center justify-center h-64 text-muted-foreground">
                      <div className="text-center">
                        <Building2 className="w-12 h-12 mx-auto mb-3 opacity-50" />
                        <p>Select a city from the list to view details</p>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </div>

      {/* Status Update Dialog */}
      <Dialog open={statusDialogOpen} onOpenChange={setStatusDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Update Status</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {selectedProject && (
              <p className="text-muted-foreground">
                {selectedProject.customer?.first_name} {selectedProject.customer?.last_name} - {selectedProject.address || selectedProject.customer?.address}
              </p>
            )}
            <div className="space-y-2">
              <Label>Permitting Status</Label>
              <Select value={newStatus} onValueChange={setNewStatus}>
                <SelectTrigger>
                  <SelectValue placeholder="Select status..." />
                </SelectTrigger>
                <SelectContent>
                  {PERMITTING_STATUS_SEQUENCE.map(status => (
                    <SelectItem key={status} value={status}>{status}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Utility Status</Label>
              <Select value={newUtilityStatus} onValueChange={setNewUtilityStatus}>
                <SelectTrigger>
                  <SelectValue placeholder="Select utility status..." />
                </SelectTrigger>
                <SelectContent>
                  {UTILITY_STATUS_OPTIONS.map(status => (
                    <SelectItem key={status} value={status}>{status}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex justify-end gap-3 pt-4">
              <Button variant="outline" onClick={() => setStatusDialogOpen(false)}>
                Cancel
              </Button>
              <Button className="gradient-valoa text-primary-foreground" onClick={handleUpdateStatus}>
                Update Status
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </MainLayout>
  );
}
