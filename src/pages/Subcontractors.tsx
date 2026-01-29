import { useState, useEffect } from "react";
import { MainLayout } from "@/components/layout/MainLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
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
  Send,
  CheckCircle2,
  XCircle,
  Clock,
  AlertTriangle,
  ThumbsUp,
  ThumbsDown,
  DollarSign,
  Save,
  X
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

const OFFICES = ['KC', 'STL', 'Wichita'];
const MARKETS = ['Kansas City', 'St. Louis', 'Wichita', 'Illinois', 'All Markets'];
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

// Partner interface (Third-Party Partners assign projects TO us)
interface Partner {
  id: string;
  company_name: string;
  contact_name: string | null;
  email: string | null;
  phone: string | null;
  market: string | null;
}

// Adder rates for subcontractors
interface AdderRates {
  ppw_ppp: string;
  batteries: string;
  electrical_upgrades: string;
  site_adders: string;
  other: string;
}

// Seed data
const SEED_SUBCONTRACTOR: Omit<Subcontractor, 'id'> & { adder_rates: AdderRates } = {
  company_name: 'Solar Star Power',
  contact_name: 'Liuba Hernandez',
  email: 'ssprojeccts@solarstarp.com',
  phone: '(786) 715-8688',
  service_area: 'Illinois / STL',
  is_active: true,
  adder_rates: {
    ppw_ppp: '',
    batteries: '',
    electrical_upgrades: '',
    site_adders: '',
    other: ''
  }
};

const SEED_PARTNER: Omit<Partner, 'id'> = {
  company_name: 'GOODPWR',
  contact_name: 'Trey Brantley',
  email: null,
  phone: '(706) 768-4490',
  market: 'KC and Illinois / STL'
};

export default function Subcontractors() {
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState("");
  const [marketFilter, setMarketFilter] = useState("All Markets");
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [inviteSubmitting, setInviteSubmitting] = useState(false);
  
  // Subcontractors stored locally (with adder rates)
  const [subcontractors, setSubcontractors] = useState<(Subcontractor & { adder_rates?: AdderRates })[]>([]);
  // Partners stored locally
  const [partners, setPartners] = useState<Partner[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Edit mode
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<any>({});
  
  // Invite Sub form state
  const [inviteForm, setInviteForm] = useState({
    companyName: '',
    signeeName: '',
    signeeEmail: '',
    office: ''
  });

  // Add Partner dialog
  const [isAddPartnerOpen, setIsAddPartnerOpen] = useState(false);
  const [partnerForm, setPartnerForm] = useState({
    company_name: '',
    contact_name: '',
    email: '',
    phone: '',
    market: ''
  });

  useEffect(() => {
    initializeData();
  }, []);

  const initializeData = async () => {
    setLoading(true);
    try {
      // Initialize with seed data (replacing existing data as requested)
      setSubcontractors([
        { 
          id: 'sub-1', 
          ...SEED_SUBCONTRACTOR 
        }
      ]);
      setPartners([
        { id: 'partner-1', ...SEED_PARTNER }
      ]);
    } catch (error) {
      console.error('Error initializing data:', error);
      toast({ title: "Error loading data", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const filteredSubcontractors = subcontractors.filter(s => {
    const matchesSearch = s.company_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (s.contact_name?.toLowerCase().includes(searchTerm.toLowerCase()) ?? false) ||
      (s.service_area?.toLowerCase().includes(searchTerm.toLowerCase()) ?? false);
    
    const matchesMarket = marketFilter === 'All Markets' || 
      s.service_area?.toLowerCase().includes(marketFilter.toLowerCase());
    
    return matchesSearch && matchesMarket;
  });

  const filteredPartners = partners.filter(p => {
    const matchesSearch = p.company_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (p.contact_name?.toLowerCase().includes(searchTerm.toLowerCase()) ?? false) ||
      (p.market?.toLowerCase().includes(searchTerm.toLowerCase()) ?? false);
    
    const matchesMarket = marketFilter === 'All Markets' || 
      p.market?.toLowerCase().includes(marketFilter.toLowerCase());
    
    return matchesSearch && matchesMarket;
  });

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
      await fetch(ZAPIER_WEBHOOK_URL, {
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

  const handleAddPartner = () => {
    if (!partnerForm.company_name) {
      toast({ title: "Company name is required", variant: "destructive" });
      return;
    }

    const newPartner: Partner = {
      id: `partner-${Date.now()}`,
      company_name: partnerForm.company_name,
      contact_name: partnerForm.contact_name || null,
      email: partnerForm.email || null,
      phone: partnerForm.phone || null,
      market: partnerForm.market || null
    };

    setPartners(prev => [...prev, newPartner]);
    setPartnerForm({ company_name: '', contact_name: '', email: '', phone: '', market: '' });
    setIsAddPartnerOpen(false);
    toast({ title: "Partner added successfully" });
  };

  const startEditing = (id: string, data: any, type: 'sub' | 'partner') => {
    setEditingId(id);
    setEditForm({ ...data, type });
  };

  const cancelEditing = () => {
    setEditingId(null);
    setEditForm({});
  };

  const saveEditing = () => {
    if (editForm.type === 'sub') {
      setSubcontractors(prev => prev.map(s => 
        s.id === editingId 
          ? { 
              ...s, 
              company_name: editForm.company_name,
              contact_name: editForm.contact_name,
              email: editForm.email,
              phone: editForm.phone,
              service_area: editForm.service_area,
              adder_rates: editForm.adder_rates
            }
          : s
      ));
    } else {
      setPartners(prev => prev.map(p => 
        p.id === editingId 
          ? { 
              ...p, 
              company_name: editForm.company_name,
              contact_name: editForm.contact_name,
              email: editForm.email,
              phone: editForm.phone,
              market: editForm.market
            }
          : p
      ));
    }
    setEditingId(null);
    setEditForm({});
    toast({ title: "Changes saved" });
  };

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
              <h1 className="text-2xl md:text-3xl font-bold text-foreground">Subcontractors & Partners</h1>
            </div>
            <p className="text-muted-foreground text-sm md:text-base">
              Manage subcontractors (we assign to them) and third-party partners (they assign to us)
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
              placeholder="Search..."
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

        {/* Tabs: Subcontractors vs Partners */}
        <Tabs defaultValue="subcontractors" className="space-y-4">
          <TabsList>
            <TabsTrigger value="subcontractors">Subcontractors</TabsTrigger>
            <TabsTrigger value="partners">Third-Party Partners</TabsTrigger>
          </TabsList>

          {/* Subcontractors Tab */}
          <TabsContent value="subcontractors">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredSubcontractors.map((sub) => (
                <Card key={sub.id} className="hover:border-valoa-teal/50 transition-colors">
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-valoa-orange/20 flex items-center justify-center">
                          <Building2 className="w-5 h-5 text-valoa-orange" />
                        </div>
                        <div>
                          {editingId === sub.id ? (
                            <Input 
                              value={editForm.company_name || ''}
                              onChange={(e) => setEditForm((prev: typeof editForm) => ({ ...prev, company_name: e.target.value }))}
                              className="h-8 mb-1"
                            />
                          ) : (
                            <CardTitle className="text-lg">{sub.company_name}</CardTitle>
                          )}
                          <Badge variant={sub.is_active ? "default" : "secondary"} className="text-xs">
                            {sub.is_active ? "Active" : "Inactive"}
                          </Badge>
                        </div>
                      </div>
                      {editingId === sub.id ? (
                        <div className="flex gap-1">
                          <Button variant="ghost" size="icon" onClick={saveEditing}>
                            <Save className="w-4 h-4 text-green-500" />
                          </Button>
                          <Button variant="ghost" size="icon" onClick={cancelEditing}>
                            <X className="w-4 h-4 text-red-500" />
                          </Button>
                        </div>
                      ) : (
                        <Button variant="ghost" size="icon" onClick={() => startEditing(sub.id, sub, 'sub')}>
                          <Edit className="w-4 h-4" />
                        </Button>
                      )}
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {editingId === sub.id ? (
                      <div className="space-y-3">
                        <div className="space-y-1">
                          <Label className="text-xs">Contact Name</Label>
                          <Input 
                            value={editForm.contact_name || ''}
                            onChange={(e) => setEditForm((prev: typeof editForm) => ({ ...prev, contact_name: e.target.value }))}
                            className="h-8"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Email</Label>
                          <Input 
                            value={editForm.email || ''}
                            onChange={(e) => setEditForm((prev: typeof editForm) => ({ ...prev, email: e.target.value }))}
                            className="h-8"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Phone</Label>
                          <Input 
                            value={editForm.phone || ''}
                            onChange={(e) => setEditForm((prev: typeof editForm) => ({ ...prev, phone: e.target.value }))}
                            className="h-8"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Market</Label>
                          <Input 
                            value={editForm.service_area || ''}
                            onChange={(e) => setEditForm((prev: typeof editForm) => ({ ...prev, service_area: e.target.value }))}
                            className="h-8"
                          />
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center gap-2 text-sm">
                          <Users className="w-4 h-4 text-muted-foreground" />
                          <span>{sub.contact_name || 'No contact'}</span>
                        </div>
                        {sub.email && (
                          <div className="flex items-center gap-2 text-sm">
                            <Mail className="w-4 h-4 text-muted-foreground" />
                            <a href={`mailto:${sub.email}`} className="text-primary hover:underline">{sub.email}</a>
                          </div>
                        )}
                        {sub.phone && (
                          <div className="flex items-center gap-2 text-sm">
                            <Phone className="w-4 h-4 text-muted-foreground" />
                            <a href={`tel:${sub.phone}`} className="text-primary hover:underline">{sub.phone}</a>
                          </div>
                        )}
                        <div className="flex items-center gap-2 text-sm">
                          <MapPin className="w-4 h-4 text-muted-foreground" />
                          <span>{sub.service_area || 'No market specified'}</span>
                        </div>

                        {/* Adder Rates Accordion */}
                        <Accordion type="single" collapsible className="w-full">
                          <AccordionItem value="adders" className="border-none">
                            <AccordionTrigger className="py-2 text-sm hover:no-underline">
                              <div className="flex items-center gap-2">
                                <DollarSign className="w-4 h-4" />
                                Adder Rates
                              </div>
                            </AccordionTrigger>
                            <AccordionContent>
                              <div className="space-y-2 text-sm pl-6">
                                <div className="flex justify-between">
                                  <span className="text-muted-foreground">PPW/PPP:</span>
                                  <span>{sub.adder_rates?.ppw_ppp || 'Not set'}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-muted-foreground">Batteries:</span>
                                  <span>{sub.adder_rates?.batteries || 'Not set'}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-muted-foreground">Electrical Upgrades:</span>
                                  <span>{sub.adder_rates?.electrical_upgrades || 'Not set'}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-muted-foreground">Site Adders:</span>
                                  <span>{sub.adder_rates?.site_adders || 'Not set'}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-muted-foreground">Other:</span>
                                  <span>{sub.adder_rates?.other || 'Not set'}</span>
                                </div>
                              </div>
                            </AccordionContent>
                          </AccordionItem>
                        </Accordion>
                      </>
                    )}
                  </CardContent>
                </Card>
              ))}
              {filteredSubcontractors.length === 0 && (
                <div className="col-span-full text-center text-muted-foreground py-8">
                  No subcontractors found
                </div>
              )}
            </div>
          </TabsContent>

          {/* Partners Tab */}
          <TabsContent value="partners">
            <div className="mb-4">
              <Dialog open={isAddPartnerOpen} onOpenChange={setIsAddPartnerOpen}>
                <DialogTrigger asChild>
                  <Button variant="outline">
                    <Plus className="w-4 h-4 mr-2" />
                    Add Partner
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-md">
                  <DialogHeader>
                    <DialogTitle>Add Third-Party Partner</DialogTitle>
                    <DialogDescription>
                      Partners assign projects to us.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label>Company Name *</Label>
                      <Input 
                        value={partnerForm.company_name}
                        onChange={(e) => setPartnerForm(prev => ({ ...prev, company_name: e.target.value }))}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Contact Name</Label>
                      <Input 
                        value={partnerForm.contact_name}
                        onChange={(e) => setPartnerForm(prev => ({ ...prev, contact_name: e.target.value }))}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Email</Label>
                      <Input 
                        type="email"
                        value={partnerForm.email}
                        onChange={(e) => setPartnerForm(prev => ({ ...prev, email: e.target.value }))}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Phone</Label>
                      <Input 
                        value={partnerForm.phone}
                        onChange={(e) => setPartnerForm(prev => ({ ...prev, phone: e.target.value }))}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Market</Label>
                      <Input 
                        value={partnerForm.market}
                        onChange={(e) => setPartnerForm(prev => ({ ...prev, market: e.target.value }))}
                      />
                    </div>
                    <div className="flex justify-end gap-3 pt-2">
                      <Button variant="outline" onClick={() => setIsAddPartnerOpen(false)}>Cancel</Button>
                      <Button onClick={handleAddPartner}>Add Partner</Button>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredPartners.map((partner) => (
                <Card key={partner.id} className="hover:border-valoa-mint/50 transition-colors">
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-valoa-mint/20 flex items-center justify-center">
                          <Users className="w-5 h-5 text-valoa-mint" />
                        </div>
                        <div>
                          {editingId === partner.id ? (
                            <Input 
                              value={editForm.company_name || ''}
                              onChange={(e) => setEditForm((prev: typeof editForm) => ({ ...prev, company_name: e.target.value }))}
                              className="h-8 mb-1"
                            />
                          ) : (
                            <CardTitle className="text-lg">{partner.company_name}</CardTitle>
                          )}
                          <Badge variant="outline" className="text-xs bg-valoa-mint/10 text-valoa-mint">
                            Partner
                          </Badge>
                        </div>
                      </div>
                      {editingId === partner.id ? (
                        <div className="flex gap-1">
                          <Button variant="ghost" size="icon" onClick={saveEditing}>
                            <Save className="w-4 h-4 text-green-500" />
                          </Button>
                          <Button variant="ghost" size="icon" onClick={cancelEditing}>
                            <X className="w-4 h-4 text-red-500" />
                          </Button>
                        </div>
                      ) : (
                        <Button variant="ghost" size="icon" onClick={() => startEditing(partner.id, partner, 'partner')}>
                          <Edit className="w-4 h-4" />
                        </Button>
                      )}
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {editingId === partner.id ? (
                      <div className="space-y-3">
                        <div className="space-y-1">
                          <Label className="text-xs">Contact Name</Label>
                          <Input 
                            value={editForm.contact_name || ''}
                            onChange={(e) => setEditForm((prev: typeof editForm) => ({ ...prev, contact_name: e.target.value }))}
                            className="h-8"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Email</Label>
                          <Input 
                            value={editForm.email || ''}
                            onChange={(e) => setEditForm((prev: typeof editForm) => ({ ...prev, email: e.target.value }))}
                            className="h-8"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Phone</Label>
                          <Input 
                            value={editForm.phone || ''}
                            onChange={(e) => setEditForm((prev: typeof editForm) => ({ ...prev, phone: e.target.value }))}
                            className="h-8"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Market</Label>
                          <Input 
                            value={editForm.market || ''}
                            onChange={(e) => setEditForm((prev: typeof editForm) => ({ ...prev, market: e.target.value }))}
                            className="h-8"
                          />
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center gap-2 text-sm">
                          <Users className="w-4 h-4 text-muted-foreground" />
                          <span>{partner.contact_name || 'No contact'}</span>
                        </div>
                        {partner.email && (
                          <div className="flex items-center gap-2 text-sm">
                            <Mail className="w-4 h-4 text-muted-foreground" />
                            <a href={`mailto:${partner.email}`} className="text-primary hover:underline">{partner.email}</a>
                          </div>
                        )}
                        {partner.phone && (
                          <div className="flex items-center gap-2 text-sm">
                            <Phone className="w-4 h-4 text-muted-foreground" />
                            <a href={`tel:${partner.phone}`} className="text-primary hover:underline">{partner.phone}</a>
                          </div>
                        )}
                        <div className="flex items-center gap-2 text-sm">
                          <MapPin className="w-4 h-4 text-muted-foreground" />
                          <span>{partner.market || 'No market specified'}</span>
                        </div>
                      </>
                    )}
                  </CardContent>
                </Card>
              ))}
              {filteredPartners.length === 0 && (
                <div className="col-span-full text-center text-muted-foreground py-8">
                  No partners found
                </div>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </MainLayout>
  );
}
