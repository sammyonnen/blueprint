import { useState, useEffect } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MainLayout } from "@/components/layout/MainLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Calendar, Filter, Loader2, TrendingUp, Users, RefreshCw, ChevronDown, Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from "recharts";
import { StatusTickerSection } from "@/components/marketing/StatusTicker";
import { AppointmentsTable } from "@/components/marketing/AppointmentsTable";
import { MobileAppointmentsList } from "@/components/marketing/MobileAppointmentsList";
import { MobileStatusTickerSection } from "@/components/marketing/MobileStatusTicker";
import { SummaryCard } from "@/components/marketing/SummaryCard";
import { ScheduleAppointmentDialog } from "@/components/marketing/ScheduleAppointmentDialog";
import { subDays, subWeeks, subMonths, startOfDay, startOfWeek, startOfMonth, format, parseISO, isSameDay, getDay } from "date-fns";
import { MarketingLeadsTab } from "@/components/marketing/MarketingLeadsTab";
import { Sun } from "lucide-react";
import { ALL_STATUSES } from "@/components/marketing/StatusTicker";
import { MARKETS } from "@/lib/constants";
import { useIsMobile } from "@/hooks/use-mobile";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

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
    lead_sources: { id: string; name: string }[];
  };
}

interface StatusChange {
  status: string;
  currentCount: number;
  previousCount: number;
  percentChange: number;
}

interface AppointmentRecord {
  id: string;
  customer_id: string | null;
  scheduled_at: string;
  location: string | null;
  lead_source: string | null;
  status: string | null;
  call_center_notes: string | null;
  assigned_rep: string | null;
  notes: string | null;
  customers?: {
    first_name: string;
    last_name: string;
  } | null;
}

// Statuses that are sub-categories of "Sat"
const SAT_SUB_STATUSES = ['Credit Fail', 'DQ'];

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
  "Reschedule - SR": "#818cf8",
  "Unknown": "#6b7280",
};

function getStatusColor(status: string): string {
  return STATUS_COLORS[status] || "#6b7280";
}

export default function Marketing() {
  const isMobile = useIsMobile();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [reportData, setReportData] = useState<ReportData | null>(null);
  const [appointments, setAppointments] = useState<AppointmentRecord[]>([]);
  
  // Filters - Updated to Start Date, End Date, Lead Source, Market
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");
  const [selectedLeadSource, setSelectedLeadSource] = useState<string>("all");
  const [selectedMarket, setSelectedMarket] = useState<string>("all");
  
  // Lead sources from DB
  const [leadSources, setLeadSources] = useState<{ id: string; name: string }[]>([]);
  
  // Ticker comparison data
  const [dayComparison, setDayComparison] = useState<StatusChange[]>([]);
  const [weekComparison, setWeekComparison] = useState<StatusChange[]>([]);
  const [monthComparison, setMonthComparison] = useState<StatusChange[]>([]);
  
  // Collapsible filters state - collapsed by default on all devices
  const [filtersOpen, setFiltersOpen] = useState(false);
  
  // Schedule appointment dialog
  const [scheduleDialogOpen, setScheduleDialogOpen] = useState(false);
  // Summary card breakdowns
  interface PeriodBreakdown {
    todayCount: number;
    todayPrevCount: number;
    weekCount: number;
    weekPrevCount: number;
    monthCount: number;
    monthPrevCount: number;
  }
  
  // Today card breakdown uses same-day comparison
  interface TodayCardBreakdown {
    todayCount: number;
    yesterdayCount: number;
    sameDayLastWeekCount: number;
    sameDayLastMonthCount: number;
  }
  
  const [todayCardBreakdown, setTodayCardBreakdown] = useState<TodayCardBreakdown | null>(null);
  const [totalBreakdown, setTotalBreakdown] = useState<PeriodBreakdown | null>(null);
  const [soldBreakdown, setSoldBreakdown] = useState<PeriodBreakdown | null>(null);
  const [satBreakdown, setSatBreakdown] = useState<PeriodBreakdown | null>(null);

  // Calculate Sat count (includes Sat + Credit Fail + DQ)
  const getSatCount = () => {
    if (!reportData) return 0;
    return reportData.by_status.reduce((total, item) => {
      if (item.status === 'Sat' || SAT_SUB_STATUSES.includes(item.status)) {
        return total + item.count;
      }
      return total;
    }, 0);
  };

  // Fetch lead sources
  useEffect(() => {
    const fetchLeadSources = async () => {
      const { data } = await supabase
        .from('lead_sources')
        .select('id, name')
        .eq('is_active', true);
      if (data) {
        setLeadSources(data);
      }
    };
    fetchLeadSources();
  }, []);

  // Helper to fetch status counts for a date range with optional filters
  const fetchStatusCounts = async (
    start: string, 
    end: string,
    leadSourceId?: string,
    market?: string
  ): Promise<Record<string, number>> => {
    // Query from appointments table
    let query = supabase
      .from('appointments')
      .select('status, location, scheduled_at')
      .gte('scheduled_at', `${start}T00:00:00`)
      .lte('scheduled_at', `${end}T23:59:59`);
    
    // Filter by market (location field)
    if (market && market !== 'all') {
      query = query.ilike('location', `%${market}%`);
    }
    
    const { data } = await query;
    
    const counts: Record<string, number> = {};
    (data || []).forEach(item => {
      const status = item.status || 'Unknown';
      counts[status] = (counts[status] || 0) + 1;
    });
    return counts;
  };

  // Fetch appointments with status breakdown for summary cards
  const fetchAppointmentsByStatusForPeriod = async (
    start: string, 
    end: string,
    market?: string
  ): Promise<{ total: number; sold: number; sat: number }> => {
    let query = supabase
      .from('appointments')
      .select('status')
      .gte('scheduled_at', `${start}T00:00:00`)
      .lte('scheduled_at', `${end}T23:59:59`);
    
    if (market) {
      query = query.ilike('location', `%${market}%`);
    }
    
    const { data } = await query;
    
    let total = 0;
    let sold = 0;
    let sat = 0;
    
    (data || []).forEach(item => {
      total++;
      const status = item.status || '';
      // Only "Sale" status counts for the Sale card
      if (status === 'Sale') {
        sold++;
      }
      if (['Sat', 'Credit Fail', 'DQ'].includes(status)) {
        sat++;
      }
    });
    
    return { total, sold, sat };
  };

  // Calculate percentage change between two periods - include all known statuses
  const calculateComparison = (current: Record<string, number>, previous: Record<string, number>): StatusChange[] => {
    const changes: StatusChange[] = [];
    
    // Use ALL_STATUSES to ensure every status appears, even with 0 count
    ALL_STATUSES.forEach(status => {
      const currentCount = current[status] || 0;
      const previousCount = previous[status] || 0;
      
      let percentChange = 0;
      if (previousCount > 0) {
        percentChange = ((currentCount - previousCount) / previousCount) * 100;
      } else if (currentCount > 0) {
        percentChange = 100; // New status that didn't exist before
      }
      
      changes.push({ status, currentCount, previousCount, percentChange });
    });
    
    // Also include any statuses in the data that aren't in ALL_STATUSES
    const unknownStatuses = new Set([...Object.keys(current), ...Object.keys(previous)].filter(s => !ALL_STATUSES.includes(s)));
    unknownStatuses.forEach(status => {
      const currentCount = current[status] || 0;
      const previousCount = previous[status] || 0;
      
      let percentChange = 0;
      if (previousCount > 0) {
        percentChange = ((currentCount - previousCount) / previousCount) * 100;
      } else if (currentCount > 0) {
        percentChange = 100;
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
    
    // Same day last week and last month for status trends (same-day comparison)
    const sameDayLastWeekStr = format(subWeeks(today, 1), 'yyyy-MM-dd');
    const sameDayLastMonthStr = format(subMonths(today, 1), 'yyyy-MM-dd');
    
    // For Total/Sold/Sat cards - period totals comparison
    const weekStartStr = format(startOfWeek(today, { weekStartsOn: 1 }), 'yyyy-MM-dd');
    const lastWeekStartStr = format(startOfWeek(subWeeks(today, 1), { weekStartsOn: 1 }), 'yyyy-MM-dd');
    const lastWeekEndStr = format(subDays(startOfWeek(today, { weekStartsOn: 1 }), 1), 'yyyy-MM-dd');
    const monthStartStr = format(startOfMonth(today), 'yyyy-MM-dd');
    const lastMonthStartStr = format(startOfMonth(subMonths(today, 1)), 'yyyy-MM-dd');
    const lastMonthEndStr = format(subDays(startOfMonth(today), 1), 'yyyy-MM-dd');

    // Fetch current vs previous periods with current filters
    const market = selectedMarket !== 'all' ? selectedMarket : undefined;
    
    // For Status Trends: compare today vs yesterday, today vs same day last week, today vs same day last month
    const [todayCounts, yesterdayCounts, sameDayLastWeekCounts, sameDayLastMonthCounts] = await Promise.all([
      fetchStatusCounts(todayStr, todayStr, undefined, market),
      fetchStatusCounts(yesterdayStr, yesterdayStr, undefined, market),
      fetchStatusCounts(sameDayLastWeekStr, sameDayLastWeekStr, undefined, market),
      fetchStatusCounts(sameDayLastMonthStr, sameDayLastMonthStr, undefined, market),
    ]);

    // Status Trends now use same-day comparisons
    setDayComparison(calculateComparison(todayCounts, yesterdayCounts));
    setWeekComparison(calculateComparison(todayCounts, sameDayLastWeekCounts));
    setMonthComparison(calculateComparison(todayCounts, sameDayLastMonthCounts));
    
    // Fetch detailed breakdown data for summary cards
    const [
      todayApptsAll, yesterdayApptsAll,
      weekApptsAll, lastWeekApptsAll,
      monthApptsAll, lastMonthApptsAll,
      sameDayLastWeekAppts, sameDayLastMonthAppts
    ] = await Promise.all([
      fetchAppointmentsByStatusForPeriod(todayStr, todayStr, market),
      fetchAppointmentsByStatusForPeriod(yesterdayStr, yesterdayStr, market),
      fetchAppointmentsByStatusForPeriod(weekStartStr, todayStr, market),
      fetchAppointmentsByStatusForPeriod(lastWeekStartStr, lastWeekEndStr, market),
      fetchAppointmentsByStatusForPeriod(monthStartStr, todayStr, market),
      fetchAppointmentsByStatusForPeriod(lastMonthStartStr, lastMonthEndStr, market),
      fetchAppointmentsByStatusForPeriod(sameDayLastWeekStr, sameDayLastWeekStr, market),
      fetchAppointmentsByStatusForPeriod(sameDayLastMonthStr, sameDayLastMonthStr, market),
    ]);
    
    // Today Card breakdown - same-day comparisons
    setTodayCardBreakdown({
      todayCount: todayApptsAll.total,
      yesterdayCount: yesterdayApptsAll.total,
      sameDayLastWeekCount: sameDayLastWeekAppts.total,
      sameDayLastMonthCount: sameDayLastMonthAppts.total,
    });
    
    // Total/Sold/Sat cards - period totals comparison  
    setTotalBreakdown({
      todayCount: todayApptsAll.total,
      todayPrevCount: yesterdayApptsAll.total,
      weekCount: weekApptsAll.total,
      weekPrevCount: lastWeekApptsAll.total,
      monthCount: monthApptsAll.total,
      monthPrevCount: lastMonthApptsAll.total,
    });
    
    setSoldBreakdown({
      todayCount: todayApptsAll.sold,
      todayPrevCount: yesterdayApptsAll.sold,
      weekCount: weekApptsAll.sold,
      weekPrevCount: lastWeekApptsAll.sold,
      monthCount: monthApptsAll.sold,
      monthPrevCount: lastMonthApptsAll.sold,
    });
    
    setSatBreakdown({
      todayCount: todayApptsAll.sat,
      todayPrevCount: yesterdayApptsAll.sat,
      weekCount: weekApptsAll.sat,
      weekPrevCount: lastWeekApptsAll.sat,
      monthCount: monthApptsAll.sat,
      monthPrevCount: lastMonthApptsAll.sat,
    });
  };

  const fetchReport = async () => {
    setLoading(true);
    try {
      // Build query for appointments with filters - include customer data for names
      let query = supabase
        .from('appointments')
        .select(`
          id, customer_id, scheduled_at, status, notes,
          assigned_rep, location, lead_source, call_center_notes,
          customers(first_name, last_name)
        `);

      if (startDate) {
        query = query.gte('scheduled_at', `${startDate}T00:00:00`);
      }
      if (endDate) {
        query = query.lte('scheduled_at', `${endDate}T23:59:59`);
      }
      if (selectedMarket && selectedMarket !== 'all') {
        query = query.ilike('location', `%${selectedMarket}%`);
      }
      if (selectedLeadSource && selectedLeadSource !== 'all') {
        // Find lead source name from ID
        const leadSourceName = leadSources.find(ls => ls.id === selectedLeadSource)?.name;
        if (leadSourceName) {
          query = query.ilike('lead_source', `%${leadSourceName}%`);
        }
      }

      const { data: appointmentsData, error } = await query;

      if (error) {
        throw error;
      }

      // Store appointments for table
      setAppointments(appointmentsData || []);

      // Aggregate by status
      const statusCounts: Record<string, number> = {};
      for (const apt of appointmentsData || []) {
        const status = apt.status || "Unknown";
        statusCounts[status] = (statusCounts[status] || 0) + 1;
      }

      // Convert to sorted array
      const byStatus = Object.entries(statusCounts)
        .map(([status, count]) => ({ status, count }))
        .sort((a, b) => b.count - a.count);

      // Get unique locations for display
      const uniqueLocations = [...new Set((appointmentsData || []).map(a => a.location).filter(Boolean))];

      setReportData({
        total: appointmentsData?.length || 0,
        by_status: byStatus,
        filter_options: {
          reps: [],
          locations: uniqueLocations as string[],
          lead_sources: leadSources,
        },
      });
      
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
    setSelectedLeadSource("all");
    setSelectedMarket("all");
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
            <p className="text-muted-foreground">Appointment analytics and performance tracking</p>
          </div>
          <div className="flex items-center gap-2">
            <Button onClick={() => setScheduleDialogOpen(true)} className="gradient-valoa text-primary-foreground">
              <Plus className="w-4 h-4 mr-2" />
              Schedule Appointment
            </Button>
            <Button
              onClick={async () => {
                setSyncing(true);
                try {
                  const { data, error } = await supabase.functions.invoke('sync-monday-leads');
                  if (error) throw error;
                  toast({
                    title: "Sync Complete",
                    description: `Fetched ${data.total_fetched} items: ${data.updated} updated, ${data.created} created${data.errors > 0 ? `, ${data.errors} errors` : ''}`,
                  });
                  fetchReport();
                } catch (err) {
                  console.error("Sync error:", err);
                  toast({ title: "Sync Failed", description: String(err), variant: "destructive" });
                } finally {
                  setSyncing(false);
                }
              }}
              variant="outline"
              disabled={syncing}
            >
              <RefreshCw className={`w-4 h-4 mr-2 ${syncing ? 'animate-spin' : ''}`} />
              {syncing ? "Syncing..." : "Sync Monday Leads"}
            </Button>
            <Button onClick={fetchReport} variant="outline" disabled={loading}>
              <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>
        </div>

        <Tabs defaultValue="appointments" className="space-y-6">
          <TabsList>
            <TabsTrigger value="appointments">Appointments</TabsTrigger>
            <TabsTrigger value="leads">Leads</TabsTrigger>
          </TabsList>

          <TabsContent value="appointments" className="space-y-6">

        {/* Summary Cards - Today, Total Appointments, Sat, Sold */}
        {!loading && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <SummaryCard
              title="Today"
              total={todayCardBreakdown?.todayCount || 0}
              icon={<Sun className="w-6 h-6 text-amber-500" />}
              iconBgClass="bg-amber-500/10"
              todayBreakdown={todayCardBreakdown || undefined}
              isTodayCard={true}
            />
            
            <SummaryCard
              title="Total Appointments"
              total={reportData?.total || 0}
              icon={<Calendar className="w-6 h-6 text-primary" />}
              iconBgClass="bg-primary/10"
              breakdown={totalBreakdown || undefined}
            />
            
            <SummaryCard
              title="Sat (incl. DQ, Credit Fail)"
              total={getSatCount()}
              icon={<Users className="w-6 h-6 text-valoa-teal" />}
              iconBgClass="bg-valoa-teal/10"
              breakdown={satBreakdown || undefined}
            />
            
            <SummaryCard
              title="Sale"
              total={reportData?.by_status.find(s => s.status === "Sale")?.count || 0}
              icon={<TrendingUp className="w-6 h-6 text-valoa-mint" />}
              iconBgClass="bg-valoa-mint/10"
              breakdown={soldBreakdown || undefined}
            />
          </div>
        )}

        {/* Collapsible Filters */}
        <Collapsible open={filtersOpen} onOpenChange={setFiltersOpen}>
          <Card>
            <CollapsibleTrigger asChild>
              <CardHeader className="cursor-pointer hover:bg-muted/50 transition-colors">
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <Filter className="w-5 h-5" />
                    Filters
                  </CardTitle>
                  <ChevronDown className={`w-5 h-5 transition-transform ${filtersOpen ? 'rotate-180' : ''}`} />
                </div>
              </CardHeader>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <CardContent className="pt-0">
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
                    <Label>Lead Source</Label>
                    <Select value={selectedLeadSource} onValueChange={setSelectedLeadSource}>
                      <SelectTrigger>
                        <SelectValue placeholder="All Sources" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Sources</SelectItem>
                        {leadSources.map((source) => (
                          <SelectItem key={source.id} value={source.id}>{source.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Market</Label>
                    <Select value={selectedMarket} onValueChange={setSelectedMarket}>
                      <SelectTrigger>
                        <SelectValue placeholder="All Markets" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Markets</SelectItem>
                        {MARKETS.map((market) => (
                          <SelectItem key={market} value={market}>{market}</SelectItem>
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
            </CollapsibleContent>
          </Card>
        </Collapsible>

        {/* Status Ticker Cards - Mobile uses horizontal scroll */}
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
              {isMobile ? (
                <MobileStatusTickerSection
                  dayData={dayComparison}
                  weekData={weekComparison}
                  monthData={monthComparison}
                />
              ) : (
                <StatusTickerSection
                  dayData={dayComparison}
                  weekData={weekComparison}
                  monthData={monthComparison}
                />
              )}
            </CardContent>
          </Card>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <>

            {/* Chart, Table, and Close Ratio */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Pie Chart - Centered with legend below */}
              <Card className="h-[360px] flex flex-col">
                <CardHeader className="pb-2 flex-shrink-0">
                  <CardTitle className="text-base">Status Distribution</CardTitle>
                </CardHeader>
                <CardContent className="flex-1">
                  {chartData.length > 0 ? (
                    <div className="h-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={chartData}
                            cx="50%"
                            cy="40%"
                            innerRadius={45}
                            outerRadius={70}
                            paddingAngle={2}
                            dataKey="value"
                          >
                            {chartData.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={entry.fill} />
                            ))}
                          </Pie>
                          <Tooltip formatter={(value: number, name: string) => [`${value}`, name]} />
                          <Legend 
                            layout="horizontal"
                            align="center"
                            verticalAlign="bottom"
                            wrapperStyle={{ fontSize: '10px', paddingTop: '10px' }}
                            formatter={(value) => <span className="text-foreground">{value}</span>}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                  ) : (
                    <div className="flex items-center justify-center h-full text-muted-foreground">
                      No data available
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Status Table */}
              <Card className="h-[360px] flex flex-col">
                <CardHeader className="pb-2 flex-shrink-0">
                  <CardTitle className="text-base">Status Breakdown</CardTitle>
                </CardHeader>
                <CardContent className="overflow-auto flex-1">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Count</TableHead>
                        <TableHead className="text-right">%</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {reportData?.by_status.map((item) => (
                        <TableRow key={item.status}>
                          <TableCell className="py-2">
                            <Badge 
                              variant="secondary"
                              className="text-xs"
                              style={{ 
                                backgroundColor: `${getStatusColor(item.status)}20`,
                                color: getStatusColor(item.status),
                              }}
                            >
                              {item.status}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right font-medium py-2">
                            {item.count}
                          </TableCell>
                          <TableCell className="text-right text-muted-foreground py-2 text-sm">
                            {reportData.total > 0 
                              ? `${((item.count / reportData.total) * 100).toFixed(1)}%`
                              : "0%"
                            }
                          </TableCell>
                        </TableRow>
                      ))}
                      {(!reportData?.by_status || reportData.by_status.length === 0) && (
                        <TableRow>
                          <TableCell colSpan={3} className="text-center text-muted-foreground py-4">
                            No data
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>

              {/* Close Ratio by Lead Source */}
              <Card className="h-[360px] flex flex-col">
                <CardHeader className="pb-2 flex-shrink-0">
                  <CardTitle className="text-base">Close Ratio by Lead Source</CardTitle>
                  <CardDescription className="text-xs">Sale vs All Appointments</CardDescription>
                </CardHeader>
                <CardContent className="overflow-auto flex-1">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Lead Source</TableHead>
                        <TableHead className="text-right">Sale</TableHead>
                        <TableHead className="text-right">Total</TableHead>
                        <TableHead className="text-right">Ratio</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(() => {
                        // Calculate close ratios by lead source
                        const leadSourceStats: Record<string, { sold: number; total: number }> = {};
                        appointments.forEach(appt => {
                          const source = appt.lead_source || 'Unknown';
                          if (!leadSourceStats[source]) {
                            leadSourceStats[source] = { sold: 0, total: 0 };
                          }
                          leadSourceStats[source].total++;
                          // Only "Sale" status counts
                          if (appt.status === 'Sale') {
                            leadSourceStats[source].sold++;
                          }
                        });
                        
                        const sortedSources = Object.entries(leadSourceStats)
                          .sort((a, b) => b[1].total - a[1].total);
                        
                        if (sortedSources.length === 0) {
                          return (
                            <TableRow>
                              <TableCell colSpan={4} className="text-center text-muted-foreground py-4">
                                No data
                              </TableCell>
                            </TableRow>
                          );
                        }
                        
                        return sortedSources.map(([source, stats]) => {
                          const ratio = stats.total > 0 ? ((stats.sold / stats.total) * 100).toFixed(1) : '0.0';
                          return (
                            <TableRow key={source}>
                              <TableCell className="py-2 font-medium text-sm">{source}</TableCell>
                              <TableCell className="text-right py-2 text-green-600 font-medium">{stats.sold}</TableCell>
                              <TableCell className="text-right py-2 text-muted-foreground">{stats.total}</TableCell>
                              <TableCell className="text-right py-2">
                                <Badge 
                                  variant="secondary" 
                                  className="text-xs"
                                  style={{
                                    backgroundColor: parseFloat(ratio) >= 20 ? '#22c55e20' : parseFloat(ratio) >= 10 ? '#f59e0b20' : '#6b728020',
                                    color: parseFloat(ratio) >= 20 ? '#22c55e' : parseFloat(ratio) >= 10 ? '#f59e0b' : '#6b7280',
                                  }}
                                >
                                  {ratio}%
                                </Badge>
                              </TableCell>
                            </TableRow>
                          );
                        });
                      })()}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            </div>

            {/* All Appointments - Mobile shows simplified list, Desktop shows table */}
            {isMobile ? (
              <Card>
                <CardHeader>
                  <CardTitle>All Appointments</CardTitle>
                  <CardDescription>Tap a name to view customer record</CardDescription>
                </CardHeader>
                <CardContent>
                  <MobileAppointmentsList appointments={appointments} />
                </CardContent>
              </Card>
            ) : (
              <AppointmentsTable appointments={appointments} />
            )}
          </>
        )}
          </TabsContent>

          <TabsContent value="leads">
            <MarketingLeadsTab />
          </TabsContent>
        </Tabs>
        
        {/* Schedule Appointment Dialog */}
        <ScheduleAppointmentDialog 
          open={scheduleDialogOpen} 
          onOpenChange={setScheduleDialogOpen}
          onSuccess={fetchReport}
        />
      </div>
    </MainLayout>
  );
}
