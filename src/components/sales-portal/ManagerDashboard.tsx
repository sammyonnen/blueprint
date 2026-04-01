import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { BarChart3, TrendingUp, Users, Award, CalendarCheck, CalendarX } from "lucide-react";
import { parseISO, isSameMonth, isSameYear, startOfYear } from "date-fns";

interface ManagerDashboardProps {
  appointments: any[];
  projects: any[];
  assignedRepEmails: string[];
  repNames: Map<string, string>; // email -> name
  salesReps: any[];
  salesOrgs: any[];
  payments: any[];
}

const INSTALL_STATUSES_FOR_M1 = [
  'PENDING WELCOME CALL', 'READY FOR SITE SURVEY', 'SITE SURVEY SCHEDULED', 'REVIEW SITE SURVEY',
  'READY FOR DESIGN', 'SUBMITTED TO DESIGN', 'PENDING PERMIT', 'ASSIGN & SCHEDULE INSTALL',
  'ORDER MATERIALS', 'INSTALL SCHEDULED', 'INSTALL IN PROGRESS', 'READY FOR INSPECTION',
  'AHJ INSPECTION SCHEDULED', 'PENDING CONTRACT APPROVAL', 'AHJ INSPECTION FAILED',
  'AHJ RE-INSP. SCHEDULED', 'PENDING UTILITY SUBMISSION', 'UTILITY INSP. REQUESTED',
  'UTILITY INSPECTION FAILED', 'UTILITY RE-INSP. SCHEDULED', 'PENDING PTO',
  'PENDING FUNDING (M3)', 'COMPLETE'
];

export function ManagerDashboard({
  appointments,
  projects,
  assignedRepEmails,
  repNames,
  salesReps,
  salesOrgs,
  payments,
}: ManagerDashboardProps) {
  const now = new Date();

  const stats = useMemo(() => {
    const mtdAppts = appointments.filter(a => {
      const d = parseISO(a.scheduled_at);
      return isSameMonth(d, now) && isSameYear(d, now);
    });
    const ytdAppts = appointments.filter(a => {
      const d = parseISO(a.scheduled_at);
      return isSameYear(d, now);
    });

    const mtdSet = mtdAppts.length;
    const mtdSat = mtdAppts.filter(a => a.status === 'Sat' || a.status === 'Sale' || a.status === 'Solar').length;
    const mtdNoShow = mtdAppts.filter(a => a.status === 'No Show').length;
    const mtdSold = mtdAppts.filter(a => a.status === 'Sale' || a.status === 'Solar').length;

    const ytdSet = ytdAppts.length;
    const ytdSat = ytdAppts.filter(a => a.status === 'Sat' || a.status === 'Sale' || a.status === 'Solar').length;
    const ytdNoShow = ytdAppts.filter(a => a.status === 'No Show').length;
    const ytdSold = ytdAppts.filter(a => a.status === 'Sale' || a.status === 'Solar').length;

    const closeRate = mtdSat > 0 ? ((mtdSold / mtdSat) * 100).toFixed(1) : '0.0';
    const ytdCloseRate = ytdSat > 0 ? ((ytdSold / ytdSat) * 100).toFixed(1) : '0.0';

    return { mtdSet, mtdSat, mtdNoShow, mtdSold, ytdSet, ytdSat, ytdNoShow, ytdSold, closeRate, ytdCloseRate };
  }, [appointments]);

  // Team commission total
  const teamCommission = useMemo(() => {
    let total = 0;
    const installScheduledIdx = INSTALL_STATUSES_FOR_M1.indexOf('INSTALL SCHEDULED');

    projects.forEach(p => {
      const rep = salesReps.find(r => r.name?.toLowerCase() === p.sales_rep_name?.toLowerCase());
      let redline = rep?.redline || 0;
      if (!redline && rep?.sales_org_id) {
        const org = salesOrgs.find(o => o.id === rep.sales_org_id);
        redline = org?.redline || 0;
      }
      const netPpw = p.net_ppw || 0;
      const systemSize = p.system_size || 0;
      const commission = (netPpw - redline) * systemSize * 1000;
      if (commission > 0) total += commission;
    });
    return total;
  }, [projects, salesReps, salesOrgs]);

  // Rep leaderboard
  const leaderboard = useMemo(() => {
    const repStats = new Map<string, { name: string; sold: number; revenue: number; kw: number }>();
    
    assignedRepEmails.forEach(email => {
      const name = repNames.get(email) || email;
      repStats.set(email, { name, sold: 0, revenue: 0, kw: 0 });
    });

    projects.forEach(p => {
      const repEmail = p.sales_rep_email?.toLowerCase();
      if (!repEmail) return;
      const entry = repStats.get(repEmail);
      if (!entry) return;
      if (p.deal_status === 'Active' || p.deal_status === 'Complete') {
        entry.sold += 1;
        entry.revenue += p.contract_value || 0;
        entry.kw += p.system_size || 0;
      }
    });

    return Array.from(repStats.values()).sort((a, b) => b.revenue - a.revenue);
  }, [projects, assignedRepEmails, repNames]);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <BarChart3 className="w-5 h-5 text-primary" />
        <h2 className="text-xl font-bold">Team Dashboard</h2>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Card>
          <CardContent className="p-4 text-center">
            <CalendarCheck className="w-5 h-5 mx-auto mb-1 text-primary" />
            <p className="text-2xl font-bold">{stats.mtdSet}</p>
            <p className="text-xs text-muted-foreground">MTD Set</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <Users className="w-5 h-5 mx-auto mb-1 text-sky-400" />
            <p className="text-2xl font-bold">{stats.mtdSat}</p>
            <p className="text-xs text-muted-foreground">MTD Sat</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <CalendarX className="w-5 h-5 mx-auto mb-1 text-destructive" />
            <p className="text-2xl font-bold">{stats.mtdNoShow}</p>
            <p className="text-xs text-muted-foreground">MTD No Show</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <TrendingUp className="w-5 h-5 mx-auto mb-1 text-green-500" />
            <p className="text-2xl font-bold">{stats.closeRate}%</p>
            <p className="text-xs text-muted-foreground">MTD Close Rate</p>
          </CardContent>
        </Card>
      </div>

      {/* YTD Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-lg font-bold">{stats.ytdSet}</p>
            <p className="text-xs text-muted-foreground">YTD Set</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-lg font-bold">{stats.ytdSat}</p>
            <p className="text-xs text-muted-foreground">YTD Sat</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-lg font-bold">{stats.ytdNoShow}</p>
            <p className="text-xs text-muted-foreground">YTD No Show</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-lg font-bold">{stats.ytdCloseRate}%</p>
            <p className="text-xs text-muted-foreground">YTD Close Rate</p>
          </CardContent>
        </Card>
      </div>

      {/* Team Commission */}
      <Card className="border-sisu-orange/30">
        <CardContent className="p-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Award className="w-6 h-6 text-sisu-orange" />
            <div>
              <p className="text-sm text-muted-foreground">Total Team Revenue Pipeline</p>
              <p className="text-2xl font-bold text-sisu-orange">
                ${teamCommission.toLocaleString(undefined, { maximumFractionDigits: 0 })}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Rep Leaderboard */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Award className="w-4 h-4" />
            Rep Leaderboard
          </CardTitle>
          <CardDescription>Ranked by revenue</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>#</TableHead>
                  <TableHead>Rep</TableHead>
                  <TableHead className="text-right">Deals</TableHead>
                  <TableHead className="text-right">kW</TableHead>
                  <TableHead className="text-right">Revenue</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {leaderboard.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center text-muted-foreground py-8">No reps assigned</TableCell>
                  </TableRow>
                ) : leaderboard.map((rep, idx) => (
                  <TableRow key={rep.name}>
                    <TableCell className="font-bold text-muted-foreground">{idx + 1}</TableCell>
                    <TableCell className="font-semibold">{rep.name}</TableCell>
                    <TableCell className="text-right">{rep.sold}</TableCell>
                    <TableCell className="text-right">{rep.kw.toFixed(1)}</TableCell>
                    <TableCell className="text-right font-semibold">
                      ${rep.revenue.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
