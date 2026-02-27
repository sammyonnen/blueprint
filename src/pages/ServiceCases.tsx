import { useState, useEffect } from "react";
import { MainLayout } from "@/components/layout/MainLayout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Search, Loader2, Calendar, Plus, CheckCircle2, ClipboardList, AlertTriangle } from "lucide-react";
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
import { CollapsibleSection } from "@/components/shared/CollapsibleSection";
import { ScheduleEventDialog } from "@/components/installs/ScheduleEventDialog";
import { format, differenceInDays } from "date-fns";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { ACTIVE_PROJECT_CUTOFF_DATE } from "@/lib/projectFilters";
import type { Json } from "@/integrations/supabase/types";

// Service-specific status milestones
const SERVICE_STATUS_SEQUENCE = [
  'Request Received',
  'Site Visit Scheduled',
  'Order Materials',
  'Materials Ordered',
  'Service Scheduled',
  'Complete',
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
  project_type: string | null;
  scheduled_install_date: string | null;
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
}

export default function ServiceCases() {
  const { user } = useAuth();
  const [search, setSearch] = useState("");
  const [scheduleDialogOpen, setScheduleDialogOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  
  const [projects, setProjects] = useState<Project[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [subcontractors, setSubcontractors] = useState<Subcontractor[]>([]);
  const [personalTasks, setPersonalTasks] = useState<any[]>([]);
  const [deptTasks, setDeptTasks] = useState<any[]>([]);
  const [selectedTask, setSelectedTask] = useState<any | null>(null);

  useEffect(() => {
    fetchData();
    fetchTasks();
  }, [user]);

  const fetchTasks = async () => {
    if (!user) return;
    const [personalRes, deptRes] = await Promise.all([
      supabase
        .from('project_tasks')
        .select(`id, title, description, status, department, created_at, customer:customers(id, first_name, last_name)`)
        .eq('assigned_to_id', user.id)
        .eq('status', 'open')
        .order('created_at', { ascending: false }),
      supabase
        .from('project_tasks')
        .select(`id, title, description, status, department, assigned_department, created_at, customer:customers(id, first_name, last_name)`)
        .in('assigned_department', ['field_ops', 'customer_service'])
        .eq('status', 'open')
        .order('created_at', { ascending: false })
    ]);
    setPersonalTasks(personalRes.data || []);
    setDeptTasks(deptRes.data || []);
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
      // Fetch projects with install_status = 'Service' (case-insensitive via ilike or exact match)
      const { data: projectsData, error: projectsError } = await supabase
        .from('projects')
        .select(`
          id,
          customer_id,
          install_status,
          deal_status,
          project_type,
          scheduled_install_date,
          last_status_change,
          days_in_status,
          assigned_subcontractor_id,
          sold_date,
          address,
          city,
          state,
          zip,
          data_source,
          customer:customers(id, first_name, last_name, address, city, state, zip, phone, email)
        `)
        .eq('deal_status', 'Active')
        .eq('install_status', 'Service')
        .order('last_status_change', { ascending: false });

      if (projectsError) throw projectsError;
      
      setProjects((projectsData as unknown as Project[]) || []);

      // Fetch all customers for schedule dialog
      const { data: customersData } = await supabase
        .from('customers')
        .select('id, first_name, last_name, address, city, state, zip, phone, email')
        .order('last_name');
      setCustomers(customersData || []);

      // Fetch subcontractors
      const { data: subsData } = await supabase
        .from('subcontractors')
        .select('id, company_name, is_active, adder_rates')
        .eq('is_active', true);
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
        (p.city?.toLowerCase().includes(searchLower))
      );
    });
  };

  // Projects sitting in status for 4+ days
  const agingProjects = projects.filter(p => {
    const days = p.last_status_change
      ? differenceInDays(new Date(), new Date(p.last_status_change))
      : (p.days_in_status || 0);
    return days >= 4;
  });

  // Status-based table section (mirrors Installs page)
  const StatusTableSection = ({ 
    status, 
    projectList 
  }: { 
    status: string;
    projectList: Project[];
  }) => {
    const statusProjects = filterProjects(projectList);
    // For Service Cases, use a separate "service_status" concept
    // Since these are all install_status='Service', we don't filter by install_status here
    // Instead we show all service projects in a single list per the service status workflow
    if (statusProjects.length === 0) return null;
    
    return (
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Customer</TableHead>
              <TableHead className="hidden md:table-cell">Address</TableHead>
              <TableHead className="hidden lg:table-cell">Type</TableHead>
              <TableHead className="hidden md:table-cell">Last Updated</TableHead>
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
                      {project.project_type || 'valoa'}
                    </Badge>
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    {project.last_status_change 
                      ? format(new Date(project.last_status_change), 'MMM d, yyyy')
                      : '-'}
                  </TableCell>
                  <TableCell className="text-right">
                    <Badge 
                      variant={days >= 4 ? "destructive" : "secondary"}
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
    );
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

  return (
    <MainLayout>
      <div className="p-4 md:p-8 space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold">Service Cases</h1>
            <p className="text-muted-foreground">
              Manage service and maintenance projects
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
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
          </div>
        </div>

        {/* Priority Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Idle / Aging */}
          <Card className={agingProjects.length > 0 ? "border-destructive/40 bg-destructive/5" : ""}>
            <CardHeader className="pb-2 pt-3 px-4">
              <CardTitle className="text-sm font-semibold flex items-center justify-between">
                <span className="text-destructive">Idle (4d+)</span>
                <Badge variant="destructive">{agingProjects.length}</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-3">
              <div className="space-y-1 max-h-40 overflow-y-auto">
                {agingProjects.length === 0 ? <p className="text-xs text-muted-foreground">None</p> : agingProjects.map(p => (
                  <Link key={p.id} to={`/customers/${p.customer?.id || p.customer_id}`} className="block text-xs hover:text-primary transition-colors py-0.5 truncate">
                    {p.customer ? `${p.customer.first_name} ${p.customer.last_name}` : '—'}
                    <span className="text-muted-foreground ml-1">{p.address || ''}</span>
                  </Link>
                ))}
              </div>
            </CardContent>
          </Card>
          {/* Total Active */}
          <Card>
            <CardHeader className="pb-2 pt-3 px-4">
              <CardTitle className="text-sm font-semibold flex items-center justify-between">
                <span>Total Service Cases</span>
                <Badge variant="secondary">{projects.length}</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-3">
              <p className="text-xs text-muted-foreground">
                Active projects with install status "Service"
              </p>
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
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Department Tasks</p>
              <div className="space-y-1">
                {deptTasks.length === 0 ? <p className="text-xs text-muted-foreground">No department tasks</p> : deptTasks.map(task => {
                  const cust = task.customer as any;
                  return (
                    <div key={task.id} className="flex items-center justify-between p-2 rounded-md bg-background/60 border gap-2 cursor-pointer hover:bg-muted/60 transition-colors" onClick={() => setSelectedTask(task)}>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-medium truncate">{task.title}</p>
                        {cust && <p className="text-xs text-muted-foreground">{cust.first_name} {cust.last_name}</p>}
                      </div>
                      <Button variant="ghost" size="icon" className="h-6 w-6 shrink-0" onClick={(e) => { e.stopPropagation(); handleCompleteTask(task.id); }}>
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
                      <Button variant="ghost" size="icon" className="h-6 w-6 shrink-0" onClick={(e) => { e.stopPropagation(); handleCompleteTask(task.id); }}>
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

        {/* Service Projects Table */}
        <Card>
          <CardHeader>
            <CardTitle>Service Projects</CardTitle>
            <CardDescription>
              Projects with install status "Service" — {filterProjects(projects).length} total
            </CardDescription>
          </CardHeader>
          <CardContent>
            {filterProjects(projects).length === 0 ? (
              <p className="text-center text-muted-foreground py-8">No service projects found</p>
            ) : (
              <StatusTableSection status="Service" projectList={projects} />
            )}
          </CardContent>
        </Card>
      </div>
    </MainLayout>
  );
}
