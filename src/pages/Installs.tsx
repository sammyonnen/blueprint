import { useState } from "react";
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
import { ProjectCard } from "@/components/projects/ProjectCard";
import { ProjectProgress } from "@/components/projects/ProjectProgress";
import { 
  Plus, 
  Search, 
  Calendar, 
  LayoutGrid, 
  List,
  Filter
} from "lucide-react";
import { 
  getProjectsWithCustomers, 
  getProjectsByType, 
  mockCustomers,
  mockSubcontractors 
} from "@/data/mockData";
import { format } from "date-fns";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { EventType } from "@/types";

export default function Installs() {
  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');
  const [scheduleDialogOpen, setScheduleDialogOpen] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState("");
  const [eventType, setEventType] = useState<EventType | "">("");
  
  const allProjects = getProjectsWithCustomers();
  const valoaProjects = getProjectsByType('valoa');
  const subcontractProjects = getProjectsByType('subcontract');
  const serviceProjects = getProjectsByType('service');

  const filterProjects = (projects: typeof allProjects) => {
    if (!search) return projects;
    const searchLower = search.toLowerCase();
    return projects.filter(p => 
      p.customer.firstName.toLowerCase().includes(searchLower) ||
      p.customer.lastName.toLowerCase().includes(searchLower) ||
      p.customer.address.toLowerCase().includes(searchLower) ||
      p.customer.city.toLowerCase().includes(searchLower) ||
      p.installStatus.toLowerCase().includes(searchLower)
    );
  };

  const handleScheduleEvent = (e: React.FormEvent) => {
    e.preventDefault();
    toast.success("Event scheduled successfully!");
    setScheduleDialogOpen(false);
    setSelectedCustomer("");
    setEventType("");
  };

  const selectedCustomerData = mockCustomers.find(c => c.id === selectedCustomer);

  const ProjectTable = ({ projects }: { projects: typeof allProjects }) => (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Customer</TableHead>
            <TableHead className="hidden md:table-cell">Address</TableHead>
            <TableHead className="hidden lg:table-cell">State</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="hidden md:table-cell">Scheduled</TableHead>
            <TableHead className="text-right">Days</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {filterProjects(projects).map((project) => (
            <TableRow key={project.id} className="cursor-pointer hover:bg-muted/50">
              <TableCell>
                <Link to={`/customers/${project.customer.id}`} className="block hover:text-valoa-teal transition-colors">
                  <div className="font-medium">
                    {project.customer.firstName} {project.customer.lastName}
                  </div>
                  <div className="text-xs text-muted-foreground md:hidden">
                    {project.customer.city}, {project.customer.state}
                  </div>
                </Link>
              </TableCell>
              <TableCell className="hidden md:table-cell">
                {project.customer.address}
              </TableCell>
              <TableCell className="hidden lg:table-cell">
                {project.customer.state}
              </TableCell>
              <TableCell>
                <div className="max-w-[200px]">
                  <ProjectProgress status={project.installStatus} size="sm" />
                </div>
              </TableCell>
              <TableCell className="hidden md:table-cell">
                {project.scheduledInstallDate 
                  ? format(project.scheduledInstallDate, 'MMM d, yyyy')
                  : '-'}
              </TableCell>
              <TableCell className="text-right">
                <Badge 
                  variant={project.daysInStatus > 7 ? "destructive" : "secondary"}
                >
                  {project.daysInStatus}
                </Badge>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );

  const ProjectCards = ({ projects }: { projects: typeof allProjects }) => (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {filterProjects(projects).map((project) => (
        <ProjectCard key={project.id} project={project} />
      ))}
    </div>
  );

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

            {/* Schedule Event Button */}
            <Dialog open={scheduleDialogOpen} onOpenChange={setScheduleDialogOpen}>
              <DialogTrigger asChild>
                <Button className="gradient-valoa text-primary-foreground">
                  <Calendar className="w-4 h-4 mr-2" />
                  Schedule Event
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-lg">
                <DialogHeader>
                  <DialogTitle>Schedule Event</DialogTitle>
                  <DialogDescription>
                    Schedule an install, site survey, or other event
                  </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleScheduleEvent} className="space-y-4">
                  <div className="space-y-2">
                    <Label>Customer / Project</Label>
                    <Select value={selectedCustomer} onValueChange={setSelectedCustomer}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select a customer..." />
                      </SelectTrigger>
                      <SelectContent>
                        {mockCustomers.map(c => (
                          <SelectItem key={c.id} value={c.id}>
                            {c.firstName} {c.lastName} - {c.address}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {selectedCustomerData && (
                    <div className="p-3 rounded-lg bg-muted text-sm">
                      <p className="font-medium">{selectedCustomerData.firstName} {selectedCustomerData.lastName}</p>
                      <p className="text-muted-foreground">{selectedCustomerData.address}</p>
                      <p className="text-muted-foreground">{selectedCustomerData.city}, {selectedCustomerData.state} {selectedCustomerData.zip}</p>
                      <p className="text-muted-foreground">{selectedCustomerData.phone}</p>
                    </div>
                  )}

                  <div className="space-y-2">
                    <Label>Contractor</Label>
                    <Select>
                      <SelectTrigger>
                        <SelectValue placeholder="Select contractor (optional)..." />
                      </SelectTrigger>
                      <SelectContent>
                        {mockSubcontractors.map(s => (
                          <SelectItem key={s.id} value={s.id}>
                            {s.companyName}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label>Event Type</Label>
                    <Select value={eventType} onValueChange={(v) => setEventType(v as EventType)}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select event type..." />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="install">Install</SelectItem>
                        <SelectItem value="site_survey">Site Survey</SelectItem>
                        <SelectItem value="service">Service</SelectItem>
                        <SelectItem value="correction">Correction</SelectItem>
                        <SelectItem value="inspection">Inspection</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Scheduled Start</Label>
                      <Input type="datetime-local" />
                    </div>
                    <div className="space-y-2">
                      <Label>Scheduled End</Label>
                      <Input type="datetime-local" />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label>Inspection Required?</Label>
                    <Select>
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
                    <Label>Additional Details</Label>
                    <Textarea placeholder="Any notes or special instructions..." />
                  </div>

                  <div className="flex justify-end gap-2">
                    <Button type="button" variant="outline" onClick={() => setScheduleDialogOpen(false)}>
                      Cancel
                    </Button>
                    <Button type="submit" className="gradient-valoa text-primary-foreground">
                      Schedule Event
                    </Button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="all" className="space-y-4">
          <TabsList className="w-full lg:w-auto">
            <TabsTrigger value="all" className="flex-1 lg:flex-none">
              All ({allProjects.length})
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
              <ProjectTable projects={allProjects} />
            ) : (
              <ProjectCards projects={allProjects} />
            )}
          </TabsContent>

          <TabsContent value="valoa">
            {viewMode === 'table' ? (
              <ProjectTable projects={valoaProjects} />
            ) : (
              <ProjectCards projects={valoaProjects} />
            )}
          </TabsContent>

          <TabsContent value="subcontract">
            {viewMode === 'table' ? (
              <ProjectTable projects={subcontractProjects} />
            ) : (
              <ProjectCards projects={subcontractProjects} />
            )}
          </TabsContent>

          <TabsContent value="service">
            {viewMode === 'table' ? (
              <ProjectTable projects={serviceProjects} />
            ) : (
              <ProjectCards projects={serviceProjects} />
            )}
          </TabsContent>
        </Tabs>
      </div>
    </MainLayout>
  );
}
