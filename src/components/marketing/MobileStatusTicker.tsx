import { Badge } from "@/components/ui/badge";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";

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

const STATUS_COLORS: Record<string, string> = {
  "Sold": "#22c55e",
  "Solar": "#22c55e",
  "Sale": "#22c55e",
  "Sat": "#3b82f6",
  "No Show": "#ef4444",
  "Canceled": "#f59e0b",
  "Scheduled": "#8b5cf6",
  "DQ": "#dc2626",
  "No Sale": "#f97316",
  "Credit Fail": "#f97316",
  "Unknown": "#6b7280",
};

function getStatusColor(status: string): string {
  return STATUS_COLORS[status] || "#6b7280";
}

export function MobileStatusTicker({ title, data }: MobileStatusTickerProps) {
  if (data.length === 0) return null;

  return (
    <div className="space-y-2">
      <h4 className="text-sm font-medium text-muted-foreground">{title}</h4>
      <ScrollArea className="w-full whitespace-nowrap">
        <div className="flex gap-3 pb-2">
          {data.map((item) => (
            <div
              key={item.status}
              className="flex-shrink-0 p-3 rounded-lg border bg-card min-w-[120px]"
            >
              <Badge
                variant="secondary"
                className="text-xs mb-2"
                style={{
                  backgroundColor: `${getStatusColor(item.status)}20`,
                  color: getStatusColor(item.status),
                }}
              >
                {item.status}
              </Badge>
              <div className="flex items-center justify-between">
                <span className="text-lg font-bold">{item.currentCount}</span>
                <div className="flex items-center gap-1">
                  {item.percentChange > 0 ? (
                    <TrendingUp className="w-3 h-3 text-valoa-mint" />
                  ) : item.percentChange < 0 ? (
                    <TrendingDown className="w-3 h-3 text-destructive" />
                  ) : (
                    <Minus className="w-3 h-3 text-muted-foreground" />
                  )}
                  <span className={`text-xs ${
                    item.percentChange > 0 ? 'text-valoa-mint' : 
                    item.percentChange < 0 ? 'text-destructive' : 'text-muted-foreground'
                  }`}>
                    {item.percentChange > 0 ? '+' : ''}{item.percentChange.toFixed(0)}%
                  </span>
                </div>
              </div>
            </div>
          ))}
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
      <MobileStatusTicker title="Yesterday" data={dayData} />
      <MobileStatusTicker title="Last Week" data={weekData} />
      <MobileStatusTicker title="Last Month" data={monthData} />
    </div>
  );
}
