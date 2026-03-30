import { Check, Lock } from "lucide-react";
import { cn } from "@/lib/utils";

interface Step {
  num: number;
  complete: boolean;
}

interface OnboardingProgressProps {
  steps: Step[];
  currentStep: number;
}

const STEP_LABELS = [
  "Basic Info",
  "Contract",
  "Payment & Compliance",
  "Skills",
  "Training",
];

export function OnboardingProgress({ steps, currentStep }: OnboardingProgressProps) {
  return (
    <div className="w-full">
      <div className="flex items-center justify-between gap-1">
        {steps.map((step, i) => {
          const isComplete = step.complete;
          const isCurrent = step.num === currentStep;
          const isLocked = step.num > currentStep && !isComplete;

          return (
            <div key={step.num} className="flex-1 flex flex-col items-center gap-2">
              <div className="flex items-center w-full">
                {i > 0 && (
                  <div className={cn(
                    "h-0.5 flex-1 -mx-1",
                    isComplete || isCurrent ? "bg-primary" : "bg-muted"
                  )} />
                )}
                <div className={cn(
                  "w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold shrink-0 transition-all",
                  isComplete && "bg-primary text-primary-foreground",
                  isCurrent && !isComplete && "bg-primary text-primary-foreground ring-2 ring-primary/30 ring-offset-2 ring-offset-background",
                  isLocked && "bg-muted text-muted-foreground"
                )}>
                  {isComplete ? <Check className="w-4 h-4" /> : isLocked ? <Lock className="w-3 h-3" /> : step.num}
                </div>
                {i < steps.length - 1 && (
                  <div className={cn(
                    "h-0.5 flex-1 -mx-1",
                    isComplete ? "bg-primary" : "bg-muted"
                  )} />
                )}
              </div>
              <span className={cn(
                "text-[10px] sm:text-xs text-center leading-tight",
                isCurrent ? "text-foreground font-medium" : isComplete ? "text-primary" : "text-muted-foreground"
              )}>
                {STEP_LABELS[i]}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
