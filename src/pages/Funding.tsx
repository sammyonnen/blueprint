import { useState, useEffect } from "react";
import { MainLayout } from "@/components/layout/MainLayout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { 
  TrendingUp, 
  Clock,
  CheckCircle2,
  Edit,
  AlertTriangle
} from "lucide-react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { isActiveProject, ACTIVE_PROJECT_CUTOFF_DATE } from "@/lib/projectFilters";
import { differenceInDays } from "date-fns";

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
  customer: {
    id: string;
    first_name: string;
    last_name: string;
    city: string | null;
    address: string;
  };
}

function getMilestoneProgress(milestone: string, milestones: string[]): number {
  const index = milestones.indexOf(milestone);
  if (index === -1) return 0;
  return Math.round((index / (milestones.length - 1)) * 100);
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
  const [projects, setProjects] = useState<ProjectWithCustomer[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusDialogOpen, setStatusDialogOpen] = useState(false);
  const [selectedProject, setSelectedProject] = useState<ProjectWithCustomer | null>(null);
  const [newMilestone, setNewMilestone] = useState("");

  useEffect(() => {
    fetchProjects();
  }, []);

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
          sold_date,
          last_status_change,
          customers!inner(id, first_name, last_name, city, address)
        `)
        .gte('sold_date', ACTIVE_PROJECT_CUTOFF_DATE)
        .order('created_at', { ascending: false });

      if (error) throw error;

      const transformedData: ProjectWithCustomer[] = (data || []).map(p => ({
        id: p.id,
        funding_milestone: p.funding_milestone || 'Intake',
        finance_type: p.finance_type || 'lightreach',
        system_size: p.system_size,
        customer_id: p.customer_id,
        install_status: p.install_status,
        sold_date: p.sold_date,
        last_status_change: p.last_status_change,
        customer: {
          id: (p.customers as any).id,
          first_name: (p.customers as any).first_name,
          last_name: (p.customers as any).last_name,
          city: (p.customers as any).city,
          address: (p.customers as any).address
        }
      })).filter(isActiveProject);

      setProjects(transformedData);
    } catch (error) {
      console.error('Error fetching projects:', error);
      toast({ title: "Error loading projects", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const lightreachProjects = projects.filter(p => p.finance_type === 'lightreach');
  const enfinProjects = projects.filter(p => p.finance_type === 'enfin');
  const cashProjects = projects.filter(p => p.finance_type === 'cash');

  // Get aging projects (projects that have been in their milestone too long)
  const agingProjects = projects.filter(p => {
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
      setStatusDialogOpen(false);
      fetchProjects();
    } catch (error) {
      console.error('Error updating milestone:', error);
      toast({ title: "Error updating milestone", variant: "destructive" });
    }
  };

  // Vertical stacked card for each project
  const FundingProjectCard = ({ 
    project, 
    milestones 
  }: { 
    project: ProjectWithCustomer;
    milestones: string[];
  }) => {
    const progress = getMilestoneProgress(project.funding_milestone, milestones);
    const daysInMilestone = getDaysInMilestone(project.last_status_change);
    const projectIsAging = isAging(project.funding_milestone, daysInMilestone);
    
    return (
      <Card className={`hover:border-valoa-teal/50 transition-all ${projectIsAging ? 'border-valoa-orange/50 bg-valoa-orange/5' : ''}`}>
        <CardContent className="p-4">
          <div className="flex items-start justify-between mb-3">
            <Link to={`/customers/${project.customer.id}`} className="hover:text-valoa-teal transition-colors flex-1">
              <p className="font-medium">
                {project.customer.first_name} {project.customer.last_name}
              </p>
              <p className="text-sm text-muted-foreground">{project.customer.city}</p>
            </Link>
            <div className="flex items-center gap-2">
              {projectIsAging && (
                <Badge variant="outline" className="bg-valoa-orange/20 text-valoa-orange border-valoa-orange/30 text-xs">
                  <AlertTriangle className="w-3 h-3 mr-1" />
                  {daysInMilestone}d
                </Badge>
              )}
              <Button 
                variant="ghost" 
                size="icon" 
                className="h-8 w-8"
                onClick={() => openStatusDialog(project)}
              >
                <Edit className="w-4 h-4" />
              </Button>
            </div>
          </div>
          
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">Funding Stage</span>
              <span className="font-medium">{project.funding_milestone}</span>
            </div>
            <Progress value={progress} className="h-2" />
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Start</span>
              <span>{progress}%</span>
              <span>Complete</span>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  };

  // Vertical milestone section
  const VerticalMilestoneSection = ({ 
    milestone, 
    projectList, 
    milestones 
  }: { 
    milestone: string;
    projectList: ProjectWithCustomer[];
    milestones: string[];
  }) => {
    const milestoneProjects = projectList.filter(p => p.funding_milestone === milestone);
    if (milestoneProjects.length === 0) return null;
    
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between p-3 rounded-lg bg-muted border border-border">
          <h4 className="font-medium">{milestone}</h4>
          <Badge variant="secondary">{milestoneProjects.length}</Badge>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 pl-4 border-l-2 border-valoa-teal/30">
          {milestoneProjects.map(project => (
            <FundingProjectCard 
              key={project.id} 
              project={project} 
              milestones={milestones}
            />
          ))}
        </div>
      </div>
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

  return (
    <MainLayout title="Funding">
      <div className="space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-2xl font-bold">Funding</h1>
          <p className="text-muted-foreground">
            Track funding milestones by finance type
          </p>
        </div>

        {/* Summary Cards with Aging Highlight */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-valoa-teal/20">
                  <TrendingUp className="w-5 h-5 text-valoa-teal" />
                </div>
                <div>
                  <p className="text-xl lg:text-2xl font-bold">{lightreachProjects.length}</p>
                  <p className="text-xs text-muted-foreground">Lightreach</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-valoa-mint/20">
                  <Clock className="w-5 h-5 text-valoa-mint" />
                </div>
                <div>
                  <p className="text-xl lg:text-2xl font-bold">{enfinProjects.length}</p>
                  <p className="text-xs text-muted-foreground">EnFin</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-valoa-gold/20">
                  <CheckCircle2 className="w-5 h-5 text-valoa-gold" />
                </div>
                <div>
                  <p className="text-xl lg:text-2xl font-bold">{cashProjects.length}</p>
                  <p className="text-xs text-muted-foreground">Cash</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Aging Projects Highlight Card */}
          <Card className={agingProjects.length > 0 ? "border-valoa-orange/50 bg-valoa-orange/5" : ""}>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-valoa-orange/20">
                  <AlertTriangle className="w-5 h-5 text-valoa-orange" />
                </div>
                <div>
                  <p className="text-xl lg:text-2xl font-bold">{agingProjects.length}</p>
                  <p className="text-xs text-muted-foreground">Needs Attention</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Finance Type Tabs - Vertical Stacked Layout */}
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

          {/* Lightreach - Vertical Layout */}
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
                  <VerticalMilestoneSection 
                    key={milestone} 
                    milestone={milestone} 
                    projectList={lightreachProjects}
                    milestones={LIGHTREACH_MILESTONES}
                  />
                ))}
                {lightreachProjects.length === 0 && (
                  <p className="text-center text-muted-foreground py-8">No Lightreach projects</p>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* EnFin - Vertical Layout */}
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
                  <VerticalMilestoneSection 
                    key={milestone} 
                    milestone={milestone} 
                    projectList={enfinProjects}
                    milestones={ENFIN_MILESTONES}
                  />
                ))}
                {enfinProjects.length === 0 && (
                  <p className="text-center text-muted-foreground py-8">No EnFin projects</p>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Cash - Vertical Layout */}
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
                  <VerticalMilestoneSection 
                    key={milestone} 
                    milestone={milestone} 
                    projectList={cashProjects}
                    milestones={CASH_MILESTONES}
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
            <div className="flex justify-end gap-3">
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