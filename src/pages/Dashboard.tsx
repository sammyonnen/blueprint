import { useEffect, useState } from "react";
import { MainLayout } from "@/components/layout/MainLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { 
  TrendingUp, 
  Wrench, 
  FileText, 
  DollarSign, 
  Headphones, 
  Users,
  AlertTriangle,
  Clock,
  CheckCircle2,
  Calendar,
  Loader2
} from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { differenceInDays } from "date-fns";

const departmentTiles = [
  { 
    title: "Sales", 
    path: "/sales", 
    icon: TrendingUp, 
    color: "valoa-gold",
    description: "Pipeline, leads, appointments" 
  },
  { 
    title: "Installs", 
    path: "/installs", 
    icon: Wrench, 
    color: "valoa-teal",
    description: "Project tracking, scheduling" 
  },
  { 
    title: "Permitting", 
    path: "/permitting", 
    icon: FileText, 
    color: "valoa-mint",
    description: "AHJ database, permits" 
  },
  { 
    title: "Funding", 
    path: "/funding", 
    icon: DollarSign, 
    color: "valoa-gold",
    description: "Milestones by finance type" 
  },
  { 
    title: "CX", 
    path: "/cx", 
    icon: Headphones, 
    color: "valoa-orange",
    description: "Call logs, service cases" 
  },
  { 
    title: "Subcontractors", 
    path: "/subcontractors", 
    icon: Users, 
    color: "valoa-teal",
    description: "Crews, assignments" 
  },
];

interface ProjectWithCustomer {
  id: string;
  customer_id: string;
  install_status: string | null;
  days_in_status: number | null;
  last_status_change: string | null;
  scheduled_install_date: string | null;
  customer: {
    id: string;
    first_name: string;
    last_name: string;
    city: string | null;
  };
}

export default function Dashboard() {
  const [loading, setLoading] = useState(true);
  const [projects, setProjects] = useState<ProjectWithCustomer[]>([]);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('projects')
        .select(`
          id,
          customer_id,
          install_status,
          days_in_status,
          last_status_change,
          scheduled_install_date,
          customer:customers(id, first_name, last_name, city)
        `)
        .order('last_status_change', { ascending: false });

      if (error) throw error;
      setProjects((data as unknown as ProjectWithCustomer[]) || []);
    } catch (error) {
      console.error('Error fetching projects:', error);
    } finally {
      setLoading(false);
    }
  };

  const calculateDays = (project: ProjectWithCustomer): number => {
    if (project.days_in_status !== null) return project.days_in_status;
    if (!project.last_status_change) return 0;
    return differenceInDays(new Date(), new Date(project.last_status_change));
  };

  // Status counts
  const inProgress = projects.filter(p => 
    p.install_status !== 'COMPLETE' && p.install_status !== 'PENDING WELCOME CALL'
  ).length;
  
  const agingProjects = projects.filter(p => calculateDays(p) >= 7);
  
  const completedThisMonth = projects.filter(p => p.install_status === 'COMPLETE').length;

  if (loading) {
    return (
      <MainLayout title="Dashboard">
        <div className="flex items-center justify-center h-64">
          <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout title="Dashboard">
      {/* Welcome Header */}
      <div className="mb-8">
        <h1 className="text-2xl lg:text-3xl font-bold text-foreground">
          Welcome to <span className="text-gradient-valoa">Blueprint</span>
        </h1>
        <p className="text-muted-foreground mt-1">
          Your central hub for Valoa operations
        </p>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-valoa-teal/20">
                <Wrench className="w-5 h-5 text-valoa-teal" />
              </div>
              <div>
                <p className="text-2xl font-bold">{projects.length}</p>
                <p className="text-xs text-muted-foreground">Active Projects</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-valoa-gold/20">
                <Clock className="w-5 h-5 text-valoa-gold" />
              </div>
              <div>
                <p className="text-2xl font-bold">{inProgress}</p>
                <p className="text-xs text-muted-foreground">In Progress</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-valoa-orange/20">
                <AlertTriangle className="w-5 h-5 text-valoa-orange" />
              </div>
              <div>
                <p className="text-2xl font-bold">{agingProjects.length}</p>
                <p className="text-xs text-muted-foreground">Aging Items</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-green-500/20">
                <CheckCircle2 className="w-5 h-5 text-green-500" />
              </div>
              <div>
                <p className="text-2xl font-bold">{completedThisMonth}</p>
                <p className="text-xs text-muted-foreground">Completed</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Department Tiles */}
      <h2 className="text-lg font-semibold mb-4">Departments</h2>
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
        {departmentTiles.map((dept) => (
          <Link key={dept.path} to={dept.path}>
            <Card className="hover:border-valoa-teal/50 transition-all cursor-pointer h-full">
              <CardContent className="p-4 lg:p-6">
                <div className={cn(
                  "w-10 h-10 rounded-lg flex items-center justify-center mb-3",
                  `bg-${dept.color}/20`
                )}>
                  <dept.icon className={cn("w-5 h-5", `text-${dept.color}`)} />
                </div>
                <h3 className="font-semibold text-foreground">{dept.title}</h3>
                <p className="text-sm text-muted-foreground mt-1">{dept.description}</p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      {/* Aging Projects Alert */}
      {agingProjects.length > 0 && (
        <Card className="border-valoa-orange/30 bg-valoa-orange/5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-valoa-orange">
              <AlertTriangle className="w-5 h-5" />
              Attention Required
            </CardTitle>
            <CardDescription>
              {agingProjects.length} projects have been in their current status longer than expected
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {agingProjects.slice(0, 5).map((project) => (
                <Link 
                  key={project.id} 
                  to={`/customers/${project.customer.id}`}
                  className="flex items-center justify-between p-3 rounded-lg bg-background hover:bg-muted transition-colors"
                >
                  <div>
                    <p className="font-medium">
                      {project.customer.first_name} {project.customer.last_name}
                    </p>
                    <p className="text-sm text-muted-foreground">{project.install_status}</p>
                  </div>
                  <Badge variant="destructive">{calculateDays(project)} days</Badge>
                </Link>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Quick Actions */}
      <div className="mt-8 grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="w-5 h-5 text-valoa-teal" />
              Upcoming This Week
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {projects
                .filter(p => p.scheduled_install_date)
                .slice(0, 4)
                .map((project) => (
                  <div key={project.id} className="flex items-center justify-between p-2 rounded bg-muted/50">
                    <div>
                      <p className="font-medium text-sm">
                        {project.customer.first_name} {project.customer.last_name}
                      </p>
                      <p className="text-xs text-muted-foreground">{project.customer.city || 'N/A'}</p>
                    </div>
                    <Badge variant="outline">{project.install_status}</Badge>
                  </div>
                ))}
              {projects.filter(p => p.scheduled_install_date).length === 0 && (
                <p className="text-muted-foreground text-sm">No scheduled events</p>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Headphones className="w-5 h-5 text-valoa-mint" />
              Follow-ups Due
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {projects
                .filter(p => p.install_status === 'PENDING WELCOME CALL')
                .slice(0, 4)
                .map((project) => (
                  <div key={project.id} className="flex items-center justify-between p-2 rounded bg-muted/50">
                    <div>
                      <p className="font-medium text-sm">
                        {project.customer.first_name} {project.customer.last_name}
                      </p>
                      <p className="text-xs text-muted-foreground">Welcome call pending</p>
                    </div>
                    <Badge variant="secondary">{calculateDays(project)}d</Badge>
                  </div>
                ))}
              {projects.filter(p => p.install_status === 'PENDING WELCOME CALL').length === 0 && (
                <p className="text-muted-foreground text-sm">No pending follow-ups</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </MainLayout>
  );
}
