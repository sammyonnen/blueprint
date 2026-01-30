import { useState, useEffect } from "react";
import { MainLayout } from "@/components/layout/MainLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Calendar, Filter, Loader2, TrendingUp, Users, MapPin, RefreshCw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from "recharts";
import { StatusTickerSection } from "@/components/marketing/StatusTicker";
import { subDays, subWeeks, subMonths, format } from "date-fns";

interface StatusCount {
  status: string;
  count: number;
}

interface ReportData {
  total: number;
  by_status: StatusCount[];
  filter_options: {
    reps: string[];
    locations: string[];
  };
}

interface StatusChange {
  status: string;
  currentCount: number;
  previousCount: number;
  percentChange: number;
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
  "Virtual": "#0ea5e9",
  "Re-Scheduled": "#a78bfa",
  "Reschedule - CC": "#6366f1",
  "Unknown": "#6b7280",
};

function getStatusColor(status: string): string {
  return STATUS_COLORS[status] || "#6b7280";
}

export default function Marketing() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [reportData, setReportData] = useState<ReportData | null>(null);
  
  // Filters
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");
  const [selectedRep, setSelectedRep] = useState<string>("all");
  const [selectedLocation, setSelectedLocation] = useState<string>("all");
  
  // Ticker comparison data
  const [dayComparison, setDayComparison] = useState<StatusChange[]>([]);
  const [weekComparison, setWeekComparison] = useState<StatusChange[]>([]);
  const [monthComparison, setMonthComparison] = useState<StatusChange[]>([]);

  // Helper to fetch status counts for a date range
  const fetchStatusCounts = async (start: string, end: string): Promise<Record<string, number>> => {
    const { data } = await supabase
      .from('monday_appointments')
      .select('status')
      .gte('appointment_date', start)
      .lte('appointment_date', end);
    
    const counts: Record<string, number> = {};
    (data || []).forEach(item => {
      const status = item.status || 'Unknown';
      counts[status] = (counts[status] || 0) + 1;
    });
    return counts;
  };

  // Calculate percentage change between two periods
  const calculateComparison = (current: Record<string, number>, previous: Record<string, number>): StatusChange[] => {
    const allStatuses = new Set([...Object.keys(current), ...Object.keys(previous)]);
    const changes: StatusChange[] = [];
    
    allStatuses.forEach(status => {
      const currentCount = current[status] || 0;
      const previousCount = previous[status] || 0;
      
      let percentChange = 0;
      if (previousCount > 0) {
        percentChange = ((currentCount - previousCount) / previousCount) * 100;
      } else if (currentCount > 0) {
        percentChange = 100; // New status that didn't exist before
      }
      
      if (currentCount > 0 || previousCount > 0) {
        changes.push({ status, currentCount, previousCount, percentChange });
      }
    });
    
    return changes.sort((a, b) => b.currentCount - a.currentCount);
  };

  const fetchTickerData = async () => {
    const today = new Date();
    const todayStr = format(today, 'yyyy-MM-dd');
    const yesterdayStr = format(subDays(today, 1), 'yyyy-MM-dd');
    const weekAgoStr = format(subWeeks(today, 1), 'yyyy-MM-dd');
    const twoWeeksAgoStr = format(subWeeks(today, 2), 'yyyy-MM-dd');
    const monthAgoStr = format(subMonths(today, 1), 'yyyy-MM-dd');
    const twoMonthsAgoStr = format(subMonths(today, 2), 'yyyy-MM-dd');

    // Fetch current vs previous periods
    const [todayCounts, yesterdayCounts, thisWeekCounts, lastWeekCounts, thisMonthCounts, lastMonthCounts] = await Promise.all([
      fetchStatusCounts(todayStr, todayStr),
      fetchStatusCounts(yesterdayStr, yesterdayStr),
      fetchStatusCounts(weekAgoStr, todayStr),
      fetchStatusCounts(twoWeeksAgoStr, weekAgoStr),
      fetchStatusCounts(monthAgoStr, todayStr),
      fetchStatusCounts(twoMonthsAgoStr, monthAgoStr),
    ]);

    setDayComparison(calculateComparison(todayCounts, yesterdayCounts));
    setWeekComparison(calculateComparison(thisWeekCounts, lastWeekCounts));
    setMonthComparison(calculateComparison(thisMonthCounts, lastMonthCounts));
  };

  const fetchReport = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (startDate) params.append("start", startDate);
      if (endDate) params.append("end", endDate);
      if (selectedRep && selectedRep !== "all") params.append("rep", selectedRep);
      if (selectedLocation && selectedLocation !== "all") params.append("location", selectedLocation);

      // Since we can't pass query params easily through invoke, let's query directly
      const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/appointment-reports?${params.toString()}`;
      const response = await fetch(url, {
        headers: {
          "Authorization": `Bearer ${(await supabase.auth.getSession()).data.session?.access_token || import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
          "apikey": import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
        },
      });

      if (!response.ok) {
        throw new Error("Failed to fetch report");
      }

      const result = await response.json();
      setReportData(result);
      
      // Also fetch ticker comparison data
      await fetchTickerData();
    } catch (error) {
      console.error("Error fetching report:", error);
      toast({
        title: "Error",
        description: "Failed to load report data",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReport();
  }, []);

  const handleApplyFilters = () => {
    fetchReport();
  };

  const handleClearFilters = () => {
    setStartDate("");
    setEndDate("");
    setSelectedRep("all");
    setSelectedLocation("all");
    setTimeout(fetchReport, 0);
  };

  // Prepare chart data
  const chartData = reportData?.by_status.map(item => ({
    name: item.status,
    value: item.count,
    fill: getStatusColor(item.status),
  })) || [];

  return (
    <MainLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold">Marketing</h1>
            <p className="text-muted-foreground">Appointment analytics from Monday.com</p>
          </div>
          <Button onClick={fetchReport} variant="outline" disabled={loading}>
            <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>

        {/* Status Ticker Cards */}
        {!loading && (dayComparison.length > 0 || weekComparison.length > 0 || monthComparison.length > 0) && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="w-5 h-5" />
                Status Trends
              </CardTitle>
              <CardDescription>Performance comparison across time periods</CardDescription>
            </CardHeader>
            <CardContent>
              <StatusTickerSection
                dayData={dayComparison}
                weekData={weekComparison}
                monthData={monthComparison}
              />
            </CardContent>
          </Card>
        )}

        {/* Filters */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Filter className="w-5 h-5" />
              Filters
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
              <div className="space-y-2">
                <Label>Start Date</Label>
                <Input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>End Date</Label>
                <Input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>Rep</Label>
                <Select value={selectedRep} onValueChange={setSelectedRep}>
                  <SelectTrigger>
                    <SelectValue placeholder="All Reps" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Reps</SelectItem>
                    {reportData?.filter_options.reps.map((rep) => (
                      <SelectItem key={rep} value={rep}>{rep}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Location</Label>
                <Select value={selectedLocation} onValueChange={setSelectedLocation}>
                  <SelectTrigger>
                    <SelectValue placeholder="All Locations" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Locations</SelectItem>
                    {reportData?.filter_options.locations.map((loc) => (
                      <SelectItem key={loc} value={loc}>{loc}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-end gap-2">
                <Button onClick={handleApplyFilters} className="flex-1">
                  Apply
                </Button>
                <Button variant="outline" onClick={handleClearFilters}>
                  Clear
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <>
            {/* Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center gap-4">
                    <div className="p-3 rounded-full bg-primary/10">
                      <Calendar className="w-6 h-6 text-primary" />
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Total Appointments</p>
                      <p className="text-2xl font-bold">{reportData?.total || 0}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
              
              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center gap-4">
                    <div className="p-3 rounded-full bg-green-500/10">
                      <TrendingUp className="w-6 h-6 text-green-500" />
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Sold</p>
                      <p className="text-2xl font-bold">
                        {reportData?.by_status.find(s => s.status === "Sold")?.count || 0}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
              
              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center gap-4">
                    <div className="p-3 rounded-full bg-blue-500/10">
                      <Users className="w-6 h-6 text-blue-500" />
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Sat</p>
                      <p className="text-2xl font-bold">
                        {reportData?.by_status.find(s => s.status === "Sat")?.count || 0}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
              
              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center gap-4">
                    <div className="p-3 rounded-full bg-amber-500/10">
                      <MapPin className="w-6 h-6 text-amber-500" />
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Unique Locations</p>
                      <p className="text-2xl font-bold">
                        {reportData?.filter_options.locations.length || 0}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Chart and Table */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Pie Chart */}
              <Card>
                <CardHeader>
                  <CardTitle>Status Distribution</CardTitle>
                  <CardDescription>Appointments by status</CardDescription>
                </CardHeader>
                <CardContent>
                  {chartData.length > 0 ? (
                    <ResponsiveContainer width="100%" height={300}>
                      <PieChart>
                        <Pie
                          data={chartData}
                          cx="50%"
                          cy="50%"
                          innerRadius={60}
                          outerRadius={90}
                          paddingAngle={2}
                          dataKey="value"
                          label={false}
                        >
                          {chartData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.fill} />
                          ))}
                        </Pie>
                        <Tooltip formatter={(value: number, name: string) => [`${value}`, name]} />
                        <Legend 
                          layout="horizontal"
                          wrapperStyle={{ fontSize: '12px' }}
                          formatter={(value: string) => <span className="text-xs">{value}</span>}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="flex items-center justify-center h-[300px] text-muted-foreground">
                      No data available
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Status Table */}
              <Card>
                <CardHeader>
                  <CardTitle>Status Breakdown</CardTitle>
                  <CardDescription>Detailed counts by status</CardDescription>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Count</TableHead>
                        <TableHead className="text-right">Percentage</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {reportData?.by_status.map((item) => (
                        <TableRow key={item.status}>
                          <TableCell>
                            <Badge 
                              variant="secondary"
                              style={{ 
                                backgroundColor: `${getStatusColor(item.status)}20`,
                                color: getStatusColor(item.status),
                                borderColor: getStatusColor(item.status),
                              }}
                            >
                              {item.status}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right font-medium">
                            {item.count}
                          </TableCell>
                          <TableCell className="text-right text-muted-foreground">
                            {reportData.total > 0 
                              ? `${((item.count / reportData.total) * 100).toFixed(1)}%`
                              : "0%"
                            }
                          </TableCell>
                        </TableRow>
                      ))}
                      {(!reportData?.by_status || reportData.by_status.length === 0) && (
                        <TableRow>
                          <TableCell colSpan={3} className="text-center text-muted-foreground py-8">
                            No appointment data available
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </div>
          </>
        )}
      </div>
    </MainLayout>
  );
}