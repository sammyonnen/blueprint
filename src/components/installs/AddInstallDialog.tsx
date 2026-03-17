import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2, Plus, Search } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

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

interface AddInstallDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
  customers: Customer[];
}

const PROJECT_TYPES = [
  { value: 'valoa', label: 'Valoa' },
  { value: 'subcontract', label: 'Subcontract' },
  { value: 'service', label: 'Service' }
];

const FINANCE_TYPES = [
  { value: 'lightreach', label: 'Lightreach' },
  { value: 'enfin', label: 'EnFin' },
  { value: 'cash', label: 'Cash' }
];

export function AddInstallDialog({ open, onOpenChange, onSuccess, customers }: AddInstallDialogProps) {
  const [submitting, setSubmitting] = useState(false);
  const [customerTab, setCustomerTab] = useState<'existing' | 'new'>('existing');
  const [customerSearch, setCustomerSearch] = useState("");
  
  // Existing customer selection
  const [selectedCustomerId, setSelectedCustomerId] = useState("");
  
  // New customer form
  const [newCustomer, setNewCustomer] = useState({
    firstName: "",
    lastName: "",
    address: "",
    city: "",
    state: "",
    zip: "",
    phone: "",
    email: ""
  });
  
  // Install details
  const [projectType, setProjectType] = useState("valoa");
  const [financeType, setFinanceType] = useState("lightreach");
  const [systemSize, setSystemSize] = useState("");
  const [contractValue, setContractValue] = useState("");
  const [openSolarUrl, setOpenSolarUrl] = useState("");
  const [salesRepName, setSalesRepName] = useState("");
  const [salesRepPhone, setSalesRepPhone] = useState("");
  const [salesRepEmail, setSalesRepEmail] = useState("");
  const [notes, setNotes] = useState("");

  const filteredCustomers = customers.filter(c => {
    if (!customerSearch) return true;
    const searchLower = customerSearch.toLowerCase();
    return (
      c.first_name.toLowerCase().includes(searchLower) ||
      c.last_name.toLowerCase().includes(searchLower) ||
      c.address.toLowerCase().includes(searchLower) ||
      c.city?.toLowerCase().includes(searchLower)
    );
  });

  const selectedCustomer = customers.find(c => c.id === selectedCustomerId);

  const resetForm = () => {
    setCustomerTab('existing');
    setCustomerSearch("");
    setSelectedCustomerId("");
    setNewCustomer({
      firstName: "",
      lastName: "",
      address: "",
      city: "",
      state: "",
      zip: "",
      phone: "",
      email: ""
    });
    setProjectType("valoa");
    setFinanceType("lightreach");
    setSystemSize("");
    setContractValue("");
    setOpenSolarUrl("");
    setSalesRepName("");
    setSalesRepPhone("");
    setSalesRepEmail("");
    setNotes("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validation
    if (customerTab === 'existing' && !selectedCustomerId) {
      toast.error("Please select a customer");
      return;
    }
    
    if (customerTab === 'new' && (!newCustomer.firstName || !newCustomer.lastName || !newCustomer.address)) {
      toast.error("Please fill in customer name and address");
      return;
    }

    setSubmitting(true);
    try {
      let customerId = selectedCustomerId;
      
      // Create new customer if needed
      if (customerTab === 'new') {
        const { data: customerData, error: customerError } = await supabase
          .from('customers')
          .insert({
            first_name: newCustomer.firstName,
            last_name: newCustomer.lastName,
            address: newCustomer.address,
            city: newCustomer.city || null,
            state: newCustomer.state || null,
            zip: newCustomer.zip || null,
            phone: newCustomer.phone || null,
            email: newCustomer.email || null,
            is_lead: false
          })
          .select('id')
          .single();

        if (customerError) throw customerError;
        customerId = customerData.id;
      }

      // Create the project/install
      const { error: projectError } = await supabase
        .from('projects')
        .insert({
          customer_id: customerId,
          type: projectType,
          finance_type: financeType,
          system_size: systemSize ? parseFloat(systemSize) : null,
          contract_value: contractValue ? parseFloat(contractValue) : null,
          opensolar_url: openSolarUrl || null,
          sales_rep_name: salesRepName || null,
          sales_rep_phone: salesRepPhone || null,
          sales_rep_email: salesRepEmail || null,
          install_status: 'PENDING WELCOME CALL',
          permitting_status: 'Verify Approved System Size',
          funding_milestone: financeType === 'lightreach' ? 'Intake' : financeType === 'enfin' ? 'Submit Contract' : '70% Due'
        });

      if (projectError) throw projectError;

      // Fire NEW_PROJECT milestone notification
      import('@/lib/milestoneNotifications').then(({ fireMilestoneNotification }) => {
        fireMilestoneNotification('NEW_PROJECT', customerId);
      });

      // Add activity note if provided
      if (notes.trim()) {
        await supabase
          .from('activities')
          .insert({
            customer_id: customerId,
            activity_type: 'note',
            content: `New install created: ${notes}`
          });
      }

      toast.success("Install created successfully!");
      resetForm();
      onOpenChange(false);
      onSuccess();
    } catch (error: any) {
      console.error('Error creating install:', error);
      toast.error('Error creating install: ' + error.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(open) => { if (!open) resetForm(); onOpenChange(open); }}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add New Install</DialogTitle>
          <DialogDescription>
            Create a new install and attach it to an existing or new customer
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Customer Selection */}
          <div className="space-y-4">
            <Label className="text-base font-semibold">Customer</Label>
            <Tabs value={customerTab} onValueChange={(v) => setCustomerTab(v as 'existing' | 'new')}>
              <TabsList className="w-full">
                <TabsTrigger value="existing" className="flex-1">Existing Customer</TabsTrigger>
                <TabsTrigger value="new" className="flex-1">
                  <Plus className="w-4 h-4 mr-1" />
                  New Customer
                </TabsTrigger>
              </TabsList>

              <TabsContent value="existing" className="space-y-3 mt-3">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    placeholder="Search customers..."
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                    className="pl-9"
                  />
                </div>
                <Select value={selectedCustomerId} onValueChange={setSelectedCustomerId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select a customer..." />
                  </SelectTrigger>
                  <SelectContent>
                    {filteredCustomers.slice(0, 50).map(c => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.first_name} {c.last_name} - {c.address}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {selectedCustomer && (
                  <div className="p-3 rounded-lg bg-muted text-sm">
                    <p className="font-medium">{selectedCustomer.first_name} {selectedCustomer.last_name}</p>
                    <p className="text-muted-foreground">{selectedCustomer.address}</p>
                    <p className="text-muted-foreground">
                      {selectedCustomer.city}{selectedCustomer.state && `, ${selectedCustomer.state}`} {selectedCustomer.zip}
                    </p>
                    {selectedCustomer.phone && <p className="text-muted-foreground">{selectedCustomer.phone}</p>}
                  </div>
                )}
              </TabsContent>

              <TabsContent value="new" className="space-y-3 mt-3">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label>First Name *</Label>
                    <Input
                      value={newCustomer.firstName}
                      onChange={(e) => setNewCustomer({ ...newCustomer, firstName: e.target.value })}
                      placeholder="John"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Last Name *</Label>
                    <Input
                      value={newCustomer.lastName}
                      onChange={(e) => setNewCustomer({ ...newCustomer, lastName: e.target.value })}
                      placeholder="Smith"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Address *</Label>
                  <Input
                    value={newCustomer.address}
                    onChange={(e) => setNewCustomer({ ...newCustomer, address: e.target.value })}
                    placeholder="123 Main St"
                  />
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div className="space-y-2">
                    <Label>City</Label>
                    <Input
                      value={newCustomer.city}
                      onChange={(e) => setNewCustomer({ ...newCustomer, city: e.target.value })}
                      placeholder="Springfield"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>State</Label>
                    <Input
                      value={newCustomer.state}
                      onChange={(e) => setNewCustomer({ ...newCustomer, state: e.target.value })}
                      placeholder="IL"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>ZIP</Label>
                    <Input
                      value={newCustomer.zip}
                      onChange={(e) => setNewCustomer({ ...newCustomer, zip: e.target.value })}
                      placeholder="62701"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label>Phone</Label>
                    <Input
                      value={newCustomer.phone}
                      onChange={(e) => setNewCustomer({ ...newCustomer, phone: e.target.value })}
                      placeholder="(555) 123-4567"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Email</Label>
                    <Input
                      type="email"
                      value={newCustomer.email}
                      onChange={(e) => setNewCustomer({ ...newCustomer, email: e.target.value })}
                      placeholder="email@example.com"
                    />
                  </div>
                </div>
              </TabsContent>
            </Tabs>
          </div>

          {/* Install Details */}
          <div className="space-y-4">
            <Label className="text-base font-semibold">Install Details</Label>
            
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Project Type</Label>
                <Select value={projectType} onValueChange={setProjectType}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PROJECT_TYPES.map(t => (
                      <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                    ))}</SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Finance Type</Label>
                <Select value={financeType} onValueChange={setFinanceType}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {FINANCE_TYPES.map(t => (
                      <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                    ))}</SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>System Size (kW)</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={systemSize}
                  onChange={(e) => setSystemSize(e.target.value)}
                  placeholder="10.5"
                />
              </div>
              <div className="space-y-2">
                <Label>Contract Value ($)</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={contractValue}
                  onChange={(e) => setContractValue(e.target.value)}
                  placeholder="25000"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>OpenSolar URL</Label>
              <Input
                value={openSolarUrl}
                onChange={(e) => setOpenSolarUrl(e.target.value)}
                placeholder="https://opensolar.com/project/..."
              />
            </div>
          </div>

          {/* Sales Rep Info */}
          <div className="space-y-4">
            <Label className="text-base font-semibold">Sales Rep Information</Label>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-2">
                <Label>Name</Label>
                <Input
                  value={salesRepName}
                  onChange={(e) => setSalesRepName(e.target.value)}
                  placeholder="Sales Rep Name"
                />
              </div>
              <div className="space-y-2">
                <Label>Phone</Label>
                <Input
                  value={salesRepPhone}
                  onChange={(e) => setSalesRepPhone(e.target.value)}
                  placeholder="(555) 123-4567"
                />
              </div>
              <div className="space-y-2">
                <Label>Email</Label>
                <Input
                  type="email"
                  value={salesRepEmail}
                  onChange={(e) => setSalesRepEmail(e.target.value)}
                  placeholder="rep@example.com"
                />
              </div>
            </div>
          </div>

          {/* Notes */}
          <div className="space-y-2">
            <Label>Notes</Label>
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Any notes about this install..."
              rows={3}
            />
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-2 pt-4">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" className="gradient-valoa text-primary-foreground" disabled={submitting}>
              {submitting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Create Install
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
