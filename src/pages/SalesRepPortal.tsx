import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { 
  Sun, 
  Users, 
  Calendar, 
  DollarSign, 
  TrendingUp,
  Plus,
  Search,
  ExternalLink,
  Phone,
  Mail,
  Clock,
  Target,
  Award
} from "lucide-react";
import { mockLeads, mockAppointments, mockCustomers, mockProjects } from "@/data/mockData";
import { format } from "date-fns";

// Simulating logged-in sales rep
const currentRepId = 'u2';
const repLeads = mockLeads.filter(l => l.assignedRepId === currentRepId);
const repAppointments = mockAppointments.filter(a => a.salesRepId === currentRepId);

// Mock commission data
const commissionData = {
  mtdEarned: 4250,
  ytdEarned: 52300,
  pendingDeals: 3,
  pendingValue: 8500,
};

export default function SalesRepPortal() {
  const [leadSearchTerm, setLeadSearchTerm] = useState("");

  const getCustomerForLead = (customerId: string) => {
    return mockCustomers.find(c => c.id === customerId);
  };

  const filteredLeads = repLeads.filter(lead => {
    const customer = getCustomerForLead(lead.customerId);
    if (!customer) return false;
    const searchLower = leadSearchTerm.toLowerCase();
    return (
      customer.firstName.toLowerCase().includes(searchLower) ||
      customer.lastName.toLowerCase().includes(searchLower) ||
      customer.email.toLowerCase().includes(searchLower)
    );
  });

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg gradient-valoa flex items-center justify-center">
              <Sun className="w-6 h-6 text-primary-foreground" />
            </div>
            <div>
              <h1 className="font-bold text-foreground text-lg">Valoa</h1>
              <p className="text-xs text-muted-foreground">Sales Portal</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <Button className="gradient-accent text-accent-foreground font-semibold">
              <Plus className="w-4 h-4 mr-2" />
              New Proposal
            </Button>
            <div className="text-right hidden sm:block">
              <p className="font-semibold text-foreground">John Smith</p>
              <p className="text-xs text-muted-foreground">Sales Representative</p>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-8">
        {/* Stats Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <Card className="border-valoa-gold/30">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">MTD Earned</p>
                  <p className="text-2xl font-bold text-valoa-gold">${commissionData.mtdEarned.toLocaleString()}</p>
                </div>
                <div className="w-12 h-12 rounded-lg bg-valoa-gold/20 flex items-center justify-center">
                  <DollarSign className="w-6 h-6 text-valoa-gold" />
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">YTD Earned</p>
                  <p className="text-2xl font-bold text-foreground">${commissionData.ytdEarned.toLocaleString()}</p>
                </div>
                <div className="w-12 h-12 rounded-lg bg-green-600/20 flex items-center justify-center">
                  <TrendingUp className="w-6 h-6 text-green-400" />
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Active Leads</p>
                  <p className="text-2xl font-bold text-foreground">{repLeads.filter(l => l.status !== 'won' && l.status !== 'lost').length}</p>
                </div>
                <div className="w-12 h-12 rounded-lg bg-primary/20 flex items-center justify-center">
                  <Users className="w-6 h-6 text-primary" />
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">This Week</p>
                  <p className="text-2xl font-bold text-foreground">{repAppointments.length} Appts</p>
                </div>
                <div className="w-12 h-12 rounded-lg bg-valoa-orange/20 flex items-center justify-center">
                  <Calendar className="w-6 h-6 text-valoa-orange" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <Tabs defaultValue="leads" className="space-y-6">
          <TabsList className="flex-wrap h-auto gap-1">
            <TabsTrigger value="leads" className="flex items-center gap-2">
              <Users className="w-4 h-4" />
              My Leads
            </TabsTrigger>
            <TabsTrigger value="appointments" className="flex items-center gap-2">
              <Calendar className="w-4 h-4" />
              Appointments
            </TabsTrigger>
            <TabsTrigger value="commissions" className="flex items-center gap-2">
              <DollarSign className="w-4 h-4" />
              Commissions
            </TabsTrigger>
            <TabsTrigger value="proposal" className="flex items-center gap-2">
              <ExternalLink className="w-4 h-4" />
              New Proposal
            </TabsTrigger>
          </TabsList>

          {/* Leads Tab */}
          <TabsContent value="leads" className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
              <div className="relative flex-1 max-w-md">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  placeholder="Search leads..."
                  value={leadSearchTerm}
                  onChange={(e) => setLeadSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>
              <Button className="gradient-valoa text-primary-foreground font-semibold">
                <Plus className="w-4 h-4 mr-2" />
                Add Lead
              </Button>
            </div>

            <Card>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Customer</TableHead>
                        <TableHead className="hidden md:table-cell">Source</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="hidden lg:table-cell">Created</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredLeads.map((lead) => {
                        const customer = getCustomerForLead(lead.customerId);
                        if (!customer) return null;
                        
                        return (
                          <TableRow key={lead.id}>
                            <TableCell>
                              <div>
                                <p className="font-semibold text-foreground">
                                  {customer.firstName} {customer.lastName}
                                </p>
                                <p className="text-xs text-muted-foreground">{customer.address}</p>
                              </div>
                            </TableCell>
                            <TableCell className="hidden md:table-cell">
                              <Badge variant="outline" className="capitalize">
                                {lead.source.replace('_', ' ')}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <Badge 
                                variant="outline" 
                                className={
                                  lead.status === 'won' ? 'bg-green-600/20 text-green-400 border-green-600/30' :
                                  lead.status === 'lost' ? 'bg-red-600/20 text-red-400 border-red-600/30' :
                                  lead.status === 'proposal_sent' ? 'bg-valoa-gold/20 text-valoa-gold border-valoa-gold/30' :
                                  ''
                                }
                              >
                                {lead.status.replace('_', ' ')}
                              </Badge>
                            </TableCell>
                            <TableCell className="hidden lg:table-cell text-muted-foreground">
                              {format(lead.createdAt, 'MMM d, yyyy')}
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="flex items-center justify-end gap-2">
                                <Button variant="ghost" size="icon" asChild>
                                  <a href={`tel:${customer.phone}`}>
                                    <Phone className="w-4 h-4" />
                                  </a>
                                </Button>
                                <Button variant="ghost" size="icon" asChild>
                                  <a href={`mailto:${customer.email}`}>
                                    <Mail className="w-4 h-4" />
                                  </a>
                                </Button>
                              </div>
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

          {/* Appointments Tab */}
          <TabsContent value="appointments" className="space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-semibold text-foreground">Upcoming Appointments</h3>
              <Button className="gradient-valoa text-primary-foreground">
                <Plus className="w-4 h-4 mr-2" />
                Schedule
              </Button>
            </div>
            
            <div className="grid gap-4">
              {repAppointments.map((apt) => {
                const customer = mockCustomers.find(c => c.id === apt.customerId);
                if (!customer) return null;
                
                return (
                  <Card key={apt.id}>
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4">
                          <div className="w-14 h-14 rounded-lg bg-primary/20 flex flex-col items-center justify-center">
                            <span className="text-xs text-muted-foreground">{format(apt.scheduledAt, 'MMM')}</span>
                            <span className="text-xl font-bold text-primary">{format(apt.scheduledAt, 'd')}</span>
                          </div>
                          <div>
                            <p className="font-semibold text-foreground">
                              {customer.firstName} {customer.lastName}
                            </p>
                            <p className="text-sm text-muted-foreground">{customer.address}</p>
                            <div className="flex items-center gap-2 mt-1">
                              <Badge variant="outline" className="text-xs capitalize">{apt.type.replace('_', ' ')}</Badge>
                              <span className="text-xs text-muted-foreground flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                {format(apt.scheduledAt, 'h:mm a')} ({apt.duration} min)
                              </span>
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button variant="outline" size="sm" asChild>
                            <a href={`tel:${customer.phone}`}>
                              <Phone className="w-4 h-4" />
                            </a>
                          </Button>
                          <Button variant="outline" size="sm">View</Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </TabsContent>

          {/* Commissions Tab */}
          <TabsContent value="commissions" className="space-y-6">
            <div className="grid md:grid-cols-2 gap-6">
              <Card className="border-valoa-gold/30">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Award className="w-5 h-5 text-valoa-gold" />
                    Earnings Summary
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex justify-between items-center p-4 rounded-lg bg-secondary/50">
                    <span className="text-muted-foreground">Month to Date</span>
                    <span className="text-2xl font-bold text-valoa-gold">${commissionData.mtdEarned.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between items-center p-4 rounded-lg bg-secondary/50">
                    <span className="text-muted-foreground">Year to Date</span>
                    <span className="text-2xl font-bold text-foreground">${commissionData.ytdEarned.toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between items-center p-4 rounded-lg bg-amber-600/10 border border-amber-600/30">
                    <div>
                      <span className="text-muted-foreground">Pending</span>
                      <p className="text-xs text-muted-foreground">{commissionData.pendingDeals} deals</p>
                    </div>
                    <span className="text-xl font-bold text-amber-400">${commissionData.pendingValue.toLocaleString()}</span>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Target className="w-5 h-5 text-primary" />
                    Monthly Goals
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <div className="flex justify-between text-sm mb-2">
                      <span className="text-muted-foreground">Revenue Target</span>
                      <span className="font-semibold">$15,000 / $25,000</span>
                    </div>
                    <div className="h-3 bg-muted rounded-full overflow-hidden">
                      <div className="h-full bg-gradient-to-r from-primary to-valoa-mint rounded-full" style={{ width: '60%' }} />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-sm mb-2">
                      <span className="text-muted-foreground">Deals Closed</span>
                      <span className="font-semibold">3 / 5</span>
                    </div>
                    <div className="h-3 bg-muted rounded-full overflow-hidden">
                      <div className="h-full bg-gradient-to-r from-valoa-gold to-valoa-orange rounded-full" style={{ width: '60%' }} />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-sm mb-2">
                      <span className="text-muted-foreground">Appointments Set</span>
                      <span className="font-semibold">12 / 15</span>
                    </div>
                    <div className="h-3 bg-muted rounded-full overflow-hidden">
                      <div className="h-full bg-gradient-to-r from-green-500 to-green-400 rounded-full" style={{ width: '80%' }} />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Recent Commissions */}
            <Card>
              <CardHeader>
                <CardTitle>Recent Commissions</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {[
                    { customer: 'Anderson Residence', amount: 1850, date: new Date('2025-01-15'), status: 'paid' },
                    { customer: 'Martinez Family', amount: 2400, date: new Date('2025-01-10'), status: 'paid' },
                    { customer: 'Thompson Solar', amount: 2100, date: new Date('2025-01-05'), status: 'pending' },
                  ].map((commission, i) => (
                    <div key={i} className="flex items-center justify-between p-4 rounded-lg border border-border">
                      <div>
                        <p className="font-semibold text-foreground">{commission.customer}</p>
                        <p className="text-sm text-muted-foreground">{format(commission.date, 'MMM d, yyyy')}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-valoa-gold">${commission.amount.toLocaleString()}</p>
                        <Badge variant="outline" className={commission.status === 'paid' ? 'bg-green-600/20 text-green-400 border-green-600/30' : 'bg-amber-600/20 text-amber-400 border-amber-600/30'}>
                          {commission.status}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* New Proposal Tab */}
          <TabsContent value="proposal" className="space-y-6">
            <Card className="border-valoa-gold/30">
              <CardHeader>
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-lg bg-valoa-gold/20 flex items-center justify-center">
                    <span className="text-2xl">☀️</span>
                  </div>
                  <div>
                    <CardTitle>Create New Proposal</CardTitle>
                    <CardDescription>Design and generate proposals in OpenSolar</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-6">
                <p className="text-muted-foreground">
                  All proposal creation, system design, and customer presentations are handled through OpenSolar. 
                  Click below to open OpenSolar and start a new proposal.
                </p>
                
                <div className="grid md:grid-cols-2 gap-4">
                  <Card className="bg-secondary/30">
                    <CardContent className="p-4">
                      <h4 className="font-semibold text-foreground mb-2">New Customer Proposal</h4>
                      <p className="text-sm text-muted-foreground mb-4">
                        Create a proposal for a new customer not yet in the system.
                      </p>
                      <Button className="w-full gradient-valoa text-primary-foreground" asChild>
                        <a href="#" target="_blank" rel="noopener noreferrer">
                          <ExternalLink className="w-4 h-4 mr-2" />
                          Open OpenSolar
                        </a>
                      </Button>
                    </CardContent>
                  </Card>
                  
                  <Card className="bg-secondary/30">
                    <CardContent className="p-4">
                      <h4 className="font-semibold text-foreground mb-2">Existing Lead Proposal</h4>
                      <p className="text-sm text-muted-foreground mb-4">
                        Generate a proposal for an existing lead in your pipeline.
                      </p>
                      <Button variant="outline" className="w-full" asChild>
                        <a href="#" target="_blank" rel="noopener noreferrer">
                          <Users className="w-4 h-4 mr-2" />
                          Select from Leads
                        </a>
                      </Button>
                    </CardContent>
                  </Card>
                </div>

                <div className="p-4 rounded-lg border border-border bg-muted/30">
                  <p className="text-sm text-muted-foreground">
                    <strong className="text-foreground">Note:</strong> Once a deal is closed in OpenSolar, 
                    it will automatically sync to this portal and appear in your pipeline. 
                    You can track all sold deals and commissions here.
                  </p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}