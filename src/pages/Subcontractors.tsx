import { useState } from "react";
import { MainLayout } from "@/components/layout/MainLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  Users, 
  Building2, 
  Plus, 
  Search, 
  Phone, 
  Mail, 
  MapPin,
  Calendar,
  Wrench,
  Edit,
  MoreHorizontal,
  Send
} from "lucide-react";
import { mockSubcontractors, mockProjects, mockProjectEvents, getCustomerById } from "@/data/mockData";
import { format } from "date-fns";
import { useToast } from "@/hooks/use-toast";

const OFFICES = ['KC', 'STL', 'Wichita'];
const ZAPIER_WEBHOOK_URL = 'https://hooks.zapier.com/hooks/catch/20977365/uqzqzkg/';

export default function Subcontractors() {
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState("");
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [inviteSubmitting, setInviteSubmitting] = useState(false);
  
  // Invite Sub form state
  const [inviteForm, setInviteForm] = useState({
    companyName: '',
    signeeName: '',
    signeeEmail: '',
    office: ''
  });

  const filteredSubcontractors = mockSubcontractors.filter(s =>
    s.companyName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    s.contactName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    s.serviceArea.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Get projects assigned to each subcontractor
  const getSubcontractorProjects = (subcontractorId: string) => {
    return mockProjects.filter(p => p.assignedSubcontractorId === subcontractorId);
  };

  // Get events assigned to each subcontractor
  const getSubcontractorEvents = (subcontractorId: string) => {
    return mockProjectEvents.filter(e => e.subcontractorId === subcontractorId);
  };

  const handleInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!inviteForm.companyName || !inviteForm.signeeName || !inviteForm.signeeEmail || !inviteForm.office) {
      toast({
        title: "Missing fields",
        description: "Please fill out all required fields",
        variant: "destructive"
      });
      return;
    }

    setInviteSubmitting(true);
    try {
      const response = await fetch(ZAPIER_WEBHOOK_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        mode: 'no-cors',
        body: JSON.stringify({
          company_name: inviteForm.companyName,
          signee_name: inviteForm.signeeName,
          signee_email: inviteForm.signeeEmail,
          office: inviteForm.office
        })
      });

      toast({
        title: "Invitation sent",
        description: `Invite sent to ${inviteForm.signeeName} at ${inviteForm.companyName}`
      });
      
      setInviteForm({ companyName: '', signeeName: '', signeeEmail: '', office: '' });
      setIsAddDialogOpen(false);
    } catch (error) {
      console.error('Error sending invite:', error);
      toast({
        title: "Error sending invitation",
        description: "Please try again later",
        variant: "destructive"
      });
    } finally {
      setInviteSubmitting(false);
    }
  };

  return (
    <MainLayout>
      <div className="p-4 md:p-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 rounded-lg bg-valoa-orange/20 flex items-center justify-center">
                <Building2 className="w-5 h-5 text-valoa-orange" />
              </div>
              <h1 className="text-2xl md:text-3xl font-bold text-foreground">Subcontractors</h1>
            </div>
            <p className="text-muted-foreground text-sm md:text-base">
              Manage subcontractor relationships and assignments
            </p>
          </div>
          <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
            <DialogTrigger asChild>
              <Button className="gradient-valoa text-primary-foreground font-semibold w-full md:w-auto">
                <Send className="w-4 h-4 mr-2" />
                Invite Sub
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>Invite Subcontractor</DialogTitle>
                <DialogDescription>
                  Send an invitation to a new subcontractor partner.
                </DialogDescription>
              </DialogHeader>
              <form className="space-y-4" onSubmit={handleInviteSubmit}>
                <div className="space-y-2">
                  <Label htmlFor="companyName">Company Name *</Label>
                  <Input 
                    id="companyName" 
                    placeholder="Enter company name"
                    value={inviteForm.companyName}
                    onChange={(e) => setInviteForm(prev => ({ ...prev, companyName: e.target.value }))}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="signeeName">Signee Name *</Label>
                  <Input 
                    id="signeeName" 
                    placeholder="Enter signee name"
                    value={inviteForm.signeeName}
                    onChange={(e) => setInviteForm(prev => ({ ...prev, signeeName: e.target.value }))}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="signeeEmail">Signee Email *</Label>
                  <Input 
                    id="signeeEmail" 
                    type="email" 
                    placeholder="email@company.com"
                    value={inviteForm.signeeEmail}
                    onChange={(e) => setInviteForm(prev => ({ ...prev, signeeEmail: e.target.value }))}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="office">Office *</Label>
                  <Select 
                    value={inviteForm.office} 
                    onValueChange={(value) => setInviteForm(prev => ({ ...prev, office: value }))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select office" />
                    </SelectTrigger>
                    <SelectContent>
                      {OFFICES.map(office => (
                        <SelectItem key={office} value={office}>{office}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex justify-end gap-3 pt-4">
                  <Button type="button" variant="outline" onClick={() => setIsAddDialogOpen(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" className="gradient-valoa text-primary-foreground" disabled={inviteSubmitting}>
                    <Send className="w-4 h-4 mr-2" />
                    {inviteSubmitting ? 'Sending...' : 'Send Invite'}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {/* Search */}
        <div className="relative mb-6">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search subcontractors..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10 max-w-md"
          />
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-primary/20 flex items-center justify-center">
                  <Building2 className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-foreground">{mockSubcontractors.length}</p>
                  <p className="text-xs text-muted-foreground">Total Contractors</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-valoa-gold/20 flex items-center justify-center">
                  <Users className="w-5 h-5 text-valoa-gold" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-foreground">{mockSubcontractors.filter(s => s.isActive).length}</p>
                  <p className="text-xs text-muted-foreground">Active</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-valoa-teal/20 flex items-center justify-center">
                  <Wrench className="w-5 h-5 text-valoa-teal" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-foreground">{mockProjects.filter(p => p.assignedSubcontractorId).length}</p>
                  <p className="text-xs text-muted-foreground">Assigned Projects</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-valoa-orange/20 flex items-center justify-center">
                  <Calendar className="w-5 h-5 text-valoa-orange" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-foreground">{mockProjectEvents.filter(e => e.subcontractorId).length}</p>
                  <p className="text-xs text-muted-foreground">Scheduled Events</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Subcontractors List */}
        <Tabs defaultValue="cards" className="space-y-4">
          <TabsList>
            <TabsTrigger value="cards">Card View</TabsTrigger>
            <TabsTrigger value="list">List View</TabsTrigger>
          </TabsList>

          <TabsContent value="list">
            <Card>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Company</TableHead>
                        <TableHead className="hidden md:table-cell">Contact</TableHead>
                        <TableHead className="hidden md:table-cell">Phone</TableHead>
                        <TableHead className="hidden lg:table-cell">Service Area</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="hidden md:table-cell">Projects</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredSubcontractors.map((sub) => {
                        const projectCount = getSubcontractorProjects(sub.id).length;
                        const eventCount = getSubcontractorEvents(sub.id).length;
                        
                        return (
                          <TableRow key={sub.id}>
                            <TableCell>
                              <div>
                                <p className="font-semibold text-foreground">{sub.companyName}</p>
                                <p className="text-xs text-muted-foreground md:hidden">{sub.contactName}</p>
                              </div>
                            </TableCell>
                            <TableCell className="hidden md:table-cell">{sub.contactName}</TableCell>
                            <TableCell className="hidden md:table-cell">
                              <a href={`tel:${sub.phone}`} className="text-primary hover:underline">
                                {sub.phone}
                              </a>
                            </TableCell>
                            <TableCell className="hidden lg:table-cell">{sub.serviceArea}</TableCell>
                            <TableCell>
                              <Badge variant={sub.isActive ? "default" : "secondary"} className={sub.isActive ? "bg-green-600/20 text-green-400 border-green-600/30" : ""}>
                                {sub.isActive ? "Active" : "Inactive"}
                              </Badge>
                            </TableCell>
                            <TableCell className="hidden md:table-cell">
                              <div className="flex items-center gap-2">
                                <span className="text-sm">{projectCount} projects</span>
                                <span className="text-muted-foreground">•</span>
                                <span className="text-sm">{eventCount} events</span>
                              </div>
                            </TableCell>
                            <TableCell className="text-right">
                              <Button variant="ghost" size="icon">
                                <MoreHorizontal className="w-4 h-4" />
                              </Button>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="cards">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredSubcontractors.map((sub) => {
                const projects = getSubcontractorProjects(sub.id);
                const events = getSubcontractorEvents(sub.id);
                
                return (
                  <Card key={sub.id} className="hover:border-primary/50 transition-colors">
                    <CardHeader className="pb-3">
                      <div className="flex items-start justify-between">
                        <div>
                          <CardTitle className="text-lg">{sub.companyName}</CardTitle>
                          <CardDescription>{sub.contactName}</CardDescription>
                        </div>
                        <Badge variant={sub.isActive ? "default" : "secondary"} className={sub.isActive ? "bg-green-600/20 text-green-400 border-green-600/30" : ""}>
                          {sub.isActive ? "Active" : "Inactive"}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="space-y-2 text-sm">
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <Phone className="w-4 h-4" />
                          <a href={`tel:${sub.phone}`} className="hover:text-primary">{sub.phone}</a>
                        </div>
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <Mail className="w-4 h-4" />
                          <a href={`mailto:${sub.email}`} className="hover:text-primary truncate">{sub.email}</a>
                        </div>
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <MapPin className="w-4 h-4" />
                          <span>{sub.serviceArea}</span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-3 border-t border-border">
                        <div className="flex items-center gap-4">
                          <div className="text-center">
                            <p className="text-lg font-bold text-primary">{projects.length}</p>
                            <p className="text-xs text-muted-foreground">Projects</p>
                          </div>
                          <div className="text-center">
                            <p className="text-lg font-bold text-valoa-gold">{events.length}</p>
                            <p className="text-xs text-muted-foreground">Events</p>
                          </div>
                        </div>
                        <Button variant="outline" size="sm">
                          <Edit className="w-4 h-4 mr-1" />
                          Edit
                        </Button>
                      </div>

                      {/* Upcoming Events */}
                      {events.length > 0 && (
                        <div className="pt-3 border-t border-border">
                          <p className="text-xs font-medium text-muted-foreground mb-2">Upcoming Events</p>
                          <div className="space-y-2">
                            {events.slice(0, 2).map((event) => {
                              const project = mockProjects.find(p => p.id === event.projectId);
                              const customer = project ? getCustomerById(project.customerId) : null;
                              return (
                                <div key={event.id} className="text-sm p-2 rounded-lg bg-secondary/50">
                                  <p className="font-medium capitalize">{event.eventType.replace('_', ' ')}</p>
                                  <p className="text-xs text-muted-foreground">
                                    {customer ? `${customer.firstName} ${customer.lastName}` : 'Unknown'} • {format(event.scheduledStart, 'MMM d')}
                                  </p>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </MainLayout>
  );
}