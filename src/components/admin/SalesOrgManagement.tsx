import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Building2, Plus, Edit } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { MARKETS } from "@/lib/constants";

interface SalesOrg {
  id: string;
  name: string;
  manager_name: string | null;
  manager_email: string | null;
  manager_phone: string | null;
  redline: number | null;
  market: string | null;
  documentation_url: string | null;
  payment_schedule: string | null;
  is_active: boolean | null;
}

export function SalesOrgManagement() {
  const { toast } = useToast();
  const [orgs, setOrgs] = useState<SalesOrg[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingOrg, setEditingOrg] = useState<SalesOrg | null>(null);

  const [form, setForm] = useState({
    name: "",
    manager_name: "",
    manager_email: "",
    manager_phone: "",
    redline: "",
    market: "",
    documentation_url: "",
    payment_schedule: ""
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase.from('sales_orgs').select('*').order('name');
      if (error) throw error;
      setOrgs(data || []);
    } catch (error) {
      console.error('Error fetching data:', error);
      toast({ title: "Error loading data", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      toast({ title: "Name is required", variant: "destructive" });
      return;
    }

    try {
      // When creating, don't include manager fields - admin attaches later
      // When editing, include all fields
      const data = editingOrg ? {
        name: form.name.trim(),
        manager_name: form.manager_name || null,
        manager_email: form.manager_email || null,
        manager_phone: form.manager_phone || null,
        redline: form.redline ? parseFloat(form.redline) : null,
        market: form.market || null,
        documentation_url: form.documentation_url || null,
        payment_schedule: form.payment_schedule || null
      } : {
        name: form.name.trim(),
        redline: form.redline ? parseFloat(form.redline) : null,
        market: form.market || null,
        documentation_url: form.documentation_url || null,
        payment_schedule: form.payment_schedule || null
      };

      if (editingOrg) {
        const { error } = await supabase.from('sales_orgs').update(data).eq('id', editingOrg.id);
        if (error) throw error;
        toast({ title: "Sales org updated successfully" });
      } else {
        const { error } = await supabase.from('sales_orgs').insert(data);
        if (error) throw error;
        toast({ title: "Sales org created successfully" });
      }

      setDialogOpen(false);
      resetForm();
      fetchData();
    } catch (error) {
      console.error('Error saving sales org:', error);
      toast({ title: "Error saving sales org", variant: "destructive" });
    }
  };

  const handleToggleActive = async (org: SalesOrg) => {
    try {
      const { error } = await supabase
        .from('sales_orgs')
        .update({ is_active: !org.is_active })
        .eq('id', org.id);
      if (error) throw error;
      fetchData();
    } catch (error) {
      toast({ title: "Error updating status", variant: "destructive" });
    }
  };

  const openEditDialog = (org: SalesOrg) => {
    setEditingOrg(org);
    setForm({
      name: org.name,
      manager_name: org.manager_name || "",
      manager_email: org.manager_email || "",
      manager_phone: org.manager_phone || "",
      redline: org.redline?.toString() || "",
      market: org.market || "",
      documentation_url: org.documentation_url || "",
      payment_schedule: org.payment_schedule || ""
    });
    setDialogOpen(true);
  };

  const resetForm = () => {
    setEditingOrg(null);
    setForm({
      name: "",
      manager_name: "",
      manager_email: "",
      manager_phone: "",
      redline: "",
      market: "",
      documentation_url: "",
      payment_schedule: ""
    });
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Building2 className="w-5 h-5" />
              Sales Organizations
            </CardTitle>
            <CardDescription>Manage external sales companies and partners</CardDescription>
          </div>
          <Dialog open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) resetForm(); }}>
            <DialogTrigger asChild>
              <Button className="gradient-valoa text-primary-foreground">
                <Plus className="w-4 h-4 mr-2" />
                Add Sales Org
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto" aria-describedby={undefined}>
              <DialogHeader>
                <DialogTitle>{editingOrg ? "Edit Sales Org" : "Add Sales Org"}</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label>Company Name *</Label>
                  <Input value={form.name} onChange={(e) => setForm(p => ({ ...p, name: e.target.value }))} placeholder="Company name" />
                </div>
                
                {/* Manager fields only shown when editing */}
                {editingOrg && (
                  <>
                    <div className="space-y-2">
                      <Label>Manager Name</Label>
                      <Input value={form.manager_name} onChange={(e) => setForm(p => ({ ...p, manager_name: e.target.value }))} />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-2">
                        <Label>Manager Email</Label>
                        <Input type="email" value={form.manager_email} onChange={(e) => setForm(p => ({ ...p, manager_email: e.target.value }))} />
                      </div>
                      <div className="space-y-2">
                        <Label>Manager Phone</Label>
                        <Input value={form.manager_phone} onChange={(e) => setForm(p => ({ ...p, manager_phone: e.target.value }))} />
                      </div>
                    </div>
                  </>
                )}
                
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label>Redline</Label>
                    <Input type="number" step="0.01" value={form.redline} onChange={(e) => setForm(p => ({ ...p, redline: e.target.value }))} placeholder="0.00" />
                  </div>
                  <div className="space-y-2">
                    <Label>Market</Label>
                    <Select value={form.market} onValueChange={(v) => setForm(p => ({ ...p, market: v }))}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select market..." />
                      </SelectTrigger>
                      <SelectContent>
                        {MARKETS.map(market => (
                          <SelectItem key={market} value={market}>{market}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Documentation URL</Label>
                  <Input value={form.documentation_url} onChange={(e) => setForm(p => ({ ...p, documentation_url: e.target.value }))} placeholder="https://..." />
                </div>
                <div className="space-y-2">
                  <Label>Payment Schedule</Label>
                  <Textarea 
                    value={form.payment_schedule} 
                    onChange={(e) => setForm(p => ({ ...p, payment_schedule: e.target.value }))} 
                    placeholder="Describe payment schedule..."
                    rows={3}
                  />
                </div>
                <div className="flex justify-end gap-2 pt-4">
                  <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
                  <Button type="submit" className="gradient-valoa text-primary-foreground">
                    {editingOrg ? "Update" : "Create"} Sales Org
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="text-center py-8 text-muted-foreground">Loading...</div>
        ) : orgs.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <Building2 className="w-12 h-12 mx-auto mb-3 opacity-50" />
            <p>No sales organizations added yet</p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Company</TableHead>
                <TableHead className="hidden md:table-cell">Manager</TableHead>
                <TableHead className="hidden lg:table-cell">Redline</TableHead>
                <TableHead className="hidden lg:table-cell">Market</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {orgs.map(org => (
                <TableRow key={org.id}>
                  <TableCell>
                    <div>
                      <p className="font-medium">{org.name}</p>
                      {org.payment_schedule && <p className="text-xs text-muted-foreground truncate max-w-[150px]">{org.payment_schedule}</p>}
                    </div>
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    <div>
                      <p>{org.manager_name || "-"}</p>
                      <p className="text-xs text-muted-foreground">{org.manager_email}</p>
                    </div>
                  </TableCell>
                  <TableCell className="hidden lg:table-cell">{org.redline || "-"}</TableCell>
                  <TableCell className="hidden lg:table-cell">{org.market || "-"}</TableCell>
                  <TableCell>
                    <Switch checked={org.is_active ?? true} onCheckedChange={() => handleToggleActive(org)} />
                  </TableCell>
                  <TableCell className="text-right">
                    <Button variant="outline" size="sm" onClick={() => openEditDialog(org)}>
                      <Edit className="w-4 h-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
