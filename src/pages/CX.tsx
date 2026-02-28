import { useState, useEffect } from "react";
import { MainLayout } from "@/components/layout/MainLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { 
  Phone, 
  PhoneIncoming, 
  PhoneOutgoing,
  User,
  Search,
  CheckCircle2,
  ClipboardList,
  MessageSquare,
  Users,
  Clock,
  AlertCircle,
  Edit2,
  History
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { format, differenceInDays, parseISO } from "date-fns";
import { Link } from "react-router-dom";
import { useIsMobile } from "@/hooks/use-mobile";
import { MobileCustomerSearch } from "@/components/cx/MobileCustomerSearch";

// Next Call Needed options
const NEXT_CALL_OPTIONS = [
  "Docs/Info Needed",
  "Misc. Call Required",
  "Schedule Service",
  "Welcome Call",
  "Schedule Site Survey",
  "Schedule Install",
  "Mid-Install Update",
  "Post-Install Survey",
  "PTO Call"
];

interface Customer {
  id: string;
  first_name: string;
  last_name: string;
  email: string | null;
  phone: string | null;
  address: string;
  city: string | null;
  state: string | null;
  is_lead: boolean | null;
  next_call_needed: string | null;
  next_call_notes: string | null;
  last_contacted_at: string | null;
  assigned_rep_id: string | null;
}

export interface CXProject {
  id: string;
  customer_id: string;
  finance_type: string | null;
  system_size: number | null;
  install_status: string | null;
  customer?: Customer;
}

interface CallbackTask {
  id: string;
  customer_id: string;
  due_at: string;
  assigned_to: string | null;
  status: string;
  notes: string | null;
}

interface CallLog {
  id: string;
  customer_id: string;
  call_type: string;
  script_type: string | null;
  incoming_type: string | null;
  called_by_id: string | null;
  called_at: string | null;
  notes: string | null;
  responses: any;
  created_at: string | null;
}

interface Profile {
  id: string;
  first_name: string | null;
  last_name: string | null;
}

export default function CX() {
  const { user, profile } = useAuth();
  const isMobile = useIsMobile();
  const [activeTab, setActiveTab] = useState("all-customers");
  
  // All Customers tab state
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [projects, setProjects] = useState<CXProject[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [customerSearch, setCustomerSearch] = useState("");
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  
  // Dashboard state
  const [overdueDays, setOverdueDays] = useState(14);
  const [callbackTasks, setCallbackTasks] = useState<CallbackTask[]>([]);
  
  // Call logs for Activity tab
  const [callLogs, setCallLogs] = useState<CallLog[]>([]);
  const [activitySearch, setActivitySearch] = useState("");
  
  // Call logging state
  const [outboundCallType, setOutboundCallType] = useState<string>("");
  const [incomingCallType, setIncomingCallType] = useState<string>("");
  
  // Callback promise state (for incoming calls)
  const [callbackPromised, setCallbackPromised] = useState(false);
  const [callbackDueDate, setCallbackDueDate] = useState("");
  const [callbackDueTime, setCallbackDueTime] = useState("");
  const [callbackNotes, setCallbackNotes] = useState("");
  
  // Edit Next Call dialog
  const [editNextCallOpen, setEditNextCallOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [nextCallValue, setNextCallValue] = useState("");
  const [nextCallNotesValue, setNextCallNotesValue] = useState("");
  
  // Mark call complete option
  const [clearNextCallOnSave, setClearNextCallOnSave] = useState(false);
  
  // Service request state (for auto-creating service case)
  const [serviceDescription, setServiceDescription] = useState("");
  const [serviceRequestedDate, setServiceRequestedDate] = useState(() => format(new Date(), 'yyyy-MM-dd'));

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      // Fetch all projects with customer data for CX (all customers with projects)
      const { data: projectsData, error: projectsError } = await supabase
        .from('projects')
        .select(`
          id,
          customer_id,
          finance_type,
          system_size,
          install_status,
          customer:customers(
            id, first_name, last_name, email, phone, address, city, state,
            is_lead, next_call_needed, next_call_notes, last_contacted_at, assigned_rep_id
          )
        `)
        .eq('deal_status', 'Active')
        .order('created_at', { ascending: false });

      if (projectsError) throw projectsError;
      
      // Extract unique customers from projects
      const projectsList = (projectsData || []) as any[];
      setProjects(projectsList.map(p => {
        const cust = Array.isArray(p.customer) ? p.customer[0] : p.customer;
        return {
          id: p.id,
          customer_id: p.customer_id,
          finance_type: p.finance_type,
          system_size: p.system_size,
          install_status: p.install_status,
          customer: cust,
        };
      }));
      
      // Build unique customer list from projects
      const customerMap = new Map<string, Customer>();
      projectsList.forEach(p => {
        const cust = Array.isArray(p.customer) ? p.customer[0] : p.customer;
        if (cust && !customerMap.has(cust.id)) {
          customerMap.set(cust.id, cust);
        }
      });

      // Also fetch customers from monday_appointments (leads)
      const { data: leadCustomers, error: leadError } = await supabase
        .from('customers')
        .select('id, first_name, last_name, email, phone, address, city, state, is_lead, next_call_needed, next_call_notes, last_contacted_at, assigned_rep_id')
        .eq('is_lead', true);

      if (!leadError && leadCustomers) {
        leadCustomers.forEach(cust => {
          if (!customerMap.has(cust.id)) {
            customerMap.set(cust.id, cust);
          }
        });
      }

      setCustomers(Array.from(customerMap.values()).sort((a, b) => 
        (a.last_name || '').localeCompare(b.last_name || '')
      ));

      // Fetch profiles for sales rep names
      const { data: profilesData, error: profilesError } = await supabase
        .from('profiles')
        .select('id, first_name, last_name');
      
      if (profilesError) throw profilesError;
      setProfiles(profilesData || []);

      // Fetch callback tasks
      const { data: tasksData, error: tasksError } = await supabase
        .from('callback_tasks')
        .select('*')
        .order('due_at');
      
      if (tasksError) throw tasksError;
      setCallbackTasks(tasksData || []);

      // Fetch call logs
      const { data: logsData, error: logsError } = await supabase
        .from('call_logs')
        .select('*')
        .order('called_at', { ascending: false });
      
      if (logsError) throw logsError;
      setCallLogs(logsData || []);

    } catch (error: any) {
      toast.error('Error loading data: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const getRepName = (repId: string | null) => {
    if (!repId) return '—';
    const rep = profiles.find(p => p.id === repId);
    return rep ? `${rep.first_name || ''} ${rep.last_name || ''}`.trim() || '—' : '—';
  };

  const getCustomerProject = (customerId: string) => {
    return projects.find(p => p.customer_id === customerId);
  };

  const getCustomerById = (id: string) => {
    return customers.find(c => c.id === id);
  };

  const filteredCustomers = customers.filter(c => {
    const searchLower = customerSearch.toLowerCase();
    return (
      `${c.first_name} ${c.last_name}`.toLowerCase().includes(searchLower) ||
      c.address.toLowerCase().includes(searchLower)
    );
  });

  const filteredCallLogs = callLogs.filter(log => {
    if (!activitySearch) return true;
    const searchLower = activitySearch.toLowerCase();
    const customer = getCustomerById(log.customer_id);
    const customerName = customer ? `${customer.first_name} ${customer.last_name}`.toLowerCase() : '';
    return (
      customerName.includes(searchLower) ||
      (log.call_type || '').toLowerCase().includes(searchLower) ||
      (log.script_type || '').toLowerCase().includes(searchLower) ||
      (log.incoming_type || '').toLowerCase().includes(searchLower) ||
      (log.notes || '').toLowerCase().includes(searchLower)
    );
  });

  const overdueCustomers = customers.filter(c => {
    if (!c.last_contacted_at) return true;
    const daysSince = differenceInDays(new Date(), parseISO(c.last_contacted_at));
    return daysSince >= overdueDays;
  });

  const openCallbackTasks = callbackTasks.filter(t => t.status === 'Open');

  const handleSelectCustomer = (customer: Customer) => {
    setSelectedCustomer(customer);
    setActiveTab("outbound");
  };

  const handleEditNextCall = (customer: Customer) => {
    setEditingCustomer(customer);
    setNextCallValue(customer.next_call_needed || "");
    setNextCallNotesValue(customer.next_call_notes || "");
    setEditNextCallOpen(true);
  };

  const handleSaveNextCall = async () => {
    if (!editingCustomer) return;
    
    try {
      const { error } = await supabase
        .from('customers')
        .update({
          next_call_needed: nextCallValue || null,
          next_call_notes: nextCallNotesValue || null
        })
        .eq('id', editingCustomer.id);
      
      if (error) throw error;
      
      toast.success('Next call updated');
      setEditNextCallOpen(false);
      fetchData();
    } catch (error: any) {
      toast.error('Error updating: ' + error.message);
    }
  };

  const handleMarkCallbackComplete = async (taskId: string) => {
    try {
      const { error } = await supabase
        .from('callback_tasks')
        .update({ status: 'Completed' })
        .eq('id', taskId);
      
      if (error) throw error;
      toast.success('Callback marked complete');
      fetchData();
    } catch (error: any) {
      toast.error('Error: ' + error.message);
    }
  };

  const handleSubmitOutbound = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomer) return;

    try {
      const { data: callData, error: callError } = await supabase
        .from('call_logs')
        .insert({
          customer_id: selectedCustomer.id,
          call_type: 'outbound',
          script_type: outboundCallType,
          called_by_id: user?.id,
          called_at: new Date().toISOString()
        })
        .select()
        .single();
      
      if (callError) throw callError;

      // Update last_contacted_at
      await supabase
        .from('customers')
        .update({ last_contacted_at: new Date().toISOString() })
        .eq('id', selectedCustomer.id);

      // Create callback task if promised
      if (callbackPromised && callbackDueDate && callbackDueTime) {
        const dueAt = new Date(`${callbackDueDate}T${callbackDueTime}`);
        const { error: taskError } = await supabase
          .from('callback_tasks')
          .insert({
            customer_id: selectedCustomer.id,
            related_call_id: callData.id,
            task_type: 'Callback',
            due_at: dueAt.toISOString(),
            assigned_to: user?.id,
            status: 'Open',
            notes: callbackNotes || null
          });
        
        if (taskError) throw taskError;
      }

      if (clearNextCallOnSave) {
        await supabase
          .from('customers')
          .update({ next_call_needed: null, next_call_notes: null })
          .eq('id', selectedCustomer.id);
      }

      toast.success("Outbound call logged successfully!");
      setSelectedCustomer(null);
      setOutboundCallType("");
      setCallbackPromised(false);
      setCallbackDueDate("");
      setCallbackDueTime("");
      setCallbackNotes("");
      setClearNextCallOnSave(false);
      fetchData();
    } catch (error: any) {
      toast.error('Error logging call: ' + error.message);
    }
  };

  const handleSubmitIncoming = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomer) return;

    try {
      const { data: callData, error: callError } = await supabase
        .from('call_logs')
        .insert({
          customer_id: selectedCustomer.id,
          call_type: 'incoming',
          incoming_type: incomingCallType,
          called_by_id: user?.id,
          called_at: new Date().toISOString()
        })
        .select()
        .single();
      
      if (callError) throw callError;

      // Update last_contacted_at
      await supabase
        .from('customers')
        .update({ last_contacted_at: new Date().toISOString() })
        .eq('id', selectedCustomer.id);

      if (callbackPromised && callbackDueDate && callbackDueTime) {
        const dueAt = new Date(`${callbackDueDate}T${callbackDueTime}`);
        const { error: taskError } = await supabase
          .from('callback_tasks')
          .insert({
            customer_id: selectedCustomer.id,
            related_call_id: callData.id,
            task_type: 'Callback',
            due_at: dueAt.toISOString(),
            assigned_to: user?.id,
            status: 'Open',
            notes: callbackNotes || null
          });
        
        if (taskError) throw taskError;
      }

      if (clearNextCallOnSave) {
        await supabase
          .from('customers')
          .update({ next_call_needed: null, next_call_notes: null })
          .eq('id', selectedCustomer.id);
      }

      // Auto-create service case if incoming type is "service"
      if (incomingCallType === 'service' && selectedCustomer) {
        await supabase.from('service_cases').insert({
          customer_id: selectedCustomer.id,
          case_type: 'service_request',
          status: 'Request Received',
          description: serviceDescription || 'Service request from incoming call',
          requested_date: serviceRequestedDate || new Date().toISOString().split('T')[0],
          last_status_changed_at: new Date().toISOString(),
          created_by_user_id: user?.id,
        });
        toast.success("Service case auto-created");
      }

      toast.success("Incoming call logged successfully!");
      setSelectedCustomer(null);
      setIncomingCallType("");
      setCallbackPromised(false);
      setCallbackDueDate("");
      setCallbackDueTime("");
      setCallbackNotes("");
      setClearNextCallOnSave(false);
      setServiceDescription("");
      setServiceRequestedDate(format(new Date(), 'yyyy-MM-dd'));
      fetchData();
    } catch (error: any) {
      toast.error('Error logging call: ' + error.message);
    }
  };

  const agentName = profile ? `${profile.first_name || ''} ${profile.last_name || ''}`.trim() : 'Agent';

  return (
    <MainLayout>
      <div className="p-4 md:p-8">
        {/* Header */}
        <div className="mb-6 md:mb-8">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-lg bg-valoa-gold/20 flex items-center justify-center">
              <Phone className="w-5 h-5 text-valoa-gold" />
            </div>
            <h1 className="text-2xl md:text-3xl font-bold text-foreground">CX</h1>
          </div>
          <p className="text-muted-foreground">
            Customer experience management and call logging
          </p>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          {/* Mobile: Stacked card-style tabs, Desktop: Grid tabs */}
          {isMobile ? (
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant={activeTab === "all-customers" ? "default" : "outline"}
                onClick={() => setActiveTab("all-customers")}
                className="flex items-center gap-2 h-auto py-3"
              >
                <Users className="w-4 h-4" />
                <span className="text-xs">Customers</span>
              </Button>
              <Button
                variant={activeTab === "all-activity" ? "default" : "outline"}
                onClick={() => setActiveTab("all-activity")}
                className="flex items-center gap-2 h-auto py-3"
              >
                <History className="w-4 h-4" />
                <span className="text-xs">Activity</span>
              </Button>
              <Button
                variant={activeTab === "outbound" ? "default" : "outline"}
                onClick={() => setActiveTab("outbound")}
                className="flex items-center gap-2 h-auto py-3"
              >
                <PhoneOutgoing className="w-4 h-4" />
                <span className="text-xs">Outbound</span>
              </Button>
              <Button
                variant={activeTab === "incoming" ? "default" : "outline"}
                onClick={() => setActiveTab("incoming")}
                className="flex items-center gap-2 h-auto py-3"
              >
                <PhoneIncoming className="w-4 h-4" />
                <span className="text-xs">Incoming</span>
              </Button>
            </div>
          ) : (
            <TabsList className="grid w-full max-w-2xl grid-cols-4">
              <TabsTrigger value="all-customers" className="flex items-center gap-2">
                <Users className="w-4 h-4" />
                All Customers
              </TabsTrigger>
              <TabsTrigger value="all-activity" className="flex items-center gap-2">
                <History className="w-4 h-4" />
                All Activity
              </TabsTrigger>
              <TabsTrigger value="outbound" className="flex items-center gap-2">
                <PhoneOutgoing className="w-4 h-4" />
                Log Outbound
              </TabsTrigger>
              <TabsTrigger value="incoming" className="flex items-center gap-2">
                <PhoneIncoming className="w-4 h-4" />
                Log Incoming
              </TabsTrigger>
            </TabsList>
          )}

          {/* ALL CUSTOMERS TAB */}
          <TabsContent value="all-customers">
            {/* CX Tasks - Auto-generated from CX Status */}
            {(() => {
              const cxTasks = projects
                .filter(p => p.install_status && p.install_status !== 'COMPLETE' && p.install_status !== 'Service' && p.customer)
                .map(p => ({
                  id: p.id,
                  customerName: `${p.customer?.first_name} ${p.customer?.last_name}`,
                  customerId: p.customer_id,
                  status: p.install_status!,
                  phone: p.customer?.phone || null,
                }));
              
              return cxTasks.length > 0 ? (
                <Card className="mb-6 border-valoa-gold/30 bg-valoa-gold/5">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-lg">
                      <ClipboardList className="w-5 h-5 text-valoa-gold" />
                      CX Tasks
                      <Badge variant="secondary">{cxTasks.length}</Badge>
                    </CardTitle>
                    <CardDescription>Action items based on CX Status — click to select customer</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-1 max-h-64 overflow-y-auto">
                      {cxTasks.map(task => (
                        <div
                          key={task.id}
                          className="flex items-center justify-between p-2 rounded-lg hover:bg-muted/60 transition-colors cursor-pointer border bg-background/60"
                          onClick={() => {
                            const cust = customers.find(c => c.id === task.customerId);
                            if (cust) handleSelectCustomer(cust);
                          }}
                        >
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium truncate">{task.customerName}</p>
                            <p className="text-xs text-muted-foreground">Action: {task.status}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            {task.phone && (
                              <a href={`tel:${task.phone}`} className="text-xs text-valoa-teal hover:underline" onClick={e => e.stopPropagation()}>
                                {task.phone}
                              </a>
                            )}
                            <Badge variant="outline" className="text-xs">{task.status}</Badge>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              ) : null;
            })()}

            {/* Dashboard Cards */}
            <div className="grid md:grid-cols-2 gap-6 mb-6">
              {/* Overdue Contacts */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <Clock className="w-5 h-5 text-valoa-orange" />
                    Overdue Contacts
                  </CardTitle>
                  <CardDescription className="flex items-center gap-2">
                    <span>Customers not contacted in</span>
                    <Input
                      type="number"
                      value={overdueDays}
                      onChange={(e) => setOverdueDays(parseInt(e.target.value) || 14)}
                      className="w-16 h-8"
                      min={1}
                    />
                    <span>days</span>
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {overdueCustomers.slice(0, 5).map(customer => {
                      const daysSince = customer.last_contacted_at 
                        ? differenceInDays(new Date(), parseISO(customer.last_contacted_at))
                        : '∞';
                      return (
                        <div key={customer.id} className="flex items-center justify-between p-2 rounded-lg bg-muted/50">
                          <div>
                            <p className="font-medium text-sm">{customer.first_name} {customer.last_name}</p>
                            <p className="text-xs text-muted-foreground">{daysSince} days since contact</p>
                          </div>
                          <div className="flex items-center gap-2">
                            <a href={`tel:${customer.phone}`} className="text-valoa-teal hover:underline text-sm">
                              {customer.phone || '—'}
                            </a>
                            <Button size="sm" variant="outline" onClick={() => handleSelectCustomer(customer)}>
                              Select
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                    {overdueCustomers.length === 0 && (
                      <p className="text-muted-foreground text-sm">No overdue contacts</p>
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* Callbacks Needed */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <AlertCircle className="w-5 h-5 text-valoa-teal" />
                    Callbacks Needed
                  </CardTitle>
                  <CardDescription>Upcoming and past-due callbacks</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {openCallbackTasks.slice(0, 5).map(task => {
                      const customer = getCustomerById(task.customer_id);
                      const isPastDue = new Date(task.due_at) < new Date();
                      const assignedAgent = profiles.find(p => p.id === task.assigned_to);
                      return (
                        <div key={task.id} className={`flex items-center justify-between p-2 rounded-lg ${isPastDue ? 'bg-destructive/10' : 'bg-muted/50'}`}>
                          <div>
                            <p className="font-medium text-sm">
                              {customer ? `${customer.first_name} ${customer.last_name}` : 'Unknown'}
                            </p>
                            <p className={`text-xs ${isPastDue ? 'text-destructive' : 'text-muted-foreground'}`}>
                              Due: {format(new Date(task.due_at), 'MMM d, h:mm a')}
                              {assignedAgent && ` • ${assignedAgent.first_name}`}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <Button 
                              size="sm" 
                              variant="outline" 
                              onClick={() => customer && handleSelectCustomer(customer)}
                            >
                              Select
                            </Button>
                            <Button 
                              size="sm" 
                              variant="secondary"
                              onClick={() => handleMarkCallbackComplete(task.id)}
                            >
                              <CheckCircle2 className="w-3 h-3" />
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                    {openCallbackTasks.length === 0 && (
                      <p className="text-muted-foreground text-sm">No pending callbacks</p>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* All Customers - Mobile shows search bar, Desktop shows table */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Users className="w-5 h-5" />
                  All Customers
                </CardTitle>
                {!isMobile && (
                  <div className="flex items-center gap-4 mt-2">
                    <div className="relative flex-1 max-w-md">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <Input
                        placeholder="Search by name or address..."
                        value={customerSearch}
                        onChange={(e) => setCustomerSearch(e.target.value)}
                        className="pl-10"
                      />
                    </div>
                  </div>
                )}
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="text-center py-8 text-muted-foreground">Loading customers...</div>
                ) : isMobile ? (
                  <MobileCustomerSearch 
                    customers={customers} 
                    onSelectCustomer={handleSelectCustomer} 
                  />
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Name</TableHead>
                          <TableHead>Last Contacted</TableHead>
                          <TableHead>Address</TableHead>
                          <TableHead>Phone</TableHead>
                          <TableHead>Sales Rep</TableHead>
                          <TableHead>Finance Partner</TableHead>
                          <TableHead>Next Call Needed</TableHead>
                          <TableHead></TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredCustomers.map((customer) => {
                          const project = getCustomerProject(customer.id);
                          return (
                            <TableRow 
                              key={customer.id} 
                              className="cursor-pointer hover:bg-muted/50"
                              onClick={() => handleSelectCustomer(customer)}
                            >
                              <TableCell className="font-medium">
                                <Link 
                                  to={`/customers/${customer.id}`}
                                  className="text-valoa-teal hover:underline"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  {customer.first_name} {customer.last_name}
                                </Link>
                              </TableCell>
                              <TableCell>
                                {customer.last_contacted_at 
                                  ? format(parseISO(customer.last_contacted_at), 'MMM d, yyyy')
                                  : '—'}
                              </TableCell>
                              <TableCell className="text-muted-foreground">
                                {customer.address}
                                {customer.city && `, ${customer.city}`}
                              </TableCell>
                              <TableCell>
                                <a 
                                  href={`tel:${customer.phone}`} 
                                  className="text-valoa-teal hover:underline"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  {customer.phone || '—'}
                                </a>
                              </TableCell>
                              <TableCell>{getRepName(customer.assigned_rep_id)}</TableCell>
                              <TableCell>{project?.finance_type || '—'}</TableCell>
                              <TableCell>
                                <div className="flex items-center gap-2">
                                  {customer.next_call_needed ? (
                                    <Badge variant="secondary">{customer.next_call_needed}</Badge>
                                  ) : (
                                    <span className="text-muted-foreground">—</span>
                                  )}
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleEditNextCall(customer);
                                    }}
                                  >
                                    <Edit2 className="w-3 h-3" />
                                  </Button>
                                </div>
                              </TableCell>
                              <TableCell>
                                <Button 
                                  size="sm" 
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleSelectCustomer(customer);
                                  }}
                                >
                                  Select
                                </Button>
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                    {filteredCustomers.length === 0 && (
                      <p className="text-center py-8 text-muted-foreground">No customers found</p>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* ALL ACTIVITY TAB */}
          <TabsContent value="all-activity">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <History className="w-5 h-5" />
                  All Call Activity
                </CardTitle>
                <div className="flex items-center gap-4 mt-2">
                  <div className="relative flex-1 max-w-md">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                      placeholder="Search by customer, call type, or notes..."
                      value={activitySearch}
                      onChange={(e) => setActivitySearch(e.target.value)}
                      className="pl-10"
                    />
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="text-center py-8 text-muted-foreground">Loading call logs...</div>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Date/Time</TableHead>
                          <TableHead>Customer</TableHead>
                          <TableHead>Direction</TableHead>
                          <TableHead>Type</TableHead>
                          <TableHead>Agent</TableHead>
                          <TableHead>Notes</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredCallLogs.map((log) => {
                          const customer = getCustomerById(log.customer_id);
                          const agent = profiles.find(p => p.id === log.called_by_id);
                          return (
                            <TableRow key={log.id}>
                              <TableCell className="whitespace-nowrap">
                                {log.called_at 
                                  ? format(parseISO(log.called_at), 'MMM d, yyyy h:mm a')
                                  : '—'}
                              </TableCell>
                              <TableCell className="font-medium">
                                {customer ? (
                                  <Link 
                                    to={`/customers/${customer.id}`}
                                    className="text-valoa-teal hover:underline"
                                  >
                                    {customer.first_name} {customer.last_name}
                                  </Link>
                                ) : '—'}
                              </TableCell>
                              <TableCell>
                                <Badge variant={log.call_type === 'incoming' ? 'secondary' : 'outline'}>
                                  {log.call_type === 'incoming' ? (
                                    <><PhoneIncoming className="w-3 h-3 mr-1" /> Incoming</>
                                  ) : (
                                    <><PhoneOutgoing className="w-3 h-3 mr-1" /> Outbound</>
                                  )}
                                </Badge>
                              </TableCell>
                              <TableCell>
                                {log.script_type || log.incoming_type || '—'}
                              </TableCell>
                              <TableCell>
                                {agent ? `${agent.first_name || ''} ${agent.last_name || ''}`.trim() : '—'}
                              </TableCell>
                              <TableCell className="max-w-xs truncate">
                                {log.notes || '—'}
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                    {filteredCallLogs.length === 0 && (
                      <p className="text-center py-8 text-muted-foreground">No call logs found</p>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* OUTBOUND CALLS TAB */}
          <TabsContent value="outbound">
            <div className="grid lg:grid-cols-3 gap-6">
              {/* Customer Lookup */}
              <Card className="lg:col-span-1">
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Search className="w-4 h-4" />
                    Customer Lookup
                  </CardTitle>
                  <CardDescription>Search for the customer you're calling</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <Input
                    placeholder="Search by name or address..."
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                  />
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {filteredCustomers.slice(0, 10).map((customer) => (
                      <div
                        key={customer.id}
                        onClick={() => setSelectedCustomer(customer)}
                        className={`p-3 rounded-lg border cursor-pointer transition-all ${
                          selectedCustomer?.id === customer.id
                            ? "border-valoa-gold bg-valoa-gold/10"
                            : "border-border hover:border-valoa-gold/50"
                        }`}
                      >
                        <p className="font-medium text-foreground">{customer.first_name} {customer.last_name}</p>
                        <p className="text-sm text-muted-foreground">{customer.address}</p>
                        <p className="text-sm text-valoa-mint">{customer.phone}</p>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {/* Call Form */}
              <Card className="lg:col-span-2">
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <ClipboardList className="w-4 h-4" />
                    Call Details
                  </CardTitle>
                  <CardDescription>
                    {selectedCustomer 
                      ? `Logging call for: ${selectedCustomer.first_name} ${selectedCustomer.last_name}` 
                      : "Select a customer to begin"}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleSubmitOutbound} className="space-y-6">
                    {/* Call Type Selection */}
                    <div className="space-y-3">
                      <Label>Call Type</Label>
                      <RadioGroup value={outboundCallType} onValueChange={setOutboundCallType}>
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="welcome" id="welcome" />
                          <Label htmlFor="welcome" className="cursor-pointer">
                            Welcome Call
                          </Label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="design-approval" id="design-approval" />
                          <Label htmlFor="design-approval" className="cursor-pointer">
                            Design Approval
                          </Label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="post-install" id="post-install" />
                          <Label htmlFor="post-install" className="cursor-pointer">
                            Post-Install Survey
                          </Label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="pto" id="pto" />
                          <Label htmlFor="pto" className="cursor-pointer">
                            PTO (Permission to Operate)
                          </Label>
                        </div>
                      </RadioGroup>
                    </div>
                    {/* Show message if no customer selected but call type is selected */}
                    {outboundCallType && !selectedCustomer && (
                      <div className="p-4 rounded-lg bg-valoa-orange/10 border border-valoa-orange/30 text-center">
                        <p className="text-valoa-orange font-medium">Please select a customer to view the call script</p>
                      </div>
                    )}

                    {/* WELCOME CALL SCRIPT */}
                    {outboundCallType === "welcome" && selectedCustomer && (
                      <WelcomeCallScript 
                        customer={selectedCustomer} 
                        agentName={agentName}
                        project={getCustomerProject(selectedCustomer.id)}
                        salesRepName={getRepName(selectedCustomer.assigned_rep_id)}
                      />
                    )}

                    {/* DESIGN APPROVAL CALL SCRIPT */}
                    {outboundCallType === "design-approval" && selectedCustomer && (
                      <DesignApprovalScript 
                        customer={selectedCustomer}
                        agentName={agentName}
                      />
                    )}

                    {/* POST-INSTALL SURVEY SCRIPT */}
                    {outboundCallType === "post-install" && selectedCustomer && (
                      <PostInstallSurveyScript agentName={agentName} />
                    )}

                    {/* PTO CALL SCRIPT */}
                    {outboundCallType === "pto" && selectedCustomer && (
                      <PTOCallScript 
                        customer={selectedCustomer} 
                        agentName={agentName} 
                      />
                    )}

                    {/* Callback Section for Outbound Calls */}
                    {outboundCallType && selectedCustomer && (
                      <div className="space-y-4 p-4 rounded-lg bg-muted/50 border">
                        <h3 className="font-semibold">Callback</h3>
                        <div className="flex items-center space-x-2">
                          <Switch 
                            id="outbound-callback-promised"
                            checked={callbackPromised}
                            onCheckedChange={setCallbackPromised}
                          />
                          <Label htmlFor="outbound-callback-promised">Callback promised?</Label>
                        </div>
                        
                        {callbackPromised && (
                          <div className="space-y-4 mt-4">
                            <div className="grid grid-cols-2 gap-4">
                              <div className="space-y-2">
                                <Label>Callback Due Date</Label>
                                <Input 
                                  type="date" 
                                  value={callbackDueDate}
                                  onChange={(e) => setCallbackDueDate(e.target.value)}
                                  required
                                />
                              </div>
                              <div className="space-y-2">
                                <Label>Callback Due Time</Label>
                                <Input 
                                  type="time" 
                                  value={callbackDueTime}
                                  onChange={(e) => setCallbackDueTime(e.target.value)}
                                  required
                                />
                              </div>
                            </div>
                            <div className="space-y-2">
                              <Label>Callback Reason/Notes (optional)</Label>
                              <Textarea 
                                placeholder="Why is the callback needed..."
                                value={callbackNotes}
                                onChange={(e) => setCallbackNotes(e.target.value)}
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Clear Next Call option */}
                    {outboundCallType && selectedCustomer?.next_call_needed && (
                      <div className="flex items-center space-x-2 p-3 rounded-lg bg-muted/50">
                        <Checkbox 
                          id="clear-next-call" 
                          checked={clearNextCallOnSave}
                          onCheckedChange={(checked) => setClearNextCallOnSave(checked === true)}
                        />
                        <Label htmlFor="clear-next-call" className="cursor-pointer">
                          Mark "{selectedCustomer.next_call_needed}" as completed/clear
                        </Label>
                      </div>
                    )}

                    <Button 
                      type="submit" 
                      className="w-full gradient-accent"
                      disabled={!selectedCustomer || !outboundCallType || (callbackPromised && (!callbackDueDate || !callbackDueTime))}
                    >
                      <CheckCircle2 className="w-4 h-4 mr-2" />
                      Log Outbound Call
                    </Button>
                  </form>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* INCOMING CALLS TAB */}
          <TabsContent value="incoming">
            <div className="grid lg:grid-cols-3 gap-6">
              {/* Customer Lookup */}
              <Card className="lg:col-span-1">
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <User className="w-4 h-4" />
                    Caller Information
                  </CardTitle>
                  <CardDescription>Link to existing customer or enter new caller</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <Input
                    placeholder="Search existing customers..."
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                  />
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {filteredCustomers.slice(0, 8).map((customer) => (
                      <div
                        key={customer.id}
                        onClick={() => setSelectedCustomer(customer)}
                        className={`p-3 rounded-lg border cursor-pointer transition-all ${
                          selectedCustomer?.id === customer.id
                            ? "border-valoa-gold bg-valoa-gold/10"
                            : "border-border hover:border-valoa-gold/50"
                        }`}
                      >
                        <p className="font-medium text-foreground">{customer.first_name} {customer.last_name}</p>
                        <p className="text-sm text-muted-foreground">{customer.address}</p>
                      </div>
                    ))}
                  </div>
                  
                  <div className="border-t border-border pt-4">
                    <p className="text-sm text-muted-foreground mb-3">Or enter new caller:</p>
                    <div className="space-y-3">
                      <Input placeholder="Caller name" />
                      <Input placeholder="Phone number" />
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Incoming Call Form */}
              <Card className="lg:col-span-2">
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <MessageSquare className="w-4 h-4" />
                    Incoming Call Details
                  </CardTitle>
                  <CardDescription>Document the nature of the incoming call</CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleSubmitIncoming} className="space-y-6">
                    {/* Call Category */}
                    <div className="space-y-3">
                      <Label>Call Category</Label>
                      <RadioGroup value={incomingCallType} onValueChange={setIncomingCallType}>
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="complaint" id="complaint" />
                          <Label htmlFor="complaint" className="cursor-pointer">Complaint</Label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="service" id="service" />
                          <Label htmlFor="service" className="cursor-pointer">Service Request</Label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="sales" id="sales" />
                          <Label htmlFor="sales" className="cursor-pointer">Sales Inquiry</Label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="marketing" id="marketing" />
                          <Label htmlFor="marketing" className="cursor-pointer">Marketing</Label>
                        </div>
                      </RadioGroup>
                    </div>

                    {/* Complaint Form */}
                    {incomingCallType === "complaint" && (
                      <div className="space-y-4 p-4 rounded-lg bg-destructive/10 border border-destructive/30">
                        <h3 className="font-semibold text-destructive">Complaint Details</h3>
                        <div className="space-y-4">
                          <div className="space-y-2">
                            <Label>Complaint Category</Label>
                            <Select>
                              <SelectTrigger>
                                <SelectValue placeholder="Select category" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="installation">Installation Issue</SelectItem>
                                <SelectItem value="billing">Billing/Payment</SelectItem>
                                <SelectItem value="performance">System Performance</SelectItem>
                                <SelectItem value="communication">Communication</SelectItem>
                                <SelectItem value="timeline">Timeline/Delays</SelectItem>
                                <SelectItem value="other">Other</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="space-y-2">
                            <Label>Urgency Level</Label>
                            <Select>
                              <SelectTrigger>
                                <SelectValue placeholder="Select urgency" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="low">Low - Can wait</SelectItem>
                                <SelectItem value="medium">Medium - Needs attention</SelectItem>
                                <SelectItem value="high">High - Urgent</SelectItem>
                                <SelectItem value="critical">Critical - Immediate action</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="complaint-description">Complaint Description</Label>
                            <Textarea 
                              id="complaint-description"
                              placeholder="Describe the complaint in detail..."
                              rows={4}
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Service Request Form */}
                    {incomingCallType === "service" && (
                      <div className="space-y-4 p-4 rounded-lg bg-valoa-teal/10 border border-valoa-teal/30">
                        <h3 className="font-semibold text-valoa-teal">Service Request Details</h3>
                        <div className="space-y-4">
                          <div className="space-y-2">
                            <Label>Service Type</Label>
                            <Select>
                              <SelectTrigger>
                                <SelectValue placeholder="Select service type" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="maintenance">Maintenance</SelectItem>
                                <SelectItem value="repair">Repair</SelectItem>
                                <SelectItem value="inspection">Inspection</SelectItem>
                                <SelectItem value="monitoring">Monitoring Issue</SelectItem>
                                <SelectItem value="other">Other</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="service-requested-date">Requested Date</Label>
                            <Input 
                              id="service-requested-date"
                              type="date"
                              value={serviceRequestedDate}
                              onChange={(e) => setServiceRequestedDate(e.target.value)}
                            />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="service-description">Service Description</Label>
                            <Textarea 
                              id="service-description"
                              placeholder="Describe the service request..."
                              rows={4}
                              value={serviceDescription}
                              onChange={(e) => setServiceDescription(e.target.value)}
                            />
                          </div>
                          <p className="text-xs text-muted-foreground">
                            A Service Case will be auto-created when this call is saved.
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Sales Inquiry Form */}
                    {incomingCallType === "sales" && (
                      <div className="space-y-4 p-4 rounded-lg bg-valoa-gold/10 border border-valoa-gold/30">
                        <h3 className="font-semibold text-valoa-gold">Sales Inquiry Details</h3>
                        <div className="space-y-4">
                          <div className="space-y-2">
                            <Label>Inquiry Type</Label>
                            <Select>
                              <SelectTrigger>
                                <SelectValue placeholder="Select inquiry type" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="new-system">New System Quote</SelectItem>
                                <SelectItem value="upgrade">System Upgrade</SelectItem>
                                <SelectItem value="referral">Referral</SelectItem>
                                <SelectItem value="pricing">Pricing Question</SelectItem>
                                <SelectItem value="other">Other</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="sales-notes">Notes</Label>
                            <Textarea 
                              id="sales-notes"
                              placeholder="Capture details of the inquiry..."
                              rows={4}
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Marketing Form */}
                    {incomingCallType === "marketing" && (
                      <div className="space-y-4 p-4 rounded-lg bg-valoa-mint/10 border border-valoa-mint/30">
                        <h3 className="font-semibold text-valoa-mint">Marketing Inquiry Details</h3>
                        <div className="space-y-4">
                          <div className="space-y-2">
                            <Label>Marketing Type</Label>
                            <Select>
                              <SelectTrigger>
                                <SelectValue placeholder="Select marketing type" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="sponsorship">Sponsorship Request</SelectItem>
                                <SelectItem value="media">Media/Press Inquiry</SelectItem>
                                <SelectItem value="partnership">Partnership Opportunity</SelectItem>
                                <SelectItem value="advertising">Advertising/Ad Sales</SelectItem>
                                <SelectItem value="event">Event/Conference</SelectItem>
                                <SelectItem value="other">Other</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="space-y-2">
                            <Label>Caller Organization</Label>
                            <Input placeholder="Company/Publication name..." />
                          </div>
                          <div className="space-y-2">
                            <Label>Contact Email</Label>
                            <Input type="email" placeholder="email@organization.com" />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="marketing-notes">Details/Notes</Label>
                            <Textarea 
                              id="marketing-notes"
                              placeholder="What are they proposing? Sponsorship details, article topic, partnership idea..."
                              rows={4}
                            />
                          </div>
                          <div className="p-3 rounded bg-background/50 text-sm text-muted-foreground">
                            <p className="font-medium mb-2">Standard Response:</p>
                            <p className="italic">"Thank you for reaching out. I'll take down your information and have our marketing team review your inquiry. Someone will get back to you within 2-3 business days if there's interest."</p>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Callback Section - shown for all incoming call types */}
                    {incomingCallType && (
                      <div className="space-y-4 p-4 rounded-lg bg-muted/50 border">
                        <h3 className="font-semibold">Callback</h3>
                        <div className="flex items-center space-x-2">
                          <Switch 
                            id="callback-promised"
                            checked={callbackPromised}
                            onCheckedChange={setCallbackPromised}
                          />
                          <Label htmlFor="callback-promised">Callback promised?</Label>
                        </div>
                        
                        {callbackPromised && (
                          <div className="space-y-4 mt-4">
                            <div className="grid grid-cols-2 gap-4">
                              <div className="space-y-2">
                                <Label>Callback Due Date</Label>
                                <Input 
                                  type="date" 
                                  value={callbackDueDate}
                                  onChange={(e) => setCallbackDueDate(e.target.value)}
                                  required
                                />
                              </div>
                              <div className="space-y-2">
                                <Label>Callback Due Time</Label>
                                <Input 
                                  type="time" 
                                  value={callbackDueTime}
                                  onChange={(e) => setCallbackDueTime(e.target.value)}
                                  required
                                />
                              </div>
                            </div>
                            <div className="space-y-2">
                              <Label>Callback Reason/Notes (optional)</Label>
                              <Textarea 
                                placeholder="Why is the callback needed..."
                                value={callbackNotes}
                                onChange={(e) => setCallbackNotes(e.target.value)}
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Clear Next Call option */}
                    {incomingCallType && selectedCustomer?.next_call_needed && (
                      <div className="flex items-center space-x-2 p-3 rounded-lg bg-muted/50">
                        <Checkbox 
                          id="clear-next-call-incoming" 
                          checked={clearNextCallOnSave}
                          onCheckedChange={(checked) => setClearNextCallOnSave(checked === true)}
                        />
                        <Label htmlFor="clear-next-call-incoming" className="cursor-pointer">
                          Mark "{selectedCustomer.next_call_needed}" as completed/clear
                        </Label>
                      </div>
                    )}

                    <Button 
                      type="submit" 
                      className="w-full gradient-accent"
                      disabled={!selectedCustomer || !incomingCallType || (callbackPromised && (!callbackDueDate || !callbackDueTime))}
                    >
                      <CheckCircle2 className="w-4 h-4 mr-2" />
                      Log Incoming Call
                    </Button>
                  </form>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </div>

      {/* Edit Next Call Dialog */}
      <Dialog open={editNextCallOpen} onOpenChange={setEditNextCallOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Next Call Needed</DialogTitle>
            <DialogDescription>
              {editingCustomer && `${editingCustomer.first_name} ${editingCustomer.last_name}`}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Next Call Needed</Label>
              <Select value={nextCallValue} onValueChange={setNextCallValue}>
                <SelectTrigger>
                  <SelectValue placeholder="Select next call type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">None</SelectItem>
                  {NEXT_CALL_OPTIONS.map(option => (
                    <SelectItem key={option} value={option}>{option}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Notes</Label>
              <Textarea 
                placeholder="Additional context for the next call..."
                value={nextCallNotesValue}
                onChange={(e) => setNextCallNotesValue(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditNextCallOpen(false)}>Cancel</Button>
            <Button onClick={handleSaveNextCall}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </MainLayout>
  );
}

// Welcome Call Script Component - Updated per PDF
function WelcomeCallScript({ customer, agentName, project, salesRepName }: { 
  customer: Customer; 
  agentName: string;
  project?: CXProject;
  salesRepName: string;
}) {
  return (
    <div className="space-y-6 p-4 rounded-lg bg-valoa-gold/10 border border-valoa-gold/30 max-h-[60vh] overflow-y-auto">
      <h3 className="font-semibold text-valoa-gold text-lg">Welcome Call Script</h3>
      
      {/* Introduction */}
      <div className="space-y-3">
        <h4 className="font-medium text-foreground">Introduction</h4>
        <div className="p-3 rounded bg-background/50 italic text-sm">
          <p>Hello, this is <strong>{agentName}</strong> calling from Valoa Solar.</p>
          <p className="mt-2">Am I speaking with <strong>{customer.first_name} {customer.last_name}</strong>?</p>
          <p className="mt-2">First, congratulations on signing for your new solar energy system, and thank you for your business.</p>
          <p className="mt-2">Do you have a few minutes so I can confirm some important details with you?</p>
        </div>
      </div>

      {/* Confirm Site Details */}
      <div className="space-y-3">
        <h4 className="font-medium text-foreground">Confirm Site Details</h4>
        <div className="p-3 rounded bg-background/50 italic text-sm">
          <p>I just want to confirm the address where the panels are being installed. I have <strong>{customer.address}{customer.city && `, ${customer.city}`}{customer.state && `, ${customer.state}`}</strong> — is that correct?</p>
        </div>
        <div className="space-y-2">
          <Label>Address correct?</Label>
          <RadioGroup>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="yes" id="addr-yes" />
              <Label htmlFor="addr-yes">Yes</Label>
            </div>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="no" id="addr-no" />
              <Label htmlFor="addr-no">No</Label>
            </div>
          </RadioGroup>
          <Textarea placeholder="If No, correct address..." className="mt-2" />
        </div>
        <div className="p-3 rounded bg-background/50 italic text-sm mt-2">
          <p>And is your name on the title of the home?</p>
        </div>
        <div className="space-y-2">
          <Label>On title?</Label>
          <RadioGroup>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="yes" id="title-yes" />
              <Label htmlFor="title-yes">Yes</Label>
            </div>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="no" id="title-no" />
              <Label htmlFor="title-no">No</Label>
            </div>
          </RadioGroup>
          <Textarea placeholder="If No, explanation..." className="mt-2" />
        </div>
      </div>

      {/* Confirm Finance Details */}
      <div className="space-y-3">
        <h4 className="font-medium text-foreground">Confirm Finance Details</h4>
        <div className="p-3 rounded bg-background/50 italic text-sm">
          <p>It looks like your system is financed through <strong>{project?.finance_type || '[lender]'}</strong>. Have you received a copy of your financing documents or been contacted by them?</p>
        </div>
        <div className="space-y-2">
          <Label>Finance documents received?</Label>
          <RadioGroup>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="yes" id="fin-yes" />
              <Label htmlFor="fin-yes">Yes</Label>
            </div>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="no" id="fin-no" />
              <Label htmlFor="fin-no">No</Label>
            </div>
          </RadioGroup>
        </div>
        <div className="p-3 rounded bg-background/50 italic text-sm">
          <p>To verify, this is a [loan_length]-year loan through <strong>{project?.finance_type || '[lender]'}</strong>, with an estimated monthly payment of [monthly_payment].</p>
          <p className="mt-2">You typically won't make your first payment until about three months after installation. Do you have any questions?</p>
        </div>
        <div className="p-3 rounded bg-background/50 italic text-sm mt-2">
          <p>Just a reminder — financing is handled directly by <strong>{project?.finance_type || '[lender]'}</strong>. Valoa Solar is responsible for installation and system performance, but payment questions go directly to them.</p>
          <p className="mt-2">Does that make sense?</p>
        </div>
        <div className="space-y-2">
          <Label>Financing explanation understood?</Label>
          <RadioGroup>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="yes" id="finexp-yes" />
              <Label htmlFor="finexp-yes">Yes</Label>
            </div>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="no" id="finexp-no" />
              <Label htmlFor="finexp-no">No</Label>
            </div>
          </RadioGroup>
        </div>
      </div>

      {/* Utility Billing & Incentives */}
      <div className="space-y-3">
        <h4 className="font-medium text-foreground">Utility Billing & Incentives</h4>
        <div className="p-3 rounded bg-background/50 italic text-sm">
          <p>Have you heard the term "net metering" before?</p>
        </div>
        <div className="space-y-2">
          <Label>Familiar with net metering?</Label>
          <RadioGroup>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="yes" id="nm-yes" />
              <Label htmlFor="nm-yes">Yes</Label>
            </div>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="no" id="nm-no" />
              <Label htmlFor="nm-no">No</Label>
            </div>
          </RadioGroup>
        </div>
        <div className="p-3 rounded bg-background/50 italic text-sm">
          <p>Net metering is how your utility credits you for extra power your system produces. If you use more than you produce, you'll still see a utility bill for that difference.</p>
          <p className="mt-2">Your system was designed around your historical usage. Increased usage can increase bills, while reduced usage may create credits.</p>
          <p className="mt-2">Does that make sense?</p>
        </div>
        <div className="space-y-2">
          <Label>Utility billing explanation understood?</Label>
          <RadioGroup>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="yes" id="util-yes" />
              <Label htmlFor="util-yes">Yes</Label>
            </div>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="no" id="util-no" />
              <Label htmlFor="util-no">No</Label>
            </div>
          </RadioGroup>
        </div>
        {/* Illinois conditional */}
        {customer.state?.toUpperCase() === 'IL' && (
          <div className="p-3 rounded bg-valoa-orange/10 border border-valoa-orange/30 italic text-sm">
            <p className="text-valoa-orange font-medium mb-1">(Illinois only)</p>
            <p>If applicable, the Illinois Shines incentive is applied by Valoa Solar to reduce your system cost. It does not come as cash or a check to you.</p>
          </div>
        )}
      </div>

      {/* Review System Details */}
      <div className="space-y-3">
        <h4 className="font-medium text-foreground">Review System Details</h4>
        <div className="p-3 rounded bg-background/50 italic text-sm">
          <p>Based on our pre-survey, your system is a <strong>{project?.system_size || '[system_size_kw]'} kW</strong> system with [panel_count] panels installed on a [mounting_type].</p>
          <p className="mt-2">I show your sales representative as <strong>{salesRepName}</strong> — is that correct?</p>
        </div>
        <div className="space-y-2">
          <Label>Sales rep confirmed?</Label>
          <RadioGroup>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="yes" id="rep-yes" />
              <Label htmlFor="rep-yes">Yes</Label>
            </div>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="no" id="rep-no" />
              <Label htmlFor="rep-no">No</Label>
            </div>
          </RadioGroup>
        </div>
        <div className="p-3 rounded bg-background/50 italic text-sm">
          <p>Did <strong>{salesRepName}</strong> review the panel layout with you?</p>
        </div>
        <div className="space-y-2">
          <Label>Layout reviewed?</Label>
          <RadioGroup>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="yes" id="layout-yes" />
              <Label htmlFor="layout-yes">Yes</Label>
            </div>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="no" id="layout-no" />
              <Label htmlFor="layout-no">No</Label>
            </div>
          </RadioGroup>
        </div>
        <div className="p-3 rounded bg-background/50 italic text-sm">
          <p>Please note the layout can change based on engineering requirements. We'll send you access to a portal to track your project status.</p>
        </div>
      </div>

      {/* Sales Rep Promises */}
      <div className="space-y-3">
        <h4 className="font-medium text-foreground">Sales Rep Promises</h4>
        <div className="p-3 rounded bg-background/50 italic text-sm">
          <p>Do you understand the terms of your agreement?</p>
        </div>
        <div className="space-y-2">
          <Label>Agreement understood?</Label>
          <RadioGroup>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="yes" id="agree-yes" />
              <Label htmlFor="agree-yes">Yes</Label>
            </div>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="no" id="agree-no" />
              <Label htmlFor="agree-no">No</Label>
            </div>
          </RadioGroup>
        </div>
        <div className="p-3 rounded bg-background/50 italic text-sm">
          <p>Has <strong>{salesRepName}</strong> promised anything not written in the agreement — such as roof work, tree removal, or cash incentives?</p>
        </div>
        <div className="space-y-2">
          <Label>Off-agreement promises?</Label>
          <RadioGroup>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="yes" id="promise-yes" />
              <Label htmlFor="promise-yes">Yes</Label>
            </div>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="no" id="promise-no" />
              <Label htmlFor="promise-no">No</Label>
            </div>
          </RadioGroup>
        </div>
        <div className="space-y-2">
          <Label>If Yes, details:</Label>
          <Textarea placeholder="Describe any off-agreement promises..." />
        </div>
      </div>

      {/* Policy Acknowledgement */}
      <div className="space-y-3">
        <h4 className="font-medium text-foreground">Policy Acknowledgement</h4>
        <div className="p-3 rounded bg-background/50 italic text-sm">
          <p>Your system includes a 25-year manufacturer warranty and a 5-year workmanship warranty.</p>
          <p className="mt-2">Damage unrelated to installation, such as animals chewing wiring, is not covered.</p>
          <p className="mt-2">Does that make sense?</p>
        </div>
        <div className="space-y-2">
          <Label>Warranty explained and understood?</Label>
          <RadioGroup>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="yes" id="warranty-yes" />
              <Label htmlFor="warranty-yes">Yes</Label>
            </div>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="no" id="warranty-no" />
              <Label htmlFor="warranty-no">No</Label>
            </div>
          </RadioGroup>
        </div>
      </div>

      {/* Closing */}
      <div className="space-y-3">
        <h4 className="font-medium text-foreground">Closing</h4>
        <div className="p-3 rounded bg-background/50 italic text-sm">
          <p>Thank you so much for your time today. If you ever have questions or need service, Valoa Solar will be your point of contact.</p>
          <p className="mt-2">If possible, we recommend saving our number so you can reach us quickly if needed.</p>
          <p className="mt-2">Have a great day!</p>
        </div>
        <div className="space-y-2">
          <Label>Additional notes</Label>
          <Textarea placeholder="Any additional notes from the call..." />
        </div>
      </div>
    </div>
  );
}

// Post-Install Survey Script Component - Updated per PDF
function PostInstallSurveyScript({ agentName }: { agentName: string }) {
  return (
    <div className="space-y-6 p-4 rounded-lg bg-valoa-teal/10 border border-valoa-teal/30 max-h-[60vh] overflow-y-auto">
      <h3 className="font-semibold text-valoa-teal text-lg">Post-Install Survey Script</h3>
      
      {/* Introduction */}
      <div className="space-y-3">
        <h4 className="font-medium text-foreground">Introduction</h4>
        <div className="p-3 rounded bg-background/50 italic text-sm">
          <p>Hi, this is <strong>{agentName}</strong> from Valoa Solar.</p>
          <p className="mt-2">I'm calling to follow up on your recent installation and make sure everything went smoothly.</p>
          <p className="mt-2">Do you have a few minutes for some quick questions?</p>
        </div>
      </div>

      {/* Survey Questions */}
      <div className="space-y-3">
        <h4 className="font-medium text-foreground">Survey Questions</h4>
        
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>1. Were our team members professional, courteous, and respectful?</Label>
            <RadioGroup>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="yes" id="q1-yes" />
                <Label htmlFor="q1-yes">Yes</Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="no" id="q1-no" />
                <Label htmlFor="q1-no">No</Label>
              </div>
            </RadioGroup>
            <Textarea placeholder="If No, comment..." className="mt-2" />
          </div>

          <div className="space-y-2">
            <Label>2. Were you satisfied with how clean your home was left after installation?</Label>
            <RadioGroup>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="yes" id="q2-yes" />
                <Label htmlFor="q2-yes">Yes</Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="no" id="q2-no" />
                <Label htmlFor="q2-no">No</Label>
              </div>
            </RadioGroup>
            <Textarea placeholder="If No, comment..." className="mt-2" />
          </div>

          <div className="space-y-2">
            <Label>3. Are you satisfied with the final appearance of your solar system?</Label>
            <RadioGroup>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="yes" id="q3-yes" />
                <Label htmlFor="q3-yes">Yes</Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="no" id="q3-no" />
                <Label htmlFor="q3-no">No</Label>
              </div>
            </RadioGroup>
            <Textarea placeholder="If No, comment..." className="mt-2" />
          </div>

          <div className="space-y-2">
            <Label>4. Did the crew effectively communicate progress and status?</Label>
            <RadioGroup>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="yes" id="q4-yes" />
                <Label htmlFor="q4-yes">Yes</Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="no" id="q4-no" />
                <Label htmlFor="q4-no">No</Label>
              </div>
            </RadioGroup>
            <Textarea placeholder="If No, comment..." className="mt-2" />
          </div>
        </div>
      </div>

      {/* Next Steps Explanation */}
      <div className="space-y-3">
        <h4 className="font-medium text-foreground">Next Steps Explanation</h4>
        <div className="p-3 rounded bg-background/50 italic text-sm">
          <p>Did the crew explain what still needs to happen before we can turn your system on?</p>
        </div>
        <div className="space-y-2">
          <Label>Next steps explained?</Label>
          <RadioGroup>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="yes" id="next-yes" />
              <Label htmlFor="next-yes">Yes</Label>
            </div>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="no" id="next-no" />
              <Label htmlFor="next-no">No</Label>
            </div>
          </RadioGroup>
        </div>
        <div className="p-3 rounded bg-background/50 italic text-sm">
          <p className="text-muted-foreground">(If No, explain:)</p>
          <p className="mt-2">Before your system can be turned on, the city must complete a final inspection, which can happen even if you're not home.</p>
          <p className="mt-2">After that, the utility must grant Permission to Operate. We've submitted everything and are waiting for approval.</p>
          <p className="mt-2">We'll keep you updated as soon as we hear anything.</p>
        </div>
      </div>

      {/* Closing */}
      <div className="space-y-3">
        <h4 className="font-medium text-foreground">Closing</h4>
        <div className="p-3 rounded bg-background/50 italic text-sm">
          <p>That's all the questions I had. Before I let you go, do you have any questions for me?</p>
        </div>
        <div className="space-y-2">
          <Label>Customer questions / feedback</Label>
          <Textarea placeholder="Record any questions or feedback..." />
        </div>
      </div>
    </div>
  );
}

// PTO Call Script Component - Updated per PDF
function PTOCallScript({ customer, agentName }: { customer: Customer; agentName: string }) {
  return (
    <div className="space-y-6 p-4 rounded-lg bg-valoa-mint/10 border border-valoa-mint/30 max-h-[60vh] overflow-y-auto">
      <h3 className="font-semibold text-valoa-mint text-lg">PTO (Permission to Operate) Call Script</h3>
      
      {/* Introduction */}
      <div className="space-y-3">
        <h4 className="font-medium text-foreground">Introduction</h4>
        <div className="p-3 rounded bg-background/50 italic text-sm">
          <p>Hi, this is <strong>{agentName}</strong> from Valoa Solar calling on a recorded line.</p>
          <p className="mt-2">Am I speaking with <strong>{customer.first_name} {customer.last_name}</strong>?</p>
          <p className="mt-2">I'm calling with great news — your system has officially received Permission to Operate from the utility. Congratulations!</p>
        </div>
      </div>

      {/* Monitoring App */}
      <div className="space-y-3">
        <h4 className="font-medium text-foreground">Monitoring App</h4>
        <div className="p-3 rounded bg-background/50 italic text-sm">
          <p>You should now have access to your monitoring app, typically through [monitoring_app_name], to track production and usage.</p>
          <p className="mt-2">Does that sound familiar, or would you like me to request that your login details be resent?</p>
        </div>
        <div className="space-y-2">
          <Label>Monitoring login needs resend?</Label>
          <RadioGroup>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="yes" id="mon-yes" />
              <Label htmlFor="mon-yes">Yes</Label>
            </div>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="no" id="mon-no" />
              <Label htmlFor="mon-no">No</Label>
            </div>
          </RadioGroup>
        </div>
      </div>

      {/* System Activation */}
      <div className="space-y-3">
        <h4 className="font-medium text-foreground">System Activation</h4>
        <div className="p-3 rounded bg-background/50 italic text-sm">
          <p>Now that your system is approved, our master electrician will call you to walk you through turning the system on.</p>
          <p className="mt-2">It's usually just a lever on the side of your home — no wiring or changes required.</p>
        </div>
        <div className="space-y-2">
          <Label>Activation assistance needed?</Label>
          <RadioGroup>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="yes" id="act-yes" />
              <Label htmlFor="act-yes">Yes</Label>
            </div>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="no" id="act-no" />
              <Label htmlFor="act-no">No</Label>
            </div>
          </RadioGroup>
        </div>
        <div className="space-y-2">
          <Label>If Yes, availability in next few days:</Label>
          <Textarea placeholder="Customer availability..." />
        </div>
      </div>

      {/* Utility Reminder */}
      <div className="space-y-3">
        <h4 className="font-medium text-foreground">Utility Reminder</h4>
        <div className="p-3 rounded bg-background/50 italic text-sm">
          <p>Valoa Solar does not have access to your utility account. If production ever seems off or your bill seems higher than expected, please contact us so we can help.</p>
        </div>
      </div>

      {/* Closing */}
      <div className="space-y-3">
        <h4 className="font-medium text-foreground">Closing</h4>
        <div className="p-3 rounded bg-background/50 italic text-sm">
          <p>If you ever need support or want to report a referral, you can reach us at <strong>816-857-2637</strong> or <strong>support@valoasolar.com</strong>.</p>
          <p className="mt-2">Congratulations again, and welcome to solar!</p>
        </div>
        <div className="space-y-2">
          <Label>Additional notes</Label>
          <Textarea placeholder="Any additional notes from the call..." />
        </div>
      </div>
    </div>
  );
}

// Design Approval Call Script Component
function DesignApprovalScript({ customer, agentName }: { 
  customer: Customer; 
  agentName: string;
}) {
  return (
    <div className="space-y-6 p-4 rounded-lg bg-valoa-teal/10 border border-valoa-teal/30 max-h-[60vh] overflow-y-auto">
      <h3 className="font-semibold text-valoa-teal text-lg">Design Approval Call Script</h3>
      
      {/* Introduction */}
      <div className="space-y-3">
        <h4 className="font-medium text-foreground">Introduction</h4>
        <div className="p-3 rounded bg-background/50 italic text-sm">
          <p>Hello, this is <strong>{agentName}</strong> calling from Valoa Solar.</p>
          <p className="mt-2">Am I speaking with <strong>{customer.first_name} {customer.last_name}</strong>?</p>
          <p className="mt-2">I'm calling with great news — your solar system design has been completed by our engineering team and is ready for your review!</p>
        </div>
      </div>

      {/* Design Ready */}
      <div className="space-y-3">
        <h4 className="font-medium text-foreground">Design Explanation</h4>
        <div className="p-3 rounded bg-background/50 italic text-sm">
          <p>Our engineers have finalized your custom solar system design based on your home's specifications and energy needs.</p>
          <p className="mt-2">Once you approve the design, we'll move forward with submitting it to your local permitting office. This is an important step before installation can be scheduled.</p>
        </div>
      </div>

      {/* Customer Portal */}
      <div className="space-y-3">
        <h4 className="font-medium text-foreground">Customer Portal Access</h4>
        <div className="p-3 rounded bg-background/50 italic text-sm">
          <p>You can view your design and all project details through your <strong>Customer Portal</strong>. Have you been able to access your portal yet?</p>
        </div>
        <div className="space-y-2">
          <Label>Has customer accessed portal?</Label>
          <RadioGroup>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="yes" id="portal-yes" />
              <Label htmlFor="portal-yes">Yes</Label>
            </div>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="no" id="portal-no" />
              <Label htmlFor="portal-no">No - provide login instructions</Label>
            </div>
          </RadioGroup>
        </div>
      </div>

      {/* Next Steps */}
      <div className="space-y-3">
        <h4 className="font-medium text-foreground">Next Steps</h4>
        <div className="p-3 rounded bg-background/50 italic text-sm">
          <p>After you review and approve the design, here's what happens next:</p>
          <ol className="list-decimal list-inside mt-2 space-y-1">
            <li>We submit the design to your local permitting office</li>
            <li>Once the permit is approved, we'll schedule your installation date</li>
            <li>You'll receive updates at every step through your portal and from our team</li>
          </ol>
        </div>
      </div>

      {/* Questions */}
      <div className="space-y-3">
        <h4 className="font-medium text-foreground">Questions & Concerns</h4>
        <div className="p-3 rounded bg-background/50 italic text-sm">
          <p>Do you have any questions about the design or the next steps?</p>
        </div>
        <div className="space-y-2">
          <Label>Customer questions or concerns:</Label>
          <Textarea placeholder="Note any questions or concerns the customer has..." rows={3} />
        </div>
      </div>

      {/* Closing */}
      <div className="space-y-3">
        <h4 className="font-medium text-foreground">Closing</h4>
        <div className="p-3 rounded bg-background/50 italic text-sm">
          <p>Please take your time reviewing the design in your portal. If you have any questions, don't hesitate to reach out to us at <strong>816-857-2637</strong> or <strong>support@valoasolar.com</strong>.</p>
          <p className="mt-2">Thank you for choosing Valoa Solar!</p>
        </div>
        <div className="space-y-2">
          <Label>Additional notes</Label>
          <Textarea placeholder="Any additional notes from the call..." />
        </div>
      </div>
    </div>
  );
}
