import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { MainLayout } from "@/components/layout/MainLayout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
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
  Receipt,
  Edit,
  Plus,
  Trash2,
  HelpCircle
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { ConcentricStatusRings } from "@/components/customer/ConcentricStatusRings";
import { calculateSubcontractorPayment, formatRateType, getAdderExtraInputType, type SubcontractorRates, type MatchedAdder } from "@/lib/subContractorRates";
import type { Json } from "@/integrations/supabase/types";

interface Project {
  id: string;
  customer_id: string;
  install_status: string | null;
  permitting_status: string | null;
  funding_milestone: string | null;
  finance_type: string | null;
  lender: string | null;
  system_size: number | null;
  panel_count: number | null;
  contract_value: number | null;
  gross_cost: number | null;
  gross_ppw: number | null;
  net_cost: number | null;
  net_ppw: number | null;
  cost_ppw_base: number | null;
  adders: Json | null;
  adders_total: number | null;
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
  adder_rates: Json | null;
}

interface SalesRep {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  redline: number | null;
  sales_org_id: string | null;
}

interface SalesOrg {
  id: string;
  name: string;
  redline: number | null;
}

interface Activity {
  id: string;
  activity_type: string;
  content: string;
  created_at: string;
  user_id: string | null;
  metadata: any;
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

interface Adder {
  name?: string;
  title?: string;
  amount?: number;
  price?: number;
}

// State for additional adder inputs (like feet for trenching, miles for travel)
interface AdderExtraInput {
  [adderName: string]: number;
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

const PROJECT_TYPES = [
  { value: 'valoa', label: 'Sisu' },
  { value: 'subcontract', label: 'Partner' },
  { value: 'service', label: 'Service' }
];

const FINANCE_TYPES = ['lightreach', 'enfin', 'cash'];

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
  payment: "bg-sisu-orange/20 text-sisu-orange",
  system: "bg-muted text-muted-foreground"
};

const statusColors: Record<string, string> = {
  pending: "bg-amber-600/20 text-amber-400 border-amber-600/30",
  paid: "bg-green-600/20 text-green-400 border-green-600/30",
  partially_paid: "bg-blue-600/20 text-blue-400 border-blue-600/30",
  on_hold: "bg-red-600/20 text-red-400 border-red-600/30",
  owed: "bg-sisu-orange/20 text-sisu-orange border-sisu-orange/30"
};

export default function AccountingDetail() {
  const { id: projectId } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();

  const [project, setProject] = useState<Project | null>(null);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [subcontractor, setSubcontractor] = useState<Subcontractor | null>(null);
  const [subcontractors, setSubcontractors] = useState<Subcontractor[]>([]);
  const [salesRep, setSalesRep] = useState<SalesRep | null>(null);
  const [salesOrg, setSalesOrg] = useState<SalesOrg | null>(null);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [payments, setPayments] = useState<ProjectPayment[]>([]);
  const [proposals, setProposals] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [newNote, setNewNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Edit dialogs
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editField, setEditField] = useState<string>("");
  const [editValue, setEditValue] = useState<string>("");
  
  // Subcontractor assignment dialog
  const [subDialogOpen, setSubDialogOpen] = useState(false);
  const [selectedSubId, setSelectedSubId] = useState<string>("");
  
  // Adder management state
  const [subPaymentOverrides, setSubPaymentOverrides] = useState<Record<string, number>>({});
  const [adderExtraInputs, setAdderExtraInputs] = useState<AdderExtraInput>({});
  const [addAdderDialogOpen, setAddAdderDialogOpen] = useState(false);
  const [newAdderName, setNewAdderName] = useState("");
  const [newAdderAmount, setNewAdderAmount] = useState("");
  
  // Edit adder dialog state
  const [editAdderDialogOpen, setEditAdderDialogOpen] = useState(false);
  const [editingAdder, setEditingAdder] = useState<{ name: string; amount: number; rateType: string } | null>(null);
  const [editAdderMode, setEditAdderMode] = useState<'dropdown' | 'manual'>('manual');
  const [editAdderDropdownValue, setEditAdderDropdownValue] = useState("");
  const [editAdderManualValue, setEditAdderManualValue] = useState("");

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

      // Fetch only actual subcontractors (not partners) for assignment dropdown
      const { data: subsData } = await supabase
        .from('subcontractors')
        .select('*')
        .eq('is_active', true)
        .or('subcontractor_type.eq.subcontractor,subcontractor_type.is.null')
        .order('company_name');
      
      setSubcontractors(subsData || []);

      // Fetch assigned subcontractor if exists
      if (projectData.assigned_subcontractor_id) {
        const { data: subData } = await supabase
          .from('subcontractors')
          .select('*')
          .eq('id', projectData.assigned_subcontractor_id)
          .maybeSingle();

        if (subData) {
          setSubcontractor(subData);
        }
      } else {
        setSubcontractor(null);
      }

      // Try to match sales rep from sales_reps table
      let repData: SalesRep | null = null;
      if (projectData.sales_rep_name) {
        const { data: rep } = await supabase
          .from('sales_reps')
          .select('*')
          .ilike('name', projectData.sales_rep_name)
          .maybeSingle();

        if (rep) {
          repData = rep;
          setSalesRep(rep);
          
          // Fetch sales org for redline if rep has no personal redline
          if (rep.sales_org_id) {
            const { data: orgData } = await supabase
              .from('sales_orgs')
              .select('*')
              .eq('id', rep.sales_org_id)
              .maybeSingle();
            
            if (orgData) {
              setSalesOrg(orgData);
            }
          }
        }
      }

      // Fetch activities
      const { data: activitiesData } = await supabase
        .from('activities')
        .select('*')
        .eq('customer_id', projectData.customer_id)
        .order('created_at', { ascending: false })
        .limit(50);
      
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
      const { data: paymentsData } = await supabase
        .from('project_payments')
        .select('*')
        .eq('project_id', projectId);

      setPayments(paymentsData || []);
      
      // Fetch proposals for this project
      const { data: proposalsData } = await supabase
        .from('pay_proposals')
        .select(`
          id,
          project_id,
          proposed_amount,
          status,
          created_at,
          assigned_subcontractor_company_id,
          subcontractors:assigned_subcontractor_company_id(company_name)
        `)
        .eq('project_id', projectId)
        .order('created_at', { ascending: false });

      setProposals(proposalsData || []);
      
      // Load saved subcontractor payment overrides from the SubPayment record
      const subPaymentRecord = paymentsData?.find(p => p.milestone === 'Subcontractor Payment');
      if (subPaymentRecord?.payment_notes) {
        try {
          const savedOverrides = JSON.parse(subPaymentRecord.payment_notes);
          if (savedOverrides.overrides) {
            setSubPaymentOverrides(savedOverrides.overrides);
          }
          if (savedOverrides.extraInputs) {
            setAdderExtraInputs(savedOverrides.extraInputs);
          }
        } catch {
          // Invalid JSON, ignore
        }
      }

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

  const openEditDialog = (field: string, currentValue: string | number | null) => {
    setEditField(field);
    setEditValue(currentValue?.toString() || "");
    setEditDialogOpen(true);
  };

  const handleUpdateField = async () => {
    if (!project) return;
    setSubmitting(true);
    
    try {
      let updateData: Record<string, unknown> = {};
      
      // Parse numeric fields appropriately
      if (['system_size', 'gross_cost', 'gross_ppw', 'net_cost', 'net_ppw'].includes(editField)) {
        updateData[editField] = editValue ? parseFloat(editValue) : null;
      } else {
        updateData[editField] = editValue || null;
      }

      const { error } = await supabase
        .from('projects')
        .update(updateData)
        .eq('id', project.id);

      if (error) throw error;

      toast({ title: "Updated successfully" });
      setEditDialogOpen(false);
      fetchData();
    } catch (error) {
      console.error('Error updating:', error);
      toast({ title: "Error updating", variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  const handleAssignSubcontractor = async () => {
    if (!project) return;
    setSubmitting(true);
    
    try {
      const { error } = await supabase
        .from('projects')
        .update({ assigned_subcontractor_id: selectedSubId || null })
        .eq('id', project.id);

      if (error) throw error;

      toast({ title: "Subcontractor assigned" });
      setSubDialogOpen(false);
      fetchData();
    } catch (error) {
      console.error('Error assigning subcontractor:', error);
      toast({ title: "Error assigning subcontractor", variant: "destructive" });
    } finally {
    setSubmitting(false);
    }
  };

  // Mark commission milestone as paid
  const handleMarkCommissionPaid = async (milestone: 'M1' | 'M2', amount: number) => {
    if (!project) return;
    setSubmitting(true);
    
    try {
      const milestoneRecord = `Commission ${milestone}`;
      
      // Check if payment record exists
      const existingPayment = payments.find(p => p.milestone === milestoneRecord);
      
      if (existingPayment) {
        // Update existing record
        const { error } = await supabase
          .from('project_payments')
          .update({ 
            payment_status: 'paid', 
            paid_date: new Date().toISOString().split('T')[0],
            commission_owed: amount
          })
          .eq('id', existingPayment.id);

        if (error) throw error;
      } else {
        // Create new payment record
        const { error } = await supabase
          .from('project_payments')
          .insert({
            project_id: project.id,
            milestone: milestoneRecord,
            payment_status: 'paid',
            paid_date: new Date().toISOString().split('T')[0],
            commission_owed: amount
          });

        if (error) throw error;
      }

      toast({ title: `${milestone} marked as paid` });
      fetchData();
    } catch (error) {
      console.error('Error marking commission paid:', error);
      toast({ title: "Error updating payment", variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  // Save subcontractor payment overrides to database
  const handleSaveSubPaymentOverrides = async () => {
    if (!project) return;
    setSubmitting(true);
    
    try {
      const milestoneRecord = 'Subcontractor Payment';
      const savedData = JSON.stringify({
        overrides: subPaymentOverrides,
        extraInputs: adderExtraInputs
      });
      
      // Check if payment record exists
      const existingPayment = payments.find(p => p.milestone === milestoneRecord);
      
      if (existingPayment) {
        // Update existing record
        const { error } = await supabase
          .from('project_payments')
          .update({ 
            payment_notes: savedData
          })
          .eq('id', existingPayment.id);

        if (error) throw error;
      } else {
        // Create new payment record
        const { error } = await supabase
          .from('project_payments')
          .insert({
            project_id: project.id,
            milestone: milestoneRecord,
            payment_status: 'pending',
            payment_notes: savedData
          });

        if (error) throw error;
      }

      toast({ title: "Subcontractor payment saved" });
      fetchData();
    } catch (error) {
      console.error('Error saving subcontractor payment:', error);
      toast({ title: "Error saving payment", variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  // Get effective redline (rep's redline or org's redline)
  const getEffectiveRedline = (): number => {
    if (salesRep?.redline) return salesRep.redline;
    if (salesOrg?.redline) return salesOrg.redline;
    return 0;
  };

// Calculate commission using the formula:
  // M1 (80%): ((net_ppw - redline) * system_size * 1000) * 0.8
  // M2 (20%): ((net_ppw - redline) * system_size * 1000) * 0.2
  // 
  // M1 Status Logic:
  //   - "Pending Install" when install_status is before "Ready for Inspection"
  //   - "Owed" when install_status has passed "Install Scheduled"
  //   - "Paid" when marked manually as paid
  //
  // M2 Status Logic:
  //   - "Pending PTO" when install_status is before "Pending Funding"
  //   - "Due" when install_status has passed "Pending PTO"
  //   - "Paid" when marked manually as paid
  const calculateCommissionStatus = () => {
    // Use net_ppw for commission calculations (the net price per watt)
    const netPpw = project?.net_ppw || 0;
    const redline = getEffectiveRedline();
    const systemSize = project?.system_size || 0;
    
    // Total commission calculation: (net_ppw - redline) * system_size * 1000 (convert kW to W)
    const totalCommission = (netPpw - redline) * systemSize * 1000;
    const m1Amount = totalCommission * 0.8;
    const m2Amount = totalCommission * 0.2;

    // Find existing payment records
    const m1Payment = payments.find(p => p.milestone === 'Commission M1');
    const m2Payment = payments.find(p => p.milestone === 'Commission M2');

    // Get current install status index for comparisons
    const currentInstallIndex = INSTALL_STATUSES.indexOf(project?.install_status || '');
    
    // M1 thresholds based on install status
    // "Ready for Inspection" index = 11, "Install Scheduled" index = 9
    const readyForInspectionIndex = INSTALL_STATUSES.indexOf('READY FOR INSPECTION');
    const installScheduledIndex = INSTALL_STATUSES.indexOf('INSTALL SCHEDULED');
    
    // M2 thresholds 
    // "Pending Funding (M3)" index = 21, "Pending PTO" index = 20
    const pendingFundingIndex = INSTALL_STATUSES.indexOf('PENDING FUNDING (M3)');
    const pendingPTOIndex = INSTALL_STATUSES.indexOf('PENDING PTO');

    // M1 status determination
    let m1Status: string;
    if (m1Payment?.payment_status === 'paid') {
      m1Status = 'Paid';
    } else if (currentInstallIndex >= installScheduledIndex && currentInstallIndex !== -1) {
      m1Status = 'Owed';
    } else {
      m1Status = 'Pending Install';
    }
    
    // M2 status determination
    let m2Status: string;
    if (m2Payment?.payment_status === 'paid') {
      m2Status = 'Paid';
    } else if (currentInstallIndex >= pendingPTOIndex && currentInstallIndex !== -1) {
      m2Status = 'Due';
    } else {
      m2Status = 'Pending PTO';
    }

    return { m1Amount, m2Amount, m1Status, m2Status, totalCommission, m1Payment, m2Payment };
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

// Parse adders from JSON - handles both array of objects and array of strings
  const parseAdders = (): string[] => {
    if (!project?.adders) return [];
    try {
      if (Array.isArray(project.adders)) {
        // If it's an array of strings, return as-is
        // If it's an array of objects with name/title, extract those
        return project.adders.map((adder: unknown) => {
          if (typeof adder === 'string') return adder;
          if (typeof adder === 'object' && adder !== null) {
            return (adder as Adder).name || (adder as Adder).title || 'Unknown Adder';
          }
          return 'Unknown Adder';
        });
      }
      return [];
    } catch {
      return [];
    }
  };

  const commissions = project ? calculateCommissionStatus() : null;
  const adders = parseAdders();
  
  // Calculate subcontractor payment using rates
  const getCalculatedSubPayment = () => {
    if (!subcontractor || !subcontractor.adder_rates) {
      return null;
    }
    
    const rates = subcontractor.adder_rates as unknown as SubcontractorRates;
    const panelCount = project?.panel_count || 0;
    const systemSize = project?.system_size || 0;
    
    // Pass extra inputs to calculation
    const calculated = calculateSubcontractorPayment(adders, rates, panelCount, systemSize, adderExtraInputs);
    
    // Apply any manual overrides
    const adjustedAdders = calculated.matchedAdders.map(adder => ({
      ...adder,
      amount: subPaymentOverrides[adder.adderName] !== undefined 
        ? subPaymentOverrides[adder.adderName] 
        : adder.amount,
      extraInputType: getAdderExtraInputType(adder.adderName)
    }));
    
    const adjustedTotal = calculated.mainRate + adjustedAdders.reduce((sum, a) => sum + a.amount, 0);
    
    return {
      mainRate: calculated.mainRate,
      matchedAdders: adjustedAdders,
      total: adjustedTotal
    };
  };
  
  // Get available rate options from subcontractor for dropdown
  const getSubcontractorRateOptions = (): { category: string; key: string; label: string; rate: number }[] => {
    if (!subcontractor?.adder_rates) return [];
    const rates = subcontractor.adder_rates as unknown as SubcontractorRates;
    const options: { category: string; key: string; label: string; rate: number }[] = [];
    
    // Batteries
    if (rates.batteries) {
      Object.entries(rates.batteries).forEach(([key, value]) => {
        if (value !== null && value !== undefined) {
          options.push({ 
            category: 'Batteries', 
            key, 
            label: key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()), 
            rate: value 
          });
        }
      });
    }
    
    // Electrical upgrades
    if (rates.electrical_upgrades) {
      Object.entries(rates.electrical_upgrades).forEach(([key, value]) => {
        if (value !== null && value !== undefined) {
          options.push({ 
            category: 'Electrical', 
            key, 
            label: key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()), 
            rate: value 
          });
        }
      });
    }
    
    // Site adders
    if (rates.site_adders) {
      Object.entries(rates.site_adders).forEach(([key, value]) => {
        if (value !== null && value !== undefined) {
          options.push({ 
            category: 'Site', 
            key, 
            label: key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()), 
            rate: value 
          });
        }
      });
    }
    
    // Travel
    if (rates.travel) {
      Object.entries(rates.travel).forEach(([key, value]) => {
        if (value !== null && value !== undefined) {
          options.push({ 
            category: 'Travel', 
            key, 
            label: key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()), 
            rate: value 
          });
        }
      });
    }
    
    // Other
    if (rates.other) {
      Object.entries(rates.other).forEach(([key, value]) => {
        if (value !== null && value !== undefined) {
          options.push({ 
            category: 'Other', 
            key, 
            label: key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()), 
            rate: value 
          });
        }
      });
    }
    
    return options;
  };
  
  const rateOptions = getSubcontractorRateOptions();
  
  const calculatedSubPayment = getCalculatedSubPayment();
  const subPayment = getSubPaymentStatus();

  // Progress calculations
  const fundingMilestones = FUNDING_MILESTONES[(project?.finance_type || 'lightreach') as keyof typeof FUNDING_MILESTONES] || FUNDING_MILESTONES.lightreach;
  const installProgress = getStatusProgress(project?.install_status, INSTALL_STATUSES);
  const permittingProgress = getStatusProgress(project?.permitting_status, PERMITTING_STATUSES);
  const fundingProgress = getStatusProgress(project?.funding_milestone, fundingMilestones);

  const getEditFieldLabel = () => {
    const labels: Record<string, string> = {
      install_status: 'Install Status',
      permitting_status: 'Permitting Status',
      funding_milestone: 'Funding Milestone',
      finance_type: 'Finance Type',
      type: 'Project Type',
      system_size: 'System Size (kW)',
      gross_cost: 'Gross Cost ($)',
      gross_ppw: 'Gross $/W',
      net_cost: 'Net Cost ($)',
      net_ppw: 'Net $/W',
      lender: 'Lender'
    };
    return labels[editField] || editField;
  };

  const getEditFieldOptions = (): string[] | null => {
    switch (editField) {
      case 'install_status':
        return INSTALL_STATUSES;
      case 'permitting_status':
        return PERMITTING_STATUSES;
      case 'funding_milestone':
        return fundingMilestones;
      case 'finance_type':
        return FINANCE_TYPES;
      case 'type':
        return PROJECT_TYPES.map(t => t.value);
      default:
        return null;
    }
  };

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

  const effectiveRedline = getEffectiveRedline();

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
                className={project.type === 'valoa' ? 'bg-sisu-blue/20 text-sisu-blue border-sisu-blue/30' : 'bg-sisu-orange/20 text-sisu-orange border-sisu-orange/30'}
              >
                {project.type === 'valoa' ? 'Sisu' : project.type === 'subcontract' ? 'Partner' : project.type || 'Unknown'}
              </Badge>
              <Button variant="ghost" size="sm" onClick={() => openEditDialog('type', project.type)}>
                <Edit className="w-3 h-3" />
              </Button>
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
                <div className="flex items-center justify-between">
                  <CardTitle>Project Progress</CardTitle>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={() => openEditDialog('install_status', project.install_status)}>
                      <Edit className="w-3 h-3 mr-1" />Install
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => openEditDialog('permitting_status', project.permitting_status)}>
                      <Edit className="w-3 h-3 mr-1" />Permitting
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => openEditDialog('funding_milestone', project.funding_milestone)}>
                      <Edit className="w-3 h-3 mr-1" />Funding
                    </Button>
                  </div>
                </div>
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
                  <DollarSign className="w-5 h-5 text-sisu-orange" />
                  Commission Milestones
                </CardTitle>
                <CardDescription>
                  {salesRep?.name || project?.sales_rep_name || 'Unknown Rep'}
                  {salesOrg?.name && ` • ${salesOrg.name}`}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* M1 - 80% at Install */}
                  <div className="p-4 rounded-lg border bg-card">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-medium text-muted-foreground">M1 (80%) - Install</span>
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
                    <p className="text-2xl font-bold">${commissions?.m1Amount?.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) || '0.00'}</p>
                    <p className="text-xs text-muted-foreground mt-1">Due when past Install Scheduled</p>
                    {commissions?.m1Status !== 'Paid' && (
                      <Button 
                        size="sm" 
                        variant="outline" 
                        className="w-full mt-3"
                        onClick={() => handleMarkCommissionPaid('M1', commissions?.m1Amount || 0)}
                        disabled={submitting}
                      >
                        <CheckCircle2 className="w-3 h-3 mr-1" />
                        Mark as Paid
                      </Button>
                    )}
                  </div>

                  {/* M2 - 20% at PTO */}
                  <div className="p-4 rounded-lg border bg-card">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-medium text-muted-foreground">M2 (20%) - PTO</span>
                      <Badge 
                        variant="outline" 
                        className={
                          commissions?.m2Status === 'Paid' ? statusColors.paid :
                          commissions?.m2Status === 'Due' ? statusColors.owed : statusColors.pending
                        }
                      >
                        {commissions?.m2Status === 'Paid' && <CheckCircle2 className="w-3 h-3 mr-1" />}
                        {commissions?.m2Status === 'Due' && <AlertCircle className="w-3 h-3 mr-1" />}
                        {commissions?.m2Status === 'Pending PTO' && <Clock className="w-3 h-3 mr-1" />}
                        {commissions?.m2Status || 'N/A'}
                      </Badge>
                    </div>
                    <p className="text-2xl font-bold">${commissions?.m2Amount?.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) || '0.00'}</p>
                    <p className="text-xs text-muted-foreground mt-1">Due when past Pending PTO</p>
                    {commissions?.m2Status !== 'Paid' && (
                      <Button 
                        size="sm" 
                        variant="outline" 
                        className="w-full mt-3"
                        onClick={() => handleMarkCommissionPaid('M2', commissions?.m2Amount || 0)}
                        disabled={submitting}
                      >
                        <CheckCircle2 className="w-3 h-3 mr-1" />
                        Mark as Paid
                      </Button>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Subcontractor Payments */}
            <Card>
              <CardHeader>
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Wrench className="w-5 h-5 text-sisu-blue" />
                    Subcontractor
                  </CardTitle>
                  <CardDescription>
                    {subcontractor 
                      ? 'All sub payments due at PTO approved' 
                      : 'Assign via "Schedule Event" on Installs page'}
                  </CardDescription>
                </div>
              </CardHeader>
              <CardContent>
                {/* Proposals Section */}
                {proposals.length > 0 && (
                  <div className="mb-4 space-y-2">
                    <p className="text-sm font-medium text-muted-foreground">Proposals</p>
                    {proposals.map(proposal => (
                      <div key={proposal.id} className="flex items-center justify-between p-3 rounded-lg border bg-muted/30">
                        <div>
                          <p className="font-medium text-sm">
                            {proposal.subcontractors?.company_name || 'Unknown Subcontractor'}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            ${proposal.proposed_amount?.toLocaleString() || '0'} • {format(new Date(proposal.created_at), 'MMM d, yyyy')}
                          </p>
                        </div>
                        <Badge 
                          variant="outline" 
                          className={
                            proposal.status === 'Accepted' ? 'bg-green-600/20 text-green-400 border-green-600/30' :
                            proposal.status === 'Rejected' ? 'bg-red-600/20 text-red-400 border-red-600/30' :
                            'bg-amber-600/20 text-amber-400 border-amber-600/30'
                          }
                        >
                          {proposal.status === 'Proposed' ? 'Pending Approval' : proposal.status}
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}

                {subcontractor ? (
                  <div className="space-y-4">
                    {/* Subcontractor Info Row */}
                    <div className="flex items-center justify-between p-4 rounded-lg border bg-card">
                      <div>
                        <p className="font-medium">{subcontractor.company_name}</p>
                        <p className="text-sm text-muted-foreground">
                          {subcontractor.contact_name && `${subcontractor.contact_name} • `}
                          {subcontractor.phone || subcontractor.email || 'No contact info'}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge 
                          variant="outline"
                          className={
                            subPayment.status === 'Paid' ? statusColors.paid :
                            subPayment.status === 'Due at PTO' ? statusColors.owed : statusColors.pending
                          }
                        >
                          {subPayment.status}
                        </Badge>
                        <Button 
                          variant="ghost" 
                          size="sm" 
                          className="h-7 px-2"
                          onClick={() => {
                            setSelectedSubId(project.assigned_subcontractor_id || "");
                            setSubDialogOpen(true);
                          }}
                        >
                          <Edit className="w-3 h-3 mr-1" />
                          Change
                        </Button>
                      </div>
                    </div>
                    
                    {/* Payment Breakdown */}
                    {calculatedSubPayment ? (
                      <div className="space-y-3">
                        {/* Main Rate */}
                        <div className="flex items-center justify-between py-2 border-b">
                          <div>
                            <span className="font-medium">Base Rate</span>
                            <span className="text-xs text-muted-foreground ml-2">
                              ({project.panel_count || 0} panels × $150/panel)
                            </span>
                          </div>
                          <span className="font-medium">${calculatedSubPayment.mainRate.toLocaleString()}</span>
                        </div>
                        
                        {/* Matched Adders */}
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-medium text-muted-foreground">Adders</span>
                            <Button 
                              variant="ghost" 
                              size="sm" 
                              className="h-6 px-2"
                              onClick={() => setAddAdderDialogOpen(true)}
                            >
                              <Plus className="w-3 h-3 mr-1" />
                              Add
                            </Button>
                          </div>
                          
                          {calculatedSubPayment.matchedAdders.map((adder, idx) => {
                            const extraInputType = (adder as { extraInputType?: { type: string | null; label: string } }).extraInputType;
                            const needsExtraInput = extraInputType?.type !== null;
                            
                            return (
                              <div 
                                key={idx} 
                                className={`py-1.5 px-2 rounded text-sm ${
                                  adder.rateCategory === 'Non-billable' 
                                    ? 'bg-muted/30 text-muted-foreground' 
                                    : adder.rateCategory === 'Unmatched'
                                    ? 'bg-amber-500/10 border border-amber-500/30'
                                    : 'bg-muted/50'
                                }`}
                              >
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center gap-2 flex-1 min-w-0">
                                    <span className="truncate">{adder.adderName}</span>
                                    {adder.matchedRate && (
                                      <span className="text-xs text-muted-foreground whitespace-nowrap">
                                        → {adder.matchedRate} ({formatRateType(adder.rateType)})
                                      </span>
                                    )}
                                    {adder.rateCategory === 'Non-billable' && (
                                      <Badge variant="outline" className="text-xs py-0">Non-billable</Badge>
                                    )}
                                    {adder.rateCategory === 'Unmatched' && (
                                      <Badge variant="outline" className="text-xs py-0 border-amber-500/50 text-amber-500">
                                        <HelpCircle className="w-3 h-3 mr-1" />
                                        Review
                                      </Badge>
                                    )}
                                  </div>
                                  
                                  {/* Extra input for adders that need it (feet, miles, etc.) */}
                                  {needsExtraInput && adder.rateCategory !== 'Non-billable' && (
                                    <div className="flex items-center gap-1 mx-2">
                                      <Input
                                        type="number"
                                        className="w-16 h-6 text-xs px-1"
                                        placeholder={extraInputType?.label || ''}
                                        value={adderExtraInputs[adder.adderName] || ''}
                                        onChange={(e) => {
                                          const value = parseFloat(e.target.value) || 0;
                                          setAdderExtraInputs(prev => ({
                                            ...prev,
                                            [adder.adderName]: value
                                          }));
                                        }}
                                      />
                                      <span className="text-xs text-muted-foreground">{extraInputType?.label}</span>
                                    </div>
                                  )}
                                  
                                  <div className="flex items-center gap-2">
                                    <span className={adder.amount === 0 ? 'text-muted-foreground' : 'font-medium'}>
                                      ${adder.amount.toLocaleString()}
                                    </span>
                                    {adder.rateCategory !== 'Non-billable' && (
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        className="h-6 w-6 p-0"
                                        onClick={() => {
                                          setEditingAdder({
                                            name: adder.adderName,
                                            amount: adder.amount,
                                            rateType: adder.rateType
                                          });
                                          setEditAdderMode('manual');
                                          setEditAdderManualValue(adder.amount.toString());
                                          setEditAdderDropdownValue('');
                                          setEditAdderDialogOpen(true);
                                        }}
                                      >
                                        <Edit className="w-3 h-3" />
                                      </Button>
                                    )}
                                    {subPaymentOverrides[adder.adderName] !== undefined && (
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        className="h-6 w-6 p-0 text-destructive"
                                        onClick={() => {
                                          setSubPaymentOverrides(prev => {
                                            const copy = { ...prev };
                                            delete copy[adder.adderName];
                                            return copy;
                                          });
                                        }}
                                      >
                                        <Trash2 className="w-3 h-3" />
                                      </Button>
                                    )}
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                        
                        {/* Total and Save */}
                        <div className="flex items-center justify-between pt-3 border-t">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold">Total Owed</span>
                            <span className="text-xl font-bold text-sisu-blue">
                              ${calculatedSubPayment.total.toLocaleString()}
                            </span>
                          </div>
                          <Button 
                            onClick={handleSaveSubPaymentOverrides}
                            disabled={submitting}
                            size="sm"
                          >
                            {submitting && <Loader2 className="w-3 h-3 mr-1 animate-spin" />}
                            Save Changes
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <p className="text-sm text-muted-foreground italic">
                        No rate data available for {subcontractor.company_name}. Add adder rates in the Subcontractors page.
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="text-center py-6 text-muted-foreground">
                    <Wrench className="w-8 h-8 mx-auto mb-2 opacity-50" />
                    <p>No subcontractor assigned</p>
                    <p className="text-xs">Click "Assign" to assign a subcontractor</p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Financial Details - Moved to bottom */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <DollarSign className="w-5 h-5 text-sisu-orange" />
                  Financial Details
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-4">
                  <div className="p-3 rounded-lg border bg-card">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs text-muted-foreground">System Size</span>
                      <Button variant="ghost" size="sm" className="h-5 w-5 p-0" onClick={() => openEditDialog('system_size', project.system_size)}>
                        <Edit className="w-3 h-3" />
                      </Button>
                    </div>
                    <p className="text-lg font-bold">{project.system_size?.toFixed(2) || '0'} <span className="text-sm font-normal text-muted-foreground">kW</span></p>
                  </div>
                  <div className="p-3 rounded-lg border bg-card">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs text-muted-foreground">Gross Cost</span>
                      <Button variant="ghost" size="sm" className="h-5 w-5 p-0" onClick={() => openEditDialog('gross_cost', project.gross_cost)}>
                        <Edit className="w-3 h-3" />
                      </Button>
                    </div>
                    <p className="text-lg font-bold">${project.gross_cost?.toLocaleString() || '0'}</p>
                  </div>
                  <div className="p-3 rounded-lg border bg-card">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs text-muted-foreground">Gross $/W</span>
                      <Button variant="ghost" size="sm" className="h-5 w-5 p-0" onClick={() => openEditDialog('gross_ppw', project.gross_ppw)}>
                        <Edit className="w-3 h-3" />
                      </Button>
                    </div>
                    <p className="text-lg font-bold">${project.gross_ppw?.toFixed(2) || '0.00'}</p>
                  </div>
                  <div className="p-3 rounded-lg border bg-card">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs text-muted-foreground">Net Cost</span>
                      <Button variant="ghost" size="sm" className="h-5 w-5 p-0" onClick={() => openEditDialog('net_cost', project.net_cost)}>
                        <Edit className="w-3 h-3" />
                      </Button>
                    </div>
                    <p className="text-lg font-bold">${project.net_cost?.toLocaleString() || '0'}</p>
                  </div>
                  <div className="p-3 rounded-lg border bg-card">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs text-muted-foreground">Net $/W</span>
                      <Button variant="ghost" size="sm" className="h-5 w-5 p-0" onClick={() => openEditDialog('net_ppw', project.net_ppw)}>
                        <Edit className="w-3 h-3" />
                      </Button>
                    </div>
                    <p className="text-lg font-bold">${project.net_ppw?.toFixed(2) || '0.00'}</p>
                  </div>
                </div>

                {/* Adders Section */}
                {adders.length > 0 && (
                  <>
                    <Separator className="my-4" />
                    <div>
                      <h4 className="text-sm font-medium text-muted-foreground mb-2">Adders</h4>
                      <div className="space-y-1">
                        {adders.map((adderName, idx) => (
                          <div key={idx} className="flex items-center py-1 px-2 rounded bg-muted/50">
                            <span className="text-sm">{idx + 1}. {adderName}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </>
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
                  <span className="font-medium text-sisu-orange">
                    ${effectiveRedline.toFixed(2)} /W
                  </span>
                </div>
                {salesRep?.redline ? (
                  <p className="text-xs text-muted-foreground">Rep's personal redline</p>
                ) : salesOrg?.redline ? (
                  <p className="text-xs text-muted-foreground">Inherited from {salesOrg.name}</p>
                ) : (
                  <p className="text-xs text-muted-foreground italic">No redline configured</p>
                )}
              </CardContent>
            </Card>

            {/* Lender Info */}
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Receipt className="w-4 h-4" />
                    Lender
                  </CardTitle>
                  <Button variant="ghost" size="sm" onClick={() => openEditDialog('finance_type', project.finance_type)}>
                    <Edit className="w-3 h-3" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <Badge variant="outline" className="text-base py-1 px-3 capitalize">
                  {project.lender || project.finance_type || 'Unknown'}
                </Badge>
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
                              {(activity.metadata as any)?.commenter || activity.user_name || 'System'} • {format(new Date(activity.created_at), 'MMM d, h:mm a')}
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

      {/* Edit Field Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit {getEditFieldLabel()}</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            {getEditFieldOptions() ? (
              <Select value={editValue} onValueChange={setEditValue}>
                <SelectTrigger>
                  <SelectValue placeholder={`Select ${getEditFieldLabel()}`} />
                </SelectTrigger>
                <SelectContent>
                  {getEditFieldOptions()!.map(opt => (
                    <SelectItem key={opt} value={opt}>
                      {editField === 'type' ? PROJECT_TYPES.find(t => t.value === opt)?.label || opt : opt}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <Input
                type={['system_size', 'gross_cost', 'gross_ppw', 'net_cost', 'net_ppw'].includes(editField) ? 'number' : 'text'}
                value={editValue}
                onChange={(e) => setEditValue(e.target.value)}
                placeholder={`Enter ${getEditFieldLabel()}`}
                step={['gross_ppw', 'net_ppw'].includes(editField) ? '0.01' : undefined}
              />
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleUpdateField} disabled={submitting}>
              {submitting && <Loader2 className="w-4 h-4 mr-1 animate-spin" />}
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Subcontractor assignment is now handled via Schedule Event dialog */}

      {/* Add Custom Adder Dialog */}
      <Dialog open={addAdderDialogOpen} onOpenChange={setAddAdderDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Custom Adder</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Adder Name</Label>
              <Input
                value={newAdderName}
                onChange={(e) => setNewAdderName(e.target.value)}
                placeholder="e.g., Additional battery"
              />
            </div>
            <div className="space-y-2">
              <Label>Amount ($)</Label>
              <Input
                type="number"
                value={newAdderAmount}
                onChange={(e) => setNewAdderAmount(e.target.value)}
                placeholder="0.00"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => {
              setAddAdderDialogOpen(false);
              setNewAdderName("");
              setNewAdderAmount("");
            }}>Cancel</Button>
            <Button onClick={() => {
              if (newAdderName && newAdderAmount) {
                setSubPaymentOverrides(prev => ({
                  ...prev,
                  [newAdderName]: parseFloat(newAdderAmount) || 0
                }));
                setAddAdderDialogOpen(false);
                setNewAdderName("");
                setNewAdderAmount("");
              }
            }}>
              Add Adder
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Adder Dialog - with dropdown or manual input options */}
      <Dialog open={editAdderDialogOpen} onOpenChange={(open) => {
        setEditAdderDialogOpen(open);
        if (!open) {
          setEditingAdder(null);
          setEditAdderMode('manual');
          setEditAdderDropdownValue('');
          setEditAdderManualValue('');
        }
      }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Adder: {editingAdder?.name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {/* Mode Toggle */}
            <div className="flex gap-2">
              <Button 
                variant={editAdderMode === 'dropdown' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setEditAdderMode('dropdown')}
                className="flex-1"
              >
                Select from Rates
              </Button>
              <Button 
                variant={editAdderMode === 'manual' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setEditAdderMode('manual')}
                className="flex-1"
              >
                Enter Manually
              </Button>
            </div>
            
            {editAdderMode === 'dropdown' ? (
              <div className="space-y-2">
                <Label>Select Rate from Subcontractor</Label>
                <Select value={editAdderDropdownValue} onValueChange={setEditAdderDropdownValue}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose a rate..." />
                  </SelectTrigger>
                  <SelectContent>
                    {rateOptions.map((opt, idx) => (
                      <SelectItem key={idx} value={opt.rate.toString()}>
                        {opt.category}: {opt.label} - ${opt.rate.toLocaleString()}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {editAdderDropdownValue && (
                  <p className="text-sm text-muted-foreground">
                    Selected: ${parseFloat(editAdderDropdownValue).toLocaleString()}
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                <Label>Amount ($)</Label>
                <Input
                  type="number"
                  value={editAdderManualValue}
                  onChange={(e) => setEditAdderManualValue(e.target.value)}
                  placeholder="Enter amount..."
                />
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditAdderDialogOpen(false)}>Cancel</Button>
            <Button onClick={() => {
              if (editingAdder) {
                const amount = editAdderMode === 'dropdown' 
                  ? parseFloat(editAdderDropdownValue) || 0
                  : parseFloat(editAdderManualValue) || 0;
                  
                setSubPaymentOverrides(prev => ({
                  ...prev,
                  [editingAdder.name]: amount
                }));
                setEditAdderDialogOpen(false);
                setEditingAdder(null);
              }
            }}>
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </MainLayout>
  );
}
