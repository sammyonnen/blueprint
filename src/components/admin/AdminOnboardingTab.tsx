import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Search, Loader2, Check, Circle, AlertTriangle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { format, differenceInDays } from "date-fns";
import { OnboardingProfileDrawer } from "./OnboardingProfileDrawer";

interface OnboardingSub {
  id: string;
  company_name: string;
  contact_name: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  service_area: string | null;
  onboarding_step1_complete: boolean;
  onboarding_step2_complete: boolean;
  onboarding_step3_complete: boolean;
  onboarding_step4_complete: boolean;
  onboarding_step5_complete: boolean;
  onboarding_complete: boolean;
  insurance_verified: boolean;
  contract_status: string | null;
  updated_at: string | null;
  general_liability_exp: string | null;
  workers_comp_exp: string | null;
  auto_insurance_exp: string | null;
  [key: string]: any;
}

function getInsuranceWarning(sub: OnboardingSub): 'expired' | 'expiring' | null {
  const now = new Date();
  const dates = [sub.general_liability_exp, sub.workers_comp_exp, sub.auto_insurance_exp].filter(Boolean);
  for (const d of dates) {
    const exp = new Date(d!);
    if (exp <= now) return 'expired';
  }
  for (const d of dates) {
    const exp = new Date(d!);
    if (differenceInDays(exp, now) <= 30) return 'expiring';
  }
  return null;
}

function getOnboardingStatus(sub: OnboardingSub): { label: string; variant: 'default' | 'secondary' | 'outline'; className: string } {
  if (sub.onboarding_complete) return { label: 'Complete', variant: 'default', className: '' };
  if (sub.access_override) return { label: 'Override', variant: 'secondary', className: 'bg-amber-500/20 text-amber-400 border-amber-500/30' };
  const anyStarted = sub.onboarding_step1_complete || sub.onboarding_step2_complete ||
    sub.onboarding_step3_complete || sub.onboarding_step4_complete || sub.onboarding_step5_complete;
  if (!anyStarted) return { label: 'Not Started', variant: 'outline', className: 'text-muted-foreground' };
  return { label: 'Incomplete', variant: 'secondary', className: '' };
}

export function AdminOnboardingTab() {
  const [search, setSearch] = useState("");
  const [subs, setSubs] = useState<OnboardingSub[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSub, setSelectedSub] = useState<OnboardingSub | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => { fetchSubs(); }, []);

  const fetchSubs = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('subcontractors')
      .select('*')
      .order('company_name');
    if (error) {
      toast.error("Error loading subcontractors");
    } else {
      setSubs((data as unknown as OnboardingSub[]) || []);
    }
    setLoading(false);
  };

  const toggleInsuranceVerified = async (sub: OnboardingSub) => {
    const newVal = !sub.insurance_verified;
    const { error } = await supabase
      .from('subcontractors')
      .update({ insurance_verified: newVal } as any)
      .eq('id', sub.id);
    if (error) {
      toast.error("Error updating");
      return;
    }
    setSubs(prev => prev.map(s => s.id === sub.id ? { ...s, insurance_verified: newVal } : s));
    toast.success(newVal ? "Insurance verified" : "Insurance unverified");
  };

  const filtered = subs.filter(s => {
    if (!search) return true;
    const q = search.toLowerCase();
    return s.company_name.toLowerCase().includes(q) ||
      (s.contact_name || "").toLowerCase().includes(q);
  });

  const sorted = [...filtered].sort((a, b) => {
    if (a.onboarding_complete !== b.onboarding_complete) {
      return a.onboarding_complete ? 1 : -1;
    }
    return new Date(b.updated_at || 0).getTime() - new Date(a.updated_at || 0).getTime();
  });

  const StepDots = ({ sub }: { sub: OnboardingSub }) => {
    const steps = [
      sub.onboarding_step1_complete,
      sub.onboarding_step2_complete,
      sub.onboarding_step3_complete,
      sub.onboarding_step4_complete,
      sub.onboarding_step5_complete,
    ];
    return (
      <div className="flex items-center gap-1">
        {steps.map((complete, i) => (
          complete ? (
            <Check key={i} className="w-4 h-4 text-green-500" />
          ) : (
            <Circle key={i} className="w-3.5 h-3.5 text-muted-foreground/40" />
          )
        ))}
      </div>
    );
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          placeholder="Search by company or contact name..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Company</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead>Progress</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Insurance</TableHead>
                  <TableHead>Contract</TableHead>
                  <TableHead className="hidden md:table-cell">Last Updated</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sorted.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                      No subcontractors found
                    </TableCell>
                  </TableRow>
                ) : sorted.map(sub => {
                  const insuranceWarn = getInsuranceWarning(sub);
                  const status = getOnboardingStatus(sub);
                  return (
                    <TableRow
                      key={sub.id}
                      className="cursor-pointer hover:bg-muted/50"
                      onClick={() => { setSelectedSub(sub); setDrawerOpen(true); }}
                    >
                      <TableCell className="font-medium">{sub.company_name}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{sub.contact_name || "—"}</TableCell>
                      <TableCell><StepDots sub={sub} /></TableCell>
                      <TableCell>
                        <Badge variant={status.variant} className={`text-xs ${status.className}`}>
                          {status.label}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Switch
                            checked={sub.insurance_verified}
                            onCheckedChange={() => toggleInsuranceVerified(sub)}
                            onClick={(e) => e.stopPropagation()}
                          />
                          {insuranceWarn === 'expired' && (
                            <AlertTriangle className="w-4 h-4 text-destructive" />
                          )}
                          {insuranceWarn === 'expiring' && (
                            <AlertTriangle className="w-4 h-4 text-amber-500" />
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-xs">
                          {sub.contract_status || "Not Sent"}
                        </Badge>
                      </TableCell>
                      <TableCell className="hidden md:table-cell text-sm text-muted-foreground">
                        {sub.updated_at ? format(new Date(sub.updated_at), "MMM d, yyyy") : "—"}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <OnboardingProfileDrawer
        sub={selectedSub}
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        onRefresh={fetchSubs}
      />
    </div>
  );
}
