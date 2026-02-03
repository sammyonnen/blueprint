import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { MainLayout } from "@/components/layout/MainLayout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Textarea } from "@/components/ui/textarea";
import { 
  ArrowLeft,
  User,
  Phone,
  Mail,
  MapPin,
  Building,
  DollarSign,
  CheckCircle2,
  Clock,
  AlertCircle,
  MessageSquare,
  Send,
  Loader2,
  Wrench,
  Receipt
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { ConcentricStatusRings } from "@/components/customer/ConcentricStatusRings";

interface Project {
  id: string;
  customer_id: string;
  install_status: string | null;
  permitting_status: string | null;
  funding_milestone: string | null;
  finance_type: string | null;
  lender: string | null;
  system_size: number | null;
  contract_value: number | null;
  type: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  zip: string | null;
  sales_rep_name: string | null;
  sales_rep_phone: string | null;
  sales_rep_email: string | null;
  sales_company: string | null;
  assigned_subcontractor_id: string | null;
  sold_date: string | null;
}

interface Customer {
  id: string;
  first_name: string;
  last_name: string;
  email: string | null;
  phone: string | null;
  address: string;
}

interface Subcontractor {
  id: string;
  company_name: string;
  contact_name: string | null;
  phone: string | null;
  email: string | null;
}

interface SalesRep {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  redline: number | null;
  sales_org_id: string | null;
}

interface Activity {
  id: string;
  activity_type: string;
  content: string;
  created_at: string;
  user_id: string | null;
  user_name?: string;
}

interface ProjectPayment {
  id: string;
  milestone: string;
  amount_expected: number | null;
  commission_owed: number | null;
  subcontractor_payment_owed: number | null;
  payment_status: string | null;
  paid_date: string | null;
  payment_notes: string | null;
}

// Status progress calculation
const INSTALL_STATUSES = [
  'PENDING WELCOME CALL', 'READY FOR SITE SURVEY', 'SITE SURVEY SCHEDULED', 'REVIEW SITE SURVEY',
  'READY FOR DESIGN', 'SUBMITTED TO DESIGN', 'PENDING PERMIT', 'ASSIGN & SCHEDULE INSTALL',
  'ORDER MATERIALS', 'INSTALL SCHEDULED', 'INSTALL IN PROGRESS', 'READY FOR INSPECTION',
  'AHJ INSPECTION SCHEDULED', 'PENDING CONTRACT APPROVAL', 'AHJ INSPECTION FAILED',
  'AHJ RE-INSP. SCHEDULED', 'PENDING UTILITY SUBMISSION', 'UTILITY INSP. REQUESTED',
  'UTILITY INSPECTION FAILED', 'UTILITY RE-INSP. SCHEDULED', 'PENDING PTO',
  'PENDING FUNDING (M3)', 'COMPLETE'
];

const PERMITTING_STATUSES = [
  'Verify Approved System Size', 'AHJ Discovery', 'Pending Design', 'Submit to Utility',
  'Submit Permit Application', 'Permit Application Submitted', 'Permit Approved',
  'Schedule Shut-Off', 'Pending Install', 'Verify/Schedule AHJ Inspection',
  'Request Utility Inspection', 'Utility Inspection Requested', 'Utility Inspection Failed', 'PTO Granted'
];

const FUNDING_MILESTONES: Record<string, string[]> = {
  lightreach: ['Intake', 'Ready for NTP Submission', 'Submitted for NTP', 'Pending Install', 'Submit Install Package (M2)', 'Install Package Submitted', 'Pending PTO', 'Submit Activation Package (M3)', 'Activation Package Submitted', 'Complete'],
  enfin: ['Submit Contract', 'Ready for M1', 'M1 Submitted', 'Ready for M2', 'M2 Submitted', 'Ready for M3', 'M3 Submitted', 'M3 Complete'],
  cash: ['60% Due (Sale)', 'Pending Install', '30% Due (Ready for Install)', 'Pending PTO', '10% Due (PTO)', 'Complete']
};

const getStatusProgress = (currentStatus: string | null, statusList: string[]): number => {
  if (!currentStatus) return 0;
  const index = statusList.indexOf(currentStatus);
  if (index === -1) return 0;
  return Math.round(((index + 1) / statusList.length) * 100);
};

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

const statusColors: Record<string, string> = {
  pending: "bg-amber-600/20 text-amber-400 border-amber-600/30",
  paid: "bg-green-600/20 text-green-400 border-green-600/30",
  partially_paid: "bg-blue-600/20 text-blue-400 border-blue-600/30",
  on_hold: "bg-red-600/20 text-red-400 border-red-600/30",
  owed: "bg-valoa-gold/20 text-valoa-gold border-valoa-gold/30"
};

export default function AccountingDetail() {
  const { id: projectId } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();

  const [project, setProject] = useState<Project | null>(null);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [subcontractor, setSubcontractor] = useState<Subcontractor | null>(null);
  const [salesRep, setSalesRep] = useState<SalesRep | null>(null);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [payments, setPayments] = useState<ProjectPayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [newNote, setNewNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (projectId) fetchData();
  }, [projectId]);

  const fetchData = async () => {
    setLoading(true);
    try {
      // Fetch project
      const { data: projectData, error: projectError } = await supabase
        .from('projects')
        .select('*')
        .eq('id', projectId)
        .maybeSingle();

      if (projectError) throw projectError;
      if (!projectData) {
        navigate('/accounting');
        return;
      }
      setProject(projectData);

      // Fetch customer
      const { data: customerData, error: customerError } = await supabase
        .from('customers')
        .select('id, first_name, last_name, email, phone, address')
        .eq('id', projectData.customer_id)
        .maybeSingle();

      if (customerError) throw customerError;
      setCustomer(customerData);

      // Fetch subcontractor if assigned
      if (projectData.assigned_subcontractor_id) {
        const { data: subData, error: subError } = await supabase
          .from('subcontractors')
          .select('*')
          .eq('id', projectData.assigned_subcontractor_id)
          .maybeSingle();

        if (!subError && subData) {
          setSubcontractor(subData);
        }
      }

      // Try to match sales rep from sales_reps table
      if (projectData.sales_rep_name) {
        const { data: repData, error: repError } = await supabase
          .from('sales_reps')
          .select('*')
          .ilike('name', projectData.sales_rep_name)
          .maybeSingle();

        if (!repError && repData) {
          setSalesRep(repData);
        }
      }

      // Fetch activities
      const { data: activitiesData, error: activitiesError } = await supabase
        .from('activities')
        .select('*')
        .eq('customer_id', projectData.customer_id)
        .order('created_at', { ascending: false })
        .limit(50);

      if (activitiesError) throw activitiesError;
      
      // Get profile names
      const { data: profiles } = await supabase
        .from('profiles')
        .select('id, first_name, last_name');
      
      const profileMap = new Map(profiles?.map(p => [p.id, `${p.first_name || ''} ${p.last_name || ''}`.trim()]) || []);
      
      const transformedActivities = (activitiesData || []).map(a => ({
        ...a,
        user_name: a.user_id ? profileMap.get(a.user_id) || 'Unknown' : 'System'
      }));
      setActivities(transformedActivities);

      // Fetch payments
      const { data: paymentsData, error: paymentsError } = await supabase
        .from('project_payments')
        .select('*')
        .eq('project_id', projectId);

      if (paymentsError) throw paymentsError;
      setPayments(paymentsData || []);

    } catch (error) {
      console.error('Error fetching data:', error);
      toast({ title: "Error loading project", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleAddNote = async () => {
    if (!newNote.trim() || !user || !customer) return;

    setSubmitting(true);
    try {
      const { error } = await supabase
        .from('activities')
        .insert({
          customer_id: customer.id,
          project_id: projectId,
          user_id: user.id,
          activity_type: 'note',
          content: newNote.trim()
        });

      if (error) throw error;

      toast({ title: "Note added", description: "Your note has been saved" });
      setNewNote("");
      fetchData();
    } catch (error) {
      console.error('Error adding note:', error);
      toast({ title: "Error adding note", variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  // Calculate commission milestones
  const calculateCommissionStatus = () => {
    const totalCommission = salesRep?.redline || 0;
    const m1Amount = totalCommission * 0.8; // 80% at install
    const m2Amount = totalCommission * 0.2; // 20% at PTO

    // Check install status for M1
    const installComplete = project?.install_status === 'COMPLETE' || 
                           project?.install_status?.includes('PTO') ||
                           project?.install_status?.includes('PENDING PTO');
    
    // Check PTO for M2
    const ptoComplete = project?.permitting_status === 'PTO Granted' ||
                        project?.funding_milestone?.includes('Complete') ||
                        project?.funding_milestone?.includes('M3');

    // Find existing payment records
    const m1Payment = payments.find(p => p.milestone === 'Commission M1');
    const m2Payment = payments.find(p => p.milestone === 'Commission M2');

    const m1Status = m1Payment?.payment_status === 'paid' ? 'Paid' :
                     installComplete ? 'Owed' : 'Pending Install';
    
    const m2Status = m2Payment?.payment_status === 'paid' ? 'Paid' :
                     ptoComplete ? 'Owed' : 'Pending PTO';

    return { m1Amount, m2Amount, m1Status, m2Status };
  };

  // Calculate subcontractor payment status
  const getSubPaymentStatus = () => {
    const subPayments = payments.filter(p => p.milestone?.includes('Sub') || p.subcontractor_payment_owed);
    const totalOwed = subPayments.reduce((sum, p) => sum + (p.subcontractor_payment_owed || 0), 0);
    const allPaid = subPayments.every(p => p.payment_status === 'paid');
    const ptoComplete = project?.permitting_status === 'PTO Granted';

    if (allPaid && subPayments.length > 0) return { status: 'Paid', amount: totalOwed };
    if (ptoComplete) return { status: 'Due at PTO', amount: totalOwed };
    return { status: 'Pending PTO', amount: totalOwed };
  };

  const commissions = project && salesRep ? calculateCommissionStatus() : null;
  const subPayment = getSubPaymentStatus();

  // Progress calculations
  const fundingMilestones = FUNDING_MILESTONES[(project?.finance_type || 'lightreach') as keyof typeof FUNDING_MILESTONES] || FUNDING_MILESTONES.lightreach;
  const installProgress = getStatusProgress(project?.install_status, INSTALL_STATUSES);
  const permittingProgress = getStatusProgress(project?.permitting_status, PERMITTING_STATUSES);
  const fundingProgress = getStatusProgress(project?.funding_milestone, fundingMilestones);

  if (loading) {
    return (
      <MainLayout>
        <div className="flex items-center justify-center h-64">
          <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
        </div>
      </MainLayout>
    );
  }

  if (!project || !customer) {
    return (
      <MainLayout>
        <div className="flex items-center justify-center h-64">
          <p className="text-muted-foreground">Project not found</p>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout title={`${customer.first_name} ${customer.last_name}`}>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate('/accounting')}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold">
                {customer.first_name} {customer.last_name}
              </h1>
              <Badge 
                variant="outline" 
                className={project.type === 'valoa' ? 'bg-valoa-teal/20 text-valoa-teal border-valoa-teal/30' : 'bg-valoa-gold/20 text-valoa-gold border-valoa-gold/30'}
              >
                {project.type === 'valoa' ? 'Valoa' : 'Partner'}
              </Badge>
            </div>
            <p className="text-muted-foreground flex items-center gap-1">
              <MapPin className="w-3 h-3" />
              {project.address || customer.address}
              {project.city && `, ${project.city}`}
              {project.state && `, ${project.state}`}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column - Status Rings & Key Info */}
          <div className="lg:col-span-2 space-y-6">
            {/* Status Rings */}
            <Card>
              <CardHeader>
                <CardTitle>Project Progress</CardTitle>
              </CardHeader>
              <CardContent>
                <ConcentricStatusRings
                  installProgress={installProgress}
                  permittingProgress={permittingProgress}
                  fundingProgress={fundingProgress}
                  installStatus={project.install_status || 'Not Started'}
                  permittingStatus={project.permitting_status || 'Not Started'}
                  fundingStatus={project.funding_milestone || 'Intake'}
                />
              </CardContent>
            </Card>

            {/* Commission Milestones */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <DollarSign className="w-5 h-5 text-valoa-gold" />
                  Commission Milestones
                </CardTitle>
                <CardDescription>
                  Based on sales rep redline of ${salesRep?.redline?.toLocaleString() || '0'}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* M1 - 80% at Install */}
                  <div className="p-4 rounded-lg border bg-card">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-medium text-muted-foreground">Milestone 1 (80%)</span>
                      <Badge 
                        variant="outline" 
                        className={
                          commissions?.m1Status === 'Paid' ? statusColors.paid :
                          commissions?.m1Status === 'Owed' ? statusColors.owed : statusColors.pending
                        }
                      >
                        {commissions?.m1Status === 'Paid' && <CheckCircle2 className="w-3 h-3 mr-1" />}
                        {commissions?.m1Status === 'Owed' && <AlertCircle className="w-3 h-3 mr-1" />}
                        {commissions?.m1Status === 'Pending Install' && <Clock className="w-3 h-3 mr-1" />}
                        {commissions?.m1Status || 'N/A'}
                      </Badge>
                    </div>
                    <p className="text-2xl font-bold">${commissions?.m1Amount?.toLocaleString() || '0'}</p>
                    <p className="text-xs text-muted-foreground mt-1">Due at Install Complete</p>
                  </div>

                  {/* M2 - 20% at PTO */}
                  <div className="p-4 rounded-lg border bg-card">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-medium text-muted-foreground">Milestone 2 (20%)</span>
                      <Badge 
                        variant="outline" 
                        className={
                          commissions?.m2Status === 'Paid' ? statusColors.paid :
                          commissions?.m2Status === 'Owed' ? statusColors.owed : statusColors.pending
                        }
                      >
                        {commissions?.m2Status === 'Paid' && <CheckCircle2 className="w-3 h-3 mr-1" />}
                        {commissions?.m2Status === 'Owed' && <AlertCircle className="w-3 h-3 mr-1" />}
                        {commissions?.m2Status === 'Pending PTO' && <Clock className="w-3 h-3 mr-1" />}
                        {commissions?.m2Status || 'N/A'}
                      </Badge>
                    </div>
                    <p className="text-2xl font-bold">${commissions?.m2Amount?.toLocaleString() || '0'}</p>
                    <p className="text-xs text-muted-foreground mt-1">Due at PTO (Permission to Operate)</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Subcontractor Payments */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Wrench className="w-5 h-5 text-valoa-teal" />
                  Subcontractor Payments
                </CardTitle>
                <CardDescription>
                  All sub payments due at PTO approved
                </CardDescription>
              </CardHeader>
              <CardContent>
                {subcontractor ? (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between p-4 rounded-lg border bg-card">
                      <div>
                        <p className="font-medium">{subcontractor.company_name}</p>
                        <p className="text-sm text-muted-foreground">
                          {subcontractor.contact_name && `${subcontractor.contact_name} • `}
                          {subcontractor.phone || subcontractor.email || 'No contact info'}
                        </p>
                      </div>
                      <div className="text-right">
                        <Badge 
                          variant="outline"
                          className={
                            subPayment.status === 'Paid' ? statusColors.paid :
                            subPayment.status === 'Due at PTO' ? statusColors.owed : statusColors.pending
                          }
                        >
                          {subPayment.status}
                        </Badge>
                        <p className="text-lg font-bold mt-1">${subPayment.amount.toLocaleString()}</p>
                      </div>
                    </div>
                    <p className="text-xs text-muted-foreground italic">
                      Adder rates will be available when event invoices are uploaded.
                    </p>
                  </div>
                ) : (
                  <div className="text-center py-6 text-muted-foreground">
                    <Wrench className="w-8 h-8 mx-auto mb-2 opacity-50" />
                    <p>No subcontractor assigned</p>
                    <p className="text-xs">Subcontractor is assigned when an event is scheduled</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Right Column - Sales Rep, Lender, Activity */}
          <div className="space-y-6">
            {/* Sales Rep Info */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <User className="w-4 h-4" />
                  Sales Rep
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <p className="font-medium">{project.sales_rep_name || 'Unknown'}</p>
                  {project.sales_company && (
                    <p className="text-sm text-muted-foreground flex items-center gap-1">
                      <Building className="w-3 h-3" />
                      {project.sales_company}
                    </p>
                  )}
                </div>
                {project.sales_rep_phone && (
                  <p className="text-sm flex items-center gap-2">
                    <Phone className="w-3 h-3 text-muted-foreground" />
                    {project.sales_rep_phone}
                  </p>
                )}
                {project.sales_rep_email && (
                  <p className="text-sm flex items-center gap-2">
                    <Mail className="w-3 h-3 text-muted-foreground" />
                    {project.sales_rep_email}
                  </p>
                )}
                <Separator />
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Redline</span>
                  <span className="font-medium text-valoa-gold">
                    ${salesRep?.redline?.toLocaleString() || project.contract_value?.toLocaleString() || '0'}
                  </span>
                </div>
              </CardContent>
            </Card>

            {/* Lender Info */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Receipt className="w-4 h-4" />
                  Lender
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Badge variant="outline" className="text-base py-1 px-3">
                  {project.lender || project.finance_type || 'Unknown'}
                </Badge>
                <div className="mt-3 pt-3 border-t">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Contract Value</span>
                    <span className="font-medium">${project.contract_value?.toLocaleString() || '0'}</span>
                  </div>
                  <div className="flex items-center justify-between mt-2">
                    <span className="text-sm text-muted-foreground">System Size</span>
                    <span className="font-medium">{project.system_size || 0} kW</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Activity Feed */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Activity Feed</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Add Note */}
                <div className="space-y-2">
                  <Textarea
                    placeholder="Add a note..."
                    value={newNote}
                    onChange={(e) => setNewNote(e.target.value)}
                    className="min-h-[60px] resize-none"
                  />
                  <Button 
                    size="sm" 
                    className="w-full"
                    onClick={handleAddNote}
                    disabled={!newNote.trim() || submitting}
                  >
                    {submitting ? (
                      <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4 mr-1" />
                    )}
                    Add Note
                  </Button>
                </div>

                <Separator />

                {/* Activity List */}
                <ScrollArea className="h-[300px] pr-4">
                  <div className="space-y-3">
                    {activities.length === 0 ? (
                      <p className="text-sm text-muted-foreground text-center py-4">
                        No activity yet
                      </p>
                    ) : (
                      activities.map(activity => (
                        <div key={activity.id} className="flex gap-3">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${activityColors[activity.activity_type] || activityColors.system}`}>
                            {activityIcons[activity.activity_type] || activityIcons.system}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm">{activity.content}</p>
                            <p className="text-xs text-muted-foreground mt-1">
                              {activity.user_name} • {format(new Date(activity.created_at), 'MMM d, h:mm a')}
                            </p>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </MainLayout>
  );
}
