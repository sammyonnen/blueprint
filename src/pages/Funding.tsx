import { useState, useEffect, useMemo } from "react";
import { MainLayout } from "@/components/layout/MainLayout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { 
  TrendingUp, 
  Clock,
  CheckCircle2,
  Edit,
  AlertTriangle,
  ClipboardList,
  Search
} from "lucide-react";
import { TaskDetailDialog } from "@/components/shared/TaskDetailDialog";
import { useAuth } from "@/hooks/useAuth";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { isActiveProject, ACTIVE_PROJECT_CUTOFF_DATE } from "@/lib/projectFilters";
import { differenceInDays } from "date-fns";
import { CollapsibleSection } from "@/components/shared/CollapsibleSection";
import { normalizeFundingMilestone } from "@/lib/fundingWorkflow";

// Funding milestone definitions
const LIGHTREACH_MILESTONES = [
  'Intake', 'Ready for NTP Submission', 'Submitted for NTP', 'Pending Install', 
  'Submit Install Package (M2)', 'Install Package Submitted', 
  'Pending PTO', 'Submit Activation Package (M3)', 'Activation Package Submitted', 'Complete'
];

const ENFIN_MILESTONES = [
  'Submit Contract', 'Ready for M1', 'M1 Submitted', 'Ready for M2', 
  'M2 Submitted', 'Ready for M3', 'M3 Submitted', 'M3 Complete'
];

// Cash: 60% at sale, 30% ready for install, 10% at PTO
const CASH_MILESTONES = [
  '60% Due (Sale)', 'Pending Install', '30% Due (Ready for Install)', 'Pending PTO', '10% Due (PTO)', 'Complete'
];

// Aging thresholds per milestone (days)
const AGING_THRESHOLDS: Record<string, number> = {
  'Intake': 3,
  'Ready for NTP Submission': 5,
  'Submitted for NTP': 7,
  'Pending Install': 14,
  'Submit Install Package (M2)': 5,
  'Install Package Submitted': 7,
  'Pending PTO': 21,
  'Submit Activation Package (M3)': 5,
  'Activation Package Submitted': 14,
  // EnFin
  'Submit Contract': 3,
  'Ready for M1': 5,
  'M1 Submitted': 7,
  'Ready for M2': 5,
  'M2 Submitted': 7,
  'Ready for M3': 5,
  'M3 Submitted': 7,
  // Cash
  '60% Due (Sale)': 7,
  '30% Due (Ready for Install)': 7,
  '10% Due (PTO)': 14,
};

interface ProjectWithCustomer {
  id: string;
  funding_milestone: string;
  finance_type: string;
  system_size: number | null;
  customer_id: string;
  install_status: string | null;
  sold_date: string | null;
  last_status_change: string | null;
  address: string | null;
  customer: {
    id: string;
    first_name: string;
    last_name: string;
    city: string | null;
    address: string;
  };
}

function getDaysInMilestone(lastStatusChange: string | null): number {
  if (!lastStatusChange) return 0;
  return differenceInDays(new Date(), new Date(lastStatusChange));
}

function isAging(milestone: string, daysInMilestone: number): boolean {
  const threshold = AGING_THRESHOLDS[milestone] || 7;
  return daysInMilestone > threshold;
}

export default function Funding() {
  const { toast } = useToast();
  const { user } = useAuth();
  const [projects, setProjects] = useState<ProjectWithCustomer[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusDialogOpen, setStatusDialogOpen] = useState(false);
  const [selectedProject, setSelectedProject] = useState<ProjectWithCustomer | null>(null);
  const [newMilestone, setNewMilestone] = useState("");
  const [personalTasks, setPersonalTasks] = useState<any[]>([]);
  const [deptTasks, setDeptTasks] = useState<any[]>([]);
  const [selectedTask, setSelectedTask] = useState<any | null>(null);

  // Filter projects by search
  const filteredProjects = useMemo(() => {
    if (!search) return projects;
    const s = search.toLowerCase();
    return projects.filter(p => 
      p.customer.first_name.toLowerCase().includes(s) ||
      p.customer.last_name.toLowerCase().includes(s) ||
      (p.address?.toLowerCase().includes(s)) ||
      (p.customer.city?.toLowerCase().includes(s)) ||
      (p.funding_milestone?.toLowerCase().includes(s))
    );
  }, [projects, search]);

  useEffect(() => {
    fetchProjects();
    fetchTasks();
  }, [user]);

  const fetchTasks = async () => {
    if (!user) return;
    const [personalRes, deptRes] = await Promise.all([
      supabase.from('project_tasks').select(`id, title, description, status, created_at, customer:customers(id, first_name, last_name), created_by:profiles!project_tasks_created_by_id_fkey(first_name, last_name)`).eq('assigned_to_id', user.id).eq('status', 'open').order('created_at', { ascending: false }),
      supabase.from('project_tasks').select(`id, title, description, status, assigned_department, created_at, customer:customers(id, first_name, last_name), created_by:profiles!project_tasks_created_by_id_fkey(first_name, last_name)`).eq('assigned_department', 'funding').eq('status', 'open').order('created_at', { ascending: false })
    ]);
    setPersonalTasks(personalRes.data || []);
    setDeptTasks(deptRes.data || []);
  };

  const handleCompleteTask = async (taskId: string) => {
    await supabase.from('project_tasks').update({ status: 'completed', completed_at: new Date().toISOString() }).eq('id', taskId);
    fetchTasks();
    toast({ title: 'Task marked complete' });
  };

  const fetchProjects = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('projects')
        .select(`
          id,
          funding_milestone,
          finance_type,
          system_size,
          customer_id,
          install_status,
          deal_status,
          sold_date,
          last_status_change,
          address,
          data_source,
          project_type,
          customers!inner(id, first_name, last_name, city, address)
        `)
        .eq('deal_status', 'Active')
        .or(`sold_date.gte.${ACTIVE_PROJECT_CUTOFF_DATE},sold_date.is.null`)
        .order('created_at', { ascending: false });

      if (error) throw error;

      const transformedData: ProjectWithCustomer[] = (data || []).map(p => ({
        id: p.id,
        funding_milestone: normalizeFundingMilestone(p.funding_milestone, p.finance_type),
        finance_type: p.finance_type || 'lightreach',
        system_size: p.system_size,
        customer_id: p.customer_id,
        install_status: p.install_status,
        sold_date: p.sold_date,
        last_status_change: p.last_status_change,
        address: p.address,
        customer: {
          id: (p.customers as any).id,
          first_name: (p.customers as any).first_name,
          last_name: (p.customers as any).last_name,
          city: (p.customers as any).city,
          address: (p.customers as any).address
        }
      })).filter(isActiveProject)
        .filter(p => (p.install_status || '').toLowerCase() !== 'service')
        .filter(p => !['partner', 'subcontract'].includes(((p as any).project_type || '').toLowerCase()));

      setProjects(transformedData);
    } catch (error) {
      console.error('Error fetching projects:', error);
      toast({ title: "Error loading projects", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const lightreachProjects = filteredProjects.filter(p => p.finance_type === 'lightreach');
  const enfinProjects = filteredProjects.filter(p => p.finance_type === 'enfin');
  const cashProjects = filteredProjects.filter(p => p.finance_type === 'cash');

  // Get aging projects (projects that have been in their milestone too long)
  const agingProjects = filteredProjects.filter(p => {
    const days = getDaysInMilestone(p.last_status_change);
    return isAging(p.funding_milestone, days);
  });

  const openStatusDialog = (project: ProjectWithCustomer) => {
    setSelectedProject(project);
    setNewMilestone(project.funding_milestone);
    setStatusDialogOpen(true);
  };

  const getMilestonesForProject = (project: ProjectWithCustomer) => {
    if (project.finance_type === 'enfin') return ENFIN_MILESTONES;
    if (project.finance_type === 'cash') return CASH_MILESTONES;
    return LIGHTREACH_MILESTONES;
  };

  const handleUpdateMilestone = async () => {
    if (!selectedProject || !newMilestone) return;

    // Optimistic update: immediately reflect the change in local state
    const previousProjects = projects;
    setProjects(prev => prev.map(p => 
      p.id === selectedProject.id 
        ? { ...p, funding_milestone: newMilestone, last_status_change: new Date().toISOString() } 
        : p
    ));
    setStatusDialogOpen(false);

    try {
      const { error } = await supabase
        .from('projects')
        .update({ 
          funding_milestone: newMilestone,
          last_status_change: new Date().toISOString()
        })
        .eq('id', selectedProject.id);

      if (error) throw error;

      toast({ title: "Funding milestone updated" });
      // Refetch to ensure consistency with DB
      await fetchProjects();
    } catch (error) {
      console.error('Error updating milestone:', error);
      // Rollback on error
      setProjects(previousProjects);
      toast({ title: "Error updating milestone", variant: "destructive" });
    }
  };

  // Collapsible table section
  const MilestoneTableSection = ({ 
    milestone, 
    projectList
  }: { 
    milestone: string;
    projectList: ProjectWithCustomer[];
  }) => {
    const milestoneProjects = projectList.filter(p => p.funding_milestone === milestone);
    if (milestoneProjects.length === 0) return null;
    
    return (
      <CollapsibleSection title={milestone} count={milestoneProjects.length}>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Address</TableHead>
                <TableHead>Finance Type</TableHead>
                <TableHead>Install Milestone</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {milestoneProjects.map(project => {
                const daysInMilestone = getDaysInMilestone(project.last_status_change);
                const projectIsAging = isAging(project.funding_milestone, daysInMilestone);
                
                return (
                  <TableRow key={project.id} className={projectIsAging ? 'bg-valoa-orange/5' : ''}>
                    <TableCell>
                      <Link to={`/customers/${project.customer.id}`} className="hover:text-valoa-teal transition-colors">
                        <span className="font-medium">
                          {project.customer.first_name} {project.customer.last_name}
                        </span>
                        {projectIsAging && (
                          <Badge variant="outline" className="ml-2 bg-valoa-orange/20 text-valoa-orange border-valoa-orange/30 text-xs">
                            {daysInMilestone}d
                          </Badge>
                        )}
                      </Link>
                    </TableCell>
                    <TableCell>
                      {project.address || project.customer.address || '-'}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="capitalize">
                        {project.finance_type}
                      </Badge>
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
      <MainLayout title="Funding">
        <div className="flex items-center justify-center h-64">
          <div className="animate-pulse text-muted-foreground">Loading...</div>
        </div>
      </MainLayout>
    );
  }

  const pendingDesignApproval = filteredProjects.filter(p => ['Pending Install'].includes(p.funding_milestone));
  const readyToSubmitFunding = filteredProjects.filter(p => ['Ready for NTP Submission','Submit Install Package (M2)','Submit Activation Package (M3)','Ready for M1','Ready for M2','Ready for M3'].includes(p.funding_milestone));
  const pendingPTO = filteredProjects.filter(p => ['Pending PTO'].includes(p.funding_milestone));

  const renderFundingList = (list: ProjectWithCustomer[]) => list.length === 0 ? <p className="text-xs text-muted-foreground">None</p> : list.map(p => (
    <Link key={p.id} to={`/customers/${p.customer.id}`} className="block text-xs hover:text-primary transition-colors py-0.5 truncate">
      {p.customer.first_name} {p.customer.last_name}
      <span className="text-muted-foreground ml-1">{p.address || p.customer.address || ''}</span>
    </Link>
  ));

  return (
    <MainLayout title="Funding">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold">Funding</h1>
            <p className="text-muted-foreground">Track funding milestones by finance type</p>
          </div>
          <div className="relative w-full md:w-80">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
            <Input
              placeholder="Search customers, addresses..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10"
            />
          </div>
        </div>

        {/* Priority Cards - 3 across with project lists */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className={agingProjects.length > 0 ? "border-destructive/40 bg-destructive/5" : ""}>
            <CardHeader className="pb-2 pt-3 px-4"><CardTitle className="text-sm font-semibold flex items-center justify-between"><span className="text-destructive">Needs Attention</span><Badge variant="destructive">{agingProjects.length}</Badge></CardTitle></CardHeader>
            <CardContent className="px-4 pb-3"><div className="max-h-40 overflow-y-auto space-y-0.5">{renderFundingList(agingProjects)}</div></CardContent>
          </Card>
          <Card className={readyToSubmitFunding.length > 0 ? "border-valoa-teal/40 bg-valoa-teal/5" : ""}>
            <CardHeader className="pb-2 pt-3 px-4"><CardTitle className="text-sm font-semibold flex items-center justify-between"><span className="text-valoa-teal">Ready to Submit</span><Badge variant="secondary">{readyToSubmitFunding.length}</Badge></CardTitle></CardHeader>
            <CardContent className="px-4 pb-3"><div className="max-h-40 overflow-y-auto space-y-0.5">{renderFundingList(readyToSubmitFunding)}</div></CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2 pt-3 px-4"><CardTitle className="text-sm font-semibold flex items-center justify-between"><span>Pending Install</span><Badge variant="secondary">{pendingDesignApproval.length}</Badge></CardTitle></CardHeader>
            <CardContent className="px-4 pb-3"><div className="max-h-40 overflow-y-auto space-y-0.5">{renderFundingList(pendingDesignApproval)}</div></CardContent>
          </Card>
          <Card className={pendingPTO.length > 0 ? "border-valoa-gold/40 bg-valoa-gold/5" : ""}>
            <CardHeader className="pb-2 pt-3 px-4"><CardTitle className="text-sm font-semibold flex items-center justify-between"><span className="text-valoa-gold">Pending PTO</span><Badge variant="outline" className="border-valoa-gold/50 text-valoa-gold">{pendingPTO.length}</Badge></CardTitle></CardHeader>
            <CardContent className="px-4 pb-3"><div className="max-h-40 overflow-y-auto space-y-0.5">{renderFundingList(pendingPTO)}</div></CardContent>
          </Card>
        </div>

        {/* Assigned Tasks Card - always visible */}
        <Card className="border-primary/20 bg-primary/5">
          <CardHeader className="pb-2 pt-3 px-4"><CardTitle className="text-sm font-semibold flex items-center gap-2"><ClipboardList className="w-4 h-4 text-primary" />Assigned Tasks</CardTitle></CardHeader>
          <CardContent className="px-4 pb-3 grid md:grid-cols-2 gap-4">
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Department Tasks (Funding)</p>
              <div className="space-y-1">{deptTasks.length === 0 ? <p className="text-xs text-muted-foreground">No department tasks</p> : deptTasks.map(task => { const cust = task.customer as any; const createdBy = (task as any).created_by; return (<div key={task.id} className="flex items-center justify-between p-2 rounded-md bg-background/60 border gap-2 cursor-pointer hover:bg-muted/60 transition-colors" onClick={() => setSelectedTask(task)}><div className="flex-1 min-w-0"><p className="text-xs font-medium truncate">{task.title}</p>{cust && <p className="text-xs text-muted-foreground">{cust.first_name} {cust.last_name}</p>}{createdBy && (createdBy.first_name || createdBy.last_name) && <p className="text-[10px] text-muted-foreground/70">by {[createdBy.first_name, createdBy.last_name].filter(Boolean).join(' ')}</p>}</div><Button variant="ghost" size="icon" className="h-6 w-6 shrink-0" onClick={(e) => { e.stopPropagation(); handleCompleteTask(task.id); }}><CheckCircle2 className="w-3.5 h-3.5 text-green-500" /></Button></div>); })}</div>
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

        {/* Finance Type Tabs - Table Layout */}
        <Tabs defaultValue="lightreach" className="space-y-4">
          <TabsList className="w-full lg:w-auto">
            <TabsTrigger value="lightreach" className="flex-1 lg:flex-none">
              Lightreach ({lightreachProjects.length})
            </TabsTrigger>
            <TabsTrigger value="enfin" className="flex-1 lg:flex-none">
              EnFin ({enfinProjects.length})
            </TabsTrigger>
            <TabsTrigger value="cash" className="flex-1 lg:flex-none">
              Cash ({cashProjects.length})
            </TabsTrigger>
          </TabsList>

          {/* Lightreach */}
          <TabsContent value="lightreach">
            <Card>
              <CardHeader>
                <CardTitle>Lightreach Funding Pipeline</CardTitle>
                <CardDescription>
                  Track projects through Lightreach funding milestones
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {LIGHTREACH_MILESTONES.map(milestone => (
                  <MilestoneTableSection 
                    key={milestone} 
                    milestone={milestone} 
                    projectList={lightreachProjects}
                  />
                ))}
                {lightreachProjects.length === 0 && (
                  <p className="text-center text-muted-foreground py-8">No Lightreach projects</p>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* EnFin */}
          <TabsContent value="enfin">
            <Card>
              <CardHeader>
                <CardTitle>EnFin Funding Pipeline</CardTitle>
                <CardDescription>
                  Track projects through EnFin funding milestones
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {ENFIN_MILESTONES.map(milestone => (
                  <MilestoneTableSection 
                    key={milestone} 
                    milestone={milestone} 
                    projectList={enfinProjects}
                  />
                ))}
                {enfinProjects.length === 0 && (
                  <p className="text-center text-muted-foreground py-8">No EnFin projects</p>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Cash */}
          <TabsContent value="cash">
            <Card>
              <CardHeader>
                <CardTitle>Cash Funding Pipeline</CardTitle>
                <CardDescription>
                  Track projects through cash payment milestones (60/30/10%)
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {CASH_MILESTONES.map(milestone => (
                  <MilestoneTableSection 
                    key={milestone} 
                    milestone={milestone} 
                    projectList={cashProjects}
                  />
                ))}
                {cashProjects.length === 0 && (
                  <p className="text-center text-muted-foreground py-8">No Cash projects</p>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {/* Status Update Dialog */}
      <Dialog open={statusDialogOpen} onOpenChange={setStatusDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Update Funding Milestone</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {selectedProject && (
              <p className="text-muted-foreground">
                {selectedProject.customer.first_name} {selectedProject.customer.last_name} - {selectedProject.finance_type}
              </p>
            )}
            <div className="space-y-2">
              <Label>New Milestone</Label>
              <Select value={newMilestone} onValueChange={setNewMilestone}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {selectedProject && getMilestonesForProject(selectedProject).map(milestone => (
                    <SelectItem key={milestone} value={milestone}>
                      {milestone}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex justify-end gap-3 pt-4">
              <Button variant="outline" onClick={() => setStatusDialogOpen(false)}>
                Cancel
              </Button>
              <Button className="gradient-valoa text-primary-foreground" onClick={handleUpdateMilestone}>
                Update Milestone
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </MainLayout>
  );
}
