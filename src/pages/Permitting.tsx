import { useState } from "react";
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
  FileText
} from "lucide-react";
import { getProjectsWithCustomers, mockAHJRecords } from "@/data/mockData";
import { PermittingStatus } from "@/types";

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

export default function Permitting() {
  const [search, setSearch] = useState("");
  const [ahjSearch, setAhjSearch] = useState("");
  const [selectedAHJ, setSelectedAHJ] = useState<typeof mockAHJRecords[0] | null>(null);

  const projects = getProjectsWithCustomers();

  // Group projects by permitting status
  const projectsByStatus = PERMITTING_STATUS_SEQUENCE.reduce((acc, status) => {
    acc[status] = projects.filter(p => p.permittingStatus === status);
    return acc;
  }, {} as Record<PermittingStatus, typeof projects>);

  // Filter projects
  const filteredProjects = projects.filter(p => {
    if (!search) return true;
    const searchLower = search.toLowerCase();
    return (
      p.customer.firstName.toLowerCase().includes(searchLower) ||
      p.customer.lastName.toLowerCase().includes(searchLower) ||
      p.customer.city.toLowerCase().includes(searchLower) ||
      p.permittingStatus.toLowerCase().includes(searchLower)
    );
  });

  // Filter AHJ records
  const filteredAHJ = mockAHJRecords.filter(ahj => {
    if (!ahjSearch) return true;
    const searchLower = ahjSearch.toLowerCase();
    return (
      ahj.city.toLowerCase().includes(searchLower) ||
      ahj.county.toLowerCase().includes(searchLower)
    );
  });

  const getComplianceColor = (status: string) => {
    switch (status) {
      case 'compliant': return 'bg-green-500/20 text-green-500';
      case 'pending': return 'bg-valoa-gold/20 text-valoa-gold';
      case 'issue': return 'bg-destructive/20 text-destructive';
      default: return 'bg-muted text-muted-foreground';
    }
  };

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
            <div className="relative max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search projects..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>

            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Customer</TableHead>
                    <TableHead className="hidden md:table-cell">City</TableHead>
                    <TableHead>Permitting Status</TableHead>
                    <TableHead className="hidden lg:table-cell">Install Status</TableHead>
                    <TableHead className="text-right">Days</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredProjects.map((project) => (
                    <TableRow key={project.id}>
                      <TableCell>
                        <div className="font-medium">
                          {project.customer.firstName} {project.customer.lastName}
                        </div>
                        <div className="text-xs text-muted-foreground md:hidden">
                          {project.customer.city}
                        </div>
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        {project.customer.city}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{project.permittingStatus}</Badge>
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">
                        <span className="text-sm text-muted-foreground">{project.installStatus}</span>
                      </TableCell>
                      <TableCell className="text-right">
                        <Badge variant={project.daysInStatus > 14 ? "destructive" : "secondary"}>
                          {project.daysInStatus}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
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
                            <div key={p.id} className="text-xs p-2 rounded bg-muted/50">
                              <p className="font-medium truncate">
                                {p.customer.firstName} {p.customer.lastName}
                              </p>
                              <p className="text-muted-foreground">{p.customer.city}</p>
                            </div>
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
              <Badge variant="outline" className="self-start">
                {mockAHJRecords.length} AHJ Records
              </Badge>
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
                        <Badge className={getComplianceColor(ahj.complianceStatus)}>
                          {ahj.complianceStatus}
                        </Badge>
                      </div>
                    </CardContent>
                  </Card>
                ))}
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
                        <Badge className={getComplianceColor(selectedAHJ.complianceStatus)}>
                          {selectedAHJ.complianceStatus}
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
                            <p className="font-medium">{selectedAHJ.contactPhone}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="p-2 rounded-lg bg-muted">
                            <Mail className="w-4 h-4 text-muted-foreground" />
                          </div>
                          <div>
                            <p className="text-sm text-muted-foreground">Email</p>
                            <p className="font-medium">{selectedAHJ.contactEmail}</p>
                          </div>
                        </div>
                      </div>

                      {/* Stats */}
                      <div className="grid grid-cols-3 gap-4">
                        <div className="p-4 rounded-lg bg-muted/50 text-center">
                          <Clock className="w-5 h-5 mx-auto mb-2 text-valoa-teal" />
                          <p className="text-2xl font-bold">{selectedAHJ.averagePermitDays}</p>
                          <p className="text-xs text-muted-foreground">Avg Permit Days</p>
                        </div>
                        <div className="p-4 rounded-lg bg-muted/50 text-center">
                          <FileText className="w-5 h-5 mx-auto mb-2 text-valoa-gold" />
                          <p className="text-lg font-bold truncate">{selectedAHJ.contactName}</p>
                          <p className="text-xs text-muted-foreground">Contact</p>
                        </div>
                        <div className="p-4 rounded-lg bg-muted/50 text-center">
                          {selectedAHJ.complianceStatus === 'compliant' ? (
                            <CheckCircle2 className="w-5 h-5 mx-auto mb-2 text-green-500" />
                          ) : (
                            <AlertTriangle className="w-5 h-5 mx-auto mb-2 text-valoa-orange" />
                          )}
                          <p className="text-lg font-bold capitalize">{selectedAHJ.complianceStatus}</p>
                          <p className="text-xs text-muted-foreground">Status</p>
                        </div>
                      </div>

                      {/* Requirements */}
                      <div className="space-y-4">
                        <div>
                          <Label className="text-muted-foreground">Inspection Requirements</Label>
                          <p className="mt-1">{selectedAHJ.inspectionRequirements}</p>
                        </div>
                        <div>
                          <Label className="text-muted-foreground">Licensing Rules</Label>
                          <p className="mt-1">{selectedAHJ.licensingRules}</p>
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
    </MainLayout>
  );
}
