import { useState, useEffect } from "react";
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
import { CollapsibleSection } from "@/components/shared/CollapsibleSection";
import { 
  Search, 
  Calendar, 
  Loader2,
  Plus,
  AlertTriangle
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

// Install status milestones - should match src/types/index.ts InstallMilestone
const INSTALL_STATUS_SEQUENCE = [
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
  const [scheduleDialogOpen, setScheduleDialogOpen] = useState(false);
  const [addInstallOpen, setAddInstallOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  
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

  // Filter projects by search
  const filterProjects = (projectList: Project[]) => {
    if (!search) return projectList;
    const searchLower = search.toLowerCase();
    return projectList.filter(p => {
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
  };

  // Group by type - values stored as lowercase in database
  const valoaProjects = projects.filter(p => p.type === 'valoa' || !p.type);
  const partnerProjects = projects.filter(p => p.type === 'subcontract');
  const serviceProjects = projects.filter(p => p.type === 'service');

  // Projects sitting in status for 7+ days
  const agingProjects = projects.filter(p => {
    const days = calculateDaysInStatus(p.last_status_change, p.days_in_status);
    return days > 7;
  });

  const selectedCustomer = customers.find(c => c.id === selectedCustomerId);

  // Status-based table section
  const StatusTableSection = ({ 
    status, 
    projectList 
  }: { 
    status: string;
    projectList: Project[];
  }) => {
    const statusProjects = filterProjects(projectList).filter(p => p.install_status === status);
    if (statusProjects.length === 0) return null;
    
    return (
      <CollapsibleSection title={status} count={statusProjects.length}>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Customer</TableHead>
                <TableHead className="hidden md:table-cell">Address</TableHead>
                <TableHead className="hidden lg:table-cell">Type</TableHead>
                <TableHead className="hidden md:table-cell">Scheduled</TableHead>
                <TableHead className="text-right">Days</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {statusProjects.map((project) => {
                const customer = project.customer;
                if (!customer) return null;
                const days = calculateDaysInStatus(project.last_status_change, project.days_in_status);
                return (
                  <TableRow key={project.id}>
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
            </TableBody>
          </Table>
        </div>
      </CollapsibleSection>
    );
  };

  // Get unique statuses that exist in the project list
  const getExistingStatuses = (projectList: Project[]) => {
    const filteredProjects = filterProjects(projectList);
    const existingStatuses = new Set(filteredProjects.map(p => p.install_status || 'PENDING WELCOME CALL'));
    return INSTALL_STATUS_SEQUENCE.filter(status => existingStatuses.has(status));
  };

  if (loading) {
    return (
      <MainLayout>
        <div className="flex items-center justify-center h-screen">
          <Loader2 className="w-8 h-8 animate-spin text-valoa-teal" />
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="p-4 md:p-8 space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold">Installs</h1>
            <p className="text-muted-foreground">
              Manage installations across all project types
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <Dialog open={scheduleDialogOpen} onOpenChange={setScheduleDialogOpen}>
              <DialogTrigger asChild>
                <Button variant="outline">
                  <Calendar className="w-4 h-4 mr-2" />
                  Schedule Event
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-md">
                <DialogHeader>
                  <DialogTitle>Schedule Event</DialogTitle>
                  <DialogDescription>
                    Schedule a site survey, install, or other event
                  </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleScheduleEvent} className="space-y-4">
                  <div className="space-y-2">
                    <Label>Customer *</Label>
                    <Select value={selectedCustomerId} onValueChange={setSelectedCustomerId}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select customer..." />
                      </SelectTrigger>
                      <SelectContent>
                        {customers.map(c => (
                          <SelectItem key={c.id} value={c.id}>
                            {c.first_name} {c.last_name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  
                  {selectedCustomer && (
                    <div className="text-sm text-muted-foreground bg-muted p-3 rounded-lg">
                      <p>{selectedCustomer.address}</p>
                      <p>{selectedCustomer.city}, {selectedCustomer.state} {selectedCustomer.zip}</p>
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

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <Label>Start *</Label>
                      <Input
                        type="datetime-local"
                        value={startDateTime}
                        onChange={(e) => setStartDateTime(e.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>End *</Label>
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
                    <Label>Assign Subcontractor</Label>
                    <Select value={selectedSubcontractorId} onValueChange={setSelectedSubcontractorId}>
                      <SelectTrigger>
                        <SelectValue placeholder="Valoa Crew (default)" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="">Valoa Crew</SelectItem>
                        {subcontractors.map(sub => (
                          <SelectItem key={sub.id} value={sub.id}>{sub.company_name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label>Notes</Label>
                    <Textarea
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Any additional notes..."
                      rows={3}
                    />
                  </div>

                  <div className="flex justify-end gap-3 pt-4">
                    <Button type="button" variant="outline" onClick={() => setScheduleDialogOpen(false)}>
                      Cancel
                    </Button>
                    <Button type="submit" className="gradient-valoa text-primary-foreground" disabled={submitting}>
                      {submitting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                      Schedule
                    </Button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>

            <AddInstallDialog open={addInstallOpen} onOpenChange={setAddInstallOpen} onSuccess={fetchData} customers={customers} />
            <Button className="gradient-valoa text-primary-foreground" onClick={() => setAddInstallOpen(true)}>
              <Plus className="w-4 h-4 mr-2" />
              Add Install
            </Button>
          </div>
        </div>

        {/* Aging Projects Alert Card */}
        {agingProjects.length > 0 && (
          <Card className="border-valoa-orange/50 bg-valoa-orange/5">
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-valoa-orange/20">
                  <AlertTriangle className="w-5 h-5 text-valoa-orange" />
                </div>
                <div>
                  <p className="font-medium">{agingProjects.length} projects sitting in status for 7+ days</p>
                  <p className="text-sm text-muted-foreground">These projects may need attention</p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Search */}
        <div className="flex items-center gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search by name, address, or status..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="valoa" className="space-y-4">
          <TabsList>
            <TabsTrigger value="valoa">
              Valoa ({filterProjects(valoaProjects).length})
            </TabsTrigger>
            <TabsTrigger value="partner">
              Partner ({filterProjects(partnerProjects).length})
            </TabsTrigger>
            <TabsTrigger value="service">
              Service ({filterProjects(serviceProjects).length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="valoa">
            <Card>
              <CardHeader>
                <CardTitle>Valoa Installs</CardTitle>
                <CardDescription>Full lifecycle installations handled by Valoa</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {getExistingStatuses(valoaProjects).map(status => (
                  <StatusTableSection 
                    key={status} 
                    status={status} 
                    projectList={valoaProjects}
                  />
                ))}
                {filterProjects(valoaProjects).length === 0 && (
                  <p className="text-center text-muted-foreground py-8">No projects found</p>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="partner">
            <Card>
              <CardHeader>
                <CardTitle>Partner Installs</CardTitle>
                <CardDescription>Projects handled by subcontractor partners</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {getExistingStatuses(partnerProjects).map(status => (
                  <StatusTableSection 
                    key={status} 
                    status={status} 
                    projectList={partnerProjects}
                  />
                ))}
                {filterProjects(partnerProjects).length === 0 && (
                  <p className="text-center text-muted-foreground py-8">No partner projects found</p>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="service">
            <Card>
              <CardHeader>
                <CardTitle>Service Installs</CardTitle>
                <CardDescription>Service and maintenance projects</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {getExistingStatuses(serviceProjects).map(status => (
                  <StatusTableSection 
                    key={status} 
                    status={status} 
                    projectList={serviceProjects}
                  />
                ))}
                {filterProjects(serviceProjects).length === 0 && (
                  <p className="text-center text-muted-foreground py-8">No service projects found</p>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </MainLayout>
  );
}
