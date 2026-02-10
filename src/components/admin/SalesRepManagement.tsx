import { useState, useEffect, useRef } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Users, Plus, Edit, KeyRound, Trash2, Loader2, Eye, EyeOff } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { MARKETS } from "@/lib/constants";
import { DeleteConfirmDialog } from "@/components/shared/DeleteConfirmDialog";

interface SalesRep {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  rep_type: string;
  redline: number | null;
  market: string | null;
  documentation_url: string | null;
  sales_org_id: string | null;
  is_active: boolean | null;
}

interface SalesOrg {
  id: string;
  name: string;
  redline: number | null;
}

export function SalesRepManagement() {
  const { toast } = useToast();
  const [reps, setReps] = useState<SalesRep[]>([]);
  const [orgs, setOrgs] = useState<SalesOrg[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingRep, setEditingRep] = useState<SalesRep | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Portal access state
  const [portalDialogOpen, setPortalDialogOpen] = useState(false);
  const [portalRep, setPortalRep] = useState<SalesRep | null>(null);
  const [portalPassword, setPortalPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [portalLoading, setPortalLoading] = useState(false);
  const [portalUserInfo, setPortalUserInfo] = useState<{ exists: boolean; user_id?: string } | null>(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);

  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    rep_type: "internal",
    redline: "",
    market: "",
    documentation_url: "",
    sales_org_id: ""
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [repsRes, orgsRes] = await Promise.all([
        supabase.from('sales_reps').select('*').order('name'),
        supabase.from('sales_orgs').select('id, name, redline').eq('is_active', true).order('name')
      ]);

      if (repsRes.error) throw repsRes.error;
      if (orgsRes.error) throw orgsRes.error;

      setReps(repsRes.data || []);
      setOrgs(orgsRes.data || []);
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
      // External reps inherit redline from their sales org - no individual redline or doc URL
      const isExternal = form.rep_type === 'external';
      
      const data = {
        name: form.name.trim(),
        email: form.email || null,
        phone: form.phone || null,
        rep_type: form.rep_type,
        redline: isExternal ? null : (form.redline ? parseFloat(form.redline) : null),
        market: form.market || null,
        documentation_url: isExternal ? null : (form.documentation_url || null),
        sales_org_id: isExternal ? (form.sales_org_id || null) : null
      };

      if (editingRep) {
        const { error } = await supabase.from('sales_reps').update(data).eq('id', editingRep.id);
        if (error) throw error;
        toast({ title: "Sales rep updated successfully" });
      } else {
        const { error } = await supabase.from('sales_reps').insert(data);
        if (error) throw error;
        toast({ title: "Sales rep created successfully" });
      }

      setDialogOpen(false);
      resetForm();
      fetchData();
    } catch (error) {
      console.error('Error saving sales rep:', error);
      toast({ title: "Error saving sales rep", variant: "destructive" });
    }
  };

  const handleToggleActive = async (rep: SalesRep) => {
    try {
      const { error } = await supabase
        .from('sales_reps')
        .update({ is_active: !rep.is_active })
        .eq('id', rep.id);
      if (error) throw error;
      fetchData();
    } catch (error) {
      toast({ title: "Error updating status", variant: "destructive" });
    }
  };

  const openEditDialog = (rep: SalesRep) => {
    setEditingRep(rep);
    setForm({
      name: rep.name,
      email: rep.email || "",
      phone: rep.phone || "",
      rep_type: rep.rep_type,
      redline: rep.redline?.toString() || "",
      market: rep.market || "",
      documentation_url: rep.documentation_url || "",
      sales_org_id: rep.sales_org_id || ""
    });
    setDialogOpen(true);
  };

  const resetForm = () => {
    setEditingRep(null);
    setForm({
      name: "",
      email: "",
      phone: "",
      rep_type: "internal",
      redline: "",
      market: "",
      documentation_url: "",
      sales_org_id: ""
    });
  };

  const getOrgName = (orgId: string | null) => {
    if (!orgId) return "-";
    return orgs.find(o => o.id === orgId)?.name || "-";
  };

  const getOrgRedline = (orgId: string | null) => {
    if (!orgId) return null;
    return orgs.find(o => o.id === orgId)?.redline || null;
  };

  const openPortalDialog = async (rep: SalesRep) => {
    if (!rep.email) {
      toast({ title: "This rep has no email set", variant: "destructive" });
      return;
    }
    setPortalRep(rep);
    setPortalPassword("");
    setShowPassword(false);
    setPortalUserInfo(null);
    setPortalDialogOpen(true);
    setPortalLoading(true);

    try {
      const { data, error } = await supabase.functions.invoke('manage-rep-user', {
        body: { action: 'lookup', email: rep.email }
      });
      if (error) throw error;
      setPortalUserInfo(data);
    } catch (e) {
      console.error('Lookup error:', e);
      setPortalUserInfo({ exists: false });
    } finally {
      setPortalLoading(false);
    }
  };

  const handleCreateOrUpdatePassword = async () => {
    if (!portalRep?.email || !portalPassword) return;
    if (portalPassword.length < 6) {
      toast({ title: "Password must be at least 6 characters", variant: "destructive" });
      return;
    }
    setPortalLoading(true);
    try {
      const nameParts = portalRep.name.split(' ');
      const action = portalUserInfo?.exists ? 'update_password' : 'create';
      const body: any = {
        action,
        email: portalRep.email,
        password: portalPassword,
      };
      if (action === 'create') {
        body.first_name = nameParts[0] || '';
        body.last_name = nameParts.slice(1).join(' ') || '';
      }
      if (action === 'update_password') {
        body.user_id = portalUserInfo?.user_id;
      }

      const { data, error } = await supabase.functions.invoke('manage-rep-user', { body });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      toast({ title: action === 'create' ? "Portal user created" : "Password updated" });
      setPortalPassword("");
      // Refresh lookup
      const { data: lookup } = await supabase.functions.invoke('manage-rep-user', {
        body: { action: 'lookup', email: portalRep.email }
      });
      setPortalUserInfo(lookup);
    } catch (e: any) {
      toast({ title: e.message || "Error managing user", variant: "destructive" });
    } finally {
      setPortalLoading(false);
    }
  };

  const handleDeleteRepUser = async () => {
    if (!portalUserInfo?.user_id) return;
    setPortalLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('manage-rep-user', {
        body: { action: 'delete', user_id: portalUserInfo.user_id }
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      toast({ title: "Portal user deleted" });
      setPortalUserInfo({ exists: false });
      setDeleteConfirmOpen(false);
    } catch (e: any) {
      toast({ title: e.message || "Error deleting user", variant: "destructive" });
    } finally {
      setPortalLoading(false);
    }
  };

  const isExternal = form.rep_type === 'external';

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Users className="w-5 h-5" />
              Sales Representatives
            </CardTitle>
            <CardDescription>Manage internal and external sales reps</CardDescription>
          </div>
          <Dialog open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) resetForm(); }}>
            <DialogTrigger asChild>
              <Button className="gradient-valoa text-primary-foreground">
                <Plus className="w-4 h-4 mr-2" />
                Add Sales Rep
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>{editingRep ? "Edit Sales Rep" : "Add Sales Rep"}</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label>Name *</Label>
                  <Input value={form.name} onChange={(e) => setForm(p => ({ ...p, name: e.target.value }))} placeholder="Full name" />
                </div>
                <div className="space-y-2">
                  <Label>Type *</Label>
                  <Select value={form.rep_type} onValueChange={(v) => setForm(p => ({ ...p, rep_type: v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="internal">Internal</SelectItem>
                      <SelectItem value="external">External (Sales Org)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {isExternal && (
                  <div className="space-y-2">
                    <Label>Sales Organization</Label>
                    <Select value={form.sales_org_id} onValueChange={(v) => setForm(p => ({ ...p, sales_org_id: v }))}>
                      <SelectTrigger><SelectValue placeholder="Select organization..." /></SelectTrigger>
                      <SelectContent>
                        {orgs.map(org => (
                          <SelectItem key={org.id} value={org.id}>{org.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {form.sales_org_id && (
                      <p className="text-xs text-muted-foreground">
                        Redline inherited from org: {getOrgRedline(form.sales_org_id) || 'Not set'}
                      </p>
                    )}
                  </div>
                )}
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label>Email</Label>
                    <Input type="email" value={form.email} onChange={(e) => setForm(p => ({ ...p, email: e.target.value }))} />
                  </div>
                  <div className="space-y-2">
                    <Label>Phone</Label>
                    <Input value={form.phone} onChange={(e) => setForm(p => ({ ...p, phone: e.target.value }))} />
                  </div>
                </div>
                
                {/* Redline and documentation only for internal reps */}
                {!isExternal && (
                  <>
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
                  </>
                )}
                
                {/* Market for external reps */}
                {isExternal && (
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
                )}
                
                <div className="flex justify-end gap-2 pt-4">
                  <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
                  <Button type="submit" className="gradient-valoa text-primary-foreground">
                    {editingRep ? "Update" : "Create"} Sales Rep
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
        ) : reps.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <Users className="w-12 h-12 mx-auto mb-3 opacity-50" />
            <p>No sales reps added yet</p>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Type</TableHead>
                <TableHead className="hidden md:table-cell">Organization</TableHead>
                <TableHead className="hidden lg:table-cell">Redline</TableHead>
                <TableHead className="hidden lg:table-cell">Market</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {reps.map(rep => (
                <TableRow key={rep.id}>
                  <TableCell>
                    <div>
                      <p className="font-medium">{rep.name}</p>
                      <p className="text-xs text-muted-foreground">{rep.email || rep.phone}</p>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className={rep.rep_type === "internal" ? "bg-valoa-teal/20 text-valoa-teal" : "bg-valoa-orange/20 text-valoa-orange"}>
                      {rep.rep_type}
                    </Badge>
                  </TableCell>
                  <TableCell className="hidden md:table-cell">{getOrgName(rep.sales_org_id)}</TableCell>
                  <TableCell className="hidden lg:table-cell">
                    {rep.rep_type === 'external' 
                      ? (getOrgRedline(rep.sales_org_id) || '-')
                      : (rep.redline || "-")
                    }
                  </TableCell>
                  <TableCell className="hidden lg:table-cell">{rep.market || "-"}</TableCell>
                  <TableCell>
                    <Switch checked={rep.is_active ?? true} onCheckedChange={() => handleToggleActive(rep)} />
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1">
                      <Button variant="outline" size="sm" onClick={() => openPortalDialog(rep)} title="Portal Access">
                        <KeyRound className="w-4 h-4" />
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => openEditDialog(rep)}>
                        <Edit className="w-4 h-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>

      {/* Portal Access Dialog */}
      <Dialog open={portalDialogOpen} onOpenChange={setPortalDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <KeyRound className="w-5 h-5" />
              Portal Access
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <p className="font-medium">{portalRep?.name}</p>
              <p className="text-sm text-muted-foreground">{portalRep?.email}</p>
            </div>

            {portalLoading && !portalUserInfo ? (
              <div className="flex items-center gap-2 text-muted-foreground">
                <Loader2 className="w-4 h-4 animate-spin" /> Checking account...
              </div>
            ) : (
              <>
                <Badge variant={portalUserInfo?.exists ? "default" : "secondary"}>
                  {portalUserInfo?.exists ? "Portal account active" : "No portal account"}
                </Badge>

                <div className="space-y-2">
                  <Label>{portalUserInfo?.exists ? "New Password" : "Set Password"}</Label>
                  <div className="relative">
                    <Input
                      type={showPassword ? "text" : "password"}
                      value={portalPassword}
                      onChange={(e) => setPortalPassword(e.target.value)}
                      placeholder="Min 6 characters"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="absolute right-0 top-0 h-full px-3"
                      onClick={() => setShowPassword(!showPassword)}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </Button>
                  </div>
                </div>

                <div className="flex gap-2">
                  <Button
                    onClick={handleCreateOrUpdatePassword}
                    disabled={!portalPassword || portalLoading}
                    className="flex-1"
                  >
                    {portalLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                    {portalUserInfo?.exists ? "Update Password" : "Create Account"}
                  </Button>

                  {portalUserInfo?.exists && (
                    <Button
                      variant="destructive"
                      size="icon"
                      onClick={() => setDeleteConfirmOpen(true)}
                      disabled={portalLoading}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  )}
                </div>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <DeleteConfirmDialog
        open={deleteConfirmOpen}
        onOpenChange={setDeleteConfirmOpen}
        onConfirm={handleDeleteRepUser}
        title="Delete Portal Account"
        description={`This will permanently delete the portal account for ${portalRep?.name}. They will no longer be able to log in.`}
      />
    </Card>
  );
}
