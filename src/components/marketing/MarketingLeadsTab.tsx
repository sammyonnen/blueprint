import { useState, useEffect, useMemo } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ArrowUpDown, Loader2, Search, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { format, parseISO } from "date-fns";
import { useNavigate } from "react-router-dom";

const STATUS_COLORS: Record<string, string> = {
  "New Lead": "#8b5cf6",
  "Scheduled": "#3b82f6",
  "Re-Scheduled": "#a78bfa",
  "Confirmed Appointment": "#22c55e",
  "Left VM": "#f59e0b",
  "Follow Up": "#0ea5e9",
  "Not Interested": "#ef4444",
  "Bad - Unqualified Lead": "#dc2626",
  "DNC - Didn't Req Info": "#6b7280",
  "Still Pitching": "#f97316",
  "Needs to Reschedule": "#eab308",
};

interface LeadRecord {
  id: string;
  first_name: string;
  last_name: string;
  address: string;
  city: string | null;
  state: string | null;
  phone: string | null;
  email: string | null;
  lead_status: string | null;
  office: string | null;
  created_at: string | null;
  lead_source?: { name: string } | null;
  assigned_rep_name?: string | null;
}

type SortField = 'name' | 'created_at' | 'status';
type SortDir = 'asc' | 'desc';

export function MarketingLeadsTab() {
  const navigate = useNavigate();
  const [leads, setLeads] = useState<LeadRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [repFilter, setRepFilter] = useState("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [sortField, setSortField] = useState<SortField>("created_at");
  const [sortDir, setSortDir] = useState<SortDir>("desc");

  useEffect(() => {
    fetchLeads();
  }, []);

  const fetchLeads = async () => {
    setLoading(true);
    // Fetch leads and their appointments to get assigned rep info
    const [leadsRes, repsRes] = await Promise.all([
      supabase
        .from("customers")
        .select("id, first_name, last_name, address, city, state, phone, email, lead_status, office, created_at, lead_source:lead_sources(name)")
        .eq("is_lead", true)
        .order("created_at", { ascending: false })
        .limit(500),
      supabase
        .from("appointments")
        .select("customer_id, assigned_rep")
        .not("assigned_rep", "is", null),
    ]);

    // Build customer -> rep map (latest appointment rep)
    const repMap = new Map<string, string>();
    (repsRes.data || []).forEach((a: any) => {
      if (a.customer_id && a.assigned_rep) {
        repMap.set(a.customer_id, a.assigned_rep);
      }
    });

    const enriched = ((leadsRes.data as any) || []).map((l: any) => ({
      ...l,
      assigned_rep_name: repMap.get(l.id) || null,
    }));

    setLeads(enriched);
    setLoading(false);
  };

  const statuses = useMemo(() =>
    [...new Set(leads.map(l => l.lead_status).filter(Boolean))] as string[],
    [leads]
  );

  const reps = useMemo(() =>
    [...new Set(leads.map(l => l.assigned_rep_name).filter(Boolean))] as string[],
    [leads]
  );

  const filtered = useMemo(() => {
    let result = leads.filter(l => {
      const matchSearch = !search ||
        `${l.first_name} ${l.last_name}`.toLowerCase().includes(search.toLowerCase()) ||
        l.address?.toLowerCase().includes(search.toLowerCase()) ||
        l.phone?.includes(search) ||
        l.email?.toLowerCase().includes(search.toLowerCase());
      const matchStatus = statusFilter === "all" || l.lead_status === statusFilter;
      const matchRep = repFilter === "all" || l.assigned_rep_name === repFilter;
      let matchDate = true;
      if (startDate && l.created_at) {
        matchDate = l.created_at >= `${startDate}T00:00:00`;
      }
      if (matchDate && endDate && l.created_at) {
        matchDate = l.created_at <= `${endDate}T23:59:59`;
      }
      return matchSearch && matchStatus && matchRep && matchDate;
    });

    // Sort
    result.sort((a, b) => {
      let aVal: string = "";
      let bVal: string = "";
      switch (sortField) {
        case "name":
          aVal = `${a.first_name} ${a.last_name}`;
          bVal = `${b.first_name} ${b.last_name}`;
          break;
        case "created_at":
          aVal = a.created_at || "";
          bVal = b.created_at || "";
          break;
        case "status":
          aVal = a.lead_status || "";
          bVal = b.lead_status || "";
          break;
      }
      const cmp = aVal.localeCompare(bVal);
      return sortDir === "asc" ? cmp : -cmp;
    });

    return result;
  }, [leads, search, statusFilter, repFilter, startDate, endDate, sortField, sortDir]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir(d => d === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortDir("asc");
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Users className="w-5 h-5" />
          All Leads ({filtered.length})
        </CardTitle>
        <CardDescription>Leads from all sources</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-3 flex-wrap">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search by name, address, phone, email..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="All Statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              {statuses.sort().map(s => (
                <SelectItem key={s} value={s}>{s}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={repFilter} onValueChange={setRepFilter}>
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="All Reps" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Reps</SelectItem>
              {reps.sort().map(r => (
                <SelectItem key={r} value={r}>{r}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="w-[150px]" placeholder="Start date" />
          <Input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="w-[150px]" placeholder="End date" />
        </div>

        {/* Table */}
        <ScrollArea className="max-h-[600px]">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>
                  <Button variant="ghost" size="sm" className="h-8 px-2" onClick={() => handleSort("name")}>
                    Name <ArrowUpDown className="ml-1 w-3 h-3" />
                  </Button>
                </TableHead>
                <TableHead>Address</TableHead>
                <TableHead>
                  <Button variant="ghost" size="sm" className="h-8 px-2" onClick={() => handleSort("status")}>
                    Status <ArrowUpDown className="ml-1 w-3 h-3" />
                  </Button>
                </TableHead>
                <TableHead>Source</TableHead>
                <TableHead>Assigned Rep</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>
                  <Button variant="ghost" size="sm" className="h-8 px-2" onClick={() => handleSort("created_at")}>
                    Added <ArrowUpDown className="ml-1 w-3 h-3" />
                  </Button>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                    No leads found
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map(lead => (
                  <TableRow
                    key={lead.id}
                    className="cursor-pointer hover:bg-muted/50"
                    onClick={() => navigate(`/customers/${lead.id}`)}
                  >
                    <TableCell className="font-medium">
                      {lead.first_name} {lead.last_name}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground max-w-[200px] truncate">
                      {lead.address}{lead.city ? `, ${lead.city}` : ""}{lead.state ? `, ${lead.state}` : ""}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="secondary"
                        className="text-xs"
                        style={{
                          backgroundColor: `${STATUS_COLORS[lead.lead_status || ""] || "#6b7280"}20`,
                          color: STATUS_COLORS[lead.lead_status || ""] || "#6b7280",
                        }}
                      >
                        {lead.lead_status || "—"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {(lead.lead_source as any)?.name || "—"}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {lead.assigned_rep_name || "—"}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {lead.phone || "—"}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {lead.created_at ? format(parseISO(lead.created_at), "MMM d, yyyy") : "—"}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
