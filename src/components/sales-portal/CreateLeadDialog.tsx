import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Upload, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

interface CreateLeadDialogProps {
  userId: string;
  leadSources?: { id: string; name: string }[];
  onLeadCreated: () => void;
}

export function CreateLeadDialog({ userId, leadSources: externalLeadSources, onLeadCreated }: CreateLeadDialogProps) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [internalLeadSources, setInternalLeadSources] = useState<{ id: string; name: string }[]>([]);

  const leadSources = externalLeadSources || internalLeadSources;

  useEffect(() => {
    if (externalLeadSources) return;
    supabase.from('lead_sources').select('id, name').eq('is_active', true).then(({ data }) => {
      if (data) setInternalLeadSources(data);
    });
  }, [externalLeadSources]);
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [zip, setZip] = useState("");
  const [leadSourceId, setLeadSourceId] = useState("");
  const [avgUtilityBill, setAvgUtilityBill] = useState("");
  const [notes, setNotes] = useState("");
  const [utilityBillFile, setUtilityBillFile] = useState<File | null>(null);

  const resetForm = () => {
    setFirstName("");
    setLastName("");
    setEmail("");
    setPhone("");
    setAddress("");
    setCity("");
    setState("");
    setZip("");
    setLeadSourceId("");
    setAvgUtilityBill("");
    setNotes("");
    setUtilityBillFile(null);
  };

  const handleSubmit = async () => {
    if (!firstName.trim() || !lastName.trim() || !address.trim()) {
      toast({ title: "First Name, Last Name, and Address are required", variant: "destructive" });
      return;
    }
    if (!phone.trim() && !email.trim()) {
      toast({ title: "At least one contact method (Phone or Email) is required", variant: "destructive" });
      return;
    }
    if (!leadSourceId) {
      toast({ title: "Lead Source is required", variant: "destructive" });
      return;
    }

    setSaving(true);
    try {
      // Create customer record
      const { data: customer, error } = await supabase.from("customers").insert({
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        email: email.trim() || null,
        phone: phone.trim() || null,
        address: address.trim(),
        city: city.trim() || null,
        state: state.trim() || null,
        zip: zip.trim() || null,
        lead_source_id: leadSourceId,
        is_lead: true,
        lead_status: "New Lead",
        setter_id: userId,
      }).select("id").single();

      if (error) throw error;

      // Upload utility bill if provided
      let utilityBillUrl: string | null = null;
      if (utilityBillFile && customer) {
        const fileExt = utilityBillFile.name.split(".").pop();
        const filePath = `utility-bills/${customer.id}/${Date.now()}.${fileExt}`;
        const { error: uploadError } = await supabase.storage
          .from("checkout-uploads")
          .upload(filePath, utilityBillFile);
        if (!uploadError) {
          const { data: urlData } = supabase.storage.from("checkout-uploads").getPublicUrl(filePath);
          utilityBillUrl = urlData.publicUrl;
        }
      }

      // Log activity with notes, utility bill info
      if (customer) {
        const activityParts: string[] = [];
        if (notes.trim()) activityParts.push(`Notes: ${notes.trim()}`);
        if (avgUtilityBill.trim()) activityParts.push(`Avg Utility Bill: ${avgUtilityBill.trim()}`);
        if (utilityBillUrl) activityParts.push(`Utility Bill: ${utilityBillUrl}`);

        const content = activityParts.length > 0
          ? `Lead created by setter. ${activityParts.join(" | ")}`
          : "Lead created by setter.";

        await supabase.from("activities").insert({
          customer_id: customer.id,
          user_id: userId,
          activity_type: "lead_created",
          content,
          metadata: {
            avg_utility_bill: avgUtilityBill.trim() || null,
            utility_bill_url: utilityBillUrl,
            notes: notes.trim() || null,
          },
        });
      }

      toast({ title: "Lead created successfully" });
      resetForm();
      setOpen(false);
      onLeadCreated();
    } catch (err: any) {
      console.error("Error creating lead:", err);
      toast({ title: "Error creating lead", description: err.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) resetForm(); }}>
      <DialogTrigger asChild>
        <Button className="gap-2">
          <Plus className="w-4 h-4" /> Create Lead
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Create New Lead</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 pt-2">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>First Name *</Label>
              <Input value={firstName} onChange={e => setFirstName(e.target.value)} placeholder="John" />
            </div>
            <div className="space-y-1.5">
              <Label>Last Name *</Label>
              <Input value={lastName} onChange={e => setLastName(e.target.value)} placeholder="Doe" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Email</Label>
              <Input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="john@example.com" />
            </div>
            <div className="space-y-1.5">
              <Label>Phone</Label>
              <Input value={phone} onChange={e => setPhone(e.target.value)} placeholder="(555) 123-4567" />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Address *</Label>
            <Input value={address} onChange={e => setAddress(e.target.value)} placeholder="123 Main St" />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label>City</Label>
              <Input value={city} onChange={e => setCity(e.target.value)} placeholder="City" />
            </div>
            <div className="space-y-1.5">
              <Label>State</Label>
              <Input value={state} onChange={e => setState(e.target.value)} placeholder="IL" maxLength={2} />
            </div>
            <div className="space-y-1.5">
              <Label>Zip</Label>
              <Input value={zip} onChange={e => setZip(e.target.value)} placeholder="62701" maxLength={10} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Lead Source *</Label>
            <Select value={leadSourceId} onValueChange={setLeadSourceId}>
              <SelectTrigger>
                <SelectValue placeholder="Select lead source" />
              </SelectTrigger>
              <SelectContent>
                {leadSources.map(s => (
                  <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>Avg. Utility Bill <span className="text-muted-foreground text-xs">(optional)</span></Label>
            <Input value={avgUtilityBill} onChange={e => setAvgUtilityBill(e.target.value)} placeholder="$150/mo" />
          </div>

          <div className="space-y-1.5">
            <Label>Utility Bill Upload <span className="text-muted-foreground text-xs">(optional)</span></Label>
            {utilityBillFile ? (
              <div className="flex items-center gap-2 p-2 bg-muted rounded-md text-sm">
                <span className="truncate flex-1">{utilityBillFile.name}</span>
                <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => setUtilityBillFile(null)}>
                  <X className="w-4 h-4" />
                </Button>
              </div>
            ) : (
              <label className="flex items-center gap-2 p-3 border border-dashed border-border rounded-md cursor-pointer hover:bg-muted/50 transition-colors">
                <Upload className="w-4 h-4 text-muted-foreground" />
                <span className="text-sm text-muted-foreground">Click to upload</span>
                <input
                  type="file"
                  className="hidden"
                  accept="image/*,.pdf"
                  onChange={e => {
                    const file = e.target.files?.[0];
                    if (file) setUtilityBillFile(file);
                  }}
                />
              </label>
            )}
          </div>

          <div className="space-y-1.5">
            <Label>Notes <span className="text-muted-foreground text-xs">(optional)</span></Label>
            <Textarea value={notes} onChange={e => setNotes(e.target.value)} placeholder="Any additional notes..." rows={3} />
          </div>

          <Button className="w-full" onClick={handleSubmit} disabled={saving}>
            {saving ? "Creating..." : "Create Lead"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
