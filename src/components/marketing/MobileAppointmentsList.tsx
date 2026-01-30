import { useNavigate } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { ChevronRight } from "lucide-react";

interface Appointment {
  id: string;
  name: string | null;
  customer_id: string | null;
  status: string | null;
  appointment_date: string | null;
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
  "DQ": "#dc2626",
  "No Sale": "#f97316",
  "Credit Fail": "#f97316",
  "Unknown": "#6b7280",
};

function getStatusColor(status: string): string {
  return STATUS_COLORS[status] || "#6b7280";
}

export function MobileAppointmentsList({ appointments }: MobileAppointmentsListProps) {
  const navigate = useNavigate();

  // Filter valid appointments with names and deduplicate
  const validAppointments = appointments.filter(a => a.name && a.name.trim());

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
            <p className="font-medium text-sm truncate">{appt.name}</p>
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
