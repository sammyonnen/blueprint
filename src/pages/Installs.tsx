import { useState, useEffect } from "react";
import { MainLayout } from "@/components/layout/MainLayout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CheckCircle2, ClipboardList, Search, Calendar, Loader2, Plus, AlertTriangle } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { TaskDetailDialog } from "@/components/shared/TaskDetailDialog";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ProjectProgress } from "@/components/projects/ProjectProgress";
import { AddInstallDialog } from "@/components/installs/AddInstallDialog";
import { ScheduleEventDialog } from "@/components/installs/ScheduleEventDialog";
import { CollapsibleSection } from "@/components/shared/CollapsibleSection";
import { format, differenceInDays } from "date-fns";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { ACTIVE_PROJECT_CUTOFF_DATE } from "@/lib/projectFilters";
import type { Json } from "@/integrations/supabase/types";

const EVENT_TYPES = [
  "Site Survey",
  "Install",
  "Inspection",
  "Service",
  "Correction"
];

// Install status milestones - should match src/types/index.ts InstallMilestone
const INSTALL_STATUS_SEQUENCE = [
  'PENDING CONTRACT APPROVAL',
  'PENDING WELCOME CALL',
  'READY FOR SITE SURVEY',
  'SITE SURVEY SCHEDULED',
  'REVIEW SITE SURVEY',
  'READY FOR DESIGN',
  'SUBMITTED TO DESIGN',
  'PENDING PERMIT',
  'ASSIGN & SCHEDULE INSTALL',
  'ORDER MATERIALS',
  'INSTALL SCHEDULED',
  'INSTALL IN PROGRESS',
  'READY FOR INSPECTION',
  'AHJ INSPECTION SCHEDULED',
  'AHJ INSPECTION FAILED',
  'AHJ RE-INSP. SCHEDULED',
  'PENDING UTILITY SUBMISSION',
  'UTILITY INSP. REQUESTED',
  'UTILITY INSPECTION FAILED',
  'UTILITY INSP. RE-REQUESTED',
  'PENDING PTO',
  'PENDING FUNDING (M3)',
  'COMPLETE'
];

interface Customer {
  id: string;
  first_name: string;
  last_name: string;
  address: string;
  city: string | null;
  state: string | null;
  zip: string | null;
  phone: string | null;
  email: string | null;
}

interface Project {
  id: string;
  customer_id: string;
  install_status: string | null;
  deal_status: string | null;
  type: string | null;
  project_type: string | null;
  scheduled_install_date: string | null;
  scheduled_survey_date: string | null;
  last_status_change: string | null;
  days_in_status: number | null;
  assigned_subcontractor_id: string | null;
  sold_date: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  zip: string | null;
  customer?: Customer;
}

interface Subcontractor {
  id: string;
  company_name: string;
  is_active: boolean | null;
  adder_rates: Json | null;
  email: string | null;
  primary_email: string | null;
}

export default function Installs() {
  const { user } = useAuth();
  const [search, setSearch] = useState("");
  const [dealStatusFilter, setDealStatusFilter] = useState<string>("Active");
  const [scheduleDialogOpen, setScheduleDialogOpen] = useState(false);
  const [addInstallOpen, setAddInstallOpen] = useState(false);
  const [assignTaskOpen, setAssignTaskOpen] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskDesc, setNewTaskDesc] = useState("");
  const [newTaskDueDate, setNewTaskDueDate] = useState("");
  const [newTaskCustomerId, setNewTaskCustomerId] = useState("");
  const [savingTask, setSavingTask] = useState(false);
  const [loading, setLoading] = useState(true);
  
  // Data
  const [projects, setProjects] = useState<Project[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [subcontractors, setSubcontractors] = useState<Subcontractor[]>([]);
  const [personalTasks, setPersonalTasks] = useState<any[]>([]);
  const [deptTasks, setDeptTasks] = useState<any[]>([]);
  const [selectedTask, setSelectedTask] = useState<any | null>(null);

  useEffect(() => {
    fetchData();
    fetchTasks();
  }, [user, dealStatusFilter]);

  const fetchTasks = async () => {
    if (!user) return;
    const [personalRes, deptRes] = await Promise.all([
      supabase
        .from('project_tasks')
        .select(`id, title, description, status, department, created_at, due_date, customer:customers(id, first_name, last_name)`)
        .eq('assigned_to_id', user.id)
        .eq('status', 'open')
        .order('due_date', { ascending: true, nullsFirst: false })
        .order('created_at', { ascending: false }),
      supabase
        .from('project_tasks')
        .select(`id, title, description, status, department, assigned_department, created_at, due_date, customer:customers(id, first_name, last_name)`)
        .eq('assigned_department', 'field_ops')
        .eq('status', 'open')
        .order('due_date', { ascending: true, nullsFirst: false })
        .order('created_at', { ascending: false })
    ]);
    setPersonalTasks(personalRes.data || []);
    setDeptTasks(deptRes.data || []);
  };

  const handleCreateTask = async () => {
    if (!newTaskTitle.trim() || !user) return;
    setSavingTask(true);
    const { error } = await supabase.from('project_tasks').insert({
      title: newTaskTitle.trim(),
      description: newTaskDesc.trim() || null,
      due_date: newTaskDueDate || null,
      customer_id: newTaskCustomerId || null,
      assigned_department: 'field_ops',
      department: 'field_ops',
      created_by_id: user.id,
      status: 'open',
    });
    setSavingTask(false);
    if (error) {
      toast.error('Failed to create task');
    } else {
      toast.success('Task created');
      setAssignTaskOpen(false);
      setNewTaskTitle(""); setNewTaskDesc(""); setNewTaskDueDate(""); setNewTaskCustomerId("");
      fetchTasks();
    }
  };

  const handleCompleteTask = async (taskId: string) => {
    await supabase.from('project_tasks').update({ 
      status: 'completed', 
      completed_at: new Date().toISOString() 
    }).eq('id', taskId);
    fetchTasks();
    toast.success('Task marked complete');
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      // Fetch projects with customer data - filter by deal_status AND sold after Jan 1 2025
      let query = supabase
        .from('projects')
        .select(`
          id,
          customer_id,
          install_status,
          deal_status,
          type,
          project_type,
          scheduled_install_date,
          scheduled_survey_date,
          last_status_change,
          days_in_status,
          assigned_subcontractor_id,
          sold_date,
          address,
          city,
          state,
          zip,
          data_source,
          customer:customers(id, first_name, last_name, phone)
        `)
        .or(`sold_date.gte.${ACTIVE_PROJECT_CUTOFF_DATE},sold_date.is.null`)
        .order('last_status_change', { ascending: false });

      if (dealStatusFilter !== 'All') {
        query = query.eq('deal_status', dealStatusFilter);
      }

      const { data: projectsData, error: projectsError } = await query;

      if (projectsError) throw projectsError;
      
      // Exclude "Service" projects — those belong on Service Cases page only
      const nonServiceProjects = ((projectsData as unknown as Project[]) || []).filter(
        p => (p.install_status || '').toLowerCase() !== 'service'
      );
      setProjects(nonServiceProjects);

      // Fetch all customers for schedule dialog
      const { data: customersData, error: customersError } = await supabase
        .from('customers')
        .select('id, first_name, last_name, address, city, state, zip, phone, email')
        .order('last_name');

      if (customersError) throw customersError;
      setCustomers(customersData || []);

      // Fetch subcontractors with adder_rates
      const { data: subsData, error: subsError } = await supabase
        .from('subcontractors')
        .select('id, company_name, is_active, adder_rates, email, primary_email')
        .eq('is_active', true);

      if (subsError) throw subsError;
      setSubcontractors(subsData || []);
    } catch (error: any) {
      toast.error('Error loading data: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const calculateDaysInStatus = (lastChange: string | null, daysStored: number | null): number => {
    if (daysStored !== null) return daysStored;
    if (!lastChange) return 0;
    return differenceInDays(new Date(), new Date(lastChange));
  };

  // Filter projects by search
  const filterProjects = (projectList: Project[]) => {
    if (!search) return projectList;
    const searchLower = search.toLowerCase();
    return projectList.filter(p => {
      const customer = p.customer;
      if (!customer) return false;
      return (
        customer.first_name.toLowerCase().includes(searchLower) ||
        customer.last_name.toLowerCase().includes(searchLower) ||
        (p.address?.toLowerCase().includes(searchLower)) ||
        (p.city?.toLowerCase().includes(searchLower)) ||
        (p.install_status?.toLowerCase().includes(searchLower))
      );
    });
  };

  // Group by project_type - Valoa vs Partner
  const projectType = (p: Project) => (p as any).project_type?.toLowerCase() || p.type?.toLowerCase() || '';
  const valoaProjects = projects.filter(p => projectType(p) === 'valoa' || projectType(p) === '' || (!p.type && !(p as any).project_type));
  const partnerProjects = projects.filter(p => projectType(p) === 'partner' || projectType(p) === 'subcontract');

  // Projects sitting in status for 7+ days — always use date diff for accuracy
  const agingProjects = projects.filter(p => {
    const days = p.last_status_change
      ? differenceInDays(new Date(), new Date(p.last_status_change))
      : (p.days_in_status || 0);
    return days > 7;
  });

  

  // Status-based table section
  const StatusTableSection = ({ 
    status, 
    projectList 
  }: { 
    status: string;
    projectList: Project[];
  }) => {
    const statusProjects = filterProjects(projectList).filter(p => p.install_status === status);
    if (statusProjects.length === 0) return null;
    
    return (
      <CollapsibleSection title={status} count={statusProjects.length}>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Customer</TableHead>
                <TableHead className="hidden md:table-cell">Address</TableHead>
                <TableHead className="hidden lg:table-cell">Type</TableHead>
                <TableHead className="hidden md:table-cell">Scheduled</TableHead>
                <TableHead className="text-right">Days</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {statusProjects.map((project) => {
                const customer = project.customer;
                if (!customer) return null;
                const days = calculateDaysInStatus(project.last_status_change, project.days_in_status);
                return (
                  <TableRow key={project.id}>
                    <TableCell>
                      <Link to={`/customers/${customer.id}`} className="block hover:text-valoa-teal transition-colors">
                        <div className="font-medium">
                          {customer.first_name} {customer.last_name}
                        </div>
                        <div className="text-xs text-muted-foreground md:hidden">
                          {project.city || ''}{project.city && project.state ? ', ' : ''}{project.state || ''}
                        </div>
                      </Link>
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      <div>{project.address || '-'}</div>
                      <div className="text-xs text-muted-foreground">
                        {project.city || ''}{project.city && project.state ? ', ' : ''}{project.state || ''} {project.zip || ''}
                      </div>
                    </TableCell>
                    <TableCell className="hidden lg:table-cell">
                      <Badge variant="outline" className="capitalize">
                        {project.type || 'valoa'}
                      </Badge>
                    </TableCell>
                    <TableCell className="hidden md:table-cell">
                      {project.scheduled_install_date 
                        ? format(new Date(project.scheduled_install_date), 'MMM d, yyyy')
                        : project.scheduled_survey_date
                        ? format(new Date(project.scheduled_survey_date), 'MMM d, yyyy')
                        : '-'}
                    </TableCell>
                    <TableCell className="text-right">
                      <Badge 
                        variant={days > 7 ? "destructive" : "secondary"}
                      >
                        {days}
                      </Badge>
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

  // Get unique statuses that exist in the project list — show ALL statuses from data
  const getExistingStatuses = (projectList: Project[]) => {
    const filteredProjects = filterProjects(projectList);
    const existingStatuses = new Set(filteredProjects.map(p => p.install_status || 'PENDING WELCOME CALL'));
    // Show statuses from the known sequence first, then any extras alphabetically
    const knownOrder = INSTALL_STATUS_SEQUENCE.filter(status => existingStatuses.has(status));
    const extras = Array.from(existingStatuses).filter(s => !INSTALL_STATUS_SEQUENCE.includes(s)).sort();
    return [...knownOrder, ...extras];
  };

  if (loading) {
    return (
      <MainLayout>
        <div className="flex items-center justify-center h-screen">
          <Loader2 className="w-8 h-8 animate-spin text-valoa-teal" />
        </div>
      </MainLayout>
    );
  }

  // Priority card data — use last_status_change date diff for accuracy
  const overdueProjects = agingProjects;
  const readyToSchedule = projects.filter(p => ['READY FOR SITE SURVEY', 'ASSIGN & SCHEDULE INSTALL', 'READY_FOR_SITE_SURVEY', 'ASSIGN_SCHEDULE_INSTALL'].includes(p.install_status || ''));
  const designApproval = projects.filter(p => ['PENDING CUSTOMER APPROVAL', 'DESIGN_PENDING_CUSTOMER_APPROVAL'].includes(p.install_status || ''));
  const pendingPermit = projects.filter(p => ['PENDING PERMIT', 'PENDING_PERMIT'].includes(p.install_status || ''));
  const inProgress = projects.filter(p => ['INSTALL IN PROGRESS', 'INSTALL_IN_PROGRESS'].includes(p.install_status || ''));
  const failedInspections = projects.filter(p => ['AHJ INSPECTION FAILED', 'UTILITY INSPECTION FAILED', 'AHJ_INSPECTION_FAILED', 'UTILITY_INSPECTION_FAILED'].includes(p.install_status || ''));

  return (
    <MainLayout>
      <div className="p-4 md:p-8 space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold">Installs</h1>
            <p className="text-muted-foreground">
              Manage installations across all project types
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
            <Select value={dealStatusFilter} onValueChange={setDealStatusFilter}>
              <SelectTrigger className="w-[140px]">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Active">Active</SelectItem>
                <SelectItem value="Voided">Voided</SelectItem>
                <SelectItem value="All">All</SelectItem>
              </SelectContent>
            </Select>
            <Button variant="outline" onClick={() => setScheduleDialogOpen(true)}>
              <Calendar className="w-4 h-4 mr-2" />
              Schedule Event
            </Button>
            
            <ScheduleEventDialog 
              open={scheduleDialogOpen} 
              onOpenChange={setScheduleDialogOpen} 
              onSuccess={fetchData}
              customers={customers}
              subcontractors={subcontractors}
            />

            <AddInstallDialog open={addInstallOpen} onOpenChange={setAddInstallOpen} onSuccess={fetchData} customers={customers} />
            <Button className="gradient-valoa text-primary-foreground" onClick={() => setAddInstallOpen(true)}>
              <Plus className="w-4 h-4 mr-2" />
              Add Install
            </Button>
          </div>
        </div>

        {/* Priority Cards - 3 across with scrollable project lists */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Overdue */}
          <Card className={overdueProjects.length > 0 ? "border-destructive/40 bg-destructive/5" : ""}>
            <CardHeader className="pb-2 pt-3 px-4">
              <CardTitle className="text-sm font-semibold flex items-center justify-between">
                <span className="text-destructive">Overdue (7d+)</span>
                <Badge variant="destructive">{overdueProjects.length}</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-3">
              <div className="space-y-1 max-h-40 overflow-y-auto">
                {overdueProjects.length === 0 ? <p className="text-xs text-muted-foreground">None</p> : overdueProjects.map(p => (
                  <Link key={p.id} to={`/customers/${p.customer?.id || p.customer_id}`} className="block text-xs hover:text-primary transition-colors py-0.5 truncate">
                    {p.customer ? `${p.customer.first_name} ${p.customer.last_name}` : '—'}
                    <span className="text-muted-foreground ml-1">{p.address || ''}</span>
                  </Link>
                ))}
              </div>
            </CardContent>
          </Card>
          {/* In Progress */}
          <Card className={inProgress.length > 0 ? "border-valoa-teal/40 bg-valoa-teal/5" : ""}>
            <CardHeader className="pb-2 pt-3 px-4">
              <CardTitle className="text-sm font-semibold flex items-center justify-between">
                <span>In Progress</span>
                <Badge variant="secondary">{inProgress.length}</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-3">
              <div className="space-y-1 max-h-40 overflow-y-auto">
                {inProgress.length === 0 ? <p className="text-xs text-muted-foreground">None</p> : inProgress.map(p => (
                  <Link key={p.id} to={`/customers/${p.customer?.id || p.customer_id}`} className="block text-xs hover:text-primary transition-colors py-0.5 truncate">
                    {p.customer ? `${p.customer.first_name} ${p.customer.last_name}` : '—'}
                    <span className="text-muted-foreground ml-1">{p.address || ''}</span>
                  </Link>
                ))}
              </div>
            </CardContent>
          </Card>
          {/* Ready to Schedule */}
          <Card className={readyToSchedule.length > 0 ? "border-valoa-gold/40 bg-valoa-gold/5" : ""}>
            <CardHeader className="pb-2 pt-3 px-4">
              <CardTitle className="text-sm font-semibold flex items-center justify-between">
                <span className="text-valoa-gold">Ready to Schedule</span>
                <Badge variant="outline" className="border-valoa-gold/50 text-valoa-gold">{readyToSchedule.length}</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-3">
              <div className="space-y-1 max-h-40 overflow-y-auto">
                {readyToSchedule.length === 0 ? <p className="text-xs text-muted-foreground">None</p> : readyToSchedule.map(p => (
                  <Link key={p.id} to={`/customers/${p.customer?.id || p.customer_id}`} className="block text-xs hover:text-primary transition-colors py-0.5 truncate">
                    {p.customer ? `${p.customer.first_name} ${p.customer.last_name}` : '—'}
                    <span className="text-muted-foreground ml-1">{p.address || ''}</span>
                  </Link>
                ))}
              </div>
            </CardContent>
          </Card>
          {/* Pending Design Approval */}
          <Card>
            <CardHeader className="pb-2 pt-3 px-4">
              <CardTitle className="text-sm font-semibold flex items-center justify-between">
                <span>Pending Design Approval</span>
                <Badge variant="secondary">{designApproval.length}</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-3">
              <div className="space-y-1 max-h-40 overflow-y-auto">
                {designApproval.length === 0 ? <p className="text-xs text-muted-foreground">None</p> : designApproval.map(p => (
                  <Link key={p.id} to={`/customers/${p.customer?.id || p.customer_id}`} className="block text-xs hover:text-primary transition-colors py-0.5 truncate">
                    {p.customer ? `${p.customer.first_name} ${p.customer.last_name}` : '—'}
                    <span className="text-muted-foreground ml-1">{p.address || ''}</span>
                  </Link>
                ))}
              </div>
            </CardContent>
          </Card>
          {/* Pending Permit */}
          <Card>
            <CardHeader className="pb-2 pt-3 px-4">
              <CardTitle className="text-sm font-semibold flex items-center justify-between">
                <span>Pending Permit</span>
                <Badge variant="secondary">{pendingPermit.length}</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-3">
              <div className="space-y-1 max-h-40 overflow-y-auto">
                {pendingPermit.length === 0 ? <p className="text-xs text-muted-foreground">None</p> : pendingPermit.map(p => (
                  <Link key={p.id} to={`/customers/${p.customer?.id || p.customer_id}`} className="block text-xs hover:text-primary transition-colors py-0.5 truncate">
                    {p.customer ? `${p.customer.first_name} ${p.customer.last_name}` : '—'}
                    <span className="text-muted-foreground ml-1">{p.address || ''}</span>
                  </Link>
                ))}
              </div>
            </CardContent>
          </Card>
          {/* Failed Inspections */}
          <Card className={failedInspections.length > 0 ? "border-valoa-orange/40 bg-valoa-orange/5" : ""}>
            <CardHeader className="pb-2 pt-3 px-4">
              <CardTitle className="text-sm font-semibold flex items-center justify-between">
                <span className="text-valoa-orange">Failed Inspections</span>
                <Badge variant="outline" className="border-valoa-orange/50 text-valoa-orange">{failedInspections.length}</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-3">
              <div className="space-y-1 max-h-40 overflow-y-auto">
                {failedInspections.length === 0 ? <p className="text-xs text-muted-foreground">None</p> : failedInspections.map(p => (
                  <Link key={p.id} to={`/customers/${p.customer?.id || p.customer_id}`} className="block text-xs hover:text-primary transition-colors py-0.5 truncate">
                    {p.customer ? `${p.customer.first_name} ${p.customer.last_name}` : '—'}
                    <span className="text-muted-foreground ml-1">{p.address || ''}</span>
                  </Link>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Assigned Tasks Card - always visible */}
        <Card className="border-primary/20 bg-primary/5">
          <CardHeader className="pb-2 pt-3 px-4">
            <CardTitle className="text-sm font-semibold flex items-center justify-between">
              <span className="flex items-center gap-2">
                <ClipboardList className="w-4 h-4 text-primary" />
                Assigned Tasks
              </span>
              <Button size="sm" variant="outline" onClick={() => setAssignTaskOpen(true)}>
                <Plus className="w-3 h-3 mr-1" /> Assign Task
              </Button>
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-3 grid md:grid-cols-2 gap-4">
            {/* Department Tasks */}
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Department Tasks (Field Ops)</p>
              <div className="space-y-1">
                {deptTasks.length === 0 ? <p className="text-xs text-muted-foreground">No department tasks</p> : deptTasks.map(task => {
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
            {/* Personal Tasks */}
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

        {/* Assign Task Dialog */}
        <Dialog open={assignTaskOpen} onOpenChange={(v) => { if (!v) { setNewTaskTitle(""); setNewTaskDesc(""); setNewTaskDueDate(""); setNewTaskCustomerId(""); } setAssignTaskOpen(v); }}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Assign Task</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Task Name</Label>
                <Input value={newTaskTitle} onChange={e => setNewTaskTitle(e.target.value)} placeholder="Task name..." />
              </div>
              <div className="space-y-2">
                <Label>Description</Label>
                <Textarea value={newTaskDesc} onChange={e => setNewTaskDesc(e.target.value)} placeholder="Description..." rows={3} />
              </div>
              <div className="space-y-2">
                <Label>Due Date</Label>
                <Input type="date" value={newTaskDueDate} onChange={e => setNewTaskDueDate(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Attach to Customer</Label>
                <Select value={newTaskCustomerId} onValueChange={setNewTaskCustomerId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select customer (optional)..." />
                  </SelectTrigger>
                  <SelectContent>
                    {customers.map(c => (
                      <SelectItem key={c.id} value={c.id}>{c.first_name} {c.last_name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setAssignTaskOpen(false)}>Cancel</Button>
              <Button onClick={handleCreateTask} disabled={savingTask || !newTaskTitle.trim()}>
                {savingTask ? "Creating..." : "Create Task"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Search */}
        <div className="flex items-center gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search by name, address, or status..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="valoa" className="space-y-4">
          <TabsList>
            <TabsTrigger value="valoa">
              Valoa ({filterProjects(valoaProjects).length})
            </TabsTrigger>
            <TabsTrigger value="partner">
              Partner ({filterProjects(partnerProjects).length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="valoa">
            <Card>
              <CardHeader>
                <CardTitle>Valoa Installs</CardTitle>
                <CardDescription>Full lifecycle installations handled by Valoa</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {getExistingStatuses(valoaProjects).map(status => (
                  <StatusTableSection 
                    key={status} 
                    status={status} 
                    projectList={valoaProjects}
                  />
                ))}
                {filterProjects(valoaProjects).length === 0 && (
                  <p className="text-center text-muted-foreground py-8">No projects found</p>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="partner">
            <Card>
              <CardHeader>
                <CardTitle>Partner Installs</CardTitle>
                <CardDescription>Projects handled by subcontractor partners</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {getExistingStatuses(partnerProjects).map(status => (
                  <StatusTableSection 
                    key={status} 
                    status={status} 
                    projectList={partnerProjects}
                  />
                ))}
                {filterProjects(partnerProjects).length === 0 && (
                  <p className="text-center text-muted-foreground py-8">No partner projects found</p>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </MainLayout>
  );
}
