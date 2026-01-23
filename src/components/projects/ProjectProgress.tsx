import { Progress } from "@/components/ui/progress";
import { InstallStatus } from "@/types";
import { getInstallProgress, getStatusColor } from "@/lib/statusUtils";
import { cn } from "@/lib/utils";

interface ProjectProgressProps {
  status: string;
  showLabel?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export function ProjectProgress({ status, showLabel = true, size = 'md' }: ProjectProgressProps) {
  const progress = getInstallProgress(status as InstallStatus);
  const colorClass = getStatusColor(status as InstallStatus);

  const heightClass = {
    sm: 'h-1.5',
    md: 'h-2',
    lg: 'h-3',
  }[size];

  return (
    <div className="space-y-1">
      {showLabel && (
        <div className="flex justify-between text-xs">
          <span className={cn("font-medium", colorClass)}>{status}</span>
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
