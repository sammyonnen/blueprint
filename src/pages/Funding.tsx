import { useState } from "react";
import { MainLayout } from "@/components/layout/MainLayout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { 
  DollarSign, 
  TrendingUp, 
  Clock,
  CheckCircle2
} from "lucide-react";
import { getProjectsWithCustomers, getProjectsByFinanceType } from "@/data/mockData";
import { Link } from "react-router-dom";

// Funding milestone definitions
const LIGHTREACH_MILESTONES = [
  'Intake', 'Ready for NTP', 'Submitted for NTP', 'Pending Install', 
  'Submit Install Package (M2)', 'Install Package Submitted', 
  'Pending PTO', 'Submit Activation Package (M3)', 'Activation Package Submitted', 'Complete'
];

const ENFIN_MILESTONES = [
  'Submit Contract', 'Ready for M1', 'M1 Submitted', 'Ready for M2', 
  'M2 Submitted', 'Ready for M3', 'M3 Submitted', 'M3 Complete'
];

const CASH_MILESTONES = [
  '70% Due', 'Pending Install', '20% Due', 'Pending PTO', '10% Due', 'Complete'
];

function getMilestoneProgress(milestone: string, milestones: string[]): number {
  const index = milestones.indexOf(milestone);
  if (index === -1) return 0;
  return Math.round((index / (milestones.length - 1)) * 100);
}

export default function Funding() {
  const lightreachProjects = getProjectsByFinanceType('lightreach');
  const enfinProjects = getProjectsByFinanceType('enfin');
  const cashProjects = getProjectsByFinanceType('cash');

  const allProjects = getProjectsWithCustomers();
  
  // Calculate totals
  const totalPipeline = allProjects.reduce((sum, p) => sum + p.contractValue, 0);
  const lightreachValue = lightreachProjects.reduce((sum, p) => sum + p.contractValue, 0);
  const enfinValue = enfinProjects.reduce((sum, p) => sum + p.contractValue, 0);
  const cashValue = cashProjects.reduce((sum, p) => sum + p.contractValue, 0);

  const FundingMilestoneCard = ({ 
    project, 
    milestones 
  }: { 
    project: ReturnType<typeof getProjectsWithCustomers>[0];
    milestones: string[];
  }) => {
    const progress = getMilestoneProgress(project.fundingMilestone, milestones);
    
    return (
      <Link to={`/projects/${project.id}`}>
        <Card className="hover:border-valoa-teal/50 transition-all cursor-pointer">
          <CardContent className="p-4">
            <div className="flex items-start justify-between mb-3">
              <div>
                <p className="font-medium">
                  {project.customer.firstName} {project.customer.lastName}
                </p>
                <p className="text-sm text-muted-foreground">{project.customer.city}</p>
              </div>
              <span className="text-lg font-semibold text-valoa-gold">
                ${project.contractValue.toLocaleString()}
              </span>
            </div>
            
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">Funding Stage</span>
                <span className="font-medium">{project.fundingMilestone}</span>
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
      </Link>
    );
  };

  const MilestoneColumn = ({ 
    milestone, 
    projects, 
    milestones 
  }: { 
    milestone: string;
    projects: ReturnType<typeof getProjectsWithCustomers>;
    milestones: string[];
  }) => {
    const milestoneProjects = projects.filter(p => p.fundingMilestone === milestone);
    const value = milestoneProjects.reduce((sum, p) => sum + p.contractValue, 0);
    
    return (
      <div className="min-w-[280px]">
        <div className="p-3 rounded-t-lg bg-muted border border-b-0 border-border">
          <div className="flex items-center justify-between">
            <h4 className="font-medium text-sm truncate">{milestone}</h4>
            <Badge variant="secondary">{milestoneProjects.length}</Badge>
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            ${value.toLocaleString()}
          </p>
        </div>
        <div className="p-2 border border-t-0 border-border rounded-b-lg bg-card min-h-[200px] space-y-2">
          {milestoneProjects.map(project => (
            <div key={project.id} className="p-2 rounded bg-muted/50 text-sm">
              <p className="font-medium truncate">
                {project.customer.firstName} {project.customer.lastName}
              </p>
              <div className="flex justify-between mt-1">
                <span className="text-muted-foreground">{project.customer.city}</span>
                <span className="text-valoa-gold">${project.contractValue.toLocaleString()}</span>
              </div>
            </div>
          ))}
          {milestoneProjects.length === 0 && (
            <p className="text-xs text-muted-foreground text-center py-8">
              No projects
            </p>
          )}
        </div>
      </div>
    );
  };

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

        {/* Summary Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-valoa-gold/20">
                  <DollarSign className="w-5 h-5 text-valoa-gold" />
                </div>
                <div>
                  <p className="text-xl lg:text-2xl font-bold">${(totalPipeline / 1000).toFixed(0)}K</p>
                  <p className="text-xs text-muted-foreground">Total Pipeline</p>
                </div>
              </div>
            </CardContent>
          </Card>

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
                <div className="p-2 rounded-lg bg-valoa-orange/20">
                  <CheckCircle2 className="w-5 h-5 text-valoa-orange" />
                </div>
                <div>
                  <p className="text-xl lg:text-2xl font-bold">{cashProjects.length}</p>
                  <p className="text-xs text-muted-foreground">Cash</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Finance Type Tabs */}
        <Tabs defaultValue="lightreach" className="space-y-4">
          <TabsList className="w-full lg:w-auto">
            <TabsTrigger value="lightreach" className="flex-1 lg:flex-none">
              Lightreach (${(lightreachValue / 1000).toFixed(0)}K)
            </TabsTrigger>
            <TabsTrigger value="enfin" className="flex-1 lg:flex-none">
              EnFin (${(enfinValue / 1000).toFixed(0)}K)
            </TabsTrigger>
            <TabsTrigger value="cash" className="flex-1 lg:flex-none">
              Cash (${(cashValue / 1000).toFixed(0)}K)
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
              <CardContent>
                <div className="overflow-x-auto pb-4">
                  <div className="flex gap-4" style={{ minWidth: 'max-content' }}>
                    {LIGHTREACH_MILESTONES.map(milestone => (
                      <MilestoneColumn 
                        key={milestone} 
                        milestone={milestone} 
                        projects={lightreachProjects}
                        milestones={LIGHTREACH_MILESTONES}
                      />
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mt-6">
              {lightreachProjects.map(project => (
                <FundingMilestoneCard 
                  key={project.id} 
                  project={project} 
                  milestones={LIGHTREACH_MILESTONES}
                />
              ))}
            </div>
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
              <CardContent>
                <div className="overflow-x-auto pb-4">
                  <div className="flex gap-4" style={{ minWidth: 'max-content' }}>
                    {ENFIN_MILESTONES.map(milestone => (
                      <MilestoneColumn 
                        key={milestone} 
                        milestone={milestone} 
                        projects={enfinProjects}
                        milestones={ENFIN_MILESTONES}
                      />
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mt-6">
              {enfinProjects.map(project => (
                <FundingMilestoneCard 
                  key={project.id} 
                  project={project} 
                  milestones={ENFIN_MILESTONES}
                />
              ))}
            </div>
          </TabsContent>

          {/* Cash */}
          <TabsContent value="cash">
            <Card>
              <CardHeader>
                <CardTitle>Cash Funding Pipeline</CardTitle>
                <CardDescription>
                  Track projects through cash payment milestones
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto pb-4">
                  <div className="flex gap-4" style={{ minWidth: 'max-content' }}>
                    {CASH_MILESTONES.map(milestone => (
                      <MilestoneColumn 
                        key={milestone} 
                        milestone={milestone} 
                        projects={cashProjects}
                        milestones={CASH_MILESTONES}
                      />
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mt-6">
              {cashProjects.map(project => (
                <FundingMilestoneCard 
                  key={project.id} 
                  project={project} 
                  milestones={CASH_MILESTONES}
                />
              ))}
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </MainLayout>
  );
}
