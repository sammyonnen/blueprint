import { Progress } from "@/components/ui/progress";
import { InstallMilestone } from "@/types";
import { getMilestoneProgress, getMilestoneColor } from "@/lib/statusUtils";
import { cn } from "@/lib/utils";

interface ProjectProgressProps {
  milestone: string;
  showLabel?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export function ProjectProgress({ milestone, showLabel = true, size = 'md' }: ProjectProgressProps) {
  const progress = getMilestoneProgress(milestone as InstallMilestone);
  const colorClass = getMilestoneColor(milestone as InstallMilestone);

  const heightClass = {
    sm: 'h-1.5',
    md: 'h-2',
    lg: 'h-3',
  }[size];

  return (
    <div className="space-y-1">
      {showLabel && (
        <div className="flex justify-between text-xs">
          <span className={cn("font-medium", colorClass)}>{milestone}</span>
          <span className="text-muted-foreground">{progress}%</span>
        </div>
      )}
      <Progress 
        value={progress} 
        className={cn(heightClass, "bg-muted")}
      />
    </div>
  );
}
