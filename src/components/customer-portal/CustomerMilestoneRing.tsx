import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { 
  CUSTOMER_MILESTONES, 
  getCustomerMilestoneIndex, 
  getCustomerProgress, 
  getEstimatedCompletion 
} from "@/lib/customerMilestones";
import { AlertCircle, CheckCircle2, Clock } from "lucide-react";

interface CustomerMilestoneRingProps {
  installStatus: string | null;
  permittingStatus: string | null;
  lastStatusChange: string | null;
  scheduledSurveyDate: string | null;
  scheduledInstallDate: string | null;
  customerEstimatedCompletion: string | null;
  customerName: string;
  installEventDate?: string | null;
}

export function CustomerMilestoneRing({
  installStatus,
  permittingStatus,
  lastStatusChange,
  scheduledSurveyDate,
  scheduledInstallDate,
  customerEstimatedCompletion,
  customerName,
  installEventDate
}: CustomerMilestoneRingProps) {
  const milestoneIndex = getCustomerMilestoneIndex(installStatus, permittingStatus);
  const progress = getCustomerProgress(milestoneIndex);
  const currentMilestone = CUSTOMER_MILESTONES[milestoneIndex];
  const estimatedCompletion = getEstimatedCompletion(
    milestoneIndex,
    lastStatusChange,
    scheduledSurveyDate,
    scheduledInstallDate,
    customerEstimatedCompletion,
    installEventDate
  );

  // SVG ring properties
  const size = 220;
  const strokeWidth = 14;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (progress / 100) * circumference;

  const isComplete = milestoneIndex === 11;
  const isActionRequired = currentMilestone?.actionRequired;

  return (
    <div className="p-4 md:p-6 max-w-full overflow-hidden">
      {/* Welcome */}
      <h2 className="text-xl md:text-3xl font-bold text-foreground mb-2">
        Welcome, {customerName}!
      </h2>
      <p className="text-sm md:text-base text-muted-foreground mb-6 md:mb-8">Here's the latest on your solar project.</p>

      <div className="flex flex-col lg:flex-row items-center gap-8">
        {/* Ring */}
        <div className="relative flex-shrink-0">
          <svg width={size} height={size} className="transform -rotate-90">
            {/* Background ring */}
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke="hsl(var(--muted))"
              strokeWidth={strokeWidth}
            />
            {/* Progress ring */}
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={isComplete ? "hsl(142, 71%, 45%)" : "hsl(199, 89%, 58%)"}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              className="transition-all duration-1000 ease-out"
            />
          </svg>
          {/* Center text */}
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="text-center">
              <span className="text-4xl font-bold text-foreground">{progress}%</span>
              <p className="text-xs text-muted-foreground mt-1">Complete</p>
            </div>
          </div>
        </div>

        {/* Milestone Info */}
        <div className="flex-1 text-center lg:text-left space-y-4">
          <div>
            <p className="text-sm text-muted-foreground mb-1">Current Milestone</p>
            <h3 className="text-xl font-bold text-foreground">{currentMilestone?.label}</h3>
          </div>

          {isActionRequired ? (
            <Card className="border-valoa-orange/30 bg-valoa-orange/5">
              <CardContent className="p-4 flex items-center gap-3">
                <AlertCircle className="w-5 h-5 text-valoa-orange flex-shrink-0" />
                <div>
                  <p className="font-semibold text-valoa-orange">Action Required</p>
                  <p className="text-sm text-muted-foreground">
                    Please review and approve your system design on the Project Details page to proceed.
                  </p>
                </div>
              </CardContent>
            </Card>
          ) : isComplete ? (
            <Card className="border-green-600/30 bg-green-600/5">
              <CardContent className="p-4 flex items-center gap-3">
                <CheckCircle2 className="w-5 h-5 text-green-500 flex-shrink-0" />
                <div>
                  <p className="font-semibold text-green-400">System Active!</p>
                  <p className="text-sm text-muted-foreground">
                    Your solar system is up and running. Welcome to clean energy!
                  </p>
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card className="border-border bg-secondary/30">
              <CardContent className="p-4 flex items-center gap-3">
                <Clock className="w-5 h-5 text-primary flex-shrink-0" />
                <div>
                  <p className="text-sm text-muted-foreground">Estimated Completion</p>
                  <p className="font-semibold text-foreground text-lg">{estimatedCompletion}</p>
                </div>
              </CardContent>
            </Card>
          )}

          <p className="text-sm text-muted-foreground">
            We're working hard to get your solar system ready. Thank you for your patience!
          </p>
        </div>
      </div>
    </div>
  );
}
