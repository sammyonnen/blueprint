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
  X
} from "lucide-react";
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
  lender: string | null;
  type: string | null;
  state: string | null;
  system_size: number | null;
  contract_value: number | null;
  sold_date: string | null;
  customer: {
    id: string;
    first_name: string;
    last_name: string;
    address: string;
  } | null;
}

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

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
const { data: projectsData, error: projectsError } = await supabase
        .from('projects')
        .select(`
          id,
          finance_type,
          funding_milestone,
          lender,
          type,
          state,
          system_size,
          contract_value,
          sold_date,
          customer:customers(id, first_name, last_name, address)
        `)
        .eq('deal_status', 'Active')
        .order('sold_date', { ascending: false, nullsFirst: false });

      if (projectsError) throw projectsError;

// Transform and filter projects with valid customers
      const transformed = (projectsData || []).map(p => ({
        id: p.id,
        finance_type: p.finance_type,
        funding_milestone: p.funding_milestone,
        lender: p.lender,
        type: p.type,
        state: p.state,
        system_size: p.system_size,
        contract_value: p.contract_value,
        sold_date: p.sold_date,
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
              <div className="w-10 h-10 rounded-lg gradient-valoa flex items-center justify-center">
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
        <Card className="border-valoa-gold/30 bg-valoa-gold/5">
          <CardContent className="py-3 flex items-center gap-2">
            <FileText className="w-4 h-4 text-valoa-gold" />
            <p className="text-sm text-muted-foreground">
              <span className="text-valoa-gold font-medium">QuickBooks integration coming soon.</span>
              {" "}Payment data is structured for future export.
            </p>
          </CardContent>
        </Card>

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
                  <SelectItem value="valoa">Valoa</SelectItem>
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
                            className={project.type === 'valoa' ? 'bg-valoa-teal/20 text-valoa-teal border-valoa-teal/30' : 'bg-valoa-gold/20 text-valoa-gold border-valoa-gold/30'}
                          >
                            {project.type === 'valoa' ? 'Valoa' : project.type === 'subcontract' ? 'Partner' : project.type || 'Unknown'}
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
