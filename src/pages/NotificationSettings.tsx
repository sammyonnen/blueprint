import { useState, useEffect, useCallback } from "react";
import { MainLayout } from "@/components/layout/MainLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Bell, Loader2, Save, Mail, Phone, Activity, Calendar, Wrench, FileCheck, DollarSign } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

// ─── Install statuses (21 steps) ────────────────────────────────
const INSTALL_MILESTONES = [
  { key: "INSTALL_PENDING_WELCOME_CALL", label: "Pending Welcome Call" },
  { key: "INSTALL_READY_FOR_SITE_SURVEY", label: "Ready for Site Survey" },
  { key: "INSTALL_SITE_SURVEY_SCHEDULED", label: "Site Survey Scheduled" },
  { key: "INSTALL_REVIEW_SITE_SURVEY", label: "Review Site Survey" },
  { key: "INSTALL_READY_FOR_DESIGN", label: "Ready for Design" },
  { key: "INSTALL_SUBMITTED_TO_DESIGN", label: "Submitted to Design" },
  { key: "INSTALL_DESIGN_PENDING_CUSTOMER_APPROVAL", label: "Design Pending Customer Approval" },
  { key: "INSTALL_PENDING_PERMIT", label: "Pending Permit" },
  { key: "INSTALL_ASSIGN_SCHEDULE_INSTALL", label: "Assign & Schedule Install" },
  { key: "INSTALL_INSTALL_SCHEDULED", label: "Install Scheduled" },
  { key: "INSTALL_INSTALL_IN_PROGRESS", label: "Install In Progress" },
  { key: "INSTALL_READY_FOR_INSPECTION", label: "Install Complete" },
  { key: "INSTALL_AHJ_INSPECTION_SCHEDULED", label: "AHJ Inspection Scheduled" },
  { key: "INSTALL_AHJ_INSPECTION_FAILED", label: "AHJ Inspection Failed" },
  { key: "INSTALL_AHJ_REINSP_SCHEDULED", label: "AHJ Re-Inspection Scheduled" },
  { key: "INSTALL_PENDING_UTILITY_SUBMISSION", label: "Pending Utility Submission" },
  { key: "INSTALL_UTILITY_INSP_REQUESTED", label: "Utility Inspection Requested" },
  { key: "INSTALL_UTILITY_INSPECTION_FAILED", label: "Utility Inspection Failed" },
  { key: "INSTALL_UTILITY_REINSP_REQUESTED", label: "Utility Re-Inspection Requested" },
  { key: "INSTALL_PENDING_FUNDING_M3", label: "Pending Funding (M3)" },
  { key: "INSTALL_COMPLETE", label: "Complete" },
] as const;

// ─── Permitting statuses (16 steps) ─────────────────────────────
const PERMITTING_MILESTONES = [
  { key: "PERMITTING_VERIFY_APPROVED_SYSTEM_SIZE", label: "Verify Approved System Size" },
  { key: "PERMITTING_AHJ_DISCOVERY", label: "AHJ Discovery" },
  { key: "PERMITTING_PENDING_DESIGN", label: "Pending Design" },
  { key: "PERMITTING_SUBMIT_TO_UTILITY", label: "Submit to Utility" },
  { key: "PERMITTING_SUBMIT_PERMIT_APPLICATION", label: "Submit Permit Application" },
  { key: "PERMITTING_PERMIT_APPLICATION_SUBMITTED", label: "Permit Application Submitted" },
  { key: "PERMITTING_PERMIT_APPROVED", label: "Permit Approved" },
  { key: "PERMITTING_SCHEDULE_SHUTOFF", label: "Schedule Shut-Off" },
  { key: "PERMITTING_PENDING_INSTALL", label: "Pending Install" },
  { key: "PERMITTING_VERIFY_SCHEDULE_AHJ_INSPECTION", label: "Verify/Schedule AHJ Inspection" },
  { key: "PERMITTING_AHJ_INSPECTION_SCHEDULED", label: "AHJ Inspection Scheduled" },
  { key: "PERMITTING_AHJ_INSPECTION_FAILED", label: "AHJ Inspection Failed" },
  { key: "PERMITTING_REQUEST_UTILITY_INSPECTION", label: "Request Utility Inspection" },
  { key: "PERMITTING_UTILITY_INSPECTION_REQUESTED", label: "Utility Inspection Requested" },
  { key: "PERMITTING_UTILITY_INSPECTION_FAILED", label: "Utility Inspection Failed" },
  { key: "PERMITTING_PTO_GRANTED", label: "PTO Granted" },
] as const;

// ─── Funding: Lightreach statuses (12 steps) ────────────────────
const FUNDING_LIGHTREACH_MILESTONES = [
  { key: "FUNDING_LR_SUBMIT_FOR_NTP", label: "Submit for NTP" },
  { key: "FUNDING_LR_NTP_SUBMITTED", label: "NTP Submitted" },
  { key: "FUNDING_LR_NTP_REJECTED", label: "NTP Rejected" },
  { key: "FUNDING_LR_PENDING_INSTALL", label: "Pending Install" },
  { key: "FUNDING_LR_SUBMIT_INSTALL_PACKAGE", label: "Submit Install Package" },
  { key: "FUNDING_LR_INSTALL_PACKAGE_SUBMITTED", label: "Install Package Submitted" },
  { key: "FUNDING_LR_INSTALL_PACKAGE_REJECTED", label: "Install Package Rejected" },
  { key: "FUNDING_LR_PENDING_PTO", label: "Pending PTO" },
  { key: "FUNDING_LR_SUBMIT_ACTIVATION_PACKAGE", label: "Submit Activation Package" },
  { key: "FUNDING_LR_ACTIVATION_PACKAGE_SUBMITTED", label: "Activation Package Submitted" },
  { key: "FUNDING_LR_ACTIVATION_PACKAGE_REJECTED", label: "Activation Package Rejected" },
  { key: "FUNDING_LR_COMPLETE", label: "Complete" },
] as const;

// ─── Funding: EnFin statuses (12 steps) ─────────────────────────
const FUNDING_ENFIN_MILESTONES = [
  { key: "FUNDING_EF_SUBMIT_CONTRACT", label: "Submit Contract" },
  { key: "FUNDING_EF_PENDING_DESIGN", label: "Pending Design" },
  { key: "FUNDING_EF_READY_FOR_M1", label: "Ready for M1" },
  { key: "FUNDING_EF_M1_SUBMITTED", label: "M1 Submitted" },
  { key: "FUNDING_EF_M1_REJECTED", label: "M1 Rejected" },
  { key: "FUNDING_EF_READY_FOR_M2", label: "Ready for M2" },
  { key: "FUNDING_EF_M2_SUBMITTED", label: "M2 Submitted" },
  { key: "FUNDING_EF_M2_REJECTED", label: "M2 Rejected" },
  { key: "FUNDING_EF_READY_FOR_M3", label: "Ready for M3" },
  { key: "FUNDING_EF_M3_SUBMITTED", label: "M3 Submitted" },
  { key: "FUNDING_EF_M3_REJECTED", label: "M3 Rejected" },
  { key: "FUNDING_EF_COMPLETE", label: "Complete" },
] as const;

// ─── Event milestones (unchanged) ───────────────────────────────
const EVENT_MILESTONES = [
  { key: "NEW_PROJECT", label: "New Project", description: "New project created via SubcontractorHub" },
  { key: "OUTBOUND_CALL_LOGGED", label: "Outbound Call Logged", description: "CX logs an outbound call" },
  { key: "PLANS_UPLOADED", label: "Plans Uploaded", description: "Design plans are uploaded to a project" },
  { key: "PLANS_APPROVED", label: "Plans Approved", description: "Customer approves design plans" },
  { key: "PLANS_REJECTED", label: "Plans Rejected", description: "Customer rejects plans" },
  { key: "EVENT_SCHEDULED", label: "Event Scheduled", description: "Site survey, install, or inspection scheduled" },
] as const;

const ALL_STATUS_MILESTONES = [
  ...INSTALL_MILESTONES,
  ...PERMITTING_MILESTONES,
  ...FUNDING_LIGHTREACH_MILESTONES,
  ...FUNDING_ENFIN_MILESTONES,
];

const ALL_MILESTONES = [...ALL_STATUS_MILESTONES, ...EVENT_MILESTONES];

type Prefs = Record<string, { sms: boolean; email: boolean }>;

function MilestoneTable({
  milestones,
  prefs,
  onToggle,
  onToggleAll,
  showDescription = false,
}: {
  milestones: readonly { key: string; label: string; description?: string }[];
  prefs: Prefs;
  onToggle: (key: string, channel: "sms" | "email") => void;
  onToggleAll: (channel: "sms" | "email", keys: string[]) => void;
  showDescription?: boolean;
}) {
  const keys = milestones.map(m => m.key);
  const allSms = milestones.every(m => prefs[m.key]?.sms);
  const allEmail = milestones.every(m => prefs[m.key]?.email);

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className={showDescription ? "w-[35%]" : "w-[60%]"}>Milestone</TableHead>
          {showDescription && <TableHead className="w-[30%]">Description</TableHead>}
          <TableHead className="text-center w-[15%]">
            <button
              onClick={() => onToggleAll("sms", keys)}
              className="inline-flex items-center gap-1.5 hover:text-foreground transition-colors"
            >
              <Phone className="w-3.5 h-3.5" />
              SMS
            </button>
          </TableHead>
          <TableHead className="text-center w-[15%]">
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
            {showDescription && (
              <TableCell className="text-xs text-muted-foreground">{m.description}</TableCell>
            )}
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
          <TableCell colSpan={showDescription ? 2 : 1} className="text-sm">Select All</TableCell>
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
            {/* Status Updates with Department Tabs */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Activity className="w-5 h-5" />
                  Status Updates
                </CardTitle>
                <p className="text-sm text-muted-foreground">
                  Get notified when a project reaches a specific status in any department.
                </p>
              </CardHeader>
              <CardContent>
                <Tabs defaultValue="install">
                  <TabsList className="mb-4">
                    <TabsTrigger value="install" className="gap-1.5">
                      <Wrench className="w-3.5 h-3.5" />
                      Install
                    </TabsTrigger>
                    <TabsTrigger value="permitting" className="gap-1.5">
                      <FileCheck className="w-3.5 h-3.5" />
                      Permitting
                    </TabsTrigger>
                    <TabsTrigger value="funding" className="gap-1.5">
                      <DollarSign className="w-3.5 h-3.5" />
                      Funding
                    </TabsTrigger>
                  </TabsList>

                  <TabsContent value="install">
                    <MilestoneTable
                      milestones={INSTALL_MILESTONES}
                      prefs={prefs}
                      onToggle={togglePref}
                      onToggleAll={toggleAllForKeys}
                    />
                  </TabsContent>

                  <TabsContent value="permitting">
                    <MilestoneTable
                      milestones={PERMITTING_MILESTONES}
                      prefs={prefs}
                      onToggle={togglePref}
                      onToggleAll={toggleAllForKeys}
                    />
                  </TabsContent>

                  <TabsContent value="funding">
                    <Tabs defaultValue="lightreach">
                      <TabsList className="mb-3">
                        <TabsTrigger value="lightreach">Lightreach</TabsTrigger>
                        <TabsTrigger value="enfin">EnFin</TabsTrigger>
                      </TabsList>
                      <TabsContent value="lightreach">
                        <MilestoneTable
                          milestones={FUNDING_LIGHTREACH_MILESTONES}
                          prefs={prefs}
                          onToggle={togglePref}
                          onToggleAll={toggleAllForKeys}
                        />
                      </TabsContent>
                      <TabsContent value="enfin">
                        <MilestoneTable
                          milestones={FUNDING_ENFIN_MILESTONES}
                          prefs={prefs}
                          onToggle={togglePref}
                          onToggleAll={toggleAllForKeys}
                        />
                      </TabsContent>
                    </Tabs>
                  </TabsContent>
                </Tabs>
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
                  showDescription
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
