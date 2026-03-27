import { useState, useEffect } from "react";
import { MainLayout } from "@/components/layout/MainLayout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Search, Loader2, Wrench } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { format, differenceInDays } from "date-fns";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { URGENCY_LEVELS } from "@/components/customer/CustomerPortalActions";

const URGENCY_ORDER: Record<string, number> = {
  Emergency: 0,
  Priority: 1,
  Standard: 2,
  Routine: 3,
};

interface ServiceCase {
  id: string;
  customer_id: string;
  project_id: string | null;
  case_type: string;
  priority: string | null;
  status: string | null;
  description: string;
  last_status_changed_at: string;
  completed_at: string | null;
  created_at: string | null;
  customer?: {
    id: string;
    first_name: string;
    last_name: string;
    address: string;
    city: string | null;
    state: string | null;
    zip: string | null;
  };
  project?: {
    id: string;
    inverter_name: string | null;
    adders: unknown;
    address: string | null;
    city: string | null;
    state: string | null;
    zip: string | null;
  };
}

const urgencyColor = (urgency: string | null): string => {
  switch (urgency) {
    case "Emergency": return "destructive";
    case "Priority": return "default";
    case "Standard": return "secondary";
    case "Routine": return "outline";
    default: return "outline";
  }
};

export default function ServiceCases() {
  const { user } = useAuth();
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [cases, setCases] = useState<ServiceCase[]>([]);
  const [selectedCase, setSelectedCase] = useState<ServiceCase | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [serviceCaseStatus, setServiceCaseStatus] = useState("");
  const [updatingCase, setUpdatingCase] = useState(false);

  useEffect(() => {
    fetchCases();
  }, []);

  const fetchCases = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("service_cases")
        .select(`
          id, customer_id, project_id, case_type, priority, status, description,
          last_status_changed_at, completed_at, created_at,
          customer:customers(id, first_name, last_name, address, city, state, zip),
          project:projects(id, inverter_name, adders, address, city, state, zip)
        `)
        .is("completed_at", null)
        .order("last_status_changed_at", { ascending: false });

      if (error) throw error;
      setCases((data as unknown as ServiceCase[]) || []);
    } catch (error: any) {
      toast.error("Error loading service cases: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateUrgency = async (caseId: string, newUrgency: string) => {
    const { error } = await supabase
      .from("service_cases")
      .update({ priority: newUrgency })
      .eq("id", caseId);
    if (error) {
      toast.error("Error updating urgency");
      return;
    }
    setCases(prev => prev.map(c => c.id === caseId ? { ...c, priority: newUrgency } : c));
    toast.success("Urgency updated");
  };

  const sortedCases = [...cases].sort((a, b) => {
    const aOrder = URGENCY_ORDER[a.priority || ""] ?? 99;
    const bOrder = URGENCY_ORDER[b.priority || ""] ?? 99;
    return aOrder - bOrder;
  });

  const filteredCases = sortedCases.filter(sc => {
    if (!search) return true;
    const s = search.toLowerCase();
    const c = sc.customer;
    if (!c) return false;
    return (
      `${c.first_name} ${c.last_name}`.toLowerCase().includes(s) ||
      (c.address || "").toLowerCase().includes(s) ||
      (sc.case_type || "").toLowerCase().includes(s)
    );
  });

  const handleUpdateStatus = async () => {
    if (!selectedCase) return;
    setUpdatingCase(true);
    try {
      const updates: Record<string, unknown> = {
        status: serviceCaseStatus,
        last_status_changed_at: new Date().toISOString(),
      };
      if (serviceCaseStatus === 'Complete' || serviceCaseStatus === 'Resolved') {
        updates.completed_at = new Date().toISOString();
      }
      const { error } = await supabase.from('service_cases').update(updates).eq('id', selectedCase.id);
      if (error) throw error;
      toast.success("Service case updated");
      setDetailOpen(false);
      fetchCases();
    } catch (error: any) {
      toast.error("Error updating: " + error.message);
    } finally {
      setUpdatingCase(false);
    }
  };

  if (loading) {
    return (
      <MainLayout>
        <div className="flex items-center justify-center h-screen">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="p-4 md:p-8 space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold">Service Cases</h1>
            <p className="text-muted-foreground">
              {filteredCases.length} open service case{filteredCases.length !== 1 ? "s" : ""}
            </p>
          </div>
        </div>

        {/* Search */}
        <div className="flex items-center gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search by name, address, or type..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
        </div>

        {/* Table */}
        <Card>
          <CardContent className="p-0">
            {filteredCases.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">No open service cases</p>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Urgency</TableHead>
                      <TableHead>Customer</TableHead>
                      <TableHead className="hidden md:table-cell">Address</TableHead>
                      <TableHead>Service Type</TableHead>
                      <TableHead className="hidden md:table-cell">Last Updated</TableHead>
                      <TableHead>Notes</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredCases.map((sc) => {
                      const c = sc.customer;
                      const p = sc.project;
                      if (!c) return null;
                      const days = differenceInDays(new Date(), new Date(sc.last_status_changed_at));
                      const address = p?.address || c.address || "—";
                      const cityState = [p?.city || c.city, p?.state || c.state].filter(Boolean).join(", ");

                      return (
                        <TableRow key={sc.id}>
                          <TableCell>
                            <Select
                              value={sc.priority || ""}
                              onValueChange={(val) => handleUpdateUrgency(sc.id, val)}
                            >
                              <SelectTrigger className="w-[120px] h-8 text-xs">
                                <SelectValue placeholder="Set">
                                  {sc.priority ? (
                                    <Badge variant={urgencyColor(sc.priority) as any} className="text-xs">
                                      {sc.priority}
                                    </Badge>
                                  ) : (
                                    <span className="text-muted-foreground">Set</span>
                                  )}
                                </SelectValue>
                              </SelectTrigger>
                              <SelectContent>
                                {URGENCY_LEVELS.map(u => (
                                  <SelectItem key={u} value={u}>{u}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </TableCell>
                          <TableCell>
                            <Link to={`/customers/${c.id}?tab=service`} className="block hover:text-primary transition-colors">
                              <div className="font-medium">{c.first_name} {c.last_name}</div>
                              <div className="text-xs text-muted-foreground md:hidden">{cityState}</div>
                            </Link>
                          </TableCell>
                          <TableCell className="hidden md:table-cell">
                            <div className="text-sm">{address}</div>
                            <div className="text-xs text-muted-foreground">{cityState}</div>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className="capitalize text-xs">
                              {sc.case_type}
                            </Badge>
                          </TableCell>
                          <TableCell className="hidden md:table-cell">
                            <div className="text-sm">
                              {format(new Date(sc.last_status_changed_at), "MMM d, yyyy")}
                            </div>
                            {days >= 4 && (
                              <Badge variant="destructive" className="text-xs mt-0.5">{days}d idle</Badge>
                            )}
                          </TableCell>
                          <TableCell className="max-w-[300px]">
                            <p
                              className="text-sm text-muted-foreground truncate cursor-pointer hover:text-foreground transition-colors"
                              onClick={() => {
                                setSelectedCase(sc);
                                setServiceCaseStatus(sc.status || "Open");
                                setDetailOpen(true);
                              }}
                            >
                              {sc.description}
                            </p>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Detail Dialog */}
      <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Service Case Details</DialogTitle>
          </DialogHeader>
          {selectedCase && (
            <div className="space-y-4">
              <div>
                <Label className="text-xs text-muted-foreground">Customer</Label>
                <p className="text-sm font-medium">{selectedCase.customer?.first_name} {selectedCase.customer?.last_name}</p>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Service Type</Label>
                <p className="text-sm capitalize">{selectedCase.case_type}</p>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">Description</Label>
                <p className="text-sm whitespace-pre-wrap">{selectedCase.description}</p>
              </div>
              <div>
                <Label>Status</Label>
                <Select value={serviceCaseStatus} onValueChange={setServiceCaseStatus}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {["Open", "In Progress", "Waiting on Customer", "Scheduled", "Resolved"].map(s => (
                      <SelectItem key={s} value={s}>{s}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button onClick={handleUpdateStatus} disabled={updatingCase} className="w-full">
                {updatingCase ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                Update Status
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </MainLayout>
  );
}
    return (
      <MainLayout>
        <div className="flex items-center justify-center h-screen">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="p-4 md:p-8 space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold">Service Cases</h1>
            <p className="text-muted-foreground">
              {filteredCases.length} open service case{filteredCases.length !== 1 ? "s" : ""}
            </p>
          </div>
        </div>

        {/* Search */}
        <div className="flex items-center gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search by name, address, or type..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
        </div>

        {/* Table */}
        <Card>
          <CardContent className="p-0">
            {filteredCases.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">No open service cases</p>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Urgency</TableHead>
                      <TableHead>Customer</TableHead>
                      <TableHead className="hidden md:table-cell">Address</TableHead>
                      <TableHead>Service Type</TableHead>
                      <TableHead className="hidden lg:table-cell">Inverter</TableHead>
                      <TableHead className="hidden lg:table-cell">Adders</TableHead>
                      <TableHead className="hidden md:table-cell">Last Updated</TableHead>
                      <TableHead>Notes</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredCases.map((sc) => {
                      const c = sc.customer;
                      const p = sc.project;
                      if (!c) return null;
                      const days = differenceInDays(new Date(), new Date(sc.last_status_changed_at));
                      const address = p?.address || c.address || "—";
                      const cityState = [p?.city || c.city, p?.state || c.state].filter(Boolean).join(", ");

                      return (
                        <TableRow key={sc.id}>
                          <TableCell>
                            <Select
                              value={sc.priority || ""}
                              onValueChange={(val) => handleUpdateUrgency(sc.id, val)}
                            >
                              <SelectTrigger className="w-[120px] h-8 text-xs">
                                <SelectValue placeholder="Set">
                                  {sc.priority ? (
                                    <Badge variant={urgencyColor(sc.priority) as any} className="text-xs">
                                      {sc.priority}
                                    </Badge>
                                  ) : (
                                    <span className="text-muted-foreground">Set</span>
                                  )}
                                </SelectValue>
                              </SelectTrigger>
                              <SelectContent>
                                {URGENCY_LEVELS.map(u => (
                                  <SelectItem key={u} value={u}>{u}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </TableCell>
                          <TableCell>
                            <Link to={`/customers/${c.id}`} className="block hover:text-primary transition-colors">
                              <div className="font-medium">{c.first_name} {c.last_name}</div>
                              <div className="text-xs text-muted-foreground md:hidden">{cityState}</div>
                            </Link>
                          </TableCell>
                          <TableCell className="hidden md:table-cell">
                            <div className="text-sm">{address}</div>
                            <div className="text-xs text-muted-foreground">{cityState}</div>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className="capitalize text-xs">
                              {sc.case_type}
                            </Badge>
                          </TableCell>
                          <TableCell className="hidden lg:table-cell text-sm">
                            {p?.inverter_name || "—"}
                          </TableCell>
                          <TableCell className="hidden lg:table-cell text-sm max-w-[200px] truncate">
                            {formatAdders(p?.adders)}
                          </TableCell>
                          <TableCell className="hidden md:table-cell">
                            <div className="text-sm">
                              {format(new Date(sc.last_status_changed_at), "MMM d, yyyy")}
                            </div>
                            {days >= 4 && (
                              <Badge variant="destructive" className="text-xs mt-0.5">{days}d idle</Badge>
                            )}
                          </TableCell>
                          <TableCell className="max-w-[250px]">
                            <p className="text-sm text-muted-foreground truncate">{sc.description}</p>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </MainLayout>
  );
}
