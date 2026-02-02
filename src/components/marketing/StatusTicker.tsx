import { TrendingUp, TrendingDown, Minus } from "lucide-react";
import { cn } from "@/lib/utils";

interface StatusChange {
  status: string;
  currentCount: number;
  previousCount: number;
  percentChange: number;
}

interface StatusTickerProps {
  data: StatusChange[];
  period: 'day' | 'week' | 'month';
}

// These statuses are positive - up is good (green for increase)
const POSITIVE_STATUSES = ['Sold', 'Solar', 'Sale', 'Scheduled', 'Re-Scheduled', 'Virtual'];

// All known statuses in the system
export const ALL_STATUSES = [
  'Sold',
  'Sat',
  'Scheduled',
  'Re-Scheduled',
  'Reschedule - CC',
  'Reschedule - SR',
  'Virtual',
  'No Show',
  'Canceled',
  'DQ',
  'No Sale',
  'Credit Fail',
];

export function StatusTicker({ data, period }: StatusTickerProps) {
  const periodLabel = period === 'day' ? 'vs yesterday' : period === 'week' ? 'vs same day last week' : 'vs same day last month';

  return (
    <div className="flex flex-wrap gap-2">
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
              "flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border",
              isNeutral 
                ? "bg-muted/50 text-muted-foreground border-muted" 
                : changeIsGood 
                  ? "bg-green-500/10 text-green-600 border-green-500/20 dark:text-green-400" 
                  : "bg-red-500/10 text-red-600 border-red-500/20 dark:text-red-400"
            )}
          >
            <span className="font-semibold truncate max-w-[100px]">{item.status}</span>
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
  );
}

interface StatusTickerSectionProps {
  dayData: StatusChange[];
  weekData: StatusChange[];
  monthData: StatusChange[];
}

export function StatusTickerSection({ dayData, weekData, monthData }: StatusTickerSectionProps) {
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">vs Yesterday</p>
        <StatusTicker data={dayData} period="day" />
      </div>
      <div className="space-y-2">
        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">vs Same Day Last Week</p>
        <StatusTicker data={weekData} period="week" />
      </div>
      <div className="space-y-2">
        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">vs Same Day Last Month</p>
        <StatusTicker data={monthData} period="month" />
      </div>
    </div>
  );
}
