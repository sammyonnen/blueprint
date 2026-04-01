import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { MainLayout } from "@/components/layout/MainLayout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { 
  Calculator, 
  Search,
  FileText,
  ChevronRight,
  Filter,
  X,
  DollarSign,
  Wrench
} from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useIsMobile } from "@/hooks/use-mobile";

// All possible funding milestones across lenders
const ALL_FUNDING_MILESTONES = [
  // Lightreach
  'Intake', 'Ready for NTP', 'Submitted for NTP', 'Pending Install', 
  'Submit Install Package (M2)', 'Install Package Submitted', 
  'Pending PTO', 'Submit Activation Package (M3)', 'Activation Package Submitted', 'Complete',
  // EnFin
  'Submit Contract', 'Ready for M1', 'M1 Submitted', 'Ready for M2', 
  'M2 Submitted', 'Ready for M3', 'M3 Submitted', 'M3 Complete',
  // Cash
  '70% Due', '20% Due', '10% Due', '60% Due (Sale)', '30% Due (Ready for Install)', '10% Due (PTO)'
];

interface ProjectWithCustomer {
  id: string;
  finance_type: string | null;
  funding_milestone: string | null;
  install_status: string | null;
  lender: string | null;
  type: string | null;
  state: string | null;
  system_size: number | null;
  contract_value: number | null;
  cost_ppw_base: number | null;
  net_ppw: number | null;
  sold_date: string | null;
  sales_rep_name: string | null;
  assigned_subcontractor_id: string | null;
  customer: {
    id: string;
    first_name: string;
    last_name: string;
    address: string;
  } | null;
}

interface SalesRep {
  id: string;
  name: string;
  redline: number | null;
  sales_org_id: string | null;
}

interface SalesOrg {
  id: string;
  name: string;
  redline: number | null;
}

interface Subcontractor {
  id: string;
  company_name: string;
}

// Install statuses for M1 check
const INSTALL_STATUSES = [
  'PENDING WELCOME CALL', 'READY FOR SITE SURVEY', 'SITE SURVEY SCHEDULED', 'REVIEW SITE SURVEY',
  'READY FOR DESIGN', 'SUBMITTED TO DESIGN', 'PENDING PERMIT', 'ASSIGN & SCHEDULE INSTALL',
  'ORDER MATERIALS', 'INSTALL SCHEDULED', 'INSTALL IN PROGRESS', 'READY FOR INSPECTION',
  'AHJ INSPECTION SCHEDULED', 'PENDING CONTRACT APPROVAL', 'AHJ INSPECTION FAILED',
  'AHJ RE-INSP. SCHEDULED', 'PENDING UTILITY SUBMISSION', 'UTILITY INSP. REQUESTED',
  'UTILITY INSPECTION FAILED', 'UTILITY RE-INSP. SCHEDULED', 'PENDING PTO',
  'PENDING FUNDING (M3)', 'COMPLETE'
];

export default function Accounting() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const isMobile = useIsMobile();
  
  const [projects, setProjects] = useState<ProjectWithCustomer[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Filters
  const [searchTerm, setSearchTerm] = useState("");
  const [lenderFilter, setLenderFilter] = useState<string>("all");
  const [milestoneFilter, setMilestoneFilter] = useState<string>("all");
  const [stateFilter, setStateFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  
  // Unique filter options derived from data
  const [lenders, setLenders] = useState<string[]>([]);
  const [milestones, setMilestones] = useState<string[]>([]);
  const [states, setStates] = useState<string[]>([]);
  
  // Sales rep and subcontractor data for summary cards
  const [salesReps, setSalesReps] = useState<SalesRep[]>([]);
  const [salesOrgs, setSalesOrgs] = useState<SalesOrg[]>([]);
  const [subcontractors, setSubcontractors] = useState<Subcontractor[]>([]);
  const [payments, setPayments] = useState<{ project_id: string; milestone: string; payment_status: string }[]>([]);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      // Fetch projects with customer and additional fields for commission calculation
      const { data: projectsData, error: projectsError } = await supabase
        .from('projects')
        .select(`
          id,
          finance_type,
          funding_milestone,
          install_status,
          lender,
          type,
          state,
          system_size,
          contract_value,
          cost_ppw_base,
          net_ppw,
          sold_date,
          sales_rep_name,
          assigned_subcontractor_id,
          customer:customers(id, first_name, last_name, address)
        `)
        .eq('deal_status', 'Active')
        .order('sold_date', { ascending: false, nullsFirst: false });

      if (projectsError) throw projectsError;

      // Fetch sales reps and orgs for redline lookup
      const [repsResult, orgsResult, subsResult, paymentsResult] = await Promise.all([
        supabase.from('sales_reps').select('id, name, redline, sales_org_id'),
        supabase.from('sales_orgs').select('id, name, redline'),
        supabase.from('subcontractors').select('id, company_name'),
        supabase.from('project_payments').select('project_id, milestone, payment_status')
      ]);

      setSalesReps(repsResult.data || []);
      setSalesOrgs(orgsResult.data || []);
      setSubcontractors(subsResult.data || []);
      setPayments(paymentsResult.data || []);

      // Transform and filter projects with valid customers
      const transformed = (projectsData || []).map(p => ({
        id: p.id,
        finance_type: p.finance_type,
        funding_milestone: p.funding_milestone,
        install_status: p.install_status,
        lender: p.lender,
        type: p.type,
        state: p.state,
        system_size: p.system_size,
        contract_value: p.contract_value,
        cost_ppw_base: p.cost_ppw_base,
        net_ppw: p.net_ppw,
        sold_date: p.sold_date,
        sales_rep_name: p.sales_rep_name,
        assigned_subcontractor_id: p.assigned_subcontractor_id,
        customer: Array.isArray(p.customer) ? p.customer[0] : p.customer
      })).filter(p => p.customer);

      setProjects(transformed);

      // Extract unique filter values
      const uniqueLenders = [...new Set(transformed.map(p => p.lender).filter(Boolean))] as string[];
      const uniqueMilestones = [...new Set(transformed.map(p => p.funding_milestone).filter(Boolean))] as string[];
      const uniqueStates = [...new Set(transformed.map(p => p.state).filter(Boolean))] as string[];

      setLenders(uniqueLenders.sort());
      setMilestones(uniqueMilestones.sort());
      setStates(uniqueStates.sort());
    } catch (error) {
      console.error('Error fetching data:', error);
      toast({
        title: "Error loading data",
        description: "Could not load accounting data",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  // Calculate commissions due (M1 owed) - only projects with status "Owed"
  const getCommissionsDue = () => {
    const dueItems: { customerName: string; repName: string; amount: number; projectId: string; status: string }[] = [];
    const installScheduledIndex = INSTALL_STATUSES.indexOf('INSTALL SCHEDULED');
    
    projects.forEach(p => {
      // Check if M1 is not paid and install is past scheduled
      const m1Paid = payments.find(pay => pay.project_id === p.id && pay.milestone === 'Commission M1' && pay.payment_status === 'paid');
      if (m1Paid) return;
      
      const currentInstallIndex = INSTALL_STATUSES.indexOf(p.install_status || '');
      // Only include if status is "Owed" (past install scheduled)
      if (currentInstallIndex >= installScheduledIndex && currentInstallIndex !== -1) {
        // Get redline for this rep
        const rep = salesReps.find(r => r.name?.toLowerCase() === p.sales_rep_name?.toLowerCase());
        let redline = rep?.redline || 0;
        if (!redline && rep?.sales_org_id) {
          const org = salesOrgs.find(o => o.id === rep.sales_org_id);
          redline = org?.redline || 0;
        }
        
        // Use net_ppw for commission calculations
        const netPpw = (p as { net_ppw?: number }).net_ppw || 0;
        const systemSize = p.system_size || 0;
        const totalCommission = (netPpw - redline) * systemSize * 1000;
        const m1Amount = totalCommission * 0.8;
        
        if (m1Amount > 0) {
          dueItems.push({
            customerName: `${p.customer?.first_name} ${p.customer?.last_name}`,
            repName: p.sales_rep_name || 'Unknown',
            amount: m1Amount,
            projectId: p.id,
            status: 'Owed'
          });
        }
      }
    });
    
    return dueItems;
  };

  // Calculate subcontractor payments due (projects with subs assigned and PTO granted)
  const getSubPaymentsDue = () => {
    const dueItems: { customerName: string; subName: string; amount: number; projectId: string }[] = [];
    
    projects.forEach(p => {
      if (!p.assigned_subcontractor_id) return;
      
      // Check if permitting status indicates PTO is done
      const isPTOComplete = p.funding_milestone?.includes('PTO') || 
                           p.funding_milestone?.includes('Complete') ||
                           p.funding_milestone?.includes('M3');
      
      if (isPTOComplete) {
        const sub = subcontractors.find(s => s.id === p.assigned_subcontractor_id);
        if (sub) {
          dueItems.push({
            customerName: `${p.customer?.first_name} ${p.customer?.last_name}`,
            subName: sub.company_name,
            amount: 0, // Amount TBD from adders/invoices
            projectId: p.id
          });
        }
      }
    });
    
    return dueItems;
  };

  const commissionsDue = getCommissionsDue();
  const subPaymentsDue = getSubPaymentsDue();

  const filteredProjects = projects.filter(p => {
    // Search filter
    const searchMatch = 
      `${p.customer?.first_name} ${p.customer?.last_name}`.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.customer?.address?.toLowerCase().includes(searchTerm.toLowerCase());
    
    // Dropdown filters
    const lenderMatch = lenderFilter === "all" || p.lender === lenderFilter;
    const milestoneMatch = milestoneFilter === "all" || p.funding_milestone === milestoneFilter;
    const stateMatch = stateFilter === "all" || p.state === stateFilter;
    const typeMatch = typeFilter === "all" || p.type === typeFilter;

    return searchMatch && lenderMatch && milestoneMatch && stateMatch && typeMatch;
  });

  const clearFilters = () => {
    setLenderFilter("all");
    setMilestoneFilter("all");
    setStateFilter("all");
    setTypeFilter("all");
    setSearchTerm("");
  };

  const hasActiveFilters = lenderFilter !== "all" || milestoneFilter !== "all" || stateFilter !== "all" || typeFilter !== "all" || searchTerm !== "";


  const handleRowClick = (projectId: string, customerId: string) => {
    navigate(`/accounting/${projectId}`);
  };

  return (
    <MainLayout title="Accounting">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 rounded-lg gradient-sisu flex items-center justify-center">
                <Calculator className="w-5 h-5 text-primary-foreground" />
              </div>
              <h1 className="text-2xl font-bold">Accounting</h1>
            </div>
            <p className="text-muted-foreground">
              Track payments, commissions, and subcontractor costs
            </p>
          </div>
        </div>

        {/* QuickBooks Note */}
        <Card className="border-sisu-orange/30 bg-sisu-orange/5">
          <CardContent className="py-3 flex items-center gap-2">
            <FileText className="w-4 h-4 text-sisu-orange" />
            <p className="text-sm text-muted-foreground">
              <span className="text-sisu-orange font-medium">QuickBooks integration coming soon.</span>
              {" "}Payment data is structured for future export.
            </p>
          </CardContent>
        </Card>

        {/* Summary Cards - Commission Due & Sub Payments Due */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Commission Due Card */}
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <DollarSign className="w-5 h-5 text-sisu-orange" />
                  <CardTitle className="text-base">Commission Due</CardTitle>
                </div>
                {commissionsDue.length > 0 && (
                  <span className="text-lg font-bold text-sisu-orange">
                    ${commissionsDue.reduce((sum, item) => sum + item.amount, 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                )}
              </div>
              <CardDescription>M1 commissions owed (past install scheduled)</CardDescription>
            </CardHeader>
            <CardContent>
              {commissionsDue.length === 0 ? (
                <p className="text-sm text-muted-foreground">No commissions currently due</p>
              ) : (
                <ScrollArea className="h-[150px]">
                  <div className="space-y-2">
                    {commissionsDue.slice(0, 10).map((item, idx) => (
                      <div 
                        key={idx} 
                        className="flex items-center justify-between p-2 rounded-lg bg-muted/50 cursor-pointer hover:bg-muted/70 transition-colors"
                        onClick={() => navigate(`/accounting/${item.projectId}`)}
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate">{item.customerName}</p>
                          <p className="text-xs text-muted-foreground truncate">{item.repName}</p>
                        </div>
                        <span className="text-sm font-bold text-sisu-orange ml-2">
                          ${item.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                      </div>
                    ))}
                    {commissionsDue.length > 10 && (
                      <p className="text-xs text-muted-foreground text-center">
                        +{commissionsDue.length - 10} more
                      </p>
                    )}
                  </div>
                </ScrollArea>
              )}
            </CardContent>
          </Card>

          {/* Sub Payments Due Card */}
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Wrench className="w-5 h-5 text-sisu-blue" />
                  <CardTitle className="text-base">Sub Payments Due</CardTitle>
                </div>
                {subPaymentsDue.length > 0 && (
                  <Badge variant="secondary" className="text-sisu-blue">
                    {subPaymentsDue.length} pending
                  </Badge>
                )}
              </div>
              <CardDescription>Subcontractor payments due at PTO</CardDescription>
            </CardHeader>
            <CardContent>
              {subPaymentsDue.length === 0 ? (
                <p className="text-sm text-muted-foreground">No subcontractor payments currently due</p>
              ) : (
                <ScrollArea className="h-[150px]">
                  <div className="space-y-2">
                    {subPaymentsDue.slice(0, 10).map((item, idx) => (
                      <div 
                        key={idx} 
                        className="flex items-center justify-between p-2 rounded-lg bg-muted/50 cursor-pointer hover:bg-muted/70 transition-colors"
                        onClick={() => navigate(`/accounting/${item.projectId}`)}
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium truncate">{item.customerName}</p>
                          <p className="text-xs text-muted-foreground truncate">{item.subName}</p>
                        </div>
                        <span className="text-sm font-medium text-sisu-blue ml-2">
                          Due at PTO
                        </span>
                      </div>
                    ))}
                    {subPaymentsDue.length > 10 && (
                      <p className="text-xs text-muted-foreground text-center">
                        +{subPaymentsDue.length - 10} more
                      </p>
                    )}
                  </div>
                </ScrollArea>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Filters */}
        <Card>
          <CardHeader className="pb-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Filter className="w-4 h-4 text-muted-foreground" />
                <CardTitle className="text-lg">Filters</CardTitle>
              </div>
              {hasActiveFilters && (
                <Button variant="ghost" size="sm" onClick={clearFilters}>
                  <X className="w-4 h-4 mr-1" />
                  Clear
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {/* Search */}
              <div className="relative sm:col-span-2 lg:col-span-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  placeholder="Search name or address..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>

              {/* Lender Filter */}
              <Select value={lenderFilter} onValueChange={setLenderFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="All Lenders" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Lenders</SelectItem>
                  {lenders.map(lender => (
                    <SelectItem key={lender} value={lender}>{lender}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {/* Milestone Filter */}
              <Select value={milestoneFilter} onValueChange={setMilestoneFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="All Milestones" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Milestones</SelectItem>
                  {milestones.map(milestone => (
                    <SelectItem key={milestone} value={milestone}>{milestone}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {/* State Filter */}
              <Select value={stateFilter} onValueChange={setStateFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="All States" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All States</SelectItem>
                  {states.map(state => (
                    <SelectItem key={state} value={state}>{state}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {/* Project Type Filter */}
              <Select value={typeFilter} onValueChange={setTypeFilter}>
                <SelectTrigger>
                  <SelectValue placeholder="All Types" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Types</SelectItem>
                  <SelectItem value="valoa">Sisu</SelectItem>
                  <SelectItem value="subcontract">Partner</SelectItem>
                  <SelectItem value="service">Service</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* Projects Table */}
        <Card>
          <CardHeader>
            <CardTitle>Active Projects</CardTitle>
            <CardDescription>
              {filteredProjects.length} project{filteredProjects.length !== 1 ? 's' : ''} 
              {hasActiveFilters && ' (filtered)'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <div className="animate-spin h-8 w-8 border-2 border-primary border-t-transparent rounded-full" />
              </div>
            ) : filteredProjects.length === 0 ? (
              <p className="text-muted-foreground text-center py-8">
                No projects found {hasActiveFilters && '- try adjusting filters'}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Customer</TableHead>
                      <TableHead>Address</TableHead>
                      <TableHead>Lender</TableHead>
                      <TableHead>Funding Milestone</TableHead>
                      <TableHead>State</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead className="w-10"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredProjects.map(project => (
                      <TableRow 
                        key={project.id} 
                        className="cursor-pointer hover:bg-muted/50"
                        onClick={() => handleRowClick(project.id, project.customer?.id || '')}
                      >
                        <TableCell className="font-medium">
                          {project.customer?.first_name} {project.customer?.last_name}
                        </TableCell>
                        <TableCell className="text-muted-foreground max-w-[200px] truncate">
                          {project.customer?.address}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="capitalize">
                            {project.lender || project.finance_type || 'Unknown'}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant="secondary">
                            {project.funding_milestone || 'Intake'}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {project.state || '-'}
                        </TableCell>
                        <TableCell>
                          <Badge 
                            variant="outline" 
                            className={project.type === 'valoa' ? 'bg-sisu-blue/20 text-sisu-blue border-sisu-blue/30' : 'bg-sisu-orange/20 text-sisu-orange border-sisu-orange/30'}
                          >
                            {project.type === 'valoa' ? 'Sisu' : project.type === 'subcontract' ? 'Partner' : project.type || 'Unknown'}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <ChevronRight className="w-4 h-4 text-muted-foreground" />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </MainLayout>
  );
}
