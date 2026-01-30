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
  name: string | null;
  customer_id: string | null;
  location: string | null;
  lead_source: string | null;
  appointment_date: string | null;
  appointment_time: string | null;
  status: string | null;
  call_center_notes?: string | null;
  assigned_rep?: string | null;
}

interface AppointmentsTableProps {
  appointments: Appointment[];
}

type SortField = 'name' | 'appointment_date' | 'status' | 'location';
type SortDirection = 'asc' | 'desc';

const STATUS_COLORS: Record<string, string> = {
  "Sold": "#22c55e",
  "Solar": "#22c55e",
  "Sale": "#22c55e",
  "Sat": "#3b82f6",
  "No Show": "#ef4444",
  "Canceled": "#f59e0b",
  "Scheduled": "#8b5cf6",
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

export function AppointmentsTable({ appointments }: AppointmentsTableProps) {
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [sortField, setSortField] = useState<SortField>("appointment_date");
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc");
  const [page, setPage] = useState(1);
  const pageSize = 20;

  // Get unique statuses for filter
  const uniqueStatuses = useMemo(() => {
    const statuses = new Set(appointments.map(a => a.status).filter(Boolean) as string[]);
    return Array.from(statuses).sort();
  }, [appointments]);

  // Deduplicate by customer name - show best record per customer
  // Prioritizes: 1) Has customer_id, 2) Has full address, 3) Most recent date
  const deduplicatedAppointments = useMemo(() => {
    // First filter out invalid records (no name or empty name)
    const validAppointments = appointments.filter(appt => 
      appt.name && appt.name.trim() !== ''
    );
    
    // Helper to score an appointment for quality (higher is better)
    const getQualityScore = (appt: Appointment): number => {
      let score = 0;
      // Has customer_id (can click into record)
      if (appt.customer_id) score += 100;
      // Has full address (contains numbers, indicating street address vs just city)
      if (appt.location && /\d/.test(appt.location)) score += 50;
      // Has location at all
      if (appt.location && appt.location.trim()) score += 10;
      return score;
    };
    
    const customerMap = new Map<string, Appointment>();
    
    validAppointments.forEach(appt => {
      // Use normalized name as key for deduplication
      const nameKey = appt.name?.toLowerCase().trim() || '';
      
      const existing = customerMap.get(nameKey);
      if (!existing) {
        customerMap.set(nameKey, appt);
      } else {
        // Compare quality scores - keep the better record
        const existingScore = getQualityScore(existing);
        const newScore = getQualityScore(appt);
        
        if (newScore > existingScore) {
          customerMap.set(nameKey, appt);
        } else if (newScore === existingScore) {
          // Same quality, prefer more recent date
          const existingDate = existing.appointment_date || '';
          const newDate = appt.appointment_date || '';
          if (newDate > existingDate) {
            customerMap.set(nameKey, appt);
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
      filtered = filtered.filter(a => 
        a.name?.toLowerCase().includes(term) ||
        a.location?.toLowerCase().includes(term) ||
        a.assigned_rep?.toLowerCase().includes(term)
      );
    }

    // Status filter
    if (statusFilter !== "all") {
      filtered = filtered.filter(a => a.status === statusFilter);
    }

    // Sort
    filtered.sort((a, b) => {
      let aVal: string | null = null;
      let bVal: string | null = null;

      switch (sortField) {
        case 'name':
          aVal = a.name;
          bVal = b.name;
          break;
        case 'appointment_date':
          aVal = a.appointment_date;
          bVal = b.appointment_date;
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
  }, [deduplicatedAppointments, searchTerm, statusFilter, sortField, sortDirection]);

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

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return "-";
    try {
      return format(parseISO(dateStr), "MMM d, yyyy");
    } catch {
      return dateStr;
    }
  };

  const formatTime = (timeStr: string | null) => {
    if (!timeStr) return "-";
    try {
      // Handle time format like "14:00:00"
      const [hours, minutes] = timeStr.split(':');
      const hour = parseInt(hours);
      const ampm = hour >= 12 ? 'PM' : 'AM';
      const hour12 = hour % 12 || 12;
      return `${hour12}:${minutes} ${ampm}`;
    } catch {
      return timeStr;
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
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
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
                  <Button variant="ghost" size="sm" className="h-8 px-2" onClick={() => handleSort('appointment_date')}>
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
              {paginatedAppointments.map((appt) => (
                <TableRow 
                  key={appt.id}
                  className={appt.customer_id ? "cursor-pointer hover:bg-muted/50" : "opacity-70"}
                  onClick={() => handleRowClick(appt.customer_id)}
                  title={appt.customer_id ? "Click to view customer record" : "No linked customer record"}
                >
                  <TableCell className="font-medium">{appt.name || "-"}</TableCell>
                  <TableCell className="max-w-[180px] truncate text-sm text-muted-foreground">
                    {appt.location || "-"}
                  </TableCell>
                  <TableCell className="text-sm">{appt.lead_source || "-"}</TableCell>
                  <TableCell className="text-sm whitespace-nowrap">{formatDate(appt.appointment_date)}</TableCell>
                  <TableCell className="text-sm whitespace-nowrap">{formatTime(appt.appointment_time)}</TableCell>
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
              ))}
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
