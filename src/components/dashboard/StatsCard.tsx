import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart3, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

interface ProjectStats {
  avgCompletionDays: number | null;
  avgInstallDays: number | null;
  inspectionPassRate: number | null;
}

export function StatsCard() {
  const [stats, setStats] = useState<ProjectStats>({
    avgCompletionDays: null,
    avgInstallDays: null,
    inspectionPassRate: null,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      setLoading(true);
      try {
        // Fetch audit log entries for status transitions
        const { data: auditLog, error } = await supabase
          .from("project_status_audit_log")
          .select("project_id, department, from_status_key, to_status_key, created_at")
          .eq("department", "installs")
          .order("created_at", { ascending: true });

        if (error) throw error;

        if (!auditLog || auditLog.length === 0) {
          setLoading(false);
          return;
        }

        // Group by project
        const byProject = new Map<string, typeof auditLog>();
        for (const entry of auditLog) {
          const list = byProject.get(entry.project_id) || [];
          list.push(entry);
          byProject.set(entry.project_id, list);
        }

        // a. Avg completion: PENDING WELCOME CALL → COMPLETE
        const completionDays: number[] = [];
        // b. Avg install: PERMIT APPROVED → READY FOR INSPECTION
        const installDays: number[] = [];
        // c. Inspection pass rate: projects reaching COMPLETE without AHJ/Utility inspection failed
        let completedCount = 0;
        let passedCount = 0;

        for (const [, entries] of byProject) {
          let welcomeCallDate: Date | null = null;
          let permitApprovedDate: Date | null = null;
          let readyInspectionDate: Date | null = null;
          let completeDate: Date | null = null;
          let hadInspectionFail = false;

          for (const e of entries) {
            const toKey = (e.to_status_key || "").toUpperCase();
            const fromKey = (e.from_status_key || "").toUpperCase();

            // Track first PENDING WELCOME CALL entry
            if (toKey === "PENDING WELCOME CALL" && !welcomeCallDate) {
              welcomeCallDate = new Date(e.created_at);
            }
            // If from is PENDING WELCOME CALL, that's also a starting point
            if (fromKey === "PENDING WELCOME CALL" && !welcomeCallDate) {
              welcomeCallDate = new Date(e.created_at);
            }

            if (toKey === "PERMIT APPROVED" && !permitApprovedDate) {
              permitApprovedDate = new Date(e.created_at);
            }

            if (toKey === "READY FOR INSPECTION" && !readyInspectionDate) {
              readyInspectionDate = new Date(e.created_at);
            }

            if (toKey === "COMPLETE") {
              completeDate = new Date(e.created_at);
            }

            if (toKey === "AHJ INSPECTION FAILED" || toKey === "UTILITY INSPECTION FAILED") {
              hadInspectionFail = true;
            }
          }

          // Avg completion time
          if (welcomeCallDate && completeDate) {
            const days = Math.round(
              (completeDate.getTime() - welcomeCallDate.getTime()) / (1000 * 60 * 60 * 24)
            );
            if (days >= 0) completionDays.push(days);
          }

          // Avg install time
          if (permitApprovedDate && readyInspectionDate) {
            const days = Math.round(
              (readyInspectionDate.getTime() - permitApprovedDate.getTime()) / (1000 * 60 * 60 * 24)
            );
            if (days >= 0) installDays.push(days);
          }

          // Inspection pass rate
          if (completeDate) {
            completedCount++;
            if (!hadInspectionFail) passedCount++;
          }
        }

        setStats({
          avgCompletionDays:
            completionDays.length > 0
              ? Math.round(completionDays.reduce((a, b) => a + b, 0) / completionDays.length)
              : null,
          avgInstallDays:
            installDays.length > 0
              ? Math.round(installDays.reduce((a, b) => a + b, 0) / installDays.length)
              : null,
          inspectionPassRate:
            completedCount > 0 ? Math.round((passedCount / completedCount) * 100) : null,
        });
      } catch (err) {
        console.error("Error fetching stats:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchStats();
  }, []);

  const statItems = [
    {
      label: "Avg. Project Completion",
      value: stats.avgCompletionDays !== null ? `${stats.avgCompletionDays} days` : "—",
      sublabel: "Welcome Call → Complete",
    },
    {
      label: "Avg. Install Time",
      value: stats.avgInstallDays !== null ? `${stats.avgInstallDays} days` : "—",
      sublabel: "Permit Approved → Ready for Inspection",
    },
    {
      label: "Inspection Pass Rate",
      value: stats.inspectionPassRate !== null ? `${stats.inspectionPassRate}%` : "—",
      sublabel: "Completed without inspection failure",
    },
  ];

  return (
    <Card className="h-full">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <BarChart3 className="w-5 h-5 text-valoa-orange" />
          Performance Stats
        </CardTitle>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex justify-center py-6">
            <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <div className="space-y-4">
            {statItems.map((item) => (
              <div key={item.label} className="p-3 rounded-lg bg-muted/50">
                <div className="flex items-baseline justify-between">
                  <p className="text-sm font-medium">{item.label}</p>
                  <p className="text-xl font-bold text-foreground">{item.value}</p>
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">{item.sublabel}</p>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
