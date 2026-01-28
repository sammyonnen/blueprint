import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { MainLayout } from "@/components/layout/MainLayout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { 
  Search, 
  Building2, 
  Phone, 
  Mail, 
  Clock,
  CheckCircle2,
  AlertTriangle,
  FileText,
  Plus,
  ArrowUpDown,
  ArrowUp,
  ArrowDown
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { isActiveProject, ACTIVE_PROJECT_CUTOFF_DATE } from "@/lib/projectFilters";

type PermittingStatus = 
  | 'Verify Approved System Size'
  | 'AHJ Discovery'
  | 'Pending Design'
  | 'Submit to Utility'
  | 'Submit Permit Application'
  | 'Permit Application Submitted'
  | 'Permit Approved'
  | 'Schedule Shut-Off'
  | 'Pending Install'
  | 'Verify/Schedule AHJ Inspection'
  | 'Request Utility Inspection'
  | 'Utility Inspection Requested'
  | 'Utility Inspection Failed'
  | 'PTO Granted';

const PERMITTING_STATUS_SEQUENCE: PermittingStatus[] = [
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
  'PTO Granted',
];

interface Project {
  id: string;
  customer_id: string;
  permitting_status: string | null;
  install_status: string | null;
  days_in_status: number | null;
  sold_date: string | null;
  customer?: {
    id: string;
    first_name: string;
    last_name: string;
    address: string;
    city: string | null;
    state: string | null;
  };
}

interface AHJRecord {
  id: string;
  city: string;
  county: string;
  state: string;
  contact_name: string | null;
  contact_phone: string | null;
  contact_email: string | null;
  inspection_requirements: string | null;
  licensing_rules: string | null;
  average_permit_days: number | null;
  compliance_status: string | null;
  notes: string | null;
}

type SortField = 'name' | 'city' | 'state' | 'status';
type SortDirection = 'asc' | 'desc';

export default function Permitting() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [ahjSearch, setAhjSearch] = useState("");
  const [selectedAHJ, setSelectedAHJ] = useState<AHJRecord | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [ahjRecords, setAhjRecords] = useState<AHJRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [sortField, setSortField] = useState<SortField>('name');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');
  
  // Status update dialog state
  const [statusDialogOpen, setStatusDialogOpen] = useState(false);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [newStatus, setNewStatus] = useState<string>("");
  
  // New AHJ dialog state
  const [newAhjDialogOpen, setNewAhjDialogOpen] = useState(false);
  const [existingCounties, setExistingCounties] = useState<string[]>([]);
  const [newAhjForm, setNewAhjForm] = useState({
    city: '',
    county: '',
    state: 'IL',
    contact_name: '',
    contact_phone: '',
    contact_email: '',
    inspection_requirements: '',
    licensing_rules: '',
    average_permit_days: '',
    notes: ''
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      // Fetch projects with customers - filter for active projects sold after Jan 1 2025
      const { data: projectsData, error: projectsError } = await supabase
        .from('projects')
        .select(`
          id,
          customer_id,
          permitting_status,
          install_status,
          days_in_status,
          sold_date,
          customer:customers(id, first_name, last_name, address, city, state)
        `)
        .gte('sold_date', ACTIVE_PROJECT_CUTOFF_DATE);

      if (projectsError) throw projectsError;
      
      const transformedProjects = (projectsData || []).map(p => ({
        ...p,
        customer: Array.isArray(p.customer) ? p.customer[0] : p.customer
      })).filter(isActiveProject);
      setProjects(transformedProjects);

      // Fetch AHJ records
      const { data: ahjData, error: ahjError } = await supabase
        .from('ahj_records')
        .select('*')
        .order('city');

      if (ahjError) throw ahjError;
      setAhjRecords(ahjData || []);
      
      // Get unique counties for dropdown
      const counties = [...new Set((ahjData || []).map(a => a.county))];
      setExistingCounties(counties);
    } catch (error) {
      console.error('Error fetching data:', error);
      toast({ title: "Error loading data", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  // Sort projects
  const sortedProjects = [...projects].sort((a, b) => {
    let aVal: string = '';
    let bVal: string = '';
    
    switch (sortField) {
      case 'name':
        aVal = `${a.customer?.first_name || ''} ${a.customer?.last_name || ''}`.toLowerCase();
        bVal = `${b.customer?.first_name || ''} ${b.customer?.last_name || ''}`.toLowerCase();
        break;
      case 'city':
        aVal = (a.customer?.city || '').toLowerCase();
        bVal = (b.customer?.city || '').toLowerCase();
        break;
      case 'state':
        aVal = (a.customer?.state || '').toLowerCase();
        bVal = (b.customer?.state || '').toLowerCase();
        break;
      case 'status':
        aVal = (a.permitting_status || '').toLowerCase();
        bVal = (b.permitting_status || '').toLowerCase();
        break;
    }
    
    if (sortDirection === 'asc') {
      return aVal.localeCompare(bVal);
    } else {
      return bVal.localeCompare(aVal);
    }
  });

  // Filter projects
  const filteredProjects = sortedProjects.filter(p => {
    if (!search) return true;
    const searchLower = search.toLowerCase();
    return (
      (p.customer?.first_name || '').toLowerCase().includes(searchLower) ||
      (p.customer?.last_name || '').toLowerCase().includes(searchLower) ||
      (p.customer?.city || '').toLowerCase().includes(searchLower) ||
      (p.customer?.address || '').toLowerCase().includes(searchLower) ||
      (p.permitting_status || '').toLowerCase().includes(searchLower)
    );
  });

  // Group projects by permitting status
  const projectsByStatus = PERMITTING_STATUS_SEQUENCE.reduce((acc, status) => {
    acc[status] = projects.filter(p => p.permitting_status === status);
    return acc;
  }, {} as Record<PermittingStatus, typeof projects>);

  // Filter AHJ records
  const filteredAHJ = ahjRecords.filter(ahj => {
    if (!ahjSearch) return true;
    const searchLower = ahjSearch.toLowerCase();
    return (
      ahj.city.toLowerCase().includes(searchLower) ||
      ahj.county.toLowerCase().includes(searchLower)
    );
  });

  const getComplianceColor = (status: string | null) => {
    switch (status) {
      case 'compliant': return 'bg-green-500/20 text-green-500';
      case 'pending': return 'bg-valoa-gold/20 text-valoa-gold';
      case 'issue': return 'bg-destructive/20 text-destructive';
      default: return 'bg-muted text-muted-foreground';
    }
  };

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  const getSortIcon = (field: SortField) => {
    if (sortField !== field) return <ArrowUpDown className="w-4 h-4 ml-1 opacity-50" />;
    return sortDirection === 'asc' 
      ? <ArrowUp className="w-4 h-4 ml-1" /> 
      : <ArrowDown className="w-4 h-4 ml-1" />;
  };

  const handleUpdateStatus = async () => {
    if (!selectedProject || !newStatus) return;
    
    try {
      const { error } = await supabase
        .from('projects')
        .update({ permitting_status: newStatus })
        .eq('id', selectedProject.id);

      if (error) throw error;

      toast({ title: "Status updated successfully" });
      setStatusDialogOpen(false);
      setSelectedProject(null);
      setNewStatus("");
      fetchData();
    } catch (error) {
      console.error('Error updating status:', error);
      toast({ title: "Error updating status", variant: "destructive" });
    }
  };

  const handleCreateAHJ = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!newAhjForm.city.trim() || !newAhjForm.county.trim() || !newAhjForm.state.trim()) {
      toast({ title: "City, County, and State are required", variant: "destructive" });
      return;
    }

    try {
      const { error } = await supabase
        .from('ahj_records')
        .insert({
          city: newAhjForm.city.trim(),
          county: newAhjForm.county.trim(),
          state: newAhjForm.state.trim(),
          contact_name: newAhjForm.contact_name || null,
          contact_phone: newAhjForm.contact_phone || null,
          contact_email: newAhjForm.contact_email || null,
          inspection_requirements: newAhjForm.inspection_requirements || null,
          licensing_rules: newAhjForm.licensing_rules || null,
          average_permit_days: newAhjForm.average_permit_days ? parseInt(newAhjForm.average_permit_days) : null,
          notes: newAhjForm.notes || null,
          compliance_status: 'pending'
        });

      if (error) throw error;

      toast({ title: "AHJ Record created successfully" });
      setNewAhjDialogOpen(false);
      setNewAhjForm({
        city: '',
        county: '',
        state: 'IL',
        contact_name: '',
        contact_phone: '',
        contact_email: '',
        inspection_requirements: '',
        licensing_rules: '',
        average_permit_days: '',
        notes: ''
      });
      fetchData();
    } catch (error) {
      console.error('Error creating AHJ:', error);
      toast({ title: "Error creating AHJ record", variant: "destructive" });
    }
  };

  const openStatusDialog = (project: Project) => {
    setSelectedProject(project);
    setNewStatus(project.permitting_status || '');
    setStatusDialogOpen(true);
  };

  if (loading) {
    return (
      <MainLayout title="Permitting">
        <div className="flex items-center justify-center h-64">
          <div className="animate-pulse text-muted-foreground">Loading...</div>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout title="Permitting">
      <div className="space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-2xl font-bold">Permitting</h1>
          <p className="text-muted-foreground">
            Track permits and manage AHJ relationships
          </p>
        </div>

        <Tabs defaultValue="projects" className="space-y-4">
          <TabsList>
            <TabsTrigger value="projects">Projects</TabsTrigger>
            <TabsTrigger value="dashboard">Status Dashboard</TabsTrigger>
            <TabsTrigger value="ahj">AHJ Database</TabsTrigger>
          </TabsList>

          {/* Projects List */}
          <TabsContent value="projects" className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-4">
              <div className="relative flex-1 max-w-md">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  placeholder="Search projects..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-9"
                />
              </div>
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">Sort:</span>
                <Select value={sortField} onValueChange={(v) => { setSortField(v as SortField); setSortDirection('asc'); }}>
                  <SelectTrigger className="w-32">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="name">Name</SelectItem>
                    <SelectItem value="city">City</SelectItem>
                    <SelectItem value="state">State</SelectItem>
                    <SelectItem value="status">Status</SelectItem>
                  </SelectContent>
                </Select>
                <Button 
                  variant="outline" 
                  size="icon"
                  onClick={() => setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc')}
                >
                  {sortDirection === 'asc' ? <ArrowUp className="w-4 h-4" /> : <ArrowDown className="w-4 h-4" />}
                </Button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead 
                      className="cursor-pointer hover:text-foreground"
                      onClick={() => handleSort('name')}
                    >
                      <div className="flex items-center">
                        Customer {getSortIcon('name')}
                      </div>
                    </TableHead>
                    <TableHead className="hidden md:table-cell">Address</TableHead>
                    <TableHead 
                      className="hidden lg:table-cell cursor-pointer hover:text-foreground"
                      onClick={() => handleSort('state')}
                    >
                      <div className="flex items-center">
                        State {getSortIcon('state')}
                      </div>
                    </TableHead>
                    <TableHead 
                      className="cursor-pointer hover:text-foreground"
                      onClick={() => handleSort('status')}
                    >
                      <div className="flex items-center">
                        Permitting Status {getSortIcon('status')}
                      </div>
                    </TableHead>
                    <TableHead className="hidden lg:table-cell">Install Status</TableHead>
                    <TableHead className="text-right">Days</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredProjects.map((project) => (
                    <TableRow key={project.id}>
                      <TableCell>
                        <button
                          onClick={() => navigate(`/customers/${project.customer_id}`)}
                          className="text-left hover:text-valoa-teal transition-colors"
                        >
                          <div className="font-medium">
                            {project.customer?.first_name} {project.customer?.last_name}
                          </div>
                          <div className="text-xs text-muted-foreground md:hidden">
                            {project.customer?.address}
                          </div>
                        </button>
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        {project.customer?.address}
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">
                        {project.customer?.state}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{project.permitting_status}</Badge>
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">
                        <span className="text-sm text-muted-foreground">{project.install_status}</span>
                      </TableCell>
                      <TableCell className="text-right">
                        <Badge variant={(project.days_in_status || 0) > 14 ? "destructive" : "secondary"}>
                          {project.days_in_status || 0}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button 
                          variant="outline" 
                          size="sm"
                          onClick={() => openStatusDialog(project)}
                        >
                          Update Status
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                  {filteredProjects.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                        No projects found
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </TabsContent>

          {/* Status Dashboard */}
          <TabsContent value="dashboard" className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {PERMITTING_STATUS_SEQUENCE.map((status) => {
                const statusProjects = projectsByStatus[status] || [];
                return (
                  <Card key={status} className={statusProjects.length > 0 ? '' : 'opacity-50'}>
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between">
                        <CardTitle className="text-sm font-medium truncate">
                          {status}
                        </CardTitle>
                        <Badge variant="secondary">{statusProjects.length}</Badge>
                      </div>
                    </CardHeader>
                    <CardContent>
                      {statusProjects.length > 0 ? (
                        <div className="space-y-2">
                          {statusProjects.slice(0, 3).map((p) => (
                            <button
                              key={p.id}
                              onClick={() => navigate(`/customers/${p.customer_id}`)}
                              className="w-full text-left text-xs p-2 rounded bg-muted/50 hover:bg-muted transition-colors"
                            >
                              <p className="font-medium truncate">
                                {p.customer?.first_name} {p.customer?.last_name}
                              </p>
                              <p className="text-muted-foreground">{p.customer?.city}</p>
                            </button>
                          ))}
                          {statusProjects.length > 3 && (
                            <p className="text-xs text-muted-foreground text-center">
                              +{statusProjects.length - 3} more
                            </p>
                          )}
                        </div>
                      ) : (
                        <p className="text-xs text-muted-foreground text-center py-4">
                          No projects
                        </p>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </TabsContent>

          {/* AHJ Database */}
          <TabsContent value="ahj" className="space-y-4">
            <div className="flex flex-col lg:flex-row gap-4">
              <div className="relative flex-1 max-w-md">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  placeholder="Search cities or counties..."
                  value={ahjSearch}
                  onChange={(e) => setAhjSearch(e.target.value)}
                  className="pl-9"
                />
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="self-start">
                  {ahjRecords.length} AHJ Records
                </Badge>
                <Dialog open={newAhjDialogOpen} onOpenChange={setNewAhjDialogOpen}>
                  <DialogTrigger asChild>
                    <Button className="gradient-valoa text-primary-foreground">
                      <Plus className="w-4 h-4 mr-2" />
                      Add AHJ Record
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                      <DialogTitle>Add New AHJ Record</DialogTitle>
                    </DialogHeader>
                    <form onSubmit={handleCreateAHJ} className="space-y-4">
                      <div className="space-y-2">
                        <Label htmlFor="city">City Name *</Label>
                        <Input
                          id="city"
                          value={newAhjForm.city}
                          onChange={(e) => setNewAhjForm(prev => ({ ...prev, city: e.target.value }))}
                          placeholder="Enter city name"
                          required
                        />
                      </div>
                      
                      <div className="space-y-2">
                        <Label htmlFor="county">County *</Label>
                        <Select 
                          value={newAhjForm.county} 
                          onValueChange={(v) => setNewAhjForm(prev => ({ ...prev, county: v === '__new__' ? '' : v }))}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Select or add county" />
                          </SelectTrigger>
                          <SelectContent>
                            {existingCounties.map(county => (
                              <SelectItem key={county} value={county}>{county}</SelectItem>
                            ))}
                            <SelectItem value="__new__">+ Add New County</SelectItem>
                          </SelectContent>
                        </Select>
                        {(newAhjForm.county === '' || !existingCounties.includes(newAhjForm.county)) && (
                          <Input
                            value={newAhjForm.county}
                            onChange={(e) => setNewAhjForm(prev => ({ ...prev, county: e.target.value }))}
                            placeholder="Enter new county name"
                          />
                        )}
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="state">State *</Label>
                        <Input
                          id="state"
                          value={newAhjForm.state}
                          onChange={(e) => setNewAhjForm(prev => ({ ...prev, state: e.target.value }))}
                          placeholder="IL"
                          required
                        />
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="contact_name">Contact Name</Label>
                        <Input
                          id="contact_name"
                          value={newAhjForm.contact_name}
                          onChange={(e) => setNewAhjForm(prev => ({ ...prev, contact_name: e.target.value }))}
                          placeholder="Primary contact name"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label htmlFor="contact_phone">Phone</Label>
                          <Input
                            id="contact_phone"
                            value={newAhjForm.contact_phone}
                            onChange={(e) => setNewAhjForm(prev => ({ ...prev, contact_phone: e.target.value }))}
                            placeholder="(555) 123-4567"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="contact_email">Email</Label>
                          <Input
                            id="contact_email"
                            type="email"
                            value={newAhjForm.contact_email}
                            onChange={(e) => setNewAhjForm(prev => ({ ...prev, contact_email: e.target.value }))}
                            placeholder="contact@city.gov"
                          />
                        </div>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="average_permit_days">Average Permit Days</Label>
                        <Input
                          id="average_permit_days"
                          type="number"
                          value={newAhjForm.average_permit_days}
                          onChange={(e) => setNewAhjForm(prev => ({ ...prev, average_permit_days: e.target.value }))}
                          placeholder="e.g., 14"
                        />
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="inspection_requirements">Inspection Requirements</Label>
                        <Textarea
                          id="inspection_requirements"
                          value={newAhjForm.inspection_requirements}
                          onChange={(e) => setNewAhjForm(prev => ({ ...prev, inspection_requirements: e.target.value }))}
                          placeholder="Describe inspection requirements..."
                          rows={2}
                        />
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="licensing_rules">Licensing Rules</Label>
                        <Textarea
                          id="licensing_rules"
                          value={newAhjForm.licensing_rules}
                          onChange={(e) => setNewAhjForm(prev => ({ ...prev, licensing_rules: e.target.value }))}
                          placeholder="Describe licensing rules..."
                          rows={2}
                        />
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="notes">Notes</Label>
                        <Textarea
                          id="notes"
                          value={newAhjForm.notes}
                          onChange={(e) => setNewAhjForm(prev => ({ ...prev, notes: e.target.value }))}
                          placeholder="Any additional notes..."
                          rows={2}
                        />
                      </div>

                      <div className="flex justify-end gap-2 pt-4">
                        <Button type="button" variant="outline" onClick={() => setNewAhjDialogOpen(false)}>
                          Cancel
                        </Button>
                        <Button type="submit" className="gradient-valoa text-primary-foreground">
                          Create AHJ Record
                        </Button>
                      </div>
                    </form>
                  </DialogContent>
                </Dialog>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* AHJ List */}
              <div className="lg:col-span-1 space-y-2 max-h-[600px] overflow-y-auto">
                {filteredAHJ.map((ahj) => (
                  <Card 
                    key={ahj.id}
                    className={`cursor-pointer transition-all hover:border-valoa-teal/50 ${
                      selectedAHJ?.id === ahj.id ? 'border-valoa-teal' : ''
                    }`}
                    onClick={() => setSelectedAHJ(ahj)}
                  >
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="font-medium">{ahj.city}</p>
                          <p className="text-sm text-muted-foreground">{ahj.county} County</p>
                        </div>
                        <Badge className={getComplianceColor(ahj.compliance_status)}>
                          {ahj.compliance_status || 'pending'}
                        </Badge>
                      </div>
                    </CardContent>
                  </Card>
                ))}
                {filteredAHJ.length === 0 && (
                  <p className="text-center text-muted-foreground py-8">No AHJ records found</p>
                )}
              </div>

              {/* AHJ Detail */}
              <div className="lg:col-span-2">
                {selectedAHJ ? (
                  <Card>
                    <CardHeader>
                      <div className="flex items-start justify-between">
                        <div>
                          <CardTitle className="flex items-center gap-2">
                            <Building2 className="w-5 h-5 text-valoa-teal" />
                            {selectedAHJ.city}
                          </CardTitle>
                          <CardDescription>
                            {selectedAHJ.county} County, {selectedAHJ.state}
                          </CardDescription>
                        </div>
                        <Badge className={getComplianceColor(selectedAHJ.compliance_status)}>
                          {selectedAHJ.compliance_status || 'pending'}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-6">
                      {/* Contact Info */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="flex items-center gap-3">
                          <div className="p-2 rounded-lg bg-muted">
                            <Phone className="w-4 h-4 text-muted-foreground" />
                          </div>
                          <div>
                            <p className="text-sm text-muted-foreground">Phone</p>
                            <p className="font-medium">{selectedAHJ.contact_phone || 'Not provided'}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="p-2 rounded-lg bg-muted">
                            <Mail className="w-4 h-4 text-muted-foreground" />
                          </div>
                          <div>
                            <p className="text-sm text-muted-foreground">Email</p>
                            <p className="font-medium">{selectedAHJ.contact_email || 'Not provided'}</p>
                          </div>
                        </div>
                      </div>

                      {/* Stats */}
                      <div className="grid grid-cols-3 gap-4">
                        <div className="p-4 rounded-lg bg-muted/50 text-center">
                          <Clock className="w-5 h-5 mx-auto mb-2 text-valoa-teal" />
                          <p className="text-2xl font-bold">{selectedAHJ.average_permit_days || '-'}</p>
                          <p className="text-xs text-muted-foreground">Avg Permit Days</p>
                        </div>
                        <div className="p-4 rounded-lg bg-muted/50 text-center">
                          <FileText className="w-5 h-5 mx-auto mb-2 text-valoa-gold" />
                          <p className="text-lg font-bold truncate">{selectedAHJ.contact_name || 'N/A'}</p>
                          <p className="text-xs text-muted-foreground">Contact</p>
                        </div>
                        <div className="p-4 rounded-lg bg-muted/50 text-center">
                          {selectedAHJ.compliance_status === 'compliant' ? (
                            <CheckCircle2 className="w-5 h-5 mx-auto mb-2 text-green-500" />
                          ) : (
                            <AlertTriangle className="w-5 h-5 mx-auto mb-2 text-valoa-orange" />
                          )}
                          <p className="text-lg font-bold capitalize">{selectedAHJ.compliance_status || 'pending'}</p>
                          <p className="text-xs text-muted-foreground">Status</p>
                        </div>
                      </div>

                      {/* Requirements */}
                      <div className="space-y-4">
                        <div>
                          <Label className="text-muted-foreground">Inspection Requirements</Label>
                          <p className="mt-1">{selectedAHJ.inspection_requirements || 'Not specified'}</p>
                        </div>
                        <div>
                          <Label className="text-muted-foreground">Licensing Rules</Label>
                          <p className="mt-1">{selectedAHJ.licensing_rules || 'Not specified'}</p>
                        </div>
                        {selectedAHJ.notes && (
                          <div>
                            <Label className="text-muted-foreground">Notes</Label>
                            <p className="mt-1">{selectedAHJ.notes}</p>
                          </div>
                        )}
                      </div>

                      <div className="flex gap-2">
                        <Button variant="outline">Edit Record</Button>
                        <Button variant="outline">View Projects</Button>
                      </div>
                    </CardContent>
                  </Card>
                ) : (
                  <Card className="h-full flex items-center justify-center min-h-[400px]">
                    <CardContent className="text-center">
                      <Building2 className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
                      <p className="text-muted-foreground">
                        Select a city to view AHJ details
                      </p>
                    </CardContent>
                  </Card>
                )}
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </div>

      {/* Status Update Dialog */}
      <Dialog open={statusDialogOpen} onOpenChange={setStatusDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Update Permitting Status</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label className="text-muted-foreground">Customer</Label>
              <p className="font-medium">
                {selectedProject?.customer?.first_name} {selectedProject?.customer?.last_name}
              </p>
            </div>
            <div className="space-y-2">
              <Label>New Status</Label>
              <Select value={newStatus} onValueChange={setNewStatus}>
                <SelectTrigger>
                  <SelectValue placeholder="Select status" />
                </SelectTrigger>
                <SelectContent>
                  {PERMITTING_STATUS_SEQUENCE.map(status => (
                    <SelectItem key={status} value={status}>{status}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setStatusDialogOpen(false)}>Cancel</Button>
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
