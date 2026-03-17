import { useState, useEffect, useCallback } from "react";
import { MainLayout } from "@/components/layout/MainLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Bell, Loader2, Save, Mail, Phone } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const MILESTONES = [
  { key: "NEW_PROJECT", label: "New Project", description: "New project is attached to a customer" },
  { key: "WELCOME_CALL_COMPLETE", label: "Welcome Call Complete", description: "CX user logs a welcome call" },
  { key: "SITE_SURVEY_SCHEDULED", label: "Site Survey Scheduled", description: "A site survey event is scheduled" },
  { key: "SITE_SURVEY_COMPLETE", label: "Site Survey Complete", description: "Install status → Review Site Survey" },
  { key: "PLANS_UPLOADED", label: "Plans Uploaded", description: "Design plans are uploaded to a project" },
  { key: "PLANS_APPROVED", label: "Plans Approved", description: "Customer approves design plans" },
  { key: "PLANS_REJECTED", label: "Plans Rejected", description: "Customer rejects plans (includes notes)" },
  { key: "PERMIT_APPROVED", label: "Permit Approved", description: "Permitting status → Permit Approved" },
  { key: "INSTALL_COMPLETE", label: "Install Complete", description: "Install status → Ready for Inspection" },
  { key: "INSPECTION_SCHEDULED", label: "Inspection Scheduled", description: "An inspection event is scheduled" },
  { key: "INSPECTION_PASSED", label: "Inspection Passed", description: "Install status → Pending Utility Submission" },
  { key: "INSPECTION_FAILED", label: "Inspection Failed", description: "Install status → AHJ Inspection Failed" },
  { key: "PTO_APPROVED", label: "PTO Approved", description: "Permitting status → PTO Granted" },
  { key: "FUNDING_COMPLETE", label: "Funding Complete", description: "Funding → Complete or M3 Complete" },
] as const;

export default function NotificationSettings() {
  const { toast } = useToast();
  const { user } = useAuth();

  const [prefs, setPrefs] = useState<Record<string, { sms: boolean; email: boolean }>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Initialize + load prefs
  useEffect(() => {
    const initial: Record<string, { sms: boolean; email: boolean }> = {};
    MILESTONES.forEach(m => { initial[m.key] = { sms: false, email: false }; });

    if (!user) { setPrefs(initial); setLoading(false); return; }

    const load = async () => {
      const { data } = await supabase
        .from("user_notification_preferences")
        .select("milestone_key, sms_enabled, email_enabled")
        .eq("user_id", user.id);

      (data || []).forEach((row: any) => {
        if (initial[row.milestone_key]) {
          initial[row.milestone_key] = { sms: row.sms_enabled, email: row.email_enabled };
        }
      });
      setPrefs(initial);
      setLoading(false);
    };
    load();
  }, [user]);

  const togglePref = useCallback((key: string, channel: "sms" | "email") => {
    setPrefs(prev => ({
      ...prev,
      [key]: { ...prev[key], [channel]: !prev[key]?.[channel] }
    }));
  }, []);

  const toggleAllColumn = useCallback((channel: "sms" | "email") => {
    setPrefs(prev => {
      const allEnabled = MILESTONES.every(m => prev[m.key]?.[channel]);
      const updated = { ...prev };
      MILESTONES.forEach(m => {
        updated[m.key] = { ...updated[m.key], [channel]: !allEnabled };
      });
      return updated;
    });
  }, []);

  const handleSave = async () => {
    if (!user) return;
    setSaving(true);
    try {
      // Delete existing
      await supabase
        .from("user_notification_preferences")
        .delete()
        .eq("user_id", user.id);

      // Insert rows where something is enabled
      const rows = Object.entries(prefs)
        .filter(([_, v]) => v.sms || v.email)
        .map(([key, v]) => ({
          user_id: user.id,
          milestone_key: key,
          sms_enabled: v.sms,
          email_enabled: v.email,
        }));

      if (rows.length > 0) {
        const { error } = await supabase
          .from("user_notification_preferences")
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

  const allSms = MILESTONES.every(m => prefs[m.key]?.sms);
  const allEmail = MILESTONES.every(m => prefs[m.key]?.email);

  return (
    <MainLayout title="Notification Settings">
      <div className="max-w-4xl mx-auto space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bell className="w-5 h-5" />
              Milestone Notification Preferences
            </CardTitle>
            <p className="text-sm text-muted-foreground">
              Choose which project milestones you'd like to be notified about and how.
            </p>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex justify-center py-12">
                <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <div className="space-y-4">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-[45%]">Milestone</TableHead>
                      <TableHead className="w-[27%]">Description</TableHead>
                      <TableHead className="text-center w-[14%]">
                        <button
                          onClick={() => toggleAllColumn("sms")}
                          className="inline-flex items-center gap-1.5 hover:text-foreground transition-colors"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          SMS
                        </button>
                      </TableHead>
                      <TableHead className="text-center w-[14%]">
                        <button
                          onClick={() => toggleAllColumn("email")}
                          className="inline-flex items-center gap-1.5 hover:text-foreground transition-colors"
                        >
                          <Mail className="w-3.5 h-3.5" />
                          Email
                        </button>
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {MILESTONES.map(m => (
                      <TableRow key={m.key}>
                        <TableCell className="font-medium text-sm">{m.label}</TableCell>
                        <TableCell className="text-xs text-muted-foreground">{m.description}</TableCell>
                        <TableCell className="text-center">
                          <Checkbox
                            checked={prefs[m.key]?.sms ?? false}
                            onCheckedChange={() => togglePref(m.key, "sms")}
                          />
                        </TableCell>
                        <TableCell className="text-center">
                          <Checkbox
                            checked={prefs[m.key]?.email ?? false}
                            onCheckedChange={() => togglePref(m.key, "email")}
                          />
                        </TableCell>
                      </TableRow>
                    ))}
                    {/* Select All row */}
                    <TableRow className="bg-muted/30 font-semibold">
                      <TableCell colSpan={2} className="text-sm">Select All</TableCell>
                      <TableCell className="text-center">
                        <Checkbox
                          checked={allSms}
                          onCheckedChange={() => toggleAllColumn("sms")}
                        />
                      </TableCell>
                      <TableCell className="text-center">
                        <Checkbox
                          checked={allEmail}
                          onCheckedChange={() => toggleAllColumn("email")}
                        />
                      </TableCell>
                    </TableRow>
                  </TableBody>
                </Table>

                <Button onClick={handleSave} disabled={saving} className="gradient-valoa text-primary-foreground">
                  {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
                  Save Preferences
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </MainLayout>
  );
}
