import { useState, useEffect } from "react";
import { MainLayout } from "@/components/layout/MainLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Bell, Webhook, Loader2, Save, Mail, Phone, Search, AlertCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

const MILESTONES = [
  { key: "NEW_PROJECT", label: "New Project", description: "New project is attached to a customer", active: true },
  { key: "WELCOME_CALL_COMPLETE", label: "Welcome Call Complete", description: "CX user logs a welcome call", active: true },
  { key: "SITE_SURVEY_SCHEDULED", label: "Site Survey Scheduled", description: "A site survey event is scheduled", active: true },
  { key: "SITE_SURVEY_COMPLETE", label: "Site Survey Complete", description: "Install status → Review Site Survey", active: true },
  { key: "PLANS_UPLOADED", label: "Plans Uploaded", description: "Design plans are uploaded to a project", active: true },
  { key: "PLANS_APPROVED", label: "Plans Approved", description: "Customer approves design plans", active: true },
  { key: "PLANS_REJECTED", label: "Plans Rejected", description: "Customer rejects plans (includes notes)", active: true },
  { key: "PERMIT_APPROVED", label: "Permit Approved", description: "Permitting status → Permit Approved", active: true },
  { key: "INSTALL_COMPLETE", label: "Install Complete", description: "Install status → Ready for Inspection", active: true },
  { key: "INSPECTION_SCHEDULED", label: "Inspection Scheduled", description: "An inspection event is scheduled", active: true },
  { key: "INSPECTION_PASSED", label: "Inspection Passed", description: "Install status → Pending Utility Submission", active: true },
  { key: "INSPECTION_FAILED", label: "Inspection Failed", description: "Install status → AHJ Inspection Failed", active: true },
  { key: "PTO_APPROVED", label: "PTO Approved", description: "Permitting status → PTO Granted", active: true },
  { key: "FUNDING_COMPLETE", label: "Funding Complete", description: "Funding → Complete (Lightreach) or M3 Complete (EnFin)", active: true },
] as const;

type MilestoneKey = typeof MILESTONES[number]["key"];

interface PrefRow {
  milestone_key: string;
  sms_enabled: boolean;
  email_enabled: boolean;
}

export default function NotificationSettings() {
  const { toast } = useToast();

  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [selectedCustomerLabel, setSelectedCustomerLabel] = useState("");
  const [customerSearch, setCustomerSearch] = useState("");
  const [customerResults, setCustomerResults] = useState<Array<{ id: string; first_name: string; last_name: string; address: string }>>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [prefs, setPrefs] = useState<Record<string, { sms: boolean; email: boolean }>>({});
  const [webhookUrl, setWebhookUrl] = useState("");
  const [webhookActive, setWebhookActive] = useState(true);
  const [webhookConfigId, setWebhookConfigId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savingWebhook, setSavingWebhook] = useState(false);

  // Initialize empty prefs
  useEffect(() => {
    const initial: Record<string, { sms: boolean; email: boolean }> = {};
    MILESTONES.forEach(m => { initial[m.key] = { sms: false, email: false }; });
    setPrefs(initial);
  }, []);

  // Load webhook config
  useEffect(() => {
    const loadWebhook = async () => {
      const { data } = await supabase
        .from("milestone_webhook_config")
        .select("*")
        .limit(1)
        .maybeSingle();
      if (data) {
        setWebhookUrl((data as any).webhook_url || "");
        setWebhookActive((data as any).is_active ?? true);
        setWebhookConfigId((data as any).id);
      }
    };
    loadWebhook();
  }, []);

  // Load prefs when customer changes
  useEffect(() => {
    if (!selectedCustomerId) return;
    const loadPrefs = async () => {
      setLoading(true);
      const { data } = await supabase
        .from("milestone_notification_preferences")
        .select("milestone_key, sms_enabled, email_enabled")
        .eq("customer_id", selectedCustomerId);
      
      const updated: Record<string, { sms: boolean; email: boolean }> = {};
      MILESTONES.forEach(m => { updated[m.key] = { sms: false, email: false }; });
      (data || []).forEach((row: any) => {
        updated[row.milestone_key] = { sms: row.sms_enabled, email: row.email_enabled };
      });
      setPrefs(updated);
      setLoading(false);
    };
    loadPrefs();
  }, [selectedCustomerId]);

  // Search customers
  useEffect(() => {
    if (customerSearch.length < 2) { setCustomerResults([]); return; }
    const timer = setTimeout(async () => {
      setSearchLoading(true);
      const { data } = await supabase
        .from("customers")
        .select("id, first_name, last_name, address")
        .or(`first_name.ilike.%${customerSearch}%,last_name.ilike.%${customerSearch}%,address.ilike.%${customerSearch}%`)
        .eq("is_lead", false)
        .limit(10);
      setCustomerResults(data || []);
      setSearchLoading(false);
    }, 300);
    return () => clearTimeout(timer);
  }, [customerSearch]);

  const togglePref = (key: string, channel: "sms" | "email") => {
    setPrefs(prev => ({
      ...prev,
      [key]: { ...prev[key], [channel]: !prev[key]?.[channel] }
    }));
  };

  const handleSavePrefs = async () => {
    if (!selectedCustomerId) {
      toast({ title: "Select a customer first", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      // Delete existing prefs for this customer
      await supabase
        .from("milestone_notification_preferences")
        .delete()
        .eq("customer_id", selectedCustomerId);

      // Insert new prefs (only where something is enabled)
      const rows = Object.entries(prefs)
        .filter(([_, v]) => v.sms || v.email)
        .map(([key, v]) => ({
          customer_id: selectedCustomerId,
          milestone_key: key,
          sms_enabled: v.sms,
          email_enabled: v.email,
        }));

      if (rows.length > 0) {
        const { error } = await supabase
          .from("milestone_notification_preferences")
          .insert(rows);
        if (error) throw error;
      }

      toast({ title: "Notification preferences saved" });
    } catch (error: any) {
      toast({ title: "Error saving preferences", description: error.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveWebhook = async () => {
    setSavingWebhook(true);
    try {
      if (webhookConfigId) {
        const { error } = await supabase
          .from("milestone_webhook_config")
          .update({ webhook_url: webhookUrl, is_active: webhookActive })
          .eq("id", webhookConfigId);
        if (error) throw error;
      } else if (webhookUrl) {
        const { data, error } = await supabase
          .from("milestone_webhook_config")
          .insert({ webhook_url: webhookUrl, is_active: webhookActive })
          .select()
          .single();
        if (error) throw error;
        setWebhookConfigId((data as any).id);
      }
      toast({ title: "Webhook configuration saved" });
    } catch (error: any) {
      toast({ title: "Error saving webhook", description: error.message, variant: "destructive" });
    } finally {
      setSavingWebhook(false);
    }
  };

  const enableAllSms = () => {
    setPrefs(prev => {
      const updated = { ...prev };
      MILESTONES.forEach(m => { updated[m.key] = { ...updated[m.key], sms: true }; });
      return updated;
    });
  };

  const enableAllEmail = () => {
    setPrefs(prev => {
      const updated = { ...prev };
      MILESTONES.forEach(m => { updated[m.key] = { ...updated[m.key], email: true }; });
      return updated;
    });
  };

  return (
    <MainLayout title="Milestone Notifications">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Webhook Config - Admin */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Webhook className="w-5 h-5" />
              Zapier Webhook Configuration
            </CardTitle>
            <CardDescription>
              Configure the Zapier webhook URL that will receive milestone notification payloads
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-3">
              <div className="flex-1 space-y-2">
                <Label>Webhook URL</Label>
                <Input
                  value={webhookUrl}
                  onChange={e => setWebhookUrl(e.target.value)}
                  placeholder="https://hooks.zapier.com/hooks/catch/..."
                />
              </div>
              <div className="flex flex-col justify-end">
                <div className="flex items-center gap-2 mb-2">
                  <Label className="text-sm">Active</Label>
                  <Switch checked={webhookActive} onCheckedChange={setWebhookActive} />
                </div>
              </div>
            </div>
            <Button onClick={handleSaveWebhook} disabled={savingWebhook} size="sm">
              {savingWebhook ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
              Save Webhook
            </Button>
          </CardContent>
        </Card>

        {/* Customer Selector */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bell className="w-5 h-5" />
              Customer Milestone Preferences
            </CardTitle>
            <CardDescription>
              Select a customer to configure which milestones trigger SMS and/or Email notifications
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="max-w-md space-y-2">
              <Label>Select Customer</Label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  value={selectedCustomerId ? selectedCustomerLabel : customerSearch}
                  onChange={e => {
                    setCustomerSearch(e.target.value);
                    if (selectedCustomerId) {
                      setSelectedCustomerId(null);
                      setSelectedCustomerLabel("");
                    }
                  }}
                  placeholder="Search by name or address..."
                  className="pl-9"
                />
              </div>
              {customerResults.length > 0 && !selectedCustomerId && (
                <div className="border border-border rounded-md bg-popover max-h-48 overflow-auto">
                  {customerResults.map(c => (
                    <button
                      key={c.id}
                      className="w-full text-left px-3 py-2 hover:bg-muted/50 text-sm"
                      onClick={() => {
                        setSelectedCustomerId(c.id);
                        setSelectedCustomerLabel(`${c.first_name} ${c.last_name}`);
                        setCustomerResults([]);
                      }}
                    >
                      <span className="font-medium">{c.first_name} {c.last_name}</span>
                      <span className="text-muted-foreground ml-2 text-xs">{c.address}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {selectedCustomerId && (
              <>
                <Separator />
                
                {/* Bulk actions */}
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={enableAllSms}>
                    <Phone className="w-3 h-3 mr-1" /> Enable All SMS
                  </Button>
                  <Button variant="outline" size="sm" onClick={enableAllEmail}>
                    <Mail className="w-3 h-3 mr-1" /> Enable All Email
                  </Button>
                </div>

                {/* Milestone grid */}
                <div className="space-y-1">
                  {/* Header */}
                  <div className="grid grid-cols-[1fr_80px_80px] gap-2 px-4 py-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    <span>Milestone</span>
                    <span className="text-center">SMS</span>
                    <span className="text-center">Email</span>
                  </div>

                  {loading ? (
                    <div className="flex justify-center py-8">
                      <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
                    </div>
                  ) : (
                    MILESTONES.map(m => (
                      <div
                        key={m.key}
                        className="grid grid-cols-[1fr_80px_80px] gap-2 items-center px-4 py-3 rounded-lg border border-border hover:bg-muted/30 transition-colors"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-sm">{m.label}</span>
                            {!m.active && (
                              <Badge variant="outline" className="text-[10px] px-1.5 py-0 border-accent/40 text-accent-foreground">
                                <AlertCircle className="w-2.5 h-2.5 mr-0.5" /> Inactive
                              </Badge>
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground">{m.description}</p>
                        </div>
                        <div className="flex justify-center">
                          <Switch
                            checked={prefs[m.key]?.sms ?? false}
                            onCheckedChange={() => togglePref(m.key, "sms")}
                          />
                        </div>
                        <div className="flex justify-center">
                          <Switch
                            checked={prefs[m.key]?.email ?? false}
                            onCheckedChange={() => togglePref(m.key, "email")}
                          />
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <Button onClick={handleSavePrefs} disabled={saving} className="gradient-valoa text-primary-foreground">
                  {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
                  Save Preferences for {selectedCustomerLabel || "Customer"}
                </Button>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </MainLayout>
  );
}
