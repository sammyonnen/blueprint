import { TrendingUp, TrendingDown, Minus } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface PeriodBreakdown {
  todayCount: number;
  todayPrevCount: number;
  weekCount: number;
  weekPrevCount: number;
  monthCount: number;
  monthPrevCount: number;
}

// Today card uses same-day comparisons (this Friday vs last Friday)
interface TodayCardBreakdown {
  todayCount: number;
  yesterdayCount: number;
  sameDayLastWeekCount: number;
  sameDayLastMonthCount: number;
}

interface SummaryCardProps {
  title: string;
  total: number;
  icon: React.ReactNode;
  iconBgClass: string;
  breakdown?: PeriodBreakdown;
  todayBreakdown?: TodayCardBreakdown;
  isTodayCard?: boolean;
}

function calculatePercentChange(current: number, previous: number): number {
  if (previous === 0) return current > 0 ? 100 : 0;
  return ((current - previous) / previous) * 100;
}

function TrendIndicator({ current, previous }: { current: number; previous: number }) {
  const percentChange = calculatePercentChange(current, previous);
  const isPositive = percentChange > 0;
  const isNeutral = percentChange === 0;
  const absChange = Math.abs(percentChange);
  
  return (
    <div className={cn(
      "flex items-center gap-0.5",
      isNeutral 
        ? "text-muted-foreground" 
        : isPositive 
          ? "text-green-600 dark:text-green-400" 
          : "text-red-600 dark:text-red-400"
    )}>
      {isNeutral ? (
        <Minus className="w-3 h-3" />
      ) : isPositive ? (
        <TrendingUp className="w-3 h-3" />
      ) : (
        <TrendingDown className="w-3 h-3" />
      )}
      <span className="text-xs font-medium">{absChange.toFixed(0)}%</span>
    </div>
  );
}

export function SummaryCard({ 
  title, 
  total, 
  icon, 
  iconBgClass, 
  breakdown, 
  todayBreakdown,
  isTodayCard 
}: SummaryCardProps) {
  return (
    <Card>
      <CardContent className="pt-6">
        <div className="flex items-start gap-4">
          <div className={cn("p-3 rounded-full shrink-0", iconBgClass)}>
            {icon}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm text-muted-foreground">{title}</p>
            <p className="text-2xl font-bold">{total}</p>
            
            {/* Today Card - uses same-day logic */}
            {isTodayCard && todayBreakdown && (
              <div className="mt-3 space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Today</span>
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{todayBreakdown.todayCount}</span>
                    <TrendIndicator current={todayBreakdown.todayCount} previous={todayBreakdown.yesterdayCount} />
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">This Week</span>
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{todayBreakdown.todayCount}</span>
                    <TrendIndicator current={todayBreakdown.todayCount} previous={todayBreakdown.sameDayLastWeekCount} />
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">This Month</span>
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{todayBreakdown.todayCount}</span>
                    <TrendIndicator current={todayBreakdown.todayCount} previous={todayBreakdown.sameDayLastMonthCount} />
                  </div>
                </div>
              </div>
            )}
            
            {/* Standard cards - period totals comparison */}
            {!isTodayCard && breakdown && (
              <div className="mt-3 space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Today</span>
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{breakdown.todayCount}</span>
                    <TrendIndicator current={breakdown.todayCount} previous={breakdown.todayPrevCount} />
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">This Week</span>
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{breakdown.weekCount}</span>
                    <TrendIndicator current={breakdown.weekCount} previous={breakdown.weekPrevCount} />
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">This Month</span>
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{breakdown.monthCount}</span>
                    <TrendIndicator current={breakdown.monthCount} previous={breakdown.monthPrevCount} />
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
