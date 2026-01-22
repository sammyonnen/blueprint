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
  Clock
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { useNavigate } from "react-router-dom";
import { z } from "zod";
import { format } from "date-fns";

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

  useEffect(() => {
    fetchInitialData();
  }, []);

  const fetchInitialData = async () => {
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
  };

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

  return (
    <MainLayout>
      <div className="p-4 md:p-8">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-lg bg-valoa-gold/20 flex items-center justify-center">
              <Send className="w-5 h-5 text-valoa-gold" />
            </div>
            <h1 className="text-2xl md:text-3xl font-bold text-foreground">Sales</h1>
          </div>
          <p className="text-muted-foreground">
            Tools and resources for the sales team
          </p>
        </div>

        {/* Quick Actions */}
        <div className="flex flex-wrap gap-3 mb-8">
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
                        <SelectItem value="Kansas City">Kansas City</SelectItem>
                        <SelectItem value="STL">STL</SelectItem>
                        <SelectItem value="Wichita">Wichita</SelectItem>
                      </SelectContent>
                    </Select>
                    {leadErrors.office && <p className="text-sm text-destructive">{leadErrors.office}</p>}
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-2">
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

          <Dialog open={isAppointmentOpen} onOpenChange={setIsAppointmentOpen}>
            <DialogTrigger asChild>
              <Button variant="outline">
                <Calendar className="w-4 h-4 mr-2" />
                Schedule Appointment
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>Schedule Appointment</DialogTitle>
                <DialogDescription>
                  Create an appointment for a lead
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Customer *</Label>
                  <Select 
                    value={appointmentForm.customerId}
                    onValueChange={(value) => setAppointmentForm({...appointmentForm, customerId: value})}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select or search a customer first" />
                    </SelectTrigger>
                    <SelectContent>
                      {customers.map(customer => (
                        <SelectItem key={customer.id} value={customer.id}>
                          {customer.first_name} {customer.last_name} - {customer.address}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    Use Customer Lookup first to search for the customer
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label>Date *</Label>
                    <Input 
                      type="date"
                      value={appointmentForm.date}
                      onChange={(e) => setAppointmentForm({...appointmentForm, date: e.target.value})}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Time *</Label>
                    <Input 
                      type="time"
                      value={appointmentForm.time}
                      onChange={(e) => setAppointmentForm({...appointmentForm, time: e.target.value})}
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-2">
                  <Button variant="outline" onClick={() => setIsAppointmentOpen(false)}>
                    Cancel
                  </Button>
                  <Button 
                    className="gradient-valoa text-primary-foreground"
                    onClick={handleScheduleAppointment}
                    disabled={appointmentSubmitting}
                  >
                    {appointmentSubmitting ? "Scheduling..." : "Schedule Appointment"}
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {/* Tools Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
          <Card className="border-valoa-gold/30 hover:border-valoa-gold/50 transition-colors">
            <CardContent className="p-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-lg bg-valoa-gold/20 flex items-center justify-center">
                  <Sun className="w-6 h-6 text-valoa-gold" />
                </div>
                <div className="flex-1">
                  <h3 className="font-semibold text-foreground">OpenSolar</h3>
                  <p className="text-sm text-muted-foreground">Design & proposals</p>
                </div>
              </div>
              <Button 
                className="w-full mt-4 gradient-valoa text-primary-foreground"
                onClick={() => window.open('https://app.opensolar.com', '_blank')}
              >
                Open OpenSolar
              </Button>
            </CardContent>
          </Card>

          <Card className="border-valoa-teal/30 hover:border-valoa-teal/50 transition-colors">
            <CardContent className="p-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-lg bg-valoa-teal/20 flex items-center justify-center">
                  <Calculator className="w-6 h-6 text-valoa-teal" />
                </div>
                <div className="flex-1">
                  <h3 className="font-semibold text-foreground">Commission Calc</h3>
                  <p className="text-sm text-muted-foreground">Calculate earnings</p>
                </div>
              </div>
              <Button 
                className="w-full mt-4" 
                variant="outline"
              >
                Coming Soon
              </Button>
            </CardContent>
          </Card>

          <Card className="border-blue-500/30 hover:border-blue-500/50 transition-colors">
            <CardContent className="p-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-lg bg-blue-500/20 flex items-center justify-center">
                  <Clock className="w-6 h-6 text-blue-500" />
                </div>
                <div className="flex-1">
                  <h3 className="font-semibold text-foreground">Appointments</h3>
                  <p className="text-sm text-muted-foreground">View scheduled</p>
                </div>
              </div>
              <Button 
                className="w-full mt-4" 
                variant="outline"
                onClick={() => setIsAppointmentOpen(true)}
              >
                Schedule New
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Google Calendar Embed Section */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="w-5 h-5" />
              Google Calendar
            </CardTitle>
            <CardDescription>
              Connect your Google Calendar to sync appointments
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Zapier Webhook URL</Label>
              <Input 
                placeholder="https://hooks.zapier.com/hooks/catch/..."
                value={webhookUrl}
                onChange={(e) => setWebhookUrl(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Enter your Zapier webhook URL to automatically create calendar events when scheduling appointments.
                Create a Zap with a Webhook trigger connected to Google Calendar.
              </p>
            </div>

            <div className="p-6 border-2 border-dashed border-border rounded-lg text-center">
              <Calendar className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
              <h3 className="font-medium mb-2">Calendar Integration</h3>
              <p className="text-sm text-muted-foreground mb-4">
                To embed your Google Calendar here, go to Admin → Integrations → Google Calendar
              </p>
              <Button variant="outline" onClick={() => navigate('/admin')}>
                Go to Admin Settings
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </MainLayout>
  );
}
