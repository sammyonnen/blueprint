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
      <div className="flex items-start">
        {steps.map((step, i) => {
          const isComplete = step.complete;
          const isCurrent = step.num === currentStep;
          const isLocked = step.num > currentStep && !isComplete;

          return (
            <div key={step.num} className="flex-1 flex flex-col items-center">
              {/* Row with connector + circle */}
              <div className="flex items-center w-full">
                {/* Left connector */}
                {i > 0 ? (
                  <div className={cn(
                    "h-0.5 flex-1",
                    steps[i - 1].complete ? "bg-primary" : "bg-border"
                  )} />
                ) : (
                  <div className="flex-1" />
                )}

                {/* Circle */}
                <div className={cn(
                  "w-10 h-10 rounded-full flex items-center justify-center text-sm font-semibold shrink-0 transition-all",
                  isComplete && "bg-primary text-primary-foreground",
                  isCurrent && !isComplete && "bg-primary text-primary-foreground ring-2 ring-primary/30 ring-offset-2 ring-offset-background",
                  isLocked && "bg-muted text-muted-foreground"
                )}>
                  {isComplete ? <Check className="w-4 h-4" /> : isLocked ? <Lock className="w-3.5 h-3.5" /> : step.num}
                </div>

                {/* Right connector */}
                {i < steps.length - 1 ? (
                  <div className={cn(
                    "h-0.5 flex-1",
                    isComplete ? "bg-primary" : "bg-border"
                  )} />
                ) : (
                  <div className="flex-1" />
                )}
              </div>

              {/* Label */}
              <span className={cn(
                "text-xs text-center leading-tight mt-2 px-1",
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
