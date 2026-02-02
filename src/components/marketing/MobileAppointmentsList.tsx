import { useNavigate } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { ChevronRight } from "lucide-react";
import { format, parseISO } from "date-fns";

interface Appointment {
  id: string;
  customer_id: string | null;
  scheduled_at: string;
  status: string | null;
  notes?: string | null;
  customers?: {
    first_name: string;
    last_name: string;
  } | null;
}

interface MobileAppointmentsListProps {
  appointments: Appointment[];
}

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
  "Unknown": "#6b7280",
};

function getStatusColor(status: string): string {
  return STATUS_COLORS[status] || "#6b7280";
}

function getCustomerName(appt: Appointment): string {
  if (appt.customers) {
    return `${appt.customers.first_name} ${appt.customers.last_name}`.trim();
  }
  if (appt.notes?.startsWith('Monday Item:')) {
    return appt.notes.replace('Monday Item:', '').split('\n')[0].trim();
  }
  return 'Unknown';
}

export function MobileAppointmentsList({ appointments }: MobileAppointmentsListProps) {
  const navigate = useNavigate();

  // Filter valid appointments with customers
  const validAppointments = appointments.filter(a => a.customer_id);

  const handleClick = (customerId: string | null) => {
    if (customerId) {
      navigate(`/customers/${customerId}`);
    }
  };

  return (
    <div className="space-y-2">
      {validAppointments.map((appt) => (
        <button
          key={appt.id}
          onClick={() => handleClick(appt.customer_id)}
          className={`w-full text-left p-3 rounded-lg border bg-card transition-colors flex items-center justify-between ${
            appt.customer_id ? 'hover:bg-muted/50 cursor-pointer' : 'opacity-70'
          }`}
        >
          <div className="flex-1 min-w-0">
            <p className="font-medium text-sm truncate">{getCustomerName(appt)}</p>
            <p className="text-xs text-muted-foreground">
              {format(parseISO(appt.scheduled_at), "MMM d, yyyy")}
              {(() => {
                const date = parseISO(appt.scheduled_at);
                const hours = date.getUTCHours();
                const minutes = date.getUTCMinutes();
                const hasTime = hours !== 0 || minutes !== 0;
                if (!hasTime) return "";
                const hour12 = hours % 12 || 12;
                const ampm = hours >= 12 ? 'PM' : 'AM';
                const minuteStr = minutes.toString().padStart(2, '0');
                return ` at ${hour12}:${minuteStr} ${ampm}`;
              })()}
            </p>
            <Badge
              variant="secondary"
              className="text-xs mt-1"
              style={{
                backgroundColor: `${getStatusColor(appt.status || 'Unknown')}20`,
                color: getStatusColor(appt.status || 'Unknown'),
              }}
            >
              {appt.status || "Unknown"}
            </Badge>
          </div>
          {appt.customer_id && (
            <ChevronRight className="w-4 h-4 text-muted-foreground flex-shrink-0" />
          )}
        </button>
      ))}
      {validAppointments.length === 0 && (
        <p className="text-center text-muted-foreground py-8">No appointments found</p>
      )}
    </div>
  );
}
