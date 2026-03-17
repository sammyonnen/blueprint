import { useState, useEffect, useCallback } from "react";
import { MainLayout } from "@/components/layout/MainLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Bell, Loader2, Save, Mail, Phone, Activity, Calendar } from "lucide-react";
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

const STATUS_MILESTONES = [
  { key: "SITE_SURVEY_COMPLETE", label: "Site Survey Complete", description: "Install status → Review Site Survey" },
  { key: "PERMIT_APPROVED", label: "Permit Approved", description: "Permitting status → Permit Approved" },
  { key: "INSTALL_COMPLETE", label: "Install Complete", description: "Install status → Ready for Inspection" },
  { key: "INSPECTION_PASSED", label: "Inspection Passed", description: "Install status → Pending Utility Submission" },
  { key: "INSPECTION_FAILED", label: "Inspection Failed", description: "Install status → AHJ Inspection Failed" },
  { key: "PTO_APPROVED", label: "PTO Approved", description: "Permitting status → PTO Granted" },
  { key: "FUNDING_COMPLETE", label: "Funding Complete", description: "Funding → Complete or M3 Complete" },
] as const;

const EVENT_MILESTONES = [
  { key: "NEW_PROJECT", label: "New Project", description: "New project created via SubcontractorHub" },
  { key: "OUTBOUND_CALL_LOGGED", label: "Outbound Call Logged", description: "CX logs an outbound call" },
  { key: "PLANS_UPLOADED", label: "Plans Uploaded", description: "Design plans are uploaded to a project" },
  { key: "PLANS_APPROVED", label: "Plans Approved", description: "Customer approves design plans" },
  { key: "PLANS_REJECTED", label: "Plans Rejected", description: "Customer rejects plans" },
  { key: "EVENT_SCHEDULED", label: "Event Scheduled", description: "Site survey, install, or inspection scheduled" },
] as const;

const ALL_MILESTONES = [...STATUS_MILESTONES, ...EVENT_MILESTONES];

type Prefs = Record<string, { sms: boolean; email: boolean }>;

function MilestoneTable({
  milestones,
  prefs,
  onToggle,
  onToggleAll,
}: {
  milestones: readonly { key: string; label: string; description: string }[];
  prefs: Prefs;
  onToggle: (key: string, channel: "sms" | "email") => void;
  onToggleAll: (channel: "sms" | "email", keys: string[]) => void;
}) {
  const keys = milestones.map(m => m.key);
  const allSms = milestones.every(m => prefs[m.key]?.sms);
  const allEmail = milestones.every(m => prefs[m.key]?.email);

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-[45%]">Milestone</TableHead>
          <TableHead className="w-[27%]">Description</TableHead>
          <TableHead className="text-center w-[14%]">
            <button
              onClick={() => onToggleAll("sms", keys)}
              className="inline-flex items-center gap-1.5 hover:text-foreground transition-colors"
            >
              <Phone className="w-3.5 h-3.5" />
              SMS
            </button>
          </TableHead>
          <TableHead className="text-center w-[14%]">
            <button
              onClick={() => onToggleAll("email", keys)}
              className="inline-flex items-center gap-1.5 hover:text-foreground transition-colors"
            >
              <Mail className="w-3.5 h-3.5" />
              Email
            </button>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {milestones.map(m => (
          <TableRow key={m.key}>
            <TableCell className="font-medium text-sm">{m.label}</TableCell>
            <TableCell className="text-xs text-muted-foreground">{m.description}</TableCell>
            <TableCell className="text-center">
              <Checkbox
                checked={prefs[m.key]?.sms ?? false}
                onCheckedChange={() => onToggle(m.key, "sms")}
              />
            </TableCell>
            <TableCell className="text-center">
              <Checkbox
                checked={prefs[m.key]?.email ?? false}
                onCheckedChange={() => onToggle(m.key, "email")}
              />
            </TableCell>
          </TableRow>
        ))}
        <TableRow className="bg-muted/30 font-semibold">
          <TableCell colSpan={2} className="text-sm">Select All</TableCell>
          <TableCell className="text-center">
            <Checkbox checked={allSms} onCheckedChange={() => onToggleAll("sms", keys)} />
          </TableCell>
          <TableCell className="text-center">
            <Checkbox checked={allEmail} onCheckedChange={() => onToggleAll("email", keys)} />
          </TableCell>
        </TableRow>
      </TableBody>
    </Table>
  );
}

export default function NotificationSettings() {
  const { toast } = useToast();
  const { user } = useAuth();

  const [prefs, setPrefs] = useState<Prefs>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const initial: Prefs = {};
    ALL_MILESTONES.forEach(m => { initial[m.key] = { sms: false, email: false }; });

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

  const toggleAllForKeys = useCallback((channel: "sms" | "email", keys: string[]) => {
    setPrefs(prev => {
      const allEnabled = keys.every(k => prev[k]?.[channel]);
      const updated = { ...prev };
      keys.forEach(k => {
        updated[k] = { ...updated[k], [channel]: !allEnabled };
      });
      return updated;
    });
  }, []);

  const handleSave = async () => {
    if (!user) return;
    setSaving(true);
    try {
      await supabase
        .from("user_notification_preferences")
        .delete()
        .eq("user_id", user.id);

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

  return (
    <MainLayout title="Notification Settings">
      <div className="max-w-4xl mx-auto space-y-6">
        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <>
            {/* Status Updates */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Activity className="w-5 h-5" />
                  Status Updates
                </CardTitle>
                <p className="text-sm text-muted-foreground">
                  Triggered automatically when a project status changes.
                </p>
              </CardHeader>
              <CardContent>
                <MilestoneTable
                  milestones={STATUS_MILESTONES}
                  prefs={prefs}
                  onToggle={togglePref}
                  onToggleAll={toggleAllForKeys}
                />
              </CardContent>
            </Card>

            {/* Event Notifications */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Calendar className="w-5 h-5" />
                  Event Notifications
                </CardTitle>
                <p className="text-sm text-muted-foreground">
                  Triggered by actions like scheduling events, logging calls, or uploading documents.
                </p>
              </CardHeader>
              <CardContent>
                <MilestoneTable
                  milestones={EVENT_MILESTONES}
                  prefs={prefs}
                  onToggle={togglePref}
                  onToggleAll={toggleAllForKeys}
                />
              </CardContent>
            </Card>

            <Button onClick={handleSave} disabled={saving} className="gradient-valoa text-primary-foreground">
              {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
              Save Preferences
            </Button>
          </>
        )}
      </div>
    </MainLayout>
  );
}
