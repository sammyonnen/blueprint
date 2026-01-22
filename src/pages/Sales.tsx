import { useState, useEffect } from "react";
import { MainLayout } from "@/components/layout/MainLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { 
  User, 
  Calculator, 
  Send, 
  Sun,
  UserPlus,
  Mail,
  Search,
  Phone,
  MapPin,
  Eye,
  ExternalLink
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { useNavigate } from "react-router-dom";
import { z } from "zod";

// Lead entry validation schema
const leadSchema = z.object({
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  address: z.string().min(1, "Address is required"),
  email: z.string().email("Invalid email").optional().or(z.literal("")),
  phone: z.string().optional().or(z.literal("")),
  leadSourceId: z.string().min(1, "Lead source is required"),
  assignedRepId: z.string().min(1, "Assigned rep is required"),
  office: z.string().min(1, "Office is required")
}).refine(
  (data) => data.email || data.phone,
  { message: "Either email or phone is required", path: ["email"] }
);

interface Customer {
  id: string;
  first_name: string;
  last_name: string;
  email: string | null;
  phone: string | null;
  address: string;
  city: string | null;
  state: string | null;
}

interface LeadSource {
  id: string;
  name: string;
}

interface Profile {
  id: string;
  first_name: string | null;
  last_name: string | null;
  email: string;
}

interface EmailTemplate {
  id: string;
  name: string;
  subject: string;
  body: string;
}

export default function Sales() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();

  // Customer Lookup
  const [customerSearch, setCustomerSearch] = useState("");
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);

  // Lead Entry
  const [isLeadOpen, setIsLeadOpen] = useState(false);
  const [leadSources, setLeadSources] = useState<LeadSource[]>([]);
  const [reps, setReps] = useState<Profile[]>([]);
  const [leadForm, setLeadForm] = useState({
    firstName: "",
    lastName: "",
    address: "",
    email: "",
    phone: "",
    leadSourceId: "",
    assignedRepId: "",
    office: ""
  });
  const [leadErrors, setLeadErrors] = useState<Record<string, string>>({});
  const [leadSubmitting, setLeadSubmitting] = useState(false);

  // Email Templates
  const [isEmailOpen, setIsEmailOpen] = useState(false);
  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [selectedTemplate, setSelectedTemplate] = useState<EmailTemplate | null>(null);
  const [customerEmail, setCustomerEmail] = useState("");

  useEffect(() => {
    fetchInitialData();
  }, []);

  const fetchInitialData = async () => {
    // Fetch lead sources
    const { data: sourcesData } = await supabase
      .from('lead_sources')
      .select('*')
      .eq('is_active', true);
    setLeadSources(sourcesData || []);

    // Fetch reps (profiles)
    const { data: repsData } = await supabase
      .from('profiles')
      .select('id, first_name, last_name, email')
      .eq('is_active', true);
    setReps(repsData || []);

    // Fetch email templates
    const { data: templatesData } = await supabase
      .from('email_templates')
      .select('*')
      .eq('is_active', true);
    setTemplates(templatesData || []);
  };

  const handleCustomerSearch = async () => {
    if (!customerSearch.trim()) return;
    
    setSearchLoading(true);
    try {
      const { data, error } = await supabase
        .from('customers')
        .select('*')
        .or(`first_name.ilike.%${customerSearch}%,last_name.ilike.%${customerSearch}%,email.ilike.%${customerSearch}%,phone.ilike.%${customerSearch}%,address.ilike.%${customerSearch}%`)
        .limit(20);

      if (error) throw error;
      setCustomers(data || []);
    } catch (error) {
      console.error('Search error:', error);
      toast({
        title: "Search failed",
        variant: "destructive"
      });
    } finally {
      setSearchLoading(false);
    }
  };

  const handleLeadSubmit = async () => {
    setLeadErrors({});

    const result = leadSchema.safeParse(leadForm);
    if (!result.success) {
      const errors: Record<string, string> = {};
      result.error.errors.forEach(err => {
        if (err.path[0]) errors[err.path[0].toString()] = err.message;
      });
      setLeadErrors(errors);
      return;
    }

    setLeadSubmitting(true);
    try {
      const { error } = await supabase
        .from('customers')
        .insert({
          first_name: leadForm.firstName,
          last_name: leadForm.lastName,
          address: leadForm.address,
          email: leadForm.email || null,
          phone: leadForm.phone || null,
          lead_source_id: leadForm.leadSourceId,
          assigned_rep_id: leadForm.assignedRepId,
          office: leadForm.office
        });

      if (error) throw error;

      toast({
        title: "Lead created",
        description: `${leadForm.firstName} ${leadForm.lastName} has been added`
      });

      setLeadForm({
        firstName: "",
        lastName: "",
        address: "",
        email: "",
        phone: "",
        leadSourceId: "",
        assignedRepId: "",
        office: ""
      });
      setIsLeadOpen(false);
    } catch (error) {
      console.error('Lead creation error:', error);
      toast({
        title: "Failed to create lead",
        variant: "destructive"
      });
    } finally {
      setLeadSubmitting(false);
    }
  };

  const handleSelectCustomerForEmail = (customer: Customer) => {
    setSelectedCustomer(customer);
    setCustomerEmail(customer.email || "");
    setSelectedTemplate(null);
  };

  const renderPreviewBody = (body: string) => {
    if (!selectedCustomer) return body;
    return body
      .replace(/{{first_name}}/g, selectedCustomer.first_name)
      .replace(/{{last_name}}/g, selectedCustomer.last_name)
      .replace(/{{address}}/g, selectedCustomer.address || '');
  };

  return (
    <MainLayout>
      <div className="p-4 md:p-8">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-lg bg-valoa-gold/20 flex items-center justify-center">
              <Send className="w-5 h-5 text-valoa-gold" />
            </div>
            <h1 className="text-2xl md:text-3xl font-bold text-foreground">Sales</h1>
          </div>
          <p className="text-muted-foreground">
            Tools and resources for the sales team
          </p>
        </div>

        {/* Quick Actions */}
        <div className="flex flex-wrap gap-3 mb-8">
          <Dialog>
            <DialogTrigger asChild>
              <Button className="gradient-accent text-accent-foreground font-semibold">
                <User className="w-4 h-4 mr-2" />
                Customer Lookup
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle>Customer Lookup</DialogTitle>
                <DialogDescription>
                  Search for customers by name, email, phone, or address
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div className="flex gap-2">
                  <Input
                    placeholder="Search customers..."
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleCustomerSearch()}
                  />
                  <Button onClick={handleCustomerSearch} disabled={searchLoading}>
                    <Search className="w-4 h-4" />
                  </Button>
                </div>

                {customers.length > 0 && (
                  <ScrollArea className="h-[300px]">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Name</TableHead>
                          <TableHead>Contact</TableHead>
                          <TableHead>Address</TableHead>
                          <TableHead></TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {customers.map(customer => (
                          <TableRow key={customer.id}>
                            <TableCell className="font-medium">
                              {customer.first_name} {customer.last_name}
                            </TableCell>
                            <TableCell>
                              <div className="text-sm">
                                {customer.email && <div className="flex items-center gap-1"><Mail className="w-3 h-3" /> {customer.email}</div>}
                                {customer.phone && <div className="flex items-center gap-1"><Phone className="w-3 h-3" /> {customer.phone}</div>}
                              </div>
                            </TableCell>
                            <TableCell className="text-muted-foreground">
                              {customer.address}
                            </TableCell>
                            <TableCell>
                              <Button 
                                size="sm" 
                                variant="ghost"
                                onClick={() => navigate(`/customers/${customer.id}`)}
                              >
                                <Eye className="w-4 h-4" />
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </ScrollArea>
                )}
              </div>
            </DialogContent>
          </Dialog>

          <Dialog open={isLeadOpen} onOpenChange={setIsLeadOpen}>
            <DialogTrigger asChild>
              <Button variant="outline">
                <UserPlus className="w-4 h-4 mr-2" />
                Manual Lead Entry
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle>Manual Lead Entry</DialogTitle>
                <DialogDescription>
                  Add a new lead to the system
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label>First Name *</Label>
                    <Input 
                      value={leadForm.firstName}
                      onChange={(e) => setLeadForm({...leadForm, firstName: e.target.value})}
                    />
                    {leadErrors.firstName && <p className="text-sm text-destructive">{leadErrors.firstName}</p>}
                  </div>
                  <div className="space-y-2">
                    <Label>Last Name *</Label>
                    <Input 
                      value={leadForm.lastName}
                      onChange={(e) => setLeadForm({...leadForm, lastName: e.target.value})}
                    />
                    {leadErrors.lastName && <p className="text-sm text-destructive">{leadErrors.lastName}</p>}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Address *</Label>
                  <Input 
                    placeholder="Full address"
                    value={leadForm.address}
                    onChange={(e) => setLeadForm({...leadForm, address: e.target.value})}
                  />
                  {leadErrors.address && <p className="text-sm text-destructive">{leadErrors.address}</p>}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label>Phone</Label>
                    <Input 
                      placeholder="(555) 123-4567"
                      value={leadForm.phone}
                      onChange={(e) => setLeadForm({...leadForm, phone: e.target.value})}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Email</Label>
                    <Input 
                      type="email"
                      placeholder="email@example.com"
                      value={leadForm.email}
                      onChange={(e) => setLeadForm({...leadForm, email: e.target.value})}
                    />
                  </div>
                </div>
                {leadErrors.email && <p className="text-sm text-destructive">{leadErrors.email}</p>}

                <div className="space-y-2">
                  <Label>Lead Source *</Label>
                  <Select 
                    value={leadForm.leadSourceId}
                    onValueChange={(value) => setLeadForm({...leadForm, leadSourceId: value})}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select source" />
                    </SelectTrigger>
                    <SelectContent>
                      {leadSources.map(source => (
                        <SelectItem key={source.id} value={source.id}>
                          {source.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {leadErrors.leadSourceId && <p className="text-sm text-destructive">{leadErrors.leadSourceId}</p>}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label>Assigned Rep *</Label>
                    <Select 
                      value={leadForm.assignedRepId}
                      onValueChange={(value) => setLeadForm({...leadForm, assignedRepId: value})}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select rep" />
                      </SelectTrigger>
                      <SelectContent>
                        {reps.map(rep => (
                          <SelectItem key={rep.id} value={rep.id}>
                            {rep.first_name} {rep.last_name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {leadErrors.assignedRepId && <p className="text-sm text-destructive">{leadErrors.assignedRepId}</p>}
                  </div>
                  <div className="space-y-2">
                    <Label>Office *</Label>
                    <Select 
                      value={leadForm.office}
                      onValueChange={(value) => setLeadForm({...leadForm, office: value})}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select office" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Kansas City">Kansas City</SelectItem>
                        <SelectItem value="STL">STL</SelectItem>
                        <SelectItem value="Wichita">Wichita</SelectItem>
                      </SelectContent>
                    </Select>
                    {leadErrors.office && <p className="text-sm text-destructive">{leadErrors.office}</p>}
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-2">
                  <Button variant="outline" onClick={() => setIsLeadOpen(false)}>
                    Cancel
                  </Button>
                  <Button 
                    className="gradient-valoa text-primary-foreground"
                    onClick={handleLeadSubmit}
                    disabled={leadSubmitting}
                  >
                    {leadSubmitting ? "Creating..." : "Create Lead"}
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>

          <Dialog open={isEmailOpen} onOpenChange={setIsEmailOpen}>
            <DialogTrigger asChild>
              <Button variant="outline">
                <Mail className="w-4 h-4 mr-2" />
                Email Templates
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Email Templates</DialogTitle>
                <DialogDescription>
                  Select a customer and template to preview
                </DialogDescription>
              </DialogHeader>
              <div className="grid md:grid-cols-2 gap-4">
                {/* Customer Selection */}
                <div className="space-y-3">
                  <Label>1. Select Customer</Label>
                  <div className="flex gap-2">
                    <Input
                      placeholder="Search customer..."
                      value={customerSearch}
                      onChange={(e) => setCustomerSearch(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleCustomerSearch()}
                    />
                    <Button size="icon" onClick={handleCustomerSearch}>
                      <Search className="w-4 h-4" />
                    </Button>
                  </div>
                  <ScrollArea className="h-[150px] border rounded-md">
                    {customers.map(c => (
                      <div 
                        key={c.id}
                        className={`p-2 cursor-pointer hover:bg-muted ${selectedCustomer?.id === c.id ? 'bg-muted' : ''}`}
                        onClick={() => handleSelectCustomerForEmail(c)}
                      >
                        <p className="font-medium">{c.first_name} {c.last_name}</p>
                        <p className="text-xs text-muted-foreground">{c.email || c.phone}</p>
                      </div>
                    ))}
                  </ScrollArea>

                  {selectedCustomer && !selectedCustomer.email && (
                    <div className="space-y-2">
                      <Label>Customer Email (required)</Label>
                      <Input 
                        type="email"
                        value={customerEmail}
                        onChange={(e) => setCustomerEmail(e.target.value)}
                        placeholder="Enter customer email"
                      />
                    </div>
                  )}
                </div>

                {/* Template Selection */}
                <div className="space-y-3">
                  <Label>2. Select Template</Label>
                  <ScrollArea className="h-[200px] border rounded-md">
                    {templates.map(t => (
                      <div 
                        key={t.id}
                        className={`p-2 cursor-pointer hover:bg-muted ${selectedTemplate?.id === t.id ? 'bg-muted' : ''}`}
                        onClick={() => setSelectedTemplate(t)}
                      >
                        <p className="font-medium">{t.name}</p>
                        <p className="text-xs text-muted-foreground">{t.subject}</p>
                      </div>
                    ))}
                    {templates.length === 0 && (
                      <p className="p-4 text-sm text-muted-foreground text-center">
                        No templates available. Add templates in Admin.
                      </p>
                    )}
                  </ScrollArea>
                </div>
              </div>

              {/* Preview */}
              {selectedTemplate && (
                <div className="mt-4 space-y-3">
                  <Label>Preview</Label>
                  <Card>
                    <CardHeader className="pb-2">
                      <p className="text-sm text-muted-foreground">Subject:</p>
                      <p className="font-medium">{selectedTemplate.subject}</p>
                    </CardHeader>
                    <CardContent>
                      <div 
                        className="prose prose-sm dark:prose-invert max-w-none"
                        dangerouslySetInnerHTML={{ __html: renderPreviewBody(selectedTemplate.body) }}
                      />
                    </CardContent>
                  </Card>
                </div>
              )}
            </DialogContent>
          </Dialog>

          <Button variant="outline">
            <Calculator className="w-4 h-4 mr-2" />
            Commission Calc
          </Button>
        </div>

        {/* Tools Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[
            { title: "Customer Lookup", description: "Search and retrieve customer information", icon: User },
            { title: "Email Templates", description: "Pre-built email templates for outreach", icon: Mail },
            { title: "Commission Calculator", description: "Calculate commissions based on deals", icon: Calculator },
            { title: "Illinois Shines", description: "Submit to IL Shines incentive program", icon: Sun },
            { title: "Manual Lead Entry", description: "Manually enter new leads", icon: UserPlus },
          ].map((tool) => (
            <Card key={tool.title} className="cursor-pointer hover:border-valoa-gold/50 hover:glow-gold transition-all">
              <CardHeader className="pb-3">
                <div className="w-10 h-10 rounded-lg bg-valoa-gold/20 flex items-center justify-center">
                  <tool.icon className="w-5 h-5 text-valoa-gold" />
                </div>
                <CardTitle className="text-base mt-3">{tool.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <CardDescription>{tool.description}</CardDescription>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </MainLayout>
  );
}
