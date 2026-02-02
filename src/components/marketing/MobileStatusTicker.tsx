import { TrendingUp, TrendingDown, Minus } from "lucide-react";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";

interface StatusChange {
  status: string;
  currentCount: number;
  previousCount: number;
  percentChange: number;
}

interface MobileStatusTickerProps {
  title: string;
  data: StatusChange[];
}

// These statuses are positive - up is good (green for increase)
const POSITIVE_STATUSES = ['Sold', 'Solar', 'Sale', 'Scheduled', 'Re-Scheduled', 'Virtual'];

export function MobileStatusTicker({ title, data }: MobileStatusTickerProps) {
  if (data.length === 0) return null;

  return (
    <div className="space-y-2">
      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{title}</p>
      <ScrollArea className="w-full whitespace-nowrap">
        <div className="flex gap-2 pb-2">
          {data.map((item) => {
            const isPositiveStatus = POSITIVE_STATUSES.includes(item.status);
            const changeIsGood = isPositiveStatus 
              ? item.percentChange >= 0 
              : item.percentChange <= 0;
            
            const isNeutral = item.percentChange === 0;
            const absChange = Math.abs(item.percentChange);
            
            return (
              <div
                key={item.status}
                className={cn(
                  "flex-shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border",
                  isNeutral 
                    ? "bg-muted/50 text-muted-foreground border-muted" 
                    : changeIsGood 
                      ? "bg-green-500/10 text-green-600 border-green-500/20 dark:text-green-400" 
                      : "bg-red-500/10 text-red-600 border-red-500/20 dark:text-red-400"
                )}
              >
                <span className="font-semibold truncate max-w-[80px]">{item.status}</span>
                {isNeutral ? (
                  <Minus className="w-3 h-3 shrink-0" />
                ) : item.percentChange > 0 ? (
                  <TrendingUp className="w-3 h-3 shrink-0" />
                ) : (
                  <TrendingDown className="w-3 h-3 shrink-0" />
                )}
                <span className="shrink-0">{item.currentCount}</span>
                <span className="shrink-0 text-[10px] opacity-70">({absChange.toFixed(0)}%)</span>
              </div>
            );
          })}
        </div>
        <ScrollBar orientation="horizontal" />
      </ScrollArea>
    </div>
  );
}

interface MobileStatusTickerSectionProps {
  dayData: StatusChange[];
  weekData: StatusChange[];
  monthData: StatusChange[];
}

export function MobileStatusTickerSection({ dayData, weekData, monthData }: MobileStatusTickerSectionProps) {
  return (
    <div className="space-y-4">
      <MobileStatusTicker title="vs Yesterday" data={dayData} />
      <MobileStatusTicker title="vs Same Day Last Week" data={weekData} />
      <MobileStatusTicker title="vs Same Day Last Month" data={monthData} />
    </div>
  );
}
