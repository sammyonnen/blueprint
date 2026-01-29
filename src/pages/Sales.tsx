import { useState, useEffect } from "react";
import { MainLayout } from "@/components/layout/MainLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from "@/components/ui/dialog";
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
  Crown
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { useNavigate } from "react-router-dom";
import { z } from "zod";
import { format, startOfMonth, endOfMonth, startOfYear, subMonths } from "date-fns";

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

interface RepStats {
  name: string;
  email: string | null;
  salesCount: number;
  totalKw: number;
  avgSystemSize: number;
  cancelRate: number;
}

export default function Sales() {
  const navigate = useNavigate();
  const { user, profile: currentProfile } = useAuth();
  const { toast } = useToast();

  // Customer Lookup
  const [customerSearch, setCustomerSearch] = useState("");
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);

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
    date: "",
    time: ""
  });
  const [appointmentSubmitting, setAppointmentSubmitting] = useState(false);
  const [webhookUrl, setWebhookUrl] = useState("");

  // Leaderboard data
  const [salesReps, setSalesReps] = useState<SalesRep[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [leaderboardPeriod, setLeaderboardPeriod] = useState<'month' | 'year'>('month');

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

      // Fetch sales reps with orgs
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

      // Fetch projects for stats
      const startDate = startOfYear(new Date()).toISOString();
      const { data: projectsData } = await supabase
        .from('projects')
        .select('id, sales_rep_name, sales_rep_email, system_size, sold_date, deal_status, finance_type')
        .gte('sold_date', startDate);
      setProjects(projectsData || []);
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  // Calculate rep statistics
  const calculateRepStats = (): RepStats[] => {
    const startDate = leaderboardPeriod === 'month' 
      ? startOfMonth(new Date())
      : startOfYear(new Date());
    const endDate = leaderboardPeriod === 'month'
      ? endOfMonth(new Date())
      : new Date();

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
  const periodLabel = leaderboardPeriod === 'month' ? 'This Month' : 'This Year';
  const totalSales = repStats.reduce((sum, r) => sum + r.salesCount, 0);
  const totalKw = repStats.reduce((sum, r) => sum + r.totalKw, 0);

  const handleCustomerSearch = async () => {
    if (!customerSearch.trim()) return;
    
    setSearchLoading(true);
    try {
      const { data, error } = await supabase
        .from('customers')
        .select('*')
        .or(`first_name.ilike.%${customerSearch}%,last_name.ilike.%${customerSearch}%,email.ilike.%${customerSearch}%,phone.ilike.%${customerSearch}%,address.ilike.%${customerSearch}%`)
        .limit(20);

      if (error) throw error;
      setCustomers(data || []);
    } catch (error) {
      console.error('Search error:', error);
      toast({
        title: "Search failed",
        variant: "destructive"
      });
    } finally {
      setSearchLoading(false);
    }
  };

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
    if (!appointmentForm.customerId || !appointmentForm.date || !appointmentForm.time) {
      toast({
        title: "Missing required fields",
        description: "Please fill in all required fields",
        variant: "destructive"
      });
      return;
    }

    if (!webhookUrl) {
      toast({
        title: "Webhook URL required",
        description: "Please enter your Zapier webhook URL below",
        variant: "destructive"
      });
      return;
    }

    setAppointmentSubmitting(true);

    try {
      // Find the selected customer
      const selectedCustomer = customers.find(c => c.id === appointmentForm.customerId);
      if (!selectedCustomer) throw new Error("Customer not found");

      const scheduledAt = new Date(`${appointmentForm.date}T${appointmentForm.time}`);

      // Create appointment in database
      const { error: dbError } = await supabase
        .from('appointments')
        .insert({
          customer_id: appointmentForm.customerId,
          sales_rep_id: user?.id,
          scheduled_at: scheduledAt.toISOString(),
          type: 'consultation',
          status: 'scheduled'
        });

      if (dbError) throw dbError;

      // Send webhook to Zapier
      await fetch(webhookUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        mode: "no-cors",
        body: JSON.stringify({
          timestamp: new Date().toISOString(),
          triggered_from: window.location.origin,
          appointment: {
            date: appointmentForm.date,
            time: appointmentForm.time,
            scheduled_at: scheduledAt.toISOString()
          },
          customer: {
            id: selectedCustomer.id,
            name: `${selectedCustomer.first_name} ${selectedCustomer.last_name}`,
            email: selectedCustomer.email,
            phone: selectedCustomer.phone,
            address: selectedCustomer.address,
            city: selectedCustomer.city,
            state: selectedCustomer.state
          },
          sales_rep: {
            name: currentProfile ? `${currentProfile.first_name} ${currentProfile.last_name}` : 'Unknown',
            email: currentProfile?.email || user?.email,
            office: currentProfile?.office || ''
          }
        }),
      });

      toast({
        title: "Appointment scheduled",
        description: "The appointment has been created and sent to your calendar"
      });

      setAppointmentForm({ customerId: "", date: "", time: "" });
      setIsAppointmentOpen(false);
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
              Tools, leaderboards, and resources for the sales team
            </p>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="flex flex-wrap gap-3">
          <Dialog>
            <DialogTrigger asChild>
              <Button className="gradient-accent text-accent-foreground font-semibold">
                <User className="w-4 h-4 mr-2" />
                Customer Lookup
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle>Customer Lookup</DialogTitle>
                <DialogDescription>
                  Search for customers by name, email, phone, or address
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div className="flex gap-2">
                  <Input
                    placeholder="Search customers..."
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleCustomerSearch()}
                  />
                  <Button onClick={handleCustomerSearch} disabled={searchLoading}>
                    <Search className="w-4 h-4" />
                  </Button>
                </div>

                {customers.length > 0 && (
                  <ScrollArea className="h-[300px]">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Name</TableHead>
                          <TableHead>Contact</TableHead>
                          <TableHead>Address</TableHead>
                          <TableHead></TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {customers.map(customer => (
                          <TableRow key={customer.id}>
                            <TableCell className="font-medium">
                              {customer.first_name} {customer.last_name}
                            </TableCell>
                            <TableCell>
                              <div className="text-sm">
                                {customer.email && <div className="flex items-center gap-1">{customer.email}</div>}
                                {customer.phone && <div className="flex items-center gap-1"><Phone className="w-3 h-3" /> {customer.phone}</div>}
                              </div>
                            </TableCell>
                            <TableCell className="text-muted-foreground">
                              {customer.address}
                            </TableCell>
                            <TableCell>
                              <Button 
                                size="sm" 
                                variant="ghost"
                                onClick={() => navigate(`/customers/${customer.id}`)}
                              >
                                <Eye className="w-4 h-4" />
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </ScrollArea>
                )}
              </div>
            </DialogContent>
          </Dialog>

          <Dialog open={isLeadOpen} onOpenChange={setIsLeadOpen}>
            <DialogTrigger asChild>
              <Button variant="outline">
                <UserPlus className="w-4 h-4 mr-2" />
                Manual Lead Entry
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle>Manual Lead Entry</DialogTitle>
                <DialogDescription>
                  Add a new lead to the system
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label>First Name *</Label>
                    <Input 
                      value={leadForm.firstName}
                      onChange={(e) => setLeadForm({...leadForm, firstName: e.target.value})}
                    />
                    {leadErrors.firstName && <p className="text-sm text-destructive">{leadErrors.firstName}</p>}
                  </div>
                  <div className="space-y-2">
                    <Label>Last Name *</Label>
                    <Input 
                      value={leadForm.lastName}
                      onChange={(e) => setLeadForm({...leadForm, lastName: e.target.value})}
                    />
                    {leadErrors.lastName && <p className="text-sm text-destructive">{leadErrors.lastName}</p>}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Address *</Label>
                  <Input 
                    placeholder="Full address"
                    value={leadForm.address}
                    onChange={(e) => setLeadForm({...leadForm, address: e.target.value})}
                  />
                  {leadErrors.address && <p className="text-sm text-destructive">{leadErrors.address}</p>}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label>Phone</Label>
                    <Input 
                      placeholder="(555) 123-4567"
                      value={leadForm.phone}
                      onChange={(e) => setLeadForm({...leadForm, phone: e.target.value})}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Email</Label>
                    <Input 
                      type="email"
                      placeholder="email@example.com"
                      value={leadForm.email}
                      onChange={(e) => setLeadForm({...leadForm, email: e.target.value})}
                    />
                  </div>
                </div>
                {leadErrors.email && <p className="text-sm text-destructive">{leadErrors.email}</p>}

                <div className="space-y-2">
                  <Label>Lead Source *</Label>
                  <Select 
                    value={leadForm.leadSourceId}
                    onValueChange={(value) => setLeadForm({...leadForm, leadSourceId: value})}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select source" />
                    </SelectTrigger>
                    <SelectContent>
                      {leadSources.map(source => (
                        <SelectItem key={source.id} value={source.id}>
                          {source.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {leadErrors.leadSourceId && <p className="text-sm text-destructive">{leadErrors.leadSourceId}</p>}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label>Assigned Rep *</Label>
                    <Select 
                      value={leadForm.assignedRepId}
                      onValueChange={(value) => setLeadForm({...leadForm, assignedRepId: value})}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select rep" />
                      </SelectTrigger>
                      <SelectContent>
                        {reps.map(rep => (
                          <SelectItem key={rep.id} value={rep.id}>
                            {rep.first_name} {rep.last_name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {leadErrors.assignedRepId && <p className="text-sm text-destructive">{leadErrors.assignedRepId}</p>}
                  </div>
                  <div className="space-y-2">
                    <Label>Office *</Label>
                    <Select 
                      value={leadForm.office}
                      onValueChange={(value) => setLeadForm({...leadForm, office: value})}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select office" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="KC">Kansas City</SelectItem>
                        <SelectItem value="STL">St. Louis</SelectItem>
                        <SelectItem value="Wichita">Wichita</SelectItem>
                      </SelectContent>
                    </Select>
                    {leadErrors.office && <p className="text-sm text-destructive">{leadErrors.office}</p>}
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-4">
                  <Button variant="outline" onClick={() => setIsLeadOpen(false)}>
                    Cancel
                  </Button>
                  <Button 
                    className="gradient-valoa text-primary-foreground"
                    onClick={handleLeadSubmit}
                    disabled={leadSubmitting}
                  >
                    {leadSubmitting ? "Creating..." : "Create Lead"}
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-valoa-gold/20">
                  <Trophy className="w-5 h-5 text-valoa-gold" />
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
                <div className="p-2 rounded-lg bg-valoa-teal/20">
                  <Sun className="w-5 h-5 text-valoa-teal" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{totalKw.toFixed(1)}</p>
                  <p className="text-xs text-muted-foreground">Total kW Sold</p>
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
                  <Target className="w-5 h-5 text-valoa-orange" />
                </div>
                <div>
                  <p className="text-2xl font-bold">
                    {totalSales > 0 ? (totalKw / totalSales).toFixed(1) : '0'}
                  </p>
                  <p className="text-xs text-muted-foreground">Avg kW/Sale</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Leaderboard */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between flex-wrap gap-4">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Trophy className="w-5 h-5 text-valoa-gold" />
                  Sales Leaderboard
                </CardTitle>
                <CardDescription>Top performers by total kW sold</CardDescription>
              </div>
              <Tabs value={leaderboardPeriod} onValueChange={(v) => setLeaderboardPeriod(v as 'month' | 'year')}>
                <TabsList>
                  <TabsTrigger value="month">This Month</TabsTrigger>
                  <TabsTrigger value="year">This Year</TabsTrigger>
                </TabsList>
              </Tabs>
            </div>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center justify-center h-32">
                <div className="animate-pulse text-muted-foreground">Loading...</div>
              </div>
            ) : repStats.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                No sales data for this period
              </div>
            ) : (
              <div className="space-y-3">
                {repStats.slice(0, 10).map((rep, index) => (
                  <div 
                    key={rep.email || rep.name}
                    className={`flex items-center gap-4 p-4 rounded-lg transition-colors ${
                      index === 0 ? 'bg-valoa-gold/10 border border-valoa-gold/30' :
                      index === 1 ? 'bg-muted/50' :
                      index === 2 ? 'bg-amber-600/5' :
                      'bg-card hover:bg-muted/30'
                    }`}
                  >
                    <div className="w-8 flex justify-center">
                      {getRankIcon(index)}
                    </div>
                    
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">{rep.name}</p>
                      <p className="text-xs text-muted-foreground truncate">{rep.email}</p>
                    </div>

                    <div className="grid grid-cols-3 gap-6 text-center">
                      <div>
                        <p className="text-lg font-bold text-valoa-teal">{rep.totalKw.toFixed(1)}</p>
                        <p className="text-xs text-muted-foreground">kW</p>
                      </div>
                      <div>
                        <p className="text-lg font-bold">{rep.salesCount}</p>
                        <p className="text-xs text-muted-foreground">Sales</p>
                      </div>
                      <div>
                        <p className={`text-lg font-bold ${rep.cancelRate > 20 ? 'text-destructive' : 'text-muted-foreground'}`}>
                          {rep.cancelRate}%
                        </p>
                        <p className="text-xs text-muted-foreground">Cancel</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Sales Reps Directory */}
        <Card>
          <CardHeader>
            <CardTitle>Sales Reps Directory</CardTitle>
            <CardDescription>All registered sales representatives</CardDescription>
          </CardHeader>
          <CardContent>
            {salesReps.length === 0 ? (
              <p className="text-center py-8 text-muted-foreground">
                No sales reps registered. Add them in Admin &gt; Sales Mgmt.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {salesReps.map(rep => (
                  <Card key={rep.id} className="hover:border-valoa-teal/50 transition-colors">
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between mb-2">
                        <div>
                          <p className="font-medium">{rep.name}</p>
                          <p className="text-sm text-muted-foreground">{rep.email}</p>
                        </div>
                        <Badge variant={rep.rep_type === 'internal' ? 'default' : 'secondary'}>
                          {rep.rep_type}
                        </Badge>
                      </div>
                      <div className="space-y-1 text-sm text-muted-foreground">
                        {rep.phone && (
                          <div className="flex items-center gap-2">
                            <Phone className="w-3 h-3" />
                            {rep.phone}
                          </div>
                        )}
                        {rep.market && (
                          <div className="flex items-center gap-2">
                            <MapPin className="w-3 h-3" />
                            {rep.market}
                          </div>
                        )}
                        {rep.sales_org && (
                          <div className="flex items-center gap-2">
                            <User className="w-3 h-3" />
                            {rep.sales_org.name}
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </MainLayout>
  );
}