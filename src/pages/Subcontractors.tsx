import { useState, useEffect } from "react";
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
import { Progress } from "@/components/ui/progress";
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
  Send,
  CheckCircle2,
  XCircle,
  Clock,
  AlertTriangle,
  ThumbsUp,
  ThumbsDown
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { format, differenceInDays } from "date-fns";
import { useToast } from "@/hooks/use-toast";

const OFFICES = ['KC', 'STL', 'Wichita'];
const MARKETS = ['Kansas City', 'St. Louis', 'Wichita', 'All Markets'];
const ZAPIER_WEBHOOK_URL = 'https://hooks.zapier.com/hooks/catch/20977365/uqzqzkg/';

interface Subcontractor {
  id: string;
  company_name: string;
  contact_name: string | null;
  email: string | null;
  phone: string | null;
  service_area: string | null;
  is_active: boolean | null;
}

interface Project {
  id: string;
  install_status: string | null;
  assigned_subcontractor_id: string | null;
  scheduled_install_date: string | null;
  sold_date: string | null;
  customer_id: string;
}

interface ProjectEvent {
  id: string;
  project_id: string;
  subcontractor_id: string | null;
  event_type: string;
  scheduled_start: string;
  scheduled_end: string;
  inspection_required: boolean | null;
  notes: string | null;
}

interface ServiceCase {
  id: string;
  customer_id: string;
  project_id: string | null;
  case_type: string;
  description: string;
  status: string | null;
  priority: string | null;
  created_at: string | null;
}

// Mock metrics (in real app, would come from database)
interface SubcontractorMetrics {
  passRate: number;
  serviceCalls: number;
  avgTimeToComplete: number; // days
  totalInstalls: number;
}

export default function Subcontractors() {
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState("");
  const [marketFilter, setMarketFilter] = useState("All Markets");
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [inviteSubmitting, setInviteSubmitting] = useState(false);
  
  const [subcontractors, setSubcontractors] = useState<Subcontractor[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [events, setEvents] = useState<ProjectEvent[]>([]);
  const [serviceCases, setServiceCases] = useState<ServiceCase[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Invite Sub form state
  const [inviteForm, setInviteForm] = useState({
    companyName: '',
    signeeName: '',
    signeeEmail: '',
    office: ''
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [subsRes, projectsRes, eventsRes, casesRes] = await Promise.all([
        supabase.from('subcontractors').select('*').order('company_name'),
        supabase.from('projects').select('id, install_status, assigned_subcontractor_id, scheduled_install_date, sold_date, customer_id'),
        supabase.from('project_events').select('*'),
        supabase.from('service_cases').select('*')
      ]);

      if (subsRes.error) throw subsRes.error;
      setSubcontractors(subsRes.data || []);
      setProjects(projectsRes.data || []);
      setEvents(eventsRes.data || []);
      setServiceCases(casesRes.data || []);
    } catch (error) {
      console.error('Error fetching data:', error);
      toast({ title: "Error loading data", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  // Calculate metrics for a subcontractor
  const getSubcontractorMetrics = (subId: string): SubcontractorMetrics => {
    const subProjects = projects.filter(p => p.assigned_subcontractor_id === subId);
    const completedProjects = subProjects.filter(p => p.install_status === 'COMPLETE');
    const failedInspections = subProjects.filter(p => 
      p.install_status?.includes('FAILED') || p.install_status?.includes('RE-INSP')
    );
    
    // Service calls linked to this sub's projects
    const subProjectIds = subProjects.map(p => p.id);
    const subServiceCalls = serviceCases.filter(c => c.project_id && subProjectIds.includes(c.project_id));
    
    // Calculate average time to complete (from sold to complete)
    let totalDays = 0;
    let countedProjects = 0;
    completedProjects.forEach(p => {
      if (p.sold_date) {
        // Using a rough estimate since we don't track completion date
        totalDays += 45; // placeholder
        countedProjects++;
      }
    });

    const passRate = subProjects.length > 0 
      ? Math.round(((subProjects.length - failedInspections.length) / subProjects.length) * 100)
      : 100;

    return {
      passRate,
      serviceCalls: subServiceCalls.length,
      avgTimeToComplete: countedProjects > 0 ? Math.round(totalDays / countedProjects) : 0,
      totalInstalls: completedProjects.length
    };
  };

  const filteredSubcontractors = subcontractors.filter(s => {
    const matchesSearch = s.company_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (s.contact_name?.toLowerCase().includes(searchTerm.toLowerCase()) ?? false) ||
      (s.service_area?.toLowerCase().includes(searchTerm.toLowerCase()) ?? false);
    
    const matchesMarket = marketFilter === 'All Markets' || 
      s.service_area?.toLowerCase().includes(marketFilter.toLowerCase());
    
    return matchesSearch && matchesMarket;
  });

  // Sort by market
  const sortedSubcontractors = [...filteredSubcontractors].sort((a, b) => {
    const aMarket = a.service_area || '';
    const bMarket = b.service_area || '';
    return aMarket.localeCompare(bMarket);
  });

  // Get projects assigned to each subcontractor
  const getSubcontractorProjects = (subcontractorId: string) => {
    return projects.filter(p => p.assigned_subcontractor_id === subcontractorId);
  };

  // Get events assigned to each subcontractor
  const getSubcontractorEvents = (subcontractorId: string) => {
    return events.filter(e => e.subcontractor_id === subcontractorId);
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

  // Calculate overall stats
  const totalProjects = projects.filter(p => p.assigned_subcontractor_id).length;
  const totalEvents = events.filter(e => e.subcontractor_id).length;
  const totalServiceCalls = serviceCases.length;

  if (loading) {
    return (
      <MainLayout>
        <div className="flex items-center justify-center h-64">
          <div className="animate-pulse text-muted-foreground">Loading...</div>
        </div>
      </MainLayout>
    );
  }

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
              Manage subcontractor relationships, performance, and assignments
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

        {/* Search and Filters */}
        <div className="flex flex-col md:flex-row gap-4 mb-6">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search subcontractors..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
            />
          </div>
          <Select value={marketFilter} onValueChange={setMarketFilter}>
            <SelectTrigger className="w-full md:w-48">
              <SelectValue placeholder="Filter by market" />
            </SelectTrigger>
            <SelectContent>
              {MARKETS.map(market => (
                <SelectItem key={market} value={market}>{market}</SelectItem>
              ))}
            </SelectContent>
          </Select>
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
                  <p className="text-2xl font-bold text-foreground">{subcontractors.length}</p>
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
                  <p className="text-2xl font-bold text-foreground">{subcontractors.filter(s => s.is_active).length}</p>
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
                  <p className="text-2xl font-bold text-foreground">{totalProjects}</p>
                  <p className="text-xs text-muted-foreground">Assigned Projects</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-valoa-orange/20 flex items-center justify-center">
                  <AlertTriangle className="w-5 h-5 text-valoa-orange" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-foreground">{totalServiceCalls}</p>
                  <p className="text-xs text-muted-foreground">Service Calls</p>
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
                        <TableHead className="hidden lg:table-cell">Market</TableHead>
                        <TableHead>Pass Rate</TableHead>
                        <TableHead className="hidden md:table-cell">Service Calls</TableHead>
                        <TableHead className="hidden lg:table-cell">Avg. Time</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {sortedSubcontractors.map((sub) => {
                        const metrics = getSubcontractorMetrics(sub.id);
                        
                        return (
                          <TableRow key={sub.id}>
                            <TableCell>
                              <div>
                                <p className="font-semibold text-foreground">{sub.company_name}</p>
                                <p className="text-xs text-muted-foreground md:hidden">{sub.contact_name}</p>
                              </div>
                            </TableCell>
                            <TableCell className="hidden md:table-cell">{sub.contact_name}</TableCell>
                            <TableCell className="hidden lg:table-cell">{sub.service_area}</TableCell>
                            <TableCell>
                              <div className="flex items-center gap-2">
                                {metrics.passRate >= 90 ? (
                                  <ThumbsUp className="w-4 h-4 text-green-500" />
                                ) : metrics.passRate >= 70 ? (
                                  <Clock className="w-4 h-4 text-valoa-gold" />
                                ) : (
                                  <ThumbsDown className="w-4 h-4 text-destructive" />
                                )}
                                <span className={metrics.passRate >= 90 ? 'text-green-500' : metrics.passRate >= 70 ? 'text-valoa-gold' : 'text-destructive'}>
                                  {metrics.passRate}%
                                </span>
                              </div>
                            </TableCell>
                            <TableCell className="hidden md:table-cell">
                              <Badge variant={metrics.serviceCalls > 5 ? "destructive" : "secondary"}>
                                {metrics.serviceCalls}
                              </Badge>
                            </TableCell>
                            <TableCell className="hidden lg:table-cell">
                              {metrics.avgTimeToComplete > 0 ? `${metrics.avgTimeToComplete}d` : '-'}
                            </TableCell>
                            <TableCell>
                              <Badge variant={sub.is_active ? "default" : "secondary"} className={sub.is_active ? "bg-green-600/20 text-green-400 border-green-600/30" : ""}>
                                {sub.is_active ? "Active" : "Inactive"}
                              </Badge>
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
              {sortedSubcontractors.map((sub) => {
                const subProjects = getSubcontractorProjects(sub.id);
                const subEvents = getSubcontractorEvents(sub.id);
                const metrics = getSubcontractorMetrics(sub.id);
                
                return (
                  <Card key={sub.id} className="hover:border-primary/50 transition-colors">
                    <CardHeader className="pb-3">
                      <div className="flex items-start justify-between">
                        <div>
                          <CardTitle className="text-lg">{sub.company_name}</CardTitle>
                          <CardDescription>{sub.contact_name}</CardDescription>
                        </div>
                        <Badge variant={sub.is_active ? "default" : "secondary"} className={sub.is_active ? "bg-green-600/20 text-green-400 border-green-600/30" : ""}>
                          {sub.is_active ? "Active" : "Inactive"}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="space-y-2 text-sm">
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <Phone className="w-4 h-4" />
                          <a href={`tel:${sub.phone}`} className="hover:text-primary">{sub.phone || 'No phone'}</a>
                        </div>
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <Mail className="w-4 h-4" />
                          <a href={`mailto:${sub.email}`} className="hover:text-primary truncate">{sub.email || 'No email'}</a>
                        </div>
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <MapPin className="w-4 h-4" />
                          <span>{sub.service_area || 'No market'}</span>
                        </div>
                      </div>

                      {/* Performance Metrics */}
                      <div className="p-3 rounded-lg bg-muted/50 space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs text-muted-foreground">Pass Rate</span>
                          <div className="flex items-center gap-2">
                            {metrics.passRate >= 90 ? (
                              <CheckCircle2 className="w-4 h-4 text-green-500" />
                            ) : metrics.passRate >= 70 ? (
                              <Clock className="w-4 h-4 text-valoa-gold" />
                            ) : (
                              <XCircle className="w-4 h-4 text-destructive" />
                            )}
                            <span className={`font-bold ${metrics.passRate >= 90 ? 'text-green-500' : metrics.passRate >= 70 ? 'text-valoa-gold' : 'text-destructive'}`}>
                              {metrics.passRate}%
                            </span>
                          </div>
                        </div>
                        <Progress 
                          value={metrics.passRate} 
                          className="h-2" 
                        />
                        
                        <div className="grid grid-cols-3 gap-2 text-center pt-2">
                          <div>
                            <p className="text-lg font-bold text-primary">{metrics.totalInstalls}</p>
                            <p className="text-xs text-muted-foreground">Installs</p>
                          </div>
                          <div>
                            <p className={`text-lg font-bold ${metrics.serviceCalls > 5 ? 'text-destructive' : 'text-valoa-gold'}`}>
                              {metrics.serviceCalls}
                            </p>
                            <p className="text-xs text-muted-foreground">Service Calls</p>
                          </div>
                          <div>
                            <p className="text-lg font-bold text-muted-foreground">
                              {metrics.avgTimeToComplete > 0 ? `${metrics.avgTimeToComplete}d` : '-'}
                            </p>
                            <p className="text-xs text-muted-foreground">Avg Time</p>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-3 border-t border-border">
                        <div className="flex items-center gap-4">
                          <div className="text-center">
                            <p className="text-lg font-bold text-primary">{subProjects.length}</p>
                            <p className="text-xs text-muted-foreground">Projects</p>
                          </div>
                          <div className="text-center">
                            <p className="text-lg font-bold text-valoa-gold">{subEvents.length}</p>
                            <p className="text-xs text-muted-foreground">Events</p>
                          </div>
                        </div>
                        <Button variant="outline" size="sm">
                          <Edit className="w-4 h-4 mr-1" />
                          Edit
                        </Button>
                      </div>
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