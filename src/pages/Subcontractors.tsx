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
  Edit,
  Save,
  X,
  Battery,
  Zap,
  Wrench,
  Truck,
  Package,
  DollarSign,
  Copy,
  RefreshCw,
  Link,
  Trash2,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import type { Json } from "@/integrations/supabase/types";
import { AdderRatesForm, DEFAULT_RATES, EMPTY_RATES_FORM, ratesToJson, jsonToRatesForm, type AdderRatesFormData } from "@/components/subcontractors/AdderRatesForm";
import { DeleteConfirmDialog } from "@/components/shared/DeleteConfirmDialog";
import { AdminOnboardingTab } from "@/components/admin/AdminOnboardingTab";

const MARKETS = ['Kansas City', 'St. Louis', 'Wichita', 'Illinois', 'All Markets'];

interface Subcontractor {
  id: string;
  company_name: string;
  contact_name: string | null;
  email: string | null;
  phone: string | null;
  service_area: string | null;
  is_active: boolean | null;
  subcontractor_type: string | null;
  adder_rates: Json | null;
  slug: string;
  public_token: string;
}

interface AdderRates {
  main_rates?: {
    ppw?: number;
    ppp?: number;
    pricing_mode?: string;
  };
  batteries?: Record<string, number | null>;
  electrical_upgrades?: Record<string, number>;
  site_adders?: Record<string, number>;
  travel?: Record<string, number>;
  other?: Record<string, number>;
}

export default function Subcontractors() {
  const { toast } = useToast();
  const { isAdmin, hasRole } = useAuth();
  const canManage = isAdmin() || hasRole('field_ops');
  const canViewOnboarding = isAdmin();

  const [searchTerm, setSearchTerm] = useState("");
  const [marketFilter, setMarketFilter] = useState("All Markets");
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [inviteSubmitting, setInviteSubmitting] = useState(false);
  
  const [subcontractors, setSubcontractors] = useState<Subcontractor[]>([]);
  const [partners, setPartners] = useState<Subcontractor[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<any>({});
  
  // Rate editing
  const [editingRatesId, setEditingRatesId] = useState<string | null>(null);
  const [editRatesForm, setEditRatesForm] = useState<AdderRatesFormData>(JSON.parse(JSON.stringify(EMPTY_RATES_FORM)));
  const [savingRates, setSavingRates] = useState(false);

  // Delete
  const [deleteTarget, setDeleteTarget] = useState<Subcontractor | null>(null);
  
  const [inviteForm, setInviteForm] = useState({
    companyName: '',
    signeeName: '',
    signeeEmail: '',
    office: ''
  });
  const [inviteRates, setInviteRates] = useState<AdderRatesFormData>(JSON.parse(JSON.stringify(DEFAULT_RATES)));

  const [isAddPartnerOpen, setIsAddPartnerOpen] = useState(false);
  const [partnerForm, setPartnerForm] = useState({
    company_name: '',
    contact_name: '',
    email: '',
    phone: '',
    market: ''
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('subcontractors')
        .select('*')
        .order('company_name');

      if (error) throw error;

      const subs = (data || []).filter(s => s.subcontractor_type === 'subcontractor' || !s.subcontractor_type);
      const parts = (data || []).filter(s => s.subcontractor_type === 'partner');

      setSubcontractors(subs);
      setPartners(parts);
    } catch (error) {
      console.error('Error fetching data:', error);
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
      (p.service_area?.toLowerCase().includes(searchTerm.toLowerCase()) ?? false);
    const matchesMarket = marketFilter === 'All Markets' || 
      p.service_area?.toLowerCase().includes(marketFilter.toLowerCase());
    return matchesSearch && matchesMarket;
  });

  const handleAddSubcontractor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteForm.companyName) {
      toast({ title: "Missing fields", description: "Company name is required", variant: "destructive" });
      return;
    }

    setInviteSubmitting(true);
    try {
      const ratesJson = ratesToJson(inviteRates);
      const { data, error } = await supabase
        .from('subcontractors')
        .insert({
          company_name: inviteForm.companyName,
          slug: inviteForm.companyName.toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, '-'),
          contact_name: inviteForm.signeeName || null,
          email: inviteForm.signeeEmail || null,
          service_area: inviteForm.office || null,
          subcontractor_type: 'subcontractor',
          is_active: true,
          adder_rates: Object.keys(ratesJson).length > 0 ? ratesJson : {}
        })
        .select()
        .single();

      if (error) throw error;

      setSubcontractors(prev => [...prev, data]);
      toast({ title: "Subcontractor added", description: `${inviteForm.companyName} has been created successfully` });
      
      setInviteForm({ companyName: '', signeeName: '', signeeEmail: '', office: '' });
      setInviteRates(JSON.parse(JSON.stringify(DEFAULT_RATES)));
      setIsAddDialogOpen(false);
    } catch (error) {
      console.error('Error adding subcontractor:', error);
      toast({ title: "Error adding subcontractor", variant: "destructive" });
    } finally {
      setInviteSubmitting(false);
    }
  };

  const handleAddPartner = async () => {
    if (!partnerForm.company_name) {
      toast({ title: "Company name is required", variant: "destructive" });
      return;
    }

    try {
      const { data, error } = await supabase
        .from('subcontractors')
        .insert({
          company_name: partnerForm.company_name,
          slug: partnerForm.company_name.toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, '-'),
          contact_name: partnerForm.contact_name || null,
          email: partnerForm.email || null,
          phone: partnerForm.phone || null,
          service_area: partnerForm.market || null,
          subcontractor_type: 'partner',
          is_active: true
        })
        .select()
        .single();

      if (error) throw error;

      setPartners(prev => [...prev, data]);
      setPartnerForm({ company_name: '', contact_name: '', email: '', phone: '', market: '' });
      setIsAddPartnerOpen(false);
      toast({ title: "Partner added successfully" });
    } catch (error) {
      console.error('Error adding partner:', error);
      toast({ title: "Error adding partner", variant: "destructive" });
    }
  };

  const startEditing = (id: string, data: any, type: 'sub' | 'partner') => {
    setEditingId(id);
    setEditForm({ ...data, type });
  };

  const cancelEditing = () => {
    setEditingId(null);
    setEditForm({});
  };

  const saveEditing = async () => {
    try {
      const { error } = await supabase
        .from('subcontractors')
        .update({
          company_name: editForm.company_name,
          contact_name: editForm.contact_name,
          email: editForm.email,
          phone: editForm.phone,
          service_area: editForm.service_area
        })
        .eq('id', editingId);

      if (error) throw error;

      if (editForm.type === 'sub') {
        setSubcontractors(prev => prev.map(s => s.id === editingId ? { ...s, ...editForm } : s));
      } else {
        setPartners(prev => prev.map(p => p.id === editingId ? { ...p, ...editForm } : p));
      }
      
      setEditingId(null);
      setEditForm({});
      toast({ title: "Changes saved" });
    } catch (error) {
      console.error('Error saving:', error);
      toast({ title: "Error saving changes", variant: "destructive" });
    }
  };

  const startEditingRates = (sub: Subcontractor) => {
    setEditingRatesId(sub.id);
    setEditRatesForm(jsonToRatesForm(sub.adder_rates));
  };

  const saveRates = async () => {
    if (!editingRatesId) return;
    setSavingRates(true);
    try {
      const ratesJson = ratesToJson(editRatesForm);
      const { error } = await supabase
        .from('subcontractors')
        .update({ adder_rates: ratesJson })
        .eq('id', editingRatesId);

      if (error) throw error;

      setSubcontractors(prev => prev.map(s => s.id === editingRatesId ? { ...s, adder_rates: ratesJson as Json } : s));
      setEditingRatesId(null);
      toast({ title: "Rates saved" });
    } catch (error) {
      console.error('Error saving rates:', error);
      toast({ title: "Error saving rates", variant: "destructive" });
    } finally {
      setSavingRates(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      const { error } = await supabase
        .from('subcontractors')
        .delete()
        .eq('id', deleteTarget.id);

      if (error) throw error;

      if (deleteTarget.subcontractor_type === 'partner') {
        setPartners(prev => prev.filter(p => p.id !== deleteTarget.id));
      } else {
        setSubcontractors(prev => prev.filter(s => s.id !== deleteTarget.id));
      }
      setDeleteTarget(null);
      toast({ title: "Deleted successfully" });
    } catch (error) {
      console.error('Error deleting:', error);
      toast({ title: "Error deleting", variant: "destructive" });
    }
  };

  const formatRateLabel = (key: string): string => {
    return key
      .replace(/_/g, ' ')
      .replace(/ppw/gi, '($/W)')
      .replace(/pp$/gi, '(per panel)')
      .replace(/per ft/gi, '($/ft)')
      .replace(/(\d+)a\b/gi, '$1A')
      .split(' ')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  };

  const renderAdderRates = (rates: Json | null) => {
    if (!rates || typeof rates !== 'object') return null;
    const adderRates = rates as AdderRates;
    
    return (
      <div className="space-y-4">
        {adderRates.main_rates && (
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm font-medium text-valoa-orange">
              <DollarSign className="w-4 h-4" />
              Main Rates
              {adderRates.main_rates.pricing_mode && (
                <Badge variant="outline" className="text-xs ml-auto">
                  Mode: {adderRates.main_rates.pricing_mode === 'ppp' ? 'Price Per Panel' : 'Price Per Watt'}
                </Badge>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2 pl-6 text-sm">
              {adderRates.main_rates.ppw !== undefined && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">PPW:</span>
                  <span className="font-medium">${adderRates.main_rates.ppw}</span>
                </div>
              )}
              {adderRates.main_rates.ppp !== undefined && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">PPP:</span>
                  <span className="font-medium">${adderRates.main_rates.ppp}</span>
                </div>
              )}
            </div>
          </div>
        )}

        {(['batteries', 'electrical_upgrades', 'site_adders', 'travel', 'other'] as const).map(cat => {
          const categoryRates = adderRates[cat];
          if (!categoryRates || Object.keys(categoryRates).length === 0) return null;
          const icons: Record<string, any> = {
            batteries: Battery,
            electrical_upgrades: Zap,
            site_adders: Wrench,
            travel: Truck,
            other: Package,
          };
          const colors: Record<string, string> = {
            batteries: 'text-valoa-teal',
            electrical_upgrades: 'text-valoa-gold',
            site_adders: 'text-valoa-mint',
            travel: 'text-blue-400',
            other: 'text-purple-400',
          };
          const Icon = icons[cat];
          return (
            <div key={cat} className="space-y-2">
              <div className={`flex items-center gap-2 text-sm font-medium ${colors[cat]}`}>
                <Icon className="w-4 h-4" />
                {cat.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
              </div>
              <div className="space-y-1 pl-6 text-sm">
                {Object.entries(categoryRates).map(([key, value]) => (
                  <div key={key} className="flex justify-between">
                    <span className="text-muted-foreground">{formatRateLabel(key)}:</span>
                    <span className="font-medium">{value !== null ? `$${value}` : 'N/A'}</span>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    );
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
          {canManage && (
            <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
              <DialogTrigger asChild>
                <Button className="gradient-valoa text-primary-foreground font-semibold w-full md:w-auto">
                  <Plus className="w-4 h-4 mr-2" />
                  Add Subcontractor
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>Add Subcontractor</DialogTitle>
                  <DialogDescription>
                    Create a new subcontractor company. Default rates from template are pre-filled.
                  </DialogDescription>
                </DialogHeader>
                <form className="space-y-4" onSubmit={handleAddSubcontractor}>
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
                    <Label htmlFor="signeeName">Contact Name</Label>
                    <Input 
                      id="signeeName" 
                      placeholder="Enter contact name"
                      value={inviteForm.signeeName}
                      onChange={(e) => setInviteForm(prev => ({ ...prev, signeeName: e.target.value }))}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="signeeEmail">Contact Email</Label>
                    <Input 
                      id="signeeEmail" 
                      type="email" 
                      placeholder="email@company.com"
                      value={inviteForm.signeeEmail}
                      onChange={(e) => setInviteForm(prev => ({ ...prev, signeeEmail: e.target.value }))}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="office">Market</Label>
                    <Select 
                      value={inviteForm.office} 
                      onValueChange={(value) => setInviteForm(prev => ({ ...prev, office: value }))}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select market" />
                      </SelectTrigger>
                      <SelectContent>
                        {MARKETS.filter(m => m !== 'All Markets').map(market => (
                          <SelectItem key={market} value={market}>{market}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="border-t pt-4 mt-2">
                    <Label className="text-sm font-semibold mb-2 block">Adder Rates (pre-filled with template)</Label>
                    <AdderRatesForm data={inviteRates} onChange={setInviteRates} />
                  </div>
                  <div className="flex justify-end gap-3 pt-4">
                    <Button type="button" variant="outline" onClick={() => setIsAddDialogOpen(false)}>
                      Cancel
                    </Button>
                    <Button type="submit" className="gradient-valoa text-primary-foreground" disabled={inviteSubmitting}>
                      <Plus className="w-4 h-4 mr-2" />
                      {inviteSubmitting ? 'Creating...' : 'Create Company'}
                    </Button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>
          )}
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

        {/* Tabs */}
        <Tabs defaultValue="subcontractors" className="space-y-4">
          <TabsList>
            <TabsTrigger value="subcontractors">Subcontractors</TabsTrigger>
            <TabsTrigger value="partners">Third-Party Partners</TabsTrigger>
            {canViewOnboarding && <TabsTrigger value="onboarding">Onboarding</TabsTrigger>}
          </TabsList>

          {/* Subcontractors Tab */}
          <TabsContent value="subcontractors">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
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
                      <div className="flex gap-1">
                        {editingId === sub.id ? (
                          <>
                            <Button variant="ghost" size="icon" onClick={saveEditing}>
                              <Save className="w-4 h-4 text-green-500" />
                            </Button>
                            <Button variant="ghost" size="icon" onClick={cancelEditing}>
                              <X className="w-4 h-4 text-red-500" />
                            </Button>
                          </>
                        ) : (
                          <>
                            {canManage && (
                              <>
                                <Button variant="ghost" size="icon" onClick={() => startEditing(sub.id, sub, 'sub')}>
                                  <Edit className="w-4 h-4" />
                                </Button>
                                <Button variant="ghost" size="icon" onClick={() => setDeleteTarget(sub)}>
                                  <Trash2 className="w-4 h-4 text-destructive" />
                                </Button>
                              </>
                            )}
                          </>
                        )}
                      </div>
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
                              {editingRatesId === sub.id ? (
                                <div className="space-y-3">
                                  <AdderRatesForm data={editRatesForm} onChange={setEditRatesForm} />
                                  <div className="flex gap-2 pt-2">
                                    <Button size="sm" onClick={saveRates} disabled={savingRates}>
                                      <Save className="w-3 h-3 mr-1" />
                                      {savingRates ? 'Saving...' : 'Save Rates'}
                                    </Button>
                                    <Button size="sm" variant="outline" onClick={() => setEditingRatesId(null)}>
                                      Cancel
                                    </Button>
                                  </div>
                                </div>
                              ) : (
                                <>
                                  {sub.adder_rates && Object.keys(sub.adder_rates).length > 0 ? (
                                    renderAdderRates(sub.adder_rates)
                                  ) : (
                                    <p className="text-sm text-muted-foreground pl-6">No rates configured</p>
                                  )}
                                  {canManage && (
                                    <Button 
                                      size="sm" 
                                      variant="outline" 
                                      className="mt-3"
                                      onClick={() => startEditingRates(sub)}
                                    >
                                      <Edit className="w-3 h-3 mr-1" />
                                      Edit Rates
                                    </Button>
                                  )}
                                </>
                              )}
                            </AccordionContent>
                          </AccordionItem>
                        </Accordion>

                        {/* Public Checkout Link */}
                        {sub.subcontractor_type === 'subcontractor' && (
                          <div className="mt-3 pt-3 border-t border-border">
                            <div className="flex items-center gap-2 mb-2">
                              <Link className="w-4 h-4 text-muted-foreground" />
                              <Label className="text-xs font-medium">Public Job Site Checkout Link</Label>
                            </div>
                            <div className="flex items-center gap-1">
                              <Input
                                readOnly
                                value={`${window.location.origin}/public/job-site-checkout/${sub.slug}?token=${sub.public_token}`}
                                className="h-7 text-xs bg-muted/50 font-mono"
                              />
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 shrink-0"
                                onClick={() => {
                                  navigator.clipboard.writeText(`${window.location.origin}/public/job-site-checkout/${sub.slug}?token=${sub.public_token}`);
                                  toast({ title: "Link copied!" });
                                }}
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 shrink-0"
                                onClick={async () => {
                                  const newToken = [...Array(48)].map(() => Math.floor(Math.random() * 16).toString(16)).join('');
                                  const { error } = await supabase
                                    .from('subcontractors')
                                    .update({ public_token: newToken })
                                    .eq('id', sub.id);
                                  if (error) {
                                    toast({ title: "Error regenerating link", variant: "destructive" });
                                  } else {
                                    setSubcontractors(prev => prev.map(s => s.id === sub.id ? { ...s, public_token: newToken } : s));
                                    toast({ title: "Link regenerated. Old link is now invalid." });
                                  }
                                }}
                                title="Regenerate link (invalidates old link)"
                              >
                                <RefreshCw className="w-3.5 h-3.5" />
                              </Button>
                            </div>
                          </div>
                        )}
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
            {canManage && (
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
                      <DialogDescription>Partners assign projects to us.</DialogDescription>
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
            )}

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
                      <div className="flex gap-1">
                        {editingId === partner.id ? (
                          <>
                            <Button variant="ghost" size="icon" onClick={saveEditing}>
                              <Save className="w-4 h-4 text-green-500" />
                            </Button>
                            <Button variant="ghost" size="icon" onClick={cancelEditing}>
                              <X className="w-4 h-4 text-red-500" />
                            </Button>
                          </>
                        ) : canManage ? (
                          <>
                            <Button variant="ghost" size="icon" onClick={() => startEditing(partner.id, partner, 'partner')}>
                              <Edit className="w-4 h-4" />
                            </Button>
                            <Button variant="ghost" size="icon" onClick={() => setDeleteTarget(partner)}>
                              <Trash2 className="w-4 h-4 text-destructive" />
                            </Button>
                          </>
                        ) : null}
                      </div>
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
                          <span>{partner.service_area || 'No market specified'}</span>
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

          {canViewOnboarding && (
            <TabsContent value="onboarding">
              <AdminOnboardingTab />
            </TabsContent>
          )}
        </Tabs>
      </div>

      {/* Delete Confirmation */}
      <DeleteConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        onConfirm={handleDelete}
        title={`Delete ${deleteTarget?.company_name}?`}
        description="This will permanently remove this contractor and all associated data. This action cannot be undone."
      />
    </MainLayout>
  );
}
