import { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowUpDown, Search, ChevronLeft, ChevronRight } from "lucide-react";
import { format, parseISO } from "date-fns";

interface Appointment {
  id: string;
  customer_id: string | null;
  scheduled_at: string;
  location: string | null;
  lead_source: string | null;
  status: string | null;
  call_center_notes?: string | null;
  assigned_rep?: string | null;
  notes?: string | null;
  customers?: {
    first_name: string;
    last_name: string;
  } | null;
}

interface AppointmentsTableProps {
  appointments: Appointment[];
}

type SortField = 'name' | 'scheduled_at' | 'status' | 'location';
type SortDirection = 'asc' | 'desc';

const STATUS_COLORS: Record<string, string> = {
  "Sold": "#22c55e",
  "Solar": "#22c55e",
  "Sale": "#22c55e",
  "Sat": "#3b82f6",
  "No Show": "#ef4444",
  "Canceled": "#f59e0b",
  "Scheduled": "#8b5cf6",
  "scheduled": "#8b5cf6",
  "completed": "#22c55e",
  "DQ": "#dc2626",
  "No Sale": "#f97316",
  "Credit Fail": "#f97316",
  "Virtual": "#0ea5e9",
  "Re-Scheduled": "#a78bfa",
  "Reschedule - CC": "#6366f1",
  "Reschedule - SR": "#818cf8",
  "Unknown": "#6b7280",
};

function getStatusColor(status: string): string {
  return STATUS_COLORS[status] || "#6b7280";
}

function getCustomerName(appt: Appointment): string {
  if (appt.customers) {
    return `${appt.customers.first_name} ${appt.customers.last_name}`.trim();
  }
  // Fallback to notes if it contains Monday Item name
  if (appt.notes?.startsWith('Monday Item:')) {
    return appt.notes.replace('Monday Item:', '').split('\n')[0].trim();
  }
  return 'Unknown';
}

export function AppointmentsTable({ appointments }: AppointmentsTableProps) {
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [repFilter, setRepFilter] = useState<string>("all");
  const [dateStart, setDateStart] = useState("");
  const [dateEnd, setDateEnd] = useState("");
  const [sortField, setSortField] = useState<SortField>("scheduled_at");
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc");
  const [page, setPage] = useState(1);
  const pageSize = 20;

  // Get unique statuses for filter
  const uniqueStatuses = useMemo(() => {
    const statuses = new Set(appointments.map(a => a.status).filter(Boolean) as string[]);
    return Array.from(statuses).sort();
  }, [appointments]);

  const uniqueReps = useMemo(() => {
    const reps = new Set(appointments.map(a => a.assigned_rep).filter(Boolean) as string[]);
    return Array.from(reps).sort();
  }, [appointments]);

  // Deduplicate by customer - show best record per customer
  const deduplicatedAppointments = useMemo(() => {
    // Filter out appointments without customer
    const validAppointments = appointments.filter(appt => appt.customer_id);
    
    // Helper to score an appointment for quality (higher is better)
    const getQualityScore = (appt: Appointment): number => {
      let score = 0;
      if (appt.customer_id) score += 100;
      if (appt.location && /\d/.test(appt.location)) score += 50;
      if (appt.location && appt.location.trim()) score += 10;
      return score;
    };
    
    const customerMap = new Map<string, Appointment>();
    
    validAppointments.forEach(appt => {
      const key = appt.customer_id!;
      const existing = customerMap.get(key);
      
      if (!existing) {
        customerMap.set(key, appt);
      } else {
        const existingScore = getQualityScore(existing);
        const newScore = getQualityScore(appt);
        
        if (newScore > existingScore) {
          customerMap.set(key, appt);
        } else if (newScore === existingScore) {
          // Same quality, prefer more recent date
          if (appt.scheduled_at > existing.scheduled_at) {
            customerMap.set(key, appt);
          }
        }
      }
    });
    
    return Array.from(customerMap.values());
  }, [appointments]);

  // Filter and sort appointments
  const filteredAppointments = useMemo(() => {
    let filtered = [...deduplicatedAppointments];

    // Search filter
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(a => {
        const name = getCustomerName(a).toLowerCase();
        return name.includes(term) ||
          a.location?.toLowerCase().includes(term) ||
          a.assigned_rep?.toLowerCase().includes(term);
      });
    }

    // Status filter
    if (statusFilter !== "all") {
      filtered = filtered.filter(a => a.status === statusFilter);
    }

    // Rep filter
    if (repFilter !== "all") {
      filtered = filtered.filter(a => a.assigned_rep === repFilter);
    }

    // Date range filter
    if (dateStart) {
      filtered = filtered.filter(a => a.scheduled_at >= `${dateStart}T00:00:00`);
    }
    if (dateEnd) {
      filtered = filtered.filter(a => a.scheduled_at <= `${dateEnd}T23:59:59`);
    }

    // Sort
    filtered.sort((a, b) => {
      let aVal: string | null = null;
      let bVal: string | null = null;

      switch (sortField) {
        case 'name':
          aVal = getCustomerName(a);
          bVal = getCustomerName(b);
          break;
        case 'scheduled_at':
          aVal = a.scheduled_at;
          bVal = b.scheduled_at;
          break;
        case 'status':
          aVal = a.status;
          bVal = b.status;
          break;
        case 'location':
          aVal = a.location;
          bVal = b.location;
          break;
      }

      if (!aVal && !bVal) return 0;
      if (!aVal) return sortDirection === 'asc' ? 1 : -1;
      if (!bVal) return sortDirection === 'asc' ? -1 : 1;

      const comparison = aVal.localeCompare(bVal);
      return sortDirection === 'asc' ? comparison : -comparison;
    });

    return filtered;
  }, [deduplicatedAppointments, searchTerm, statusFilter, repFilter, dateStart, dateEnd, sortField, sortDirection]);

  // Pagination
  const totalPages = Math.ceil(filteredAppointments.length / pageSize);
  const paginatedAppointments = filteredAppointments.slice((page - 1) * pageSize, page * pageSize);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
    setPage(1);
  };

  const handleRowClick = (customerId: string | null) => {
    if (customerId) {
      navigate(`/customers/${customerId}`);
    }
  };

  const formatDateTime = (dateStr: string) => {
    try {
      const date = parseISO(dateStr);
      // Check if time is midnight UTC (00:00:00) which indicates no actual time was set
      const hours = date.getUTCHours();
      const minutes = date.getUTCMinutes();
      const hasTime = hours !== 0 || minutes !== 0;
      
      // Format time directly from UTC values to avoid timezone conversion
      let formattedTime = "";
      if (hasTime) {
        const hour12 = hours % 12 || 12;
        const ampm = hours >= 12 ? 'PM' : 'AM';
        const minuteStr = minutes.toString().padStart(2, '0');
        formattedTime = `${hour12}:${minuteStr} ${ampm}`;
      }
      
      return {
        date: format(date, "MMM d, yyyy"),
        time: formattedTime
      };
    } catch {
      return { date: "-", time: "" };
    }
  };

  const truncateText = (text: string | null | undefined, maxLength: number) => {
    if (!text) return "-";
    if (text.length <= maxLength) return text;
    return text.substring(0, maxLength) + "...";
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>All Appointments</CardTitle>
        <CardDescription>Click on a row to view customer record</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-3 flex-wrap">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search by name, location, or rep..."
              value={searchTerm}
              onChange={(e) => { setSearchTerm(e.target.value); setPage(1); }}
              className="pl-9"
            />
          </div>
          <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(1); }}>
            <SelectTrigger className="w-full sm:w-[180px]">
              <SelectValue placeholder="Filter by status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              {uniqueStatuses.map(status => (
                <SelectItem key={status} value={status}>{status}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={repFilter} onValueChange={(v) => { setRepFilter(v); setPage(1); }}>
            <SelectTrigger className="w-full sm:w-[180px]">
              <SelectValue placeholder="All Reps" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Reps</SelectItem>
              {uniqueReps.map(rep => (
                <SelectItem key={rep} value={rep}>{rep}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input type="date" value={dateStart} onChange={(e) => { setDateStart(e.target.value); setPage(1); }} className="w-[150px]" placeholder="Start" />
          <Input type="date" value={dateEnd} onChange={(e) => { setDateEnd(e.target.value); setPage(1); }} className="w-[150px]" placeholder="End" />
        </div>

        {/* Table */}
        <div className="rounded-md border overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>
                  <Button variant="ghost" size="sm" className="h-8 px-2" onClick={() => handleSort('name')}>
                    Name
                    <ArrowUpDown className="ml-1 w-3 h-3" />
                  </Button>
                </TableHead>
                <TableHead>Address</TableHead>
                <TableHead>Lead Source</TableHead>
                <TableHead>
                  <Button variant="ghost" size="sm" className="h-8 px-2" onClick={() => handleSort('scheduled_at')}>
                    Date
                    <ArrowUpDown className="ml-1 w-3 h-3" />
                  </Button>
                </TableHead>
                <TableHead>Time</TableHead>
                <TableHead>Assigned Rep</TableHead>
                <TableHead>Call Center Notes</TableHead>
                <TableHead>
                  <Button variant="ghost" size="sm" className="h-8 px-2" onClick={() => handleSort('status')}>
                    Status
                    <ArrowUpDown className="ml-1 w-3 h-3" />
                  </Button>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedAppointments.map((appt) => {
                const { date, time } = formatDateTime(appt.scheduled_at);
                return (
                  <TableRow 
                    key={appt.id}
                    className={appt.customer_id ? "cursor-pointer hover:bg-muted/50" : "opacity-70"}
                    onClick={() => handleRowClick(appt.customer_id)}
                    title={appt.customer_id ? "Click to view customer record" : "No linked customer record"}
                  >
                    <TableCell className="font-medium">{getCustomerName(appt)}</TableCell>
                    <TableCell className="max-w-[180px] truncate text-sm text-muted-foreground">
                      {appt.location || "-"}
                    </TableCell>
                    <TableCell className="text-sm">{appt.lead_source || "-"}</TableCell>
                    <TableCell className="text-sm whitespace-nowrap">{date}</TableCell>
                    <TableCell className="text-sm whitespace-nowrap">{time || "-"}</TableCell>
                    <TableCell className="text-sm">{appt.assigned_rep || "-"}</TableCell>
                    <TableCell className="text-sm max-w-[200px]" title={appt.call_center_notes || ""}>
                      {truncateText(appt.call_center_notes, 40)}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="secondary"
                        style={{
                          backgroundColor: `${getStatusColor(appt.status || 'Unknown')}20`,
                          color: getStatusColor(appt.status || 'Unknown'),
                        }}
                      >
                        {appt.status || "Unknown"}
                      </Badge>
                    </TableCell>
                  </TableRow>
                );
              })}
              {paginatedAppointments.length === 0 && (
                <TableRow>
                  <TableCell colSpan={8} className="text-center text-muted-foreground py-8">
                    No appointments found
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              Showing {((page - 1) * pageSize) + 1}-{Math.min(page * pageSize, filteredAppointments.length)} of {filteredAppointments.length}
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1}
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <span className="text-sm">Page {page} of {totalPages}</span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
              >
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
