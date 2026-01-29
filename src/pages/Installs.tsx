import { useState, useEffect } from "react";
import { MainLayout } from "@/components/layout/MainLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ProjectProgress } from "@/components/projects/ProjectProgress";
import { AddInstallDialog } from "@/components/installs/AddInstallDialog";
import { 
  Search, 
  Calendar, 
  LayoutGrid, 
  List,
  Loader2,
  Plus,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
  Filter
} from "lucide-react";
import { format, differenceInDays } from "date-fns";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { ACTIVE_PROJECT_CUTOFF_DATE } from "@/lib/projectFilters";

const EVENT_TYPES = [
  "Site Survey",
  "Install",
  "Inspection",
  "Service",
  "Correction"
];

interface Customer {
  id: string;
  first_name: string;
  last_name: string;
  address: string;
  city: string | null;
  state: string | null;
  zip: string | null;
  phone: string | null;
  email: string | null;
}

interface Project {
  id: string;
  customer_id: string;
  install_status: string | null;
  deal_status: string | null;
  type: string | null;
  scheduled_install_date: string | null;
  scheduled_survey_date: string | null;
  last_status_change: string | null;
  days_in_status: number | null;
  assigned_subcontractor_id: string | null;
  sold_date: string | null;
  // Project-level address
  address: string | null;
  city: string | null;
  state: string | null;
  zip: string | null;
  customer?: Customer;
}

interface Subcontractor {
  id: string;
  company_name: string;
  is_active: boolean | null;
}

export default function Installs() {
  const { user } = useAuth();
  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const [scheduleDialogOpen, setScheduleDialogOpen] = useState(false);
  const [addInstallOpen, setAddInstallOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  
  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 50;
  
  // Sorting
  const [sortField, setSortField] = useState<'name' | 'address' | 'status' | 'days'>('name');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
  
  // Data
  const [projects, setProjects] = useState<Project[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [subcontractors, setSubcontractors] = useState<Subcontractor[]>([]);

  // Schedule Event form state
  const [selectedCustomerId, setSelectedCustomerId] = useState("");
  const [eventType, setEventType] = useState("");
  const [startDateTime, setStartDateTime] = useState("");
  const [endDateTime, setEndDateTime] = useState("");
  const [inspectionRequired, setInspectionRequired] = useState("");
  const [selectedSubcontractorId, setSelectedSubcontractorId] = useState("");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      // Fetch projects with customer data - filter for Active deal_status AND sold after Jan 1 2025
      const { data: projectsData, error: projectsError } = await supabase
        .from('projects')
        .select(`
          id,
          customer_id,
          install_status,
          deal_status,
          type,
          scheduled_install_date,
          scheduled_survey_date,
          last_status_change,
          days_in_status,
          assigned_subcontractor_id,
          sold_date,
          address,
          city,
          state,
          zip,
          customer:customers(id, first_name, last_name, phone)
        `)
        .eq('deal_status', 'Active')
        .gte('sold_date', ACTIVE_PROJECT_CUTOFF_DATE)
        .order('last_status_change', { ascending: false });

      if (projectsError) throw projectsError;
      
      setProjects((projectsData as unknown as Project[]) || []);

      // Fetch all customers for schedule dialog
      const { data: customersData, error: customersError } = await supabase
        .from('customers')
        .select('id, first_name, last_name, address, city, state, zip, phone, email')
        .order('last_name');

      if (customersError) throw customersError;
      setCustomers(customersData || []);

      // Fetch subcontractors
      const { data: subsData, error: subsError } = await supabase
        .from('subcontractors')
        .select('id, company_name, is_active')
        .eq('is_active', true);

      if (subsError) throw subsError;
      setSubcontractors(subsData || []);
    } catch (error: any) {
      toast.error('Error loading data: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const calculateDaysInStatus = (lastChange: string | null, daysStored: number | null): number => {
    if (daysStored !== null) return daysStored;
    if (!lastChange) return 0;
    return differenceInDays(new Date(), new Date(lastChange));
  };

  const handleScheduleEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!selectedCustomerId || !eventType || !startDateTime || !endDateTime) {
      toast.error("Please fill in all required fields");
      return;
    }

    setSubmitting(true);
    try {
      const customer = customers.find(c => c.id === selectedCustomerId);
      const project = projects.find(p => p.customer_id === selectedCustomerId);
      
      if (!customer) {
        toast.error("Customer not found");
        return;
      }

      // Create the event in the database
      if (project) {
        const { error: eventError } = await supabase
          .from('project_events')
          .insert({
            project_id: project.id,
            event_type: eventType.toLowerCase().replace(' ', '_'),
            scheduled_start: new Date(startDateTime).toISOString(),
            scheduled_end: new Date(endDateTime).toISOString(),
            inspection_required: inspectionRequired === 'yes',
            subcontractor_id: selectedSubcontractorId || null,
            notes: notes || null,
            created_by_id: user?.id
          });

        if (eventError) throw eventError;
      }

      // Send to Zapier webhook
      const webhookUrl = 'https://hooks.zapier.com/hooks/catch/20977365/uqzvg1p/';
      const subcontractor = subcontractors.find(s => s.id === selectedSubcontractorId);
      
      await fetch(webhookUrl, {
        method: 'POST',
        body: JSON.stringify({
          customer_name: `${customer.first_name} ${customer.last_name}`,
          customer_address: `${customer.address}${customer.city ? `, ${customer.city}` : ''}${customer.state ? `, ${customer.state}` : ''} ${customer.zip || ''}`,
          customer_phone: customer.phone,
          event_type: eventType,
          start_date: startDateTime,
          end_date: endDateTime,
          inspection_required: inspectionRequired === 'yes',
          subcontractor: subcontractor?.company_name || 'Valoa Crew',
          notes: notes
        }),
        mode: 'no-cors'
      });

      toast.success("Event scheduled successfully!");
      setScheduleDialogOpen(false);
      resetForm();
      fetchData();
    } catch (error: any) {
      toast.error('Error scheduling event: ' + error.message);
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setSelectedCustomerId("");
    setEventType("");
    setStartDateTime("");
    setEndDateTime("");
    setInspectionRequired("");
    setSelectedSubcontractorId("");
    setNotes("");
  };

  // Filter projects - search by customer name OR project address
  const filterProjects = (projectList: Project[]) => {
    let filtered = projectList;
    
    if (search) {
      const searchLower = search.toLowerCase();
      filtered = filtered.filter(p => {
        const customer = p.customer;
        if (!customer) return false;
        return (
          customer.first_name.toLowerCase().includes(searchLower) ||
          customer.last_name.toLowerCase().includes(searchLower) ||
          (p.address?.toLowerCase().includes(searchLower)) ||
          (p.city?.toLowerCase().includes(searchLower)) ||
          (p.install_status?.toLowerCase().includes(searchLower))
        );
      });
    }
    
    // Sort
    filtered.sort((a, b) => {
      let aVal = '';
      let bVal = '';
      
      switch (sortField) {
        case 'name':
          aVal = `${a.customer?.first_name || ''} ${a.customer?.last_name || ''}`.toLowerCase();
          bVal = `${b.customer?.first_name || ''} ${b.customer?.last_name || ''}`.toLowerCase();
          break;
        case 'address':
          aVal = (a.address || '').toLowerCase();
          bVal = (b.address || '').toLowerCase();
          break;
        case 'status':
          aVal = (a.install_status || '').toLowerCase();
          bVal = (b.install_status || '').toLowerCase();
          break;
        case 'days':
          return sortDirection === 'asc' 
            ? (a.days_in_status || 0) - (b.days_in_status || 0)
            : (b.days_in_status || 0) - (a.days_in_status || 0);
      }
      
      return sortDirection === 'asc' ? aVal.localeCompare(bVal) : bVal.localeCompare(aVal);
    });
    
    return filtered;
  };

  // Group by type - values stored as lowercase in database
  const valoaProjects = projects.filter(p => p.type === 'valoa' || !p.type);
  const subcontractProjects = projects.filter(p => p.type === 'subcontract');
  const serviceProjects = projects.filter(p => p.type === 'service');
  
  // Pagination helpers
  const getPaginatedProjects = (projectList: Project[]) => {
    const filtered = filterProjects(projectList);
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    return {
      items: filtered.slice(startIndex, endIndex),
      totalItems: filtered.length,
      totalPages: Math.ceil(filtered.length / itemsPerPage)
    };
  };

  const handleSort = (field: typeof sortField) => {
    if (sortField === field) {
      setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
    setCurrentPage(1);
  };

  const selectedCustomer = customers.find(c => c.id === selectedCustomerId);

  const ProjectTable = ({ projectList }: { projectList: Project[] }) => {
    const { items, totalItems, totalPages } = getPaginatedProjects(projectList);
    
    return (
    <div className="space-y-4">
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="cursor-pointer hover:text-foreground" onClick={() => handleSort('name')}>
                <div className="flex items-center gap-1">
                  Customer
                  {sortField === 'name' && <ArrowUpDown className="w-3 h-3" />}
                </div>
              </TableHead>
              <TableHead className="hidden md:table-cell cursor-pointer hover:text-foreground" onClick={() => handleSort('address')}>
                <div className="flex items-center gap-1">
                  Address
                  {sortField === 'address' && <ArrowUpDown className="w-3 h-3" />}
                </div>
              </TableHead>
              <TableHead className="hidden lg:table-cell">Type</TableHead>
              <TableHead className="cursor-pointer hover:text-foreground" onClick={() => handleSort('status')}>
                <div className="flex items-center gap-1">
                  Status
                  {sortField === 'status' && <ArrowUpDown className="w-3 h-3" />}
                </div>
              </TableHead>
              <TableHead className="hidden md:table-cell">Scheduled</TableHead>
              <TableHead className="text-right cursor-pointer hover:text-foreground" onClick={() => handleSort('days')}>
                <div className="flex items-center justify-end gap-1">
                  Days
                  {sortField === 'days' && <ArrowUpDown className="w-3 h-3" />}
                </div>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((project) => {
              const customer = project.customer;
              if (!customer) return null;
              const days = calculateDaysInStatus(project.last_status_change, project.days_in_status);
              return (
                <TableRow key={project.id} className="cursor-pointer hover:bg-muted/50">
                  <TableCell>
                    <Link to={`/customers/${customer.id}`} className="block hover:text-valoa-teal transition-colors">
                      <div className="font-medium">
                        {customer.first_name} {customer.last_name}
                      </div>
                      <div className="text-xs text-muted-foreground md:hidden">
                        {project.city || ''}{project.city && project.state ? ', ' : ''}{project.state || ''}
                      </div>
                    </Link>
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    <div>{project.address || '-'}</div>
                    <div className="text-xs text-muted-foreground">
                      {project.city || ''}{project.city && project.state ? ', ' : ''}{project.state || ''} {project.zip || ''}
                    </div>
                  </TableCell>
                  <TableCell className="hidden lg:table-cell">
                    <Badge variant="outline" className="capitalize">
                      {project.type || 'valoa'}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="max-w-[200px]">
                      <ProjectProgress milestone={project.install_status || 'PENDING WELCOME CALL'} size="sm" />
                    </div>
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    {project.scheduled_install_date 
                      ? format(new Date(project.scheduled_install_date), 'MMM d, yyyy')
                      : project.scheduled_survey_date
                      ? format(new Date(project.scheduled_survey_date), 'MMM d, yyyy')
                      : '-'}
                  </TableCell>
                  <TableCell className="text-right">
                    <Badge 
                      variant={days > 7 ? "destructive" : "secondary"}
                    >
                      {days}
                    </Badge>
                  </TableCell>
                </TableRow>
              );
            })}
            {items.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                  No projects found
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      
      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between px-2">
          <p className="text-sm text-muted-foreground">
            Showing {((currentPage - 1) * itemsPerPage) + 1}-{Math.min(currentPage * itemsPerPage, totalItems)} of {totalItems}
          </p>
          <div className="flex items-center gap-2">
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              disabled={currentPage === 1}
            >
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <span className="text-sm">Page {currentPage} of {totalPages}</span>
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
            >
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  )};

  const ProjectCards = ({ projectList }: { projectList: Project[] }) => {
    const { items, totalItems, totalPages } = getPaginatedProjects(projectList);
    
    return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {items.map((project) => {
          const customer = project.customer;
          if (!customer) return null;
          const days = calculateDaysInStatus(project.last_status_change, project.days_in_status);
          return (
            <Card key={project.id} className="hover:border-valoa-teal/50 transition-colors">
              <CardHeader className="pb-2">
                <Link to={`/customers/${customer.id}`}>
                  <CardTitle className="text-lg hover:text-valoa-teal transition-colors">
                    {customer.first_name} {customer.last_name}
                  </CardTitle>
                </Link>
                <p className="text-sm text-muted-foreground">{project.address || '-'}</p>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="capitalize">{project.type || 'valoa'}</Badge>
                  <Badge variant={days > 7 ? "destructive" : "secondary"}>{days} days</Badge>
                </div>
                <ProjectProgress milestone={project.install_status || 'PENDING WELCOME CALL'} size="sm" />
              </CardContent>
            </Card>
          );
        })}
      </div>
      
      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between px-2">
          <p className="text-sm text-muted-foreground">
            Showing {((currentPage - 1) * itemsPerPage) + 1}-{Math.min(currentPage * itemsPerPage, totalItems)} of {totalItems}
          </p>
          <div className="flex items-center gap-2">
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              disabled={currentPage === 1}
            >
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <span className="text-sm">Page {currentPage} of {totalPages}</span>
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
            >
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  )};

  if (loading) {
    return (
      <MainLayout title="Installs">
        <div className="flex items-center justify-center h-64">
          <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout title="Installs">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold">Project Tracker</h1>
            <p className="text-muted-foreground">
              Track installations from sale to completion
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Search */}
            <div className="relative flex-1 lg:flex-none lg:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search projects..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>

            {/* View Toggle */}
            <div className="flex items-center border rounded-lg">
              <Button
                variant={viewMode === 'table' ? 'secondary' : 'ghost'}
                size="sm"
                onClick={() => setViewMode('table')}
                className="rounded-r-none"
              >
                <List className="w-4 h-4" />
              </Button>
              <Button
                variant={viewMode === 'cards' ? 'secondary' : 'ghost'}
                size="sm"
                onClick={() => setViewMode('cards')}
                className="rounded-l-none"
              >
                <LayoutGrid className="w-4 h-4" />
              </Button>
            </div>

            {/* Add Install Button */}
            <Button variant="outline" onClick={() => setAddInstallOpen(true)}>
              <Plus className="w-4 h-4 mr-2" />
              Add Install
            </Button>

            {/* Schedule Event Button */}
            <Dialog open={scheduleDialogOpen} onOpenChange={setScheduleDialogOpen}>
              <DialogTrigger asChild>
                <Button className="gradient-valoa text-primary-foreground">
                  <Calendar className="w-4 h-4 mr-2" />
                  Schedule Event
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>Schedule Event</DialogTitle>
                  <DialogDescription>
                    Schedule an install, site survey, or other event
                  </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleScheduleEvent} className="space-y-4">
                  <div className="space-y-2">
                    <Label>Customer *</Label>
                    <Select value={selectedCustomerId} onValueChange={setSelectedCustomerId}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select a customer..." />
                      </SelectTrigger>
                      <SelectContent>
                        {customers.map(c => (
                          <SelectItem key={c.id} value={c.id}>
                            {c.first_name} {c.last_name} - {c.address}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {selectedCustomer && (
                    <div className="p-3 rounded-lg bg-muted text-sm">
                      <p className="font-medium">{selectedCustomer.first_name} {selectedCustomer.last_name}</p>
                      <p className="text-muted-foreground">{selectedCustomer.address}</p>
                      <p className="text-muted-foreground">{selectedCustomer.city}, {selectedCustomer.state} {selectedCustomer.zip}</p>
                      <p className="text-muted-foreground">{selectedCustomer.phone}</p>
                    </div>
                  )}

                  <div className="space-y-2">
                    <Label>Event Type *</Label>
                    <Select value={eventType} onValueChange={setEventType}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select event type..." />
                      </SelectTrigger>
                      <SelectContent>
                        {EVENT_TYPES.map(type => (
                          <SelectItem key={type} value={type}>{type}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Start Date/Time *</Label>
                      <Input 
                        type="datetime-local" 
                        value={startDateTime}
                        onChange={(e) => setStartDateTime(e.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Completion Date/Time *</Label>
                      <Input 
                        type="datetime-local"
                        value={endDateTime}
                        onChange={(e) => setEndDateTime(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label>Inspection Required?</Label>
                    <Select value={inspectionRequired} onValueChange={setInspectionRequired}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select..." />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="yes">Yes</SelectItem>
                        <SelectItem value="no">No</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label>Subcontractor</Label>
                    <Select value={selectedSubcontractorId} onValueChange={setSelectedSubcontractorId}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select subcontractor (optional)..." />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="">Valoa Crew</SelectItem>
                        {subcontractors.map(s => (
                          <SelectItem key={s.id} value={s.id}>
                            {s.company_name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label>Notes</Label>
                    <Textarea 
                      placeholder="Any notes or special instructions..."
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                    />
                  </div>

                  <div className="flex justify-end gap-2">
                    <Button type="button" variant="outline" onClick={() => setScheduleDialogOpen(false)}>
                      Cancel
                    </Button>
                    <Button type="submit" className="gradient-valoa text-primary-foreground" disabled={submitting}>
                      {submitting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                      Schedule Event
                    </Button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>

            {/* Add Install Dialog */}
            <AddInstallDialog
              open={addInstallOpen}
              onOpenChange={setAddInstallOpen}
              onSuccess={fetchData}
              customers={customers}
            />
          </div>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="all" className="space-y-4">
          <TabsList className="w-full lg:w-auto">
            <TabsTrigger value="all" className="flex-1 lg:flex-none">
              All ({projects.length})
            </TabsTrigger>
            <TabsTrigger value="valoa" className="flex-1 lg:flex-none">
              Valoa ({valoaProjects.length})
            </TabsTrigger>
            <TabsTrigger value="subcontract" className="flex-1 lg:flex-none">
              Subcontract ({subcontractProjects.length})
            </TabsTrigger>
            <TabsTrigger value="service" className="flex-1 lg:flex-none">
              Service ({serviceProjects.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="all">
            {viewMode === 'table' ? (
              <ProjectTable projectList={projects} />
            ) : (
              <ProjectCards projectList={projects} />
            )}
          </TabsContent>

          <TabsContent value="valoa">
            {viewMode === 'table' ? (
              <ProjectTable projectList={valoaProjects} />
            ) : (
              <ProjectCards projectList={valoaProjects} />
            )}
          </TabsContent>

          <TabsContent value="subcontract">
            {viewMode === 'table' ? (
              <ProjectTable projectList={subcontractProjects} />
            ) : (
              <ProjectCards projectList={subcontractProjects} />
            )}
          </TabsContent>

          <TabsContent value="service">
            {viewMode === 'table' ? (
              <ProjectTable projectList={serviceProjects} />
            ) : (
              <ProjectCards projectList={serviceProjects} />
            )}
          </TabsContent>
        </Tabs>
      </div>
    </MainLayout>
  );
}
