import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { MainLayout } from "@/components/layout/MainLayout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { 
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { 
  User, 
  Phone, 
  Mail, 
  MapPin, 
  Building,
  MessageSquare,
  Clock,
  Send,
  ArrowLeft,
  Wrench,
  DollarSign,
  AlertCircle,
  CheckCircle2,
  Edit,
  ExternalLink,
  Package,
  Receipt,
  Wallet,
  Gift,
  UserCheck
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";

interface Customer {
  id: string;
  first_name: string;
  last_name: string;
  email: string | null;
  phone: string | null;
  address: string;
  city: string | null;
  state: string | null;
  zip: string | null;
  office: string | null;
  lead_source_id: string | null;
  assigned_rep_id: string | null;
  lead_status: string | null;
  is_lead: boolean | null;
}

interface Project {
  id: string;
  install_status: string;
  permitting_status: string;
  funding_milestone: string;
  finance_type: string;
  system_size: number | null;
  contract_value: number | null;
  opensolar_url: string | null;
  sold_date: string | null;
  gross_cost: number | null;
  gross_ppw: number | null;
  discounts: number | null;
  dealer_fees: number | null;
  dealer_fee_percent: number | null;
  net_cost_with_adders: number | null;
  adders_total: number | null;
  net_cost: number | null;
  net_ppw: number | null;
  equipment: unknown;
  adders: unknown;
  financing: unknown;
  rebates: unknown;
  sales_rep_name: string | null;
  sales_rep_phone: string | null;
  sales_rep_email: string | null;
  sales_company: string | null;
}

interface Activity {
  id: string;
  activity_type: string;
  content: string;
  created_at: string;
  user_id: string | null;
  project_id: string | null;
  metadata: unknown;
  user_name?: string;
}

interface Profile {
  id: string;
  first_name: string | null;
  last_name: string | null;
  email: string;
}

const activityIcons: Record<string, React.ReactNode> = {
  note: <MessageSquare className="w-4 h-4" />,
  status_change: <AlertCircle className="w-4 h-4" />,
  call: <Phone className="w-4 h-4" />,
  email: <Mail className="w-4 h-4" />,
  payment: <DollarSign className="w-4 h-4" />,
  system: <CheckCircle2 className="w-4 h-4" />
};

const activityColors: Record<string, string> = {
  note: "bg-blue-600/20 text-blue-400",
  status_change: "bg-amber-600/20 text-amber-400",
  call: "bg-green-600/20 text-green-400",
  email: "bg-purple-600/20 text-purple-400",
  payment: "bg-valoa-gold/20 text-valoa-gold",
  system: "bg-muted text-muted-foreground"
};

const LEAD_STATUSES = [
  'Scheduled',
  'Sat',
  'Canceled',
  'DQ',
  'Credit Fail',
  'No Sale',
  'No Show',
  'Reschedule - Call Center'
];

const INSTALL_STATUSES = [
  'PENDING WELCOME CALL',
  'READY FOR SITE SURVEY',
  'SITE SURVEY SCHEDULED',
  'REVIEW SITE SURVEY',
  'READY FOR DESIGN',
  'SUBMITTED TO DESIGN',
  'PENDING PERMIT',
  'ASSIGN & SCHEDULE INSTALL',
  'ORDER MATERIALS',
  'INSTALL SCHEDULED',
  'INSTALL IN PROGRESS',
  'READY FOR INSPECTION',
  'AHJ INSPECTION SCHEDULED',
  'PENDING CONTRACT APPROVAL',
  'AHJ INSPECTION FAILED',
  'AHJ RE-INSP. SCHEDULED',
  'PENDING UTILITY SUBMISSION',
  'UTILITY INSP. REQUESTED',
  'UTILITY INSPECTION FAILED',
  'UTILITY RE-INSP. SCHEDULED',
  'PENDING PTO',
  'PENDING FUNDING (M3)',
  'COMPLETE'
];

const PERMITTING_STATUSES = [
  'Verify Approved System Size',
  'AHJ Discovery',
  'Pending Design',
  'Submit to Utility',
  'Submit Permit Application',
  'Permit Application Submitted',
  'Permit Approved',
  'Schedule Shut-Off',
  'Pending Install',
  'Verify/Schedule AHJ Inspection',
  'Request Utility Inspection',
  'Utility Inspection Requested',
  'Utility Inspection Failed',
  'PTO Granted'
];

const FUNDING_MILESTONES = {
  lightreach: [
    'Intake', 'Ready for NTP', 'Submitted for NTP', 'Pending Install', 
    'Submit Install Package (M2)', 'Install Package Submitted', 
    'Pending PTO', 'Submit Activation Package (M3)', 'Activation Package Submitted', 'Complete'
  ],
  enfin: [
    'Submit Contract', 'Ready for M1', 'M1 Submitted', 'Ready for M2', 
    'M2 Submitted', 'Ready for M3', 'M3 Submitted', 'M3 Complete'
  ],
  cash: [
    '70% Due', 'Pending Install', '20% Due', 'Pending PTO', '10% Due', 'Complete'
  ]
};

export default function CustomerRecord() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, profile: currentUserProfile } = useAuth();
  const { toast } = useToast();

  const [customer, setCustomer] = useState<Customer | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [allProfiles, setAllProfiles] = useState<Profile[]>([]);
  const [newNote, setNewNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  
  // Status update dialog
  const [statusDialogOpen, setStatusDialogOpen] = useState(false);
  const [statusType, setStatusType] = useState<'install' | 'permitting' | 'funding' | 'lead'>('install');
  const [newStatus, setNewStatus] = useState("");

  useEffect(() => {
    if (id) fetchData();
  }, [id]);

  useEffect(() => {
    if (projects.length > 0 && !selectedProjectId) {
      setSelectedProjectId(projects[0].id);
    }
  }, [projects, selectedProjectId]);

  const fetchData = async () => {
    setLoading(true);
    try {
      // Fetch customer
      const { data: customerData, error: customerError } = await supabase
        .from('customers')
        .select('*')
        .eq('id', id)
        .maybeSingle();

      if (customerError) throw customerError;
      if (!customerData) {
        navigate('/');
        return;
      }
      setCustomer(customerData);

      // Fetch projects
      const { data: projectsData, error: projectsError } = await supabase
        .from('projects')
        .select('*')
        .eq('customer_id', id);

      if (projectsError) throw projectsError;
      setProjects(projectsData || []);

      // Fetch all profiles for tagging
      const { data: profilesData, error: profilesError } = await supabase
        .from('profiles')
        .select('id, first_name, last_name, email')
        .eq('is_active', true);

      if (profilesError) throw profilesError;
      setAllProfiles(profilesData || []);

      // Fetch activities separately (without join that was failing)
      const { data: activitiesData, error: activitiesError } = await supabase
        .from('activities')
        .select('*')
        .eq('customer_id', id)
        .order('created_at', { ascending: false });

      if (activitiesError) throw activitiesError;
      
      // Map user names from profiles
      const profileMap = new Map(profilesData?.map(p => [p.id, `${p.first_name || ''} ${p.last_name || ''}`.trim()]) || []);
      const transformedActivities = (activitiesData || []).map(a => ({
        ...a,
        user_name: a.user_id ? profileMap.get(a.user_id) || 'Unknown' : 'System'
      }));
      setActivities(transformedActivities);
    } catch (error) {
      console.error('Error fetching data:', error);
      toast({
        title: "Error loading customer",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const handleAddNote = async () => {
    if (!newNote.trim() || !user) return;

    setSubmitting(true);
    try {
      const { error } = await supabase
        .from('activities')
        .insert({
          customer_id: id,
          project_id: selectedProjectId,
          user_id: user.id,
          activity_type: 'note',
          content: newNote.trim()
        });

      if (error) throw error;

      toast({
        title: "Note added",
        description: "Your note has been saved"
      });
      setNewNote("");
      fetchData();
    } catch (error) {
      console.error('Error adding note:', error);
      toast({
        title: "Error adding note",
        variant: "destructive"
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateStatus = async () => {
    if (!newStatus) return;

    try {
      if (statusType === 'lead') {
        // Update lead status on customer
        const { error } = await supabase
          .from('customers')
          .update({ lead_status: newStatus })
          .eq('id', id);

        if (error) throw error;
      } else if (selectedProjectId) {
        const updateData = statusType === 'install' 
          ? { install_status: newStatus }
          : statusType === 'permitting'
          ? { permitting_status: newStatus }
          : { funding_milestone: newStatus };

        const { error } = await supabase
          .from('projects')
          .update(updateData)
          .eq('id', selectedProjectId);

        if (error) throw error;
      }

      toast({ title: "Status updated successfully" });
      setStatusDialogOpen(false);
      setNewStatus("");
      fetchData();
    } catch (error) {
      console.error('Error updating status:', error);
      toast({ title: "Error updating status", variant: "destructive" });
    }
  };

  const openStatusDialog = (type: 'install' | 'permitting' | 'funding' | 'lead') => {
    setStatusType(type);
    if (type === 'lead') {
      setNewStatus(customer?.lead_status || 'Scheduled');
    } else {
      const currentProject = projects.find(p => p.id === selectedProjectId);
      if (type === 'install') setNewStatus(currentProject?.install_status || '');
      else if (type === 'permitting') setNewStatus(currentProject?.permitting_status || '');
      else setNewStatus(currentProject?.funding_milestone || '');
    }
    setStatusDialogOpen(true);
  };

  const getStatusOptions = () => {
    if (statusType === 'lead') return LEAD_STATUSES;
    if (statusType === 'install') return INSTALL_STATUSES;
    if (statusType === 'permitting') return PERMITTING_STATUSES;
    // For funding, get milestones based on finance type
    const currentProject = projects.find(p => p.id === selectedProjectId);
    const financeType = (currentProject?.finance_type || 'lightreach') as keyof typeof FUNDING_MILESTONES;
    return FUNDING_MILESTONES[financeType] || FUNDING_MILESTONES.lightreach;
  };

  // Parse note content to highlight @mentions
  const parseNoteContent = (content: string) => {
    const mentionRegex = /@(\w+\s\w+)/g;
    const parts = content.split(mentionRegex);
    
    return parts.map((part, index) => {
      const isMatch = allProfiles.some(p => `${p.first_name} ${p.last_name}` === part);
      if (isMatch) {
        return (
          <span key={index} className="text-valoa-teal font-medium">
            @{part}
          </span>
        );
      }
      return part;
    });
  };

  // Filter activities for selected project
  const projectActivities = selectedProjectId 
    ? activities.filter(a => a.project_id === selectedProjectId || a.project_id === null)
    : activities;

  const isLead = customer?.is_lead !== false && projects.length === 0;

  if (loading) {
    return (
      <MainLayout>
        <div className="flex items-center justify-center h-64">
          <div className="animate-pulse text-muted-foreground">Loading...</div>
        </div>
      </MainLayout>
    );
  }

  if (!customer) {
    return (
      <MainLayout>
        <div className="flex items-center justify-center h-64">
          <p className="text-muted-foreground">Customer not found</p>
        </div>
      </MainLayout>
    );
  }

  const selectedProject = projects.find(p => p.id === selectedProjectId);

  return (
    <MainLayout title={`${customer.first_name} ${customer.last_name}`}>
      <div className="space-y-6">
        {/* Header with back button */}
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold">
                {customer.first_name} {customer.last_name}
              </h1>
              <Badge variant="outline" className={isLead ? "bg-valoa-gold/20 text-valoa-gold border-valoa-gold/30" : "bg-valoa-teal/20 text-valoa-teal border-valoa-teal/30"}>
                {isLead ? 'Lead' : 'Customer'}
              </Badge>
            </div>
            <p className="text-muted-foreground">{customer.address}</p>
          </div>
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          {/* Left Column - Customer Info & Projects/Lead Status */}
          <div className="lg:col-span-2 space-y-6">
            {/* Customer Info */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <User className="w-5 h-5" />
                  Customer Information
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="flex items-center gap-3">
                    <Mail className="w-4 h-4 text-muted-foreground" />
                    <div>
                      <p className="text-sm text-muted-foreground">Email</p>
                      <p className="font-medium">{customer.email || 'Not provided'}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Phone className="w-4 h-4 text-muted-foreground" />
                    <div>
                      <p className="text-sm text-muted-foreground">Phone</p>
                      <p className="font-medium">{customer.phone || 'Not provided'}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <MapPin className="w-4 h-4 text-muted-foreground" />
                    <div>
                      <p className="text-sm text-muted-foreground">Address</p>
                      <p className="font-medium">
                        {customer.address}
                        {customer.city && `, ${customer.city}`}
                        {customer.state && `, ${customer.state}`}
                        {customer.zip && ` ${customer.zip}`}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Building className="w-4 h-4 text-muted-foreground" />
                    <div>
                      <p className="text-sm text-muted-foreground">Office</p>
                      <p className="font-medium">{customer.office || 'Not assigned'}</p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Lead Status Section - Only show if this is a lead */}
            {isLead && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <Clock className="w-5 h-5" />
                      Lead Status
                    </span>
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={() => openStatusDialog('lead')}
                    >
                      <Edit className="w-4 h-4 mr-1" />
                      Update Status
                    </Button>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <Badge variant="outline" className="text-lg px-4 py-2 bg-valoa-gold/20 text-valoa-gold border-valoa-gold/30">
                    {customer.lead_status || 'Scheduled'}
                  </Badge>
                </CardContent>
              </Card>
            )}

            {/* Project Selector (if multiple projects) */}
            {projects.length > 1 && (
              <div className="flex items-center gap-4">
                <Label>Select Project:</Label>
                <Select value={selectedProjectId || ''} onValueChange={setSelectedProjectId}>
                  <SelectTrigger className="w-64">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {projects.map(p => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.finance_type} - {p.system_size}kW
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* OpenSolar Link */}
            {selectedProject && (
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <ExternalLink className="w-5 h-5" />
                    OpenSolar Project
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {selectedProject.opensolar_url ? (
                    <a 
                      href={selectedProject.opensolar_url} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 text-primary hover:underline"
                    >
                      <ExternalLink className="w-4 h-4" />
                      View in OpenSolar
                    </a>
                  ) : (
                    <p className="text-muted-foreground text-sm">No OpenSolar link added</p>
                  )}
                </CardContent>
              </Card>
            )}

            {/* Project Status - Only show if there are projects */}
            {selectedProject && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Wrench className="w-5 h-5" />
                    Project Status
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid sm:grid-cols-3 gap-4">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <p className="text-sm text-muted-foreground">Install Status</p>
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          className="h-6 w-6"
                          onClick={() => openStatusDialog('install')}
                        >
                          <Edit className="w-3 h-3" />
                        </Button>
                      </div>
                      <Badge variant="outline" className="bg-valoa-teal/20 text-valoa-teal border-valoa-teal/30">
                        {selectedProject.install_status}
                      </Badge>
                    </div>
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <p className="text-sm text-muted-foreground">Permitting Status</p>
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          className="h-6 w-6"
                          onClick={() => openStatusDialog('permitting')}
                        >
                          <Edit className="w-3 h-3" />
                        </Button>
                      </div>
                      <Badge variant="outline" className="bg-primary/20 text-primary border-primary/30">
                        {selectedProject.permitting_status}
                      </Badge>
                    </div>
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <p className="text-sm text-muted-foreground">Funding Milestone</p>
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          className="h-6 w-6"
                          onClick={() => openStatusDialog('funding')}
                        >
                          <Edit className="w-3 h-3" />
                        </Button>
                      </div>
                      <Badge variant="outline" className="bg-valoa-gold/20 text-valoa-gold border-valoa-gold/30">
                        {selectedProject.funding_milestone}
                      </Badge>
                    </div>
                  </div>

                  <Separator className="my-4" />

                  <div className="grid sm:grid-cols-3 gap-4">
                    <div>
                      <p className="text-sm text-muted-foreground">Finance Type</p>
                      <p className="font-medium capitalize">{selectedProject.finance_type}</p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">System Size</p>
                      <p className="font-medium">{selectedProject.system_size} kW</p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Contract Value</p>
                      <p className="font-medium">
                        {selectedProject.contract_value 
                          ? `$${selectedProject.contract_value.toLocaleString()}` 
                          : 'Not set'}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Project Details Accordion */}
            {selectedProject && (
              <Accordion type="multiple" className="space-y-2">
                {/* 1. Costs */}
                <AccordionItem value="costs" className="border rounded-lg px-4 bg-card">
                  <AccordionTrigger className="hover:no-underline">
                    <div className="flex items-center gap-2">
                      <DollarSign className="w-5 h-5 text-valoa-gold" />
                      <span className="font-semibold">Costs</span>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent className="space-y-3 pt-2">
                    <div className="grid grid-cols-2 gap-3 text-sm">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Gross Cost</span>
                        <span className="font-medium">{selectedProject.gross_cost ? `$${selectedProject.gross_cost.toLocaleString()}` : '-'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Gross PPW</span>
                        <span className="font-medium">{selectedProject.gross_ppw ? `$${selectedProject.gross_ppw.toFixed(2)}` : '-'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Discounts</span>
                        <span className="font-medium">{selectedProject.discounts !== null ? `$${selectedProject.discounts.toLocaleString()}` : '$0.00'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Dealer Fees ({selectedProject.dealer_fee_percent || 0}%)</span>
                        <span className="font-medium">{selectedProject.dealer_fees !== null ? `$${selectedProject.dealer_fees.toLocaleString()}` : '$0.00'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Net Cost with Adders</span>
                        <span className="font-medium">{selectedProject.net_cost_with_adders ? `$${selectedProject.net_cost_with_adders.toLocaleString()}` : '-'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Adders Total</span>
                        <span className="font-medium text-valoa-teal">{selectedProject.adders_total ? `-$${Math.abs(selectedProject.adders_total).toLocaleString()}` : '-'}</span>
                      </div>
                      <div className="flex justify-between font-semibold border-t pt-2">
                        <span>Net Cost</span>
                        <span>{selectedProject.net_cost ? `$${selectedProject.net_cost.toLocaleString()}` : '-'}</span>
                      </div>
                      <div className="flex justify-between font-semibold border-t pt-2">
                        <span>Net PPW</span>
                        <span>{selectedProject.net_ppw ? `$${selectedProject.net_ppw.toFixed(2)}` : '-'}</span>
                      </div>
                    </div>
                  </AccordionContent>
                </AccordionItem>

                {/* 2. Equipment */}
                <AccordionItem value="equipment" className="border rounded-lg px-4 bg-card">
                  <AccordionTrigger className="hover:no-underline">
                    <div className="flex items-center gap-2">
                      <Package className="w-5 h-5 text-valoa-teal" />
                      <span className="font-semibold">Equipment</span>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent className="space-y-2 pt-2 text-sm">
                    {selectedProject.equipment && typeof selectedProject.equipment === 'object' ? (
                      <>
                        {(selectedProject.equipment as Record<string, unknown>).panel && (
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Panel</span>
                            <span className="font-medium">{String((selectedProject.equipment as Record<string, unknown>).panel)}</span>
                          </div>
                        )}
                        {(selectedProject.equipment as Record<string, unknown>).inverter && (
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Inverter</span>
                            <span className="font-medium">{String((selectedProject.equipment as Record<string, unknown>).inverter)}</span>
                          </div>
                        )}
                        {(selectedProject.equipment as Record<string, unknown>).battery && (
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Battery</span>
                            <span className="font-medium">{String((selectedProject.equipment as Record<string, unknown>).battery)}</span>
                          </div>
                        )}
                      </>
                    ) : (
                      <p className="text-muted-foreground">No equipment data</p>
                    )}
                  </AccordionContent>
                </AccordionItem>

                {/* 3. Adders */}
                <AccordionItem value="adders" className="border rounded-lg px-4 bg-card">
                  <AccordionTrigger className="hover:no-underline">
                    <div className="flex items-center gap-2">
                      <Receipt className="w-5 h-5 text-valoa-orange" />
                      <span className="font-semibold">Adders</span>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent className="space-y-2 pt-2 text-sm">
                    {Array.isArray(selectedProject.adders) && selectedProject.adders.length > 0 ? (
                      <>
                        {selectedProject.adders.map((adder, index) => {
                          const adderObj = adder as { name?: string; amount?: number };
                          return (
                            <div key={index} className="flex justify-between">
                              <span className="text-muted-foreground">{adderObj.name || 'Unknown'}</span>
                              <span className="font-medium">${(adderObj.amount || 0).toLocaleString()}</span>
                            </div>
                          );
                        })}
                        <div className="flex justify-between font-semibold border-t pt-2">
                          <span>Total</span>
                          <span>${Math.abs(selectedProject.adders_total || 0).toLocaleString()}</span>
                        </div>
                      </>
                    ) : (
                      <p className="text-muted-foreground">No adders</p>
                    )}
                  </AccordionContent>
                </AccordionItem>

                {/* 4. Financing */}
                <AccordionItem value="financing" className="border rounded-lg px-4 bg-card">
                  <AccordionTrigger className="hover:no-underline">
                    <div className="flex items-center gap-2">
                      <Wallet className="w-5 h-5 text-primary" />
                      <span className="font-semibold">Financing</span>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent className="space-y-2 pt-2 text-sm">
                    {selectedProject.financing && typeof selectedProject.financing === 'object' ? (
                      <>
                        {(selectedProject.financing as Record<string, unknown>).lender && (
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Lender</span>
                            <span className="font-medium">{String((selectedProject.financing as Record<string, unknown>).lender)}</span>
                          </div>
                        )}
                        {(selectedProject.financing as Record<string, unknown>).term && (
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Term</span>
                            <span className="font-medium">{String((selectedProject.financing as Record<string, unknown>).term)}</span>
                          </div>
                        )}
                        {(selectedProject.financing as Record<string, unknown>).rate && (
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Rate</span>
                            <span className="font-medium">{String((selectedProject.financing as Record<string, unknown>).rate)}</span>
                          </div>
                        )}
                        {(selectedProject.financing as Record<string, unknown>).escalator && (
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Escalator</span>
                            <span className="font-medium">{String((selectedProject.financing as Record<string, unknown>).escalator)}</span>
                          </div>
                        )}
                      </>
                    ) : (
                      <p className="text-muted-foreground">No financing data</p>
                    )}
                  </AccordionContent>
                </AccordionItem>

                {/* 5. Rebates */}
                <AccordionItem value="rebates" className="border rounded-lg px-4 bg-card">
                  <AccordionTrigger className="hover:no-underline">
                    <div className="flex items-center gap-2">
                      <Gift className="w-5 h-5 text-green-500" />
                      <span className="font-semibold">Rebates</span>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent className="space-y-2 pt-2 text-sm">
                    {Array.isArray(selectedProject.rebates) && selectedProject.rebates.length > 0 ? (
                      <>
                        {selectedProject.rebates.map((rebate, index) => {
                          const rebateObj = rebate as { name?: string; amount?: number };
                          return (
                            <div key={index} className="flex justify-between">
                              <span className="text-muted-foreground">{rebateObj.name || 'Unknown'}</span>
                              <span className="font-medium text-green-500">${(rebateObj.amount || 0).toLocaleString()}</span>
                            </div>
                          );
                        })}
                        <div className="flex justify-between font-semibold border-t pt-2">
                          <span>Total</span>
                          <span className="text-green-500">
                            ${selectedProject.rebates.reduce((sum, r) => sum + ((r as { amount?: number }).amount || 0), 0).toLocaleString()}
                          </span>
                        </div>
                      </>
                    ) : (
                      <p className="text-muted-foreground">No rebates</p>
                    )}
                  </AccordionContent>
                </AccordionItem>

                {/* Sales Dealer Info */}
                <AccordionItem value="sales" className="border rounded-lg px-4 bg-card">
                  <AccordionTrigger className="hover:no-underline">
                    <div className="flex items-center gap-2">
                      <UserCheck className="w-5 h-5 text-primary" />
                      <span className="font-semibold">Sales Dealer Info</span>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent className="space-y-4 pt-2 text-sm">
                    {/* Sales Rep */}
                    <div>
                      <p className="font-medium mb-2">Sales Rep</p>
                      <div className="space-y-1 pl-2">
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Name</span>
                          <span className="font-medium">{selectedProject.sales_rep_name || '-'}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Phone</span>
                          <span className="font-medium">{selectedProject.sales_rep_phone || '-'}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Email</span>
                          <span className="font-medium">{selectedProject.sales_rep_email || '-'}</span>
                        </div>
                      </div>
                    </div>
                    {/* Sales Company */}
                    <div>
                      <p className="font-medium mb-2">Sales Company</p>
                      <div className="pl-2">
                        <span className="font-medium">{selectedProject.sales_company || '-'}</span>
                      </div>
                    </div>
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
            )}
          </div>

          {/* Right Column - Activity Feed / Chat */}
          <div className="lg:col-span-1">
            <Card className="h-fit">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <MessageSquare className="w-5 h-5" />
                  Activity Feed
                </CardTitle>
                <CardDescription>
                  Notes and updates for this {isLead ? 'lead' : 'customer'}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Add Note Input */}
                <div className="space-y-2">
                  <Textarea
                    placeholder="Add a note... Use @name to mention someone"
                    value={newNote}
                    onChange={(e) => setNewNote(e.target.value)}
                    className="min-h-[80px]"
                  />
                  <Button 
                    className="w-full gradient-valoa text-primary-foreground"
                    onClick={handleAddNote}
                    disabled={submitting || !newNote.trim()}
                  >
                    <Send className="w-4 h-4 mr-2" />
                    {submitting ? "Adding..." : "Add Note"}
                  </Button>
                </div>

                <Separator />

                {/* Activity List */}
                <ScrollArea className="h-[400px] pr-4">
                  {projectActivities.length === 0 ? (
                    <p className="text-center text-muted-foreground py-8">
                      No activity yet
                    </p>
                  ) : (
                    <div className="space-y-4">
                      {projectActivities.map((activity) => (
                        <div key={activity.id} className="flex gap-3">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${activityColors[activity.activity_type] || activityColors.system}`}>
                            {activityIcons[activity.activity_type] || activityIcons.system}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              <span className="font-medium text-sm">
                                {activity.user_name || 'System'}
                              </span>
                              <span className="text-xs text-muted-foreground">
                                {format(new Date(activity.created_at), 'MMM d, h:mm a')}
                              </span>
                            </div>
                            <p className="text-sm text-muted-foreground break-words">
                              {parseNoteContent(activity.content)}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </ScrollArea>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      {/* Status Update Dialog */}
      <Dialog open={statusDialogOpen} onOpenChange={setStatusDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Update {statusType === 'lead' ? 'Lead' : statusType === 'install' ? 'Install' : statusType === 'permitting' ? 'Permitting' : 'Funding'} Status
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>New Status</Label>
              <Select value={newStatus} onValueChange={setNewStatus}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {getStatusOptions().map(status => (
                    <SelectItem key={status} value={status}>
                      {status}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex justify-end gap-3">
              <Button variant="outline" onClick={() => setStatusDialogOpen(false)}>
                Cancel
              </Button>
              <Button className="gradient-valoa text-primary-foreground" onClick={handleUpdateStatus}>
                Update Status
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </MainLayout>
  );
}
