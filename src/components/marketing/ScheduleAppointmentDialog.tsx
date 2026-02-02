import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Loader2 } from "lucide-react";

interface Customer {
  id: string;
  first_name: string;
  last_name: string;
  address: string;
}

interface SalesRep {
  id: string;
  name: string;
}

interface LeadSource {
  id: string;
  name: string;
}

interface ScheduleAppointmentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

export function ScheduleAppointmentDialog({ 
  open, 
  onOpenChange, 
  onSuccess 
}: ScheduleAppointmentDialogProps) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [salesReps, setSalesReps] = useState<SalesRep[]>([]);
  const [leadSources, setLeadSources] = useState<LeadSource[]>([]);
  
  // Form state
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>("");
  const [appointmentDate, setAppointmentDate] = useState("");
  const [appointmentTime, setAppointmentTime] = useState("");
  const [assignedRep, setAssignedRep] = useState("");
  const [leadSource, setLeadSource] = useState("");
  const [location, setLocation] = useState("");
  const [notes, setNotes] = useState("");
  
  // New customer form
  const [isNewCustomer, setIsNewCustomer] = useState(false);
  const [newFirstName, setNewFirstName] = useState("");
  const [newLastName, setNewLastName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newAddress, setNewAddress] = useState("");

  useEffect(() => {
    if (open) {
      fetchData();
    }
  }, [open]);

  const fetchData = async () => {
    const [customersRes, repsRes, sourcesRes] = await Promise.all([
      supabase
        .from('customers')
        .select('id, first_name, last_name, address')
        .eq('is_lead', true)
        .order('last_name'),
      supabase
        .from('sales_reps')
        .select('id, name')
        .eq('is_active', true)
        .order('name'),
      supabase
        .from('lead_sources')
        .select('id, name')
        .eq('is_active', true)
        .order('name')
    ]);

    if (customersRes.data) setCustomers(customersRes.data);
    if (repsRes.data) setSalesReps(repsRes.data);
    if (sourcesRes.data) setLeadSources(sourcesRes.data);
  };

  const resetForm = () => {
    setSelectedCustomerId("");
    setAppointmentDate("");
    setAppointmentTime("");
    setAssignedRep("");
    setLeadSource("");
    setLocation("");
    setNotes("");
    setIsNewCustomer(false);
    setNewFirstName("");
    setNewLastName("");
    setNewPhone("");
    setNewEmail("");
    setNewAddress("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!appointmentDate || !appointmentTime) {
      toast({ title: "Please select date and time", variant: "destructive" });
      return;
    }

    if (!isNewCustomer && !selectedCustomerId) {
      toast({ title: "Please select a customer", variant: "destructive" });
      return;
    }

    if (isNewCustomer && (!newFirstName || !newLastName || !newAddress)) {
      toast({ title: "Please fill in customer details", variant: "destructive" });
      return;
    }

    setLoading(true);
    try {
      let customerId = selectedCustomerId;

      // Create new customer if needed
      if (isNewCustomer) {
        const { data: newCustomer, error: customerError } = await supabase
          .from('customers')
          .insert({
            first_name: newFirstName,
            last_name: newLastName,
            phone: newPhone || null,
            email: newEmail || null,
            address: newAddress,
            lead_source_id: leadSource || null,
            lead_status: 'Scheduled',
            is_lead: true
          })
          .select('id')
          .single();

        if (customerError) throw customerError;
        customerId = newCustomer.id;
      }

      // Create the appointment
      const scheduledAt = `${appointmentDate}T${appointmentTime}:00`;
      
      const { error: appointmentError } = await supabase
        .from('appointments')
        .insert({
          customer_id: customerId,
          scheduled_at: scheduledAt,
          type: 'consultation',
          status: 'scheduled',
          notes: notes || null,
          assigned_rep: assignedRep || null,
          lead_source: leadSources.find(ls => ls.id === leadSource)?.name || null,
          location: location || null,
        });

      if (appointmentError) throw appointmentError;

      toast({ title: "Appointment scheduled successfully" });
      resetForm();
      onOpenChange(false);
      onSuccess?.();
    } catch (error) {
      console.error('Error scheduling appointment:', error);
      toast({ title: "Error scheduling appointment", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Schedule Appointment</DialogTitle>
          <DialogDescription>
            Create a new sales appointment for a lead
          </DialogDescription>
        </DialogHeader>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Customer Selection */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant={!isNewCustomer ? "default" : "outline"}
                size="sm"
                onClick={() => setIsNewCustomer(false)}
              >
                Existing Customer
              </Button>
              <Button
                type="button"
                variant={isNewCustomer ? "default" : "outline"}
                size="sm"
                onClick={() => setIsNewCustomer(true)}
              >
                New Customer
              </Button>
            </div>

            {!isNewCustomer ? (
              <div className="space-y-2">
                <Label>Select Customer *</Label>
                <Select value={selectedCustomerId} onValueChange={setSelectedCustomerId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose a customer..." />
                  </SelectTrigger>
                  <SelectContent>
                    {customers.map(customer => (
                      <SelectItem key={customer.id} value={customer.id}>
                        {customer.first_name} {customer.last_name} - {customer.address}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : (
              <div className="space-y-3 p-3 border rounded-lg bg-muted/30">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label>First Name *</Label>
                    <Input
                      value={newFirstName}
                      onChange={(e) => setNewFirstName(e.target.value)}
                      placeholder="John"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Last Name *</Label>
                    <Input
                      value={newLastName}
                      onChange={(e) => setNewLastName(e.target.value)}
                      placeholder="Doe"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Address *</Label>
                  <Input
                    value={newAddress}
                    onChange={(e) => setNewAddress(e.target.value)}
                    placeholder="123 Main St, City, State"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label>Phone</Label>
                    <Input
                      value={newPhone}
                      onChange={(e) => setNewPhone(e.target.value)}
                      placeholder="(555) 123-4567"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Email</Label>
                    <Input
                      type="email"
                      value={newEmail}
                      onChange={(e) => setNewEmail(e.target.value)}
                      placeholder="john@example.com"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Appointment Details */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Date *</Label>
              <Input
                type="date"
                value={appointmentDate}
                onChange={(e) => setAppointmentDate(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Time *</Label>
              <Input
                type="time"
                value={appointmentTime}
                onChange={(e) => setAppointmentTime(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Location</Label>
            <Input
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Address or meeting location"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Assigned Rep</Label>
              <Select value={assignedRep} onValueChange={setAssignedRep}>
                <SelectTrigger>
                  <SelectValue placeholder="Select rep..." />
                </SelectTrigger>
                <SelectContent>
                  {salesReps.map(rep => (
                    <SelectItem key={rep.id} value={rep.name}>
                      {rep.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Lead Source</Label>
              <Select value={leadSource} onValueChange={setLeadSource}>
                <SelectTrigger>
                  <SelectValue placeholder="Select source..." />
                </SelectTrigger>
                <SelectContent>
                  {leadSources.map(source => (
                    <SelectItem key={source.id} value={source.id}>
                      {source.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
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

          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={loading} className="gradient-valoa text-primary-foreground">
              {loading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Schedule Appointment
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
