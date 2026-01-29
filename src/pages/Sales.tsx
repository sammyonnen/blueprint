import { useState, useEffect } from "react";
import { MainLayout } from "@/components/layout/MainLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  User, 
  Calculator, 
  Send, 
  Sun,
  UserPlus,
  Search,
  Phone,
  MapPin,
  Eye,
  Calendar,
  Clock,
  Trophy,
  TrendingUp,
  Target,
  Award,
  Medal,
  Crown,
  Plus,
  ChevronLeft,
  ChevronRight
} from "lucide-react";
import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from "recharts";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { useNavigate } from "react-router-dom";
import { z } from "zod";
import { format, startOfMonth, endOfMonth, startOfYear, subMonths, addMonths } from "date-fns";

// Lead entry validation schema
const leadSchema = z.object({
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  address: z.string().min(1, "Address is required"),
  email: z.string().email("Invalid email").optional().or(z.literal("")),
  phone: z.string().optional().or(z.literal("")),
  leadSourceId: z.string().min(1, "Lead source is required"),
  assignedRepId: z.string().min(1, "Assigned rep is required"),
  office: z.string().min(1, "Office is required")
}).refine(
  (data) => data.email || data.phone,
  { message: "Either email or phone is required", path: ["email"] }
);

interface Customer {
  id: string;
  first_name: string;
  last_name: string;
  email: string | null;
  phone: string | null;
  address: string;
  city: string | null;
  state: string | null;
  lead_status: string | null;
  lead_source_id: string | null;
}

interface LeadSource {
  id: string;
  name: string;
}

interface Profile {
  id: string;
  first_name: string | null;
  last_name: string | null;
  email: string;
  office: string | null;
}

interface SalesRep {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  market: string | null;
  rep_type: string;
  sales_org_id: string | null;
  sales_org?: {
    name: string;
  } | null;
}

interface Project {
  id: string;
  sales_rep_name: string | null;
  sales_rep_email: string | null;
  system_size: number | null;
  sold_date: string | null;
  deal_status: string | null;
  finance_type: string | null;
}

interface Appointment {
  id: string;
  customer_id: string;
  sales_rep_id: string | null;
  scheduled_at: string;
  status: string | null;
  type: string | null;
  customer?: Customer;
}

interface MondayAppointment {
  id: string;
  monday_item_id: string;
  name: string | null;
  status: string | null;
  appointment_date: string | null;
  appointment_time: string | null;
  assigned_rep: string | null;
  location: string | null;
  call_center_notes: string | null;
  rep_notes: string | null;
  language: string | null;
  customer_id: string | null;
  customer?: Customer;
}

interface RepStats {
  name: string;
  email: string | null;
  market: string | null;
  salesCount: number;
  totalKw: number;
  avgSystemSize: number;
  cancelRate: number;
}

const APPOINTMENT_STATUS_COLORS: Record<string, string> = {
  'Scheduled': '#3b82f6',
  'Solar': '#10b981',
  'Sat': '#10b981',
  'Canceled': '#ef4444',
  'No Sale': '#f59e0b',
  'Reschedule - CC': '#6366f1',
  'Reschedule - SR': '#8b5cf6',
  'Re-Scheduled': '#a78bfa',
  'Sale': '#22c55e',
  'Credit Fail': '#f97316',
  'No Show': '#6b7280',
  'DQ': '#dc2626',
  'Virtual': '#0ea5e9'
};

export default function Sales() {
  const navigate = useNavigate();
  const { user, profile: currentProfile } = useAuth();
  const { toast } = useToast();

  // Lead Entry
  const [isLeadOpen, setIsLeadOpen] = useState(false);
  const [leadSources, setLeadSources] = useState<LeadSource[]>([]);
  const [reps, setReps] = useState<Profile[]>([]);
  const [leadForm, setLeadForm] = useState({
    firstName: "",
    lastName: "",
    address: "",
    email: "",
    phone: "",
    leadSourceId: "",
    assignedRepId: "",
    office: ""
  });
  const [leadErrors, setLeadErrors] = useState<Record<string, string>>({});
  const [leadSubmitting, setLeadSubmitting] = useState(false);

  // Appointment Scheduling
  const [isAppointmentOpen, setIsAppointmentOpen] = useState(false);
  const [appointmentForm, setAppointmentForm] = useState({
    customerId: "",
    repId: "",
    date: "",
    time: ""
  });
  const [appointmentSubmitting, setAppointmentSubmitting] = useState(false);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [mondayAppointments, setMondayAppointments] = useState<MondayAppointment[]>([]);
  // Leaderboard data
  const [salesReps, setSalesReps] = useState<SalesRep[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [leaderboardPeriod, setLeaderboardPeriod] = useState<'month' | 'year'>('month');
  
  // Selected month for viewing previous months
  const [selectedDate, setSelectedDate] = useState(new Date());

  useEffect(() => {
    fetchInitialData();
  }, []);

  const fetchInitialData = async () => {
    setLoading(true);
    try {
      // Fetch lead sources
      const { data: sourcesData } = await supabase
        .from('lead_sources')
        .select('*')
        .eq('is_active', true);
      setLeadSources(sourcesData || []);

      // Fetch reps (profiles)
      const { data: repsData } = await supabase
        .from('profiles')
        .select('id, first_name, last_name, email, office')
        .eq('is_active', true);
      setReps(repsData || []);

      // Fetch sales reps with orgs (including market)
      const { data: salesRepsData } = await supabase
        .from('sales_reps')
        .select(`
          *,
          sales_orgs(name)
        `)
        .eq('is_active', true);
      setSalesReps((salesRepsData || []).map(sr => ({
        ...sr,
        sales_org: sr.sales_orgs
      })));

      // Fetch ALL projects for the year (we'll filter by selected month/year in calculateRepStats)
      const startDate = startOfYear(new Date()).toISOString();
      const { data: projectsData } = await supabase
        .from('projects')
        .select('id, sales_rep_name, sales_rep_email, system_size, sold_date, deal_status, finance_type')
        .gte('sold_date', startDate);
      setProjects(projectsData || []);

      // Fetch leads/customers for appointment scheduling
      const { data: customersData } = await supabase
        .from('customers')
        .select('*')
        .eq('is_lead', true)
        .order('last_name');
      setCustomers(customersData || []);

      // Fetch appointments for selected month
      const monthStart = startOfMonth(selectedDate).toISOString();
      const monthEnd = endOfMonth(selectedDate).toISOString();
      const { data: appointmentsData } = await supabase
        .from('appointments')
        .select('*, customer:customers(*)')
        .gte('scheduled_at', monthStart)
        .lte('scheduled_at', monthEnd);
      setAppointments((appointmentsData || []).map(a => ({
        ...a,
        customer: Array.isArray(a.customer) ? a.customer[0] : a.customer
      })));
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  // Refetch appointments when selected date changes
  useEffect(() => {
    const fetchAppointments = async () => {
      const monthStart = startOfMonth(selectedDate);
      const monthEnd = endOfMonth(selectedDate);
      const startStr = format(monthStart, 'yyyy-MM-dd');
      const endStr = format(monthEnd, 'yyyy-MM-dd');
      
      // Fetch monday appointments for the selected month
      const { data: mondayData } = await supabase
        .from('monday_appointments')
        .select('*, customer:customers(*)')
        .gte('appointment_date', startStr)
        .lte('appointment_date', endStr)
        .order('appointment_date', { ascending: false });
      
      setMondayAppointments((mondayData || []).map(a => ({
        ...a,
        customer: Array.isArray(a.customer) ? a.customer[0] : a.customer
      })));
    };
    fetchAppointments();
  }, [selectedDate]);

  // Get rep market from salesReps array based on email match
  const getRepMarket = (repEmail: string | null): string | null => {
    if (!repEmail) return null;
    const matchingRep = salesReps.find(sr => sr.email?.toLowerCase() === repEmail.toLowerCase());
    return matchingRep?.market || null;
  };

  // Calculate rep statistics based on selected date
  const calculateRepStats = (): RepStats[] => {
    const startDate = leaderboardPeriod === 'month' 
      ? startOfMonth(selectedDate)
      : startOfYear(selectedDate);
    const endDate = leaderboardPeriod === 'month'
      ? endOfMonth(selectedDate)
      : new Date();

    // Filter projects by the selected period
    const periodProjects = projects.filter(p => {
      if (!p.sold_date) return false;
      const soldDate = new Date(p.sold_date);
      return soldDate >= startDate && soldDate <= endDate;
    });

    const repStatsMap = new Map<string, RepStats>();

    periodProjects.forEach(p => {
      const repKey = p.sales_rep_email || p.sales_rep_name || 'Unknown';
      const existing = repStatsMap.get(repKey) || {
        name: p.sales_rep_name || 'Unknown',
        email: p.sales_rep_email,
        market: getRepMarket(p.sales_rep_email),
        salesCount: 0,
        totalKw: 0,
        avgSystemSize: 0,
        cancelRate: 0
      };

      existing.salesCount++;
      existing.totalKw += (p.system_size || 0) / 1000; // Convert to kW

      repStatsMap.set(repKey, existing);
    });

    // Calculate averages and cancel rates
    repStatsMap.forEach((stats, key) => {
      stats.avgSystemSize = stats.salesCount > 0 ? stats.totalKw / stats.salesCount : 0;
      
      const repProjects = periodProjects.filter(p => 
        (p.sales_rep_email || p.sales_rep_name) === key
      );
      const cancelledCount = repProjects.filter(p => 
        p.deal_status === 'Cancelled' || p.deal_status === 'Voided'
      ).length;
      stats.cancelRate = repProjects.length > 0 
        ? Math.round((cancelledCount / repProjects.length) * 100)
        : 0;
    });

    return Array.from(repStatsMap.values())
      .sort((a, b) => b.totalKw - a.totalKw);
  };

  const repStats = calculateRepStats();

  // Summary stats
  const periodLabel = leaderboardPeriod === 'month' 
    ? format(selectedDate, 'MMMM yyyy') 
    : format(selectedDate, 'yyyy');
  const totalSales = repStats.reduce((sum, r) => sum + r.salesCount, 0);
  const totalKw = repStats.reduce((sum, r) => sum + r.totalKw, 0);

  // Navigate months/years
  const navigatePeriod = (direction: 'prev' | 'next') => {
    if (leaderboardPeriod === 'month') {
      setSelectedDate(prev => direction === 'prev' ? subMonths(prev, 1) : addMonths(prev, 1));
    } else {
      setSelectedDate(prev => {
        const newDate = new Date(prev);
        newDate.setFullYear(prev.getFullYear() + (direction === 'prev' ? -1 : 1));
        return newDate;
      });
    }
  };

  // Marketing metrics
  const getLeadSourceMetrics = () => {
    const metrics: Record<string, { 
      name: string;
      appointmentsSet: number; 
      satCount: number;
      statusBreakdown: Record<string, number>;
    }> = {};

    leadSources.forEach(source => {
      metrics[source.id] = {
        name: source.name,
        appointmentsSet: 0,
        satCount: 0,
        statusBreakdown: {}
      };
    });

    // Get customers by lead source, then count appointments
    customers.forEach(customer => {
      if (customer.lead_source_id && metrics[customer.lead_source_id]) {
        const customerAppointments = appointments.filter(a => a.customer_id === customer.id);
        metrics[customer.lead_source_id].appointmentsSet += customerAppointments.length;
        
        customerAppointments.forEach(apt => {
          const status = apt.status || 'Scheduled';
          metrics[customer.lead_source_id].statusBreakdown[status] = 
            (metrics[customer.lead_source_id].statusBreakdown[status] || 0) + 1;
          if (status === 'Sat' || status === 'Sale') {
            metrics[customer.lead_source_id].satCount++;
          }
        });
      }
    });

    return Object.entries(metrics).map(([id, data]) => ({
      id,
      ...data,
      satRatio: data.appointmentsSet > 0 
        ? Math.round((data.satCount / data.appointmentsSet) * 100) 
        : 0
    }));
  };

  const leadSourceMetrics = getLeadSourceMetrics();

  // Appointment status pie chart data - use monday appointments
  const getAppointmentStatusData = () => {
    const statusCounts: Record<string, number> = {};
    mondayAppointments.forEach(apt => {
      const status = apt.status || 'Scheduled';
      statusCounts[status] = (statusCounts[status] || 0) + 1;
    });
    return Object.entries(statusCounts).map(([name, value]) => ({
      name,
      value,
      color: APPOINTMENT_STATUS_COLORS[name] || '#6b7280'
    }));
  };

  const appointmentStatusData = getAppointmentStatusData();

  const handleLeadSubmit = async () => {
    setLeadErrors({});

    const result = leadSchema.safeParse(leadForm);
    if (!result.success) {
      const errors: Record<string, string> = {};
      result.error.errors.forEach(err => {
        if (err.path[0]) errors[err.path[0].toString()] = err.message;
      });
      setLeadErrors(errors);
      return;
    }

    setLeadSubmitting(true);
    try {
      const { error } = await supabase
        .from('customers')
        .insert({
          first_name: leadForm.firstName,
          last_name: leadForm.lastName,
          address: leadForm.address,
          email: leadForm.email || null,
          phone: leadForm.phone || null,
          lead_source_id: leadForm.leadSourceId,
          assigned_rep_id: leadForm.assignedRepId,
          office: leadForm.office,
          is_lead: true,
          lead_status: 'Scheduled'
        });

      if (error) throw error;

      toast({
        title: "Lead created",
        description: `${leadForm.firstName} ${leadForm.lastName} has been added`
      });

      setLeadForm({
        firstName: "",
        lastName: "",
        address: "",
        email: "",
        phone: "",
        leadSourceId: "",
        assignedRepId: "",
        office: ""
      });
      setIsLeadOpen(false);
      fetchInitialData();
    } catch (error) {
      console.error('Lead creation error:', error);
      toast({
        title: "Failed to create lead",
        variant: "destructive"
      });
    } finally {
      setLeadSubmitting(false);
    }
  };

  const handleScheduleAppointment = async () => {
    if (!appointmentForm.customerId || !appointmentForm.repId || !appointmentForm.date || !appointmentForm.time) {
      toast({
        title: "Missing required fields",
        description: "Please fill in all required fields",
        variant: "destructive"
      });
      return;
    }

    setAppointmentSubmitting(true);

    try {
      const scheduledAt = new Date(`${appointmentForm.date}T${appointmentForm.time}`);

      const { error: dbError } = await supabase
        .from('appointments')
        .insert({
          customer_id: appointmentForm.customerId,
          sales_rep_id: appointmentForm.repId,
          scheduled_at: scheduledAt.toISOString(),
          type: 'consultation',
          status: 'Scheduled'
        });

      if (dbError) throw dbError;

      toast({
        title: "Appointment scheduled",
        description: "The appointment has been created"
      });

      setAppointmentForm({ customerId: "", repId: "", date: "", time: "" });
      setIsAppointmentOpen(false);
      fetchInitialData();
    } catch (error) {
      console.error('Appointment scheduling error:', error);
      toast({
        title: "Failed to schedule appointment",
        variant: "destructive"
      });
    } finally {
      setAppointmentSubmitting(false);
    }
  };

  const getRankIcon = (index: number) => {
    if (index === 0) return <Crown className="w-5 h-5 text-valoa-gold" />;
    if (index === 1) return <Medal className="w-5 h-5 text-gray-400" />;
    if (index === 2) return <Award className="w-5 h-5 text-amber-600" />;
    return <span className="w-5 h-5 text-center text-muted-foreground">{index + 1}</span>;
  };

  // Period navigation component
  const PeriodNavigation = () => (
    <div className="flex items-center gap-2">
      <Button
        variant="outline"
        size="icon"
        onClick={() => navigatePeriod('prev')}
      >
        <ChevronLeft className="w-4 h-4" />
      </Button>
      <span className="text-sm font-medium min-w-[120px] text-center">
        {periodLabel}
      </span>
      <Button
        variant="outline"
        size="icon"
        onClick={() => navigatePeriod('next')}
        disabled={selectedDate >= new Date()}
      >
        <ChevronRight className="w-4 h-4" />
      </Button>
    </div>
  );

  return (
    <MainLayout>
      <div className="p-4 md:p-8 space-y-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 rounded-lg bg-valoa-gold/20 flex items-center justify-center">
                <Send className="w-5 h-5 text-valoa-gold" />
              </div>
              <h1 className="text-2xl md:text-3xl font-bold text-foreground">Sales</h1>
            </div>
            <p className="text-muted-foreground">
              Leaderboards, marketing metrics, and resources for the sales team
            </p>
          </div>
        </div>

        {/* Main Tabs: Dashboard vs Marketing */}
        <Tabs defaultValue="dashboard" className="space-y-6">
          <TabsList>
            <TabsTrigger value="dashboard">Dashboard</TabsTrigger>
            <TabsTrigger value="marketing">Marketing</TabsTrigger>
          </TabsList>

          {/* Dashboard Tab */}
          <TabsContent value="dashboard" className="space-y-6">
            {/* Period Toggle and Navigation */}
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-2">
                <Button
                  variant={leaderboardPeriod === 'month' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setLeaderboardPeriod('month')}
                >
                  Monthly
                </Button>
                <Button
                  variant={leaderboardPeriod === 'year' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setLeaderboardPeriod('year')}
                >
                  Yearly
                </Button>
              </div>
              <PeriodNavigation />
            </div>

            {/* Summary Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-valoa-gold/20">
                      <Trophy className="w-5 h-5 text-valoa-gold" />
                    </div>
                    <div>
                      <p className="text-2xl font-bold">{totalKw.toFixed(1)} kW</p>
                      <p className="text-xs text-muted-foreground">Total Sold ({periodLabel})</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-valoa-teal/20">
                      <Target className="w-5 h-5 text-valoa-teal" />
                    </div>
                    <div>
                      <p className="text-2xl font-bold">{totalSales}</p>
                      <p className="text-xs text-muted-foreground">Total Sales</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-valoa-mint/20">
                      <TrendingUp className="w-5 h-5 text-valoa-mint" />
                    </div>
                    <div>
                      <p className="text-2xl font-bold">{repStats.length}</p>
                      <p className="text-xs text-muted-foreground">Active Reps</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-valoa-orange/20">
                      <Sun className="w-5 h-5 text-valoa-orange" />
                    </div>
                    <div>
                      <p className="text-2xl font-bold">{totalSales > 0 ? (totalKw / totalSales).toFixed(1) : 0} kW</p>
                      <p className="text-xs text-muted-foreground">Avg System Size</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Leaderboard */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Trophy className="w-5 h-5 text-valoa-gold" />
                  Sales Leaderboard
                </CardTitle>
                <CardDescription>Top performers by total kW sold</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {repStats.slice(0, 10).map((rep, index) => (
                    <div 
                      key={rep.email || rep.name} 
                      className={`flex items-center gap-4 p-3 rounded-lg ${index < 3 ? 'bg-muted/50' : ''}`}
                    >
                      <div className="w-8 flex justify-center">
                        {getRankIcon(index)}
                      </div>
                      <div className="flex-1">
                        <p className="font-medium">{rep.name}</p>
                        <p className="text-xs text-muted-foreground">{rep.market || 'No market'}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold">{rep.totalKw.toFixed(1)} kW</p>
                        <p className="text-xs text-muted-foreground">{rep.salesCount} sales</p>
                      </div>
                      <Badge variant={rep.cancelRate > 20 ? "destructive" : "secondary"}>
                        {rep.cancelRate}% cancel
                      </Badge>
                    </div>
                  ))}
                  {repStats.length === 0 && (
                    <p className="text-center text-muted-foreground py-8">No sales data for this period</p>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Rep Directory */}
            <Card>
              <CardHeader>
                <CardTitle>Rep Directory</CardTitle>
                <CardDescription>All active sales representatives</CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead className="hidden md:table-cell">Email</TableHead>
                      <TableHead className="hidden lg:table-cell">Phone</TableHead>
                      <TableHead>Market</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead className="hidden md:table-cell">Organization</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {salesReps.map((rep) => (
                      <TableRow key={rep.id}>
                        <TableCell className="font-medium">{rep.name}</TableCell>
                        <TableCell className="hidden md:table-cell">{rep.email}</TableCell>
                        <TableCell className="hidden lg:table-cell">{rep.phone}</TableCell>
                        <TableCell>{rep.market || '-'}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className="capitalize">{rep.rep_type}</Badge>
                        </TableCell>
                        <TableCell className="hidden md:table-cell">{rep.sales_org?.name || '-'}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Marketing Tab */}
          <TabsContent value="marketing" className="space-y-6">
            {/* Period Navigation for Marketing */}
            <div className="flex flex-wrap items-center gap-4">
              <PeriodNavigation />
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap gap-3">
              <Button onClick={() => setIsLeadOpen(true)} className="gradient-valoa text-primary-foreground">
                <UserPlus className="w-4 h-4 mr-2" />
                Manual Lead Entry
              </Button>
              <Button onClick={() => setIsAppointmentOpen(true)} variant="outline">
                <Calendar className="w-4 h-4 mr-2" />
                Manual Appointment Entry
              </Button>
            </div>

            {/* Appointment Status Pie Chart */}
            <div className="grid lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle>Appointment Statuses - {format(selectedDate, 'MMMM yyyy')}</CardTitle>
                  <CardDescription>Distribution of appointment outcomes</CardDescription>
                </CardHeader>
                <CardContent className="h-[300px]">
                  {appointmentStatusData.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={appointmentStatusData}
                          cx="50%"
                          cy="50%"
                          outerRadius={100}
                          dataKey="value"
                          label={({ name, value }) => `${name}: ${value}`}
                        >
                          {appointmentStatusData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="flex items-center justify-center h-full text-muted-foreground">
                      No appointments for {format(selectedDate, 'MMMM yyyy')}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Summary Stats */}
              <Card>
                <CardHeader>
                  <CardTitle>Monthly Overview - {format(selectedDate, 'MMMM yyyy')}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="p-4 rounded-lg bg-muted/50">
                      <p className="text-2xl font-bold">{mondayAppointments.length}</p>
                      <p className="text-sm text-muted-foreground">Total Appointments</p>
                    </div>
                    <div className="p-4 rounded-lg bg-muted/50">
                      <p className="text-2xl font-bold">
                        {mondayAppointments.filter(a => a.status === 'Solar' || a.status === 'Sale').length}
                      </p>
                      <p className="text-sm text-muted-foreground">Solar / Sales</p>
                    </div>
                    <div className="p-4 rounded-lg bg-muted/50">
                      <p className="text-2xl font-bold">
                        {mondayAppointments.filter(a => a.status === 'No Show').length}
                      </p>
                      <p className="text-sm text-muted-foreground">No Shows</p>
                    </div>
                    <div className="p-4 rounded-lg bg-muted/50">
                      <p className="text-2xl font-bold">
                        {mondayAppointments.filter(a => a.status === 'DQ').length}
                      </p>
                      <p className="text-sm text-muted-foreground">DQ</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Lead Source Metrics */}
            <Card>
              <CardHeader>
                <CardTitle>Lead Source Performance</CardTitle>
                <CardDescription>Metrics by marketing channel</CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Lead Source</TableHead>
                      <TableHead className="text-right">Appointments Set</TableHead>
                      <TableHead className="text-right">Sat / Sales</TableHead>
                      <TableHead className="text-right">Sat Ratio</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {leadSourceMetrics.map((source) => (
                      <TableRow key={source.id}>
                        <TableCell className="font-medium">{source.name}</TableCell>
                        <TableCell className="text-right">{source.appointmentsSet}</TableCell>
                        <TableCell className="text-right">{source.satCount}</TableCell>
                        <TableCell className="text-right">
                          <Badge variant={source.satRatio >= 50 ? "default" : "secondary"}>
                            {source.satRatio}%
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                    {leadSourceMetrics.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={4} className="text-center text-muted-foreground">
                          No lead sources configured
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* Lead Entry Dialog */}
        <Dialog open={isLeadOpen} onOpenChange={setIsLeadOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Manual Lead Entry</DialogTitle>
              <DialogDescription>Add a new lead to the system</DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>First Name *</Label>
                  <Input 
                    value={leadForm.firstName}
                    onChange={(e) => setLeadForm(prev => ({ ...prev, firstName: e.target.value }))}
                  />
                  {leadErrors.firstName && <p className="text-xs text-destructive">{leadErrors.firstName}</p>}
                </div>
                <div className="space-y-2">
                  <Label>Last Name *</Label>
                  <Input 
                    value={leadForm.lastName}
                    onChange={(e) => setLeadForm(prev => ({ ...prev, lastName: e.target.value }))}
                  />
                  {leadErrors.lastName && <p className="text-xs text-destructive">{leadErrors.lastName}</p>}
                </div>
              </div>
              <div className="space-y-2">
                <Label>Address *</Label>
                <Input 
                  value={leadForm.address}
                  onChange={(e) => setLeadForm(prev => ({ ...prev, address: e.target.value }))}
                />
                {leadErrors.address && <p className="text-xs text-destructive">{leadErrors.address}</p>}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>Email</Label>
                  <Input 
                    type="email"
                    value={leadForm.email}
                    onChange={(e) => setLeadForm(prev => ({ ...prev, email: e.target.value }))}
                  />
                  {leadErrors.email && <p className="text-xs text-destructive">{leadErrors.email}</p>}
                </div>
                <div className="space-y-2">
                  <Label>Phone</Label>
                  <Input 
                    value={leadForm.phone}
                    onChange={(e) => setLeadForm(prev => ({ ...prev, phone: e.target.value }))}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Lead Source *</Label>
                <Select value={leadForm.leadSourceId} onValueChange={(v) => setLeadForm(prev => ({ ...prev, leadSourceId: v }))}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select source" />
                  </SelectTrigger>
                  <SelectContent>
                    {leadSources.map(s => (
                      <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {leadErrors.leadSourceId && <p className="text-xs text-destructive">{leadErrors.leadSourceId}</p>}
              </div>
              <div className="space-y-2">
                <Label>Assigned Rep *</Label>
                <Select value={leadForm.assignedRepId} onValueChange={(v) => setLeadForm(prev => ({ ...prev, assignedRepId: v }))}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select rep" />
                  </SelectTrigger>
                  <SelectContent>
                    {reps.map(r => (
                      <SelectItem key={r.id} value={r.id}>{r.first_name} {r.last_name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {leadErrors.assignedRepId && <p className="text-xs text-destructive">{leadErrors.assignedRepId}</p>}
              </div>
              <div className="space-y-2">
                <Label>Office *</Label>
                <Select value={leadForm.office} onValueChange={(v) => setLeadForm(prev => ({ ...prev, office: v }))}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select office" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="KC">KC</SelectItem>
                    <SelectItem value="STL">STL</SelectItem>
                    <SelectItem value="Wichita">Wichita</SelectItem>
                  </SelectContent>
                </Select>
                {leadErrors.office && <p className="text-xs text-destructive">{leadErrors.office}</p>}
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <Button variant="outline" onClick={() => setIsLeadOpen(false)}>Cancel</Button>
                <Button onClick={handleLeadSubmit} disabled={leadSubmitting}>
                  {leadSubmitting ? 'Creating...' : 'Create Lead'}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Appointment Entry Dialog */}
        <Dialog open={isAppointmentOpen} onOpenChange={setIsAppointmentOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Manual Appointment Entry</DialogTitle>
              <DialogDescription>Schedule an appointment for a lead</DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Customer *</Label>
                <Select value={appointmentForm.customerId} onValueChange={(v) => setAppointmentForm(prev => ({ ...prev, customerId: v }))}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select customer" />
                  </SelectTrigger>
                  <SelectContent>
                    {customers.map(c => (
                      <SelectItem key={c.id} value={c.id}>{c.first_name} {c.last_name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Sales Rep *</Label>
                <Select value={appointmentForm.repId} onValueChange={(v) => setAppointmentForm(prev => ({ ...prev, repId: v }))}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select rep" />
                  </SelectTrigger>
                  <SelectContent>
                    {reps.map(r => (
                      <SelectItem key={r.id} value={r.id}>{r.first_name} {r.last_name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>Date *</Label>
                  <Input 
                    type="date"
                    value={appointmentForm.date}
                    onChange={(e) => setAppointmentForm(prev => ({ ...prev, date: e.target.value }))}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Time *</Label>
                  <Input 
                    type="time"
                    value={appointmentForm.time}
                    onChange={(e) => setAppointmentForm(prev => ({ ...prev, time: e.target.value }))}
                  />
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <Button variant="outline" onClick={() => setIsAppointmentOpen(false)}>Cancel</Button>
                <Button onClick={handleScheduleAppointment} disabled={appointmentSubmitting}>
                  {appointmentSubmitting ? 'Scheduling...' : 'Schedule Appointment'}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </MainLayout>
  );
}
