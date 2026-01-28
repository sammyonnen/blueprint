import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Project, Customer, InstallMilestone } from "@/types";
import { ProjectProgress } from "./ProjectProgress";
import { MapPin, Calendar, Clock } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { isMilestoneAging } from "@/lib/statusUtils";
import { Link } from "react-router-dom";

interface ProjectCardProps {
  project: Project & { customer: Customer };
}

export function ProjectCard({ project }: ProjectCardProps) {
  const isAging = isMilestoneAging(project.installStatus as InstallMilestone, project.daysInStatus);

  return (
    <Link to={`/projects/${project.id}`}>
      <Card className={cn(
        "hover:border-valoa-teal/50 transition-all cursor-pointer",
        isAging && "border-valoa-orange/50"
      )}>
        <CardHeader className="pb-2">
          <div className="flex items-start justify-between">
            <div>
              <CardTitle className="text-base">
                {project.customer.firstName} {project.customer.lastName}
              </CardTitle>
              <div className="flex items-center gap-1 text-sm text-muted-foreground mt-1">
                <MapPin className="w-3 h-3" />
                {project.customer.address}, {project.customer.city}
              </div>
            </div>
            <div className="flex flex-col items-end gap-1">
              <Badge variant="outline" className="text-xs">
                {project.type.toUpperCase()}
              </Badge>
              {isAging && (
                <Badge variant="destructive" className="text-xs">
                  {project.daysInStatus} days
                </Badge>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <ProjectProgress milestone={project.installStatus} size="sm" />
          
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <div className="flex items-center gap-1">
              <Calendar className="w-3 h-3" />
              {project.scheduledInstallDate 
                ? format(project.scheduledInstallDate, 'MMM d, yyyy')
                : 'Not scheduled'}
            </div>
            <div className="flex items-center gap-1">
              <Clock className="w-3 h-3" />
              {project.daysInStatus}d in status
            </div>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-xs text-muted-foreground">
              {project.systemSize} kW
            </span>
            <span className="text-sm font-semibold text-valoa-gold">
              ${project.contractValue.toLocaleString()}
            </span>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
