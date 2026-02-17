import { useMemo, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Calendar, ChevronLeft, ChevronRight, Clock, MapPin } from "lucide-react";
import { format, parseISO, isSameDay, addDays, subDays } from "date-fns";

interface ManagerCalendarProps {
  appointments: any[];
  projectEvents: any[];
  repNames: Map<string, string>; // email -> name
  assignedRepEmails: string[];
  onAppointmentClick?: (customerId: string) => void;
  onProjectClick?: (projectId: string) => void;
}

const HOURS = Array.from({ length: 13 }, (_, i) => i + 7); // 7 AM – 7 PM

function getInitials(name: string) {
  return name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

export function ManagerCalendar({
  appointments,
  projectEvents,
  repNames,
  assignedRepEmails,
  onAppointmentClick,
  onProjectClick,
}: ManagerCalendarProps) {
  const [currentDay, setCurrentDay] = useState(new Date());

  const goToday = () => setCurrentDay(new Date());

  // Build rep list with names
  const reps = useMemo(() => {
    return assignedRepEmails.map((email) => ({
      email,
      name: repNames.get(email) || email,
    }));
  }, [assignedRepEmails, repNames]);

  // Filter appointments for current day, grouped by rep
  const dayAppointments = useMemo(() => {
    return appointments.filter((a) => {
      try {
        return isSameDay(parseISO(a.scheduled_at), currentDay);
      } catch {
        return false;
      }
    });
  }, [appointments, currentDay]);

  // Filter project events for current day
  const dayEvents = useMemo(() => {
    return projectEvents.filter((e) => {
      try {
        return isSameDay(parseISO(e.scheduled_start), currentDay);
      } catch {
        return false;
      }
    });
  }, [projectEvents, currentDay]);

  // Map appointments to rep columns
  const getRepAppointments = (repEmail: string) => {
    const repName = repNames.get(repEmail)?.toLowerCase()?.trim() || "";
    return dayAppointments.filter((a) => {
      const assignedRep = a.assigned_rep?.toLowerCase()?.trim() || "";
      return assignedRep === repName || assignedRep === repEmail.toLowerCase();
    });
  };

  // Parse hour from scheduled_at (UTC)
  const getEventHour = (dateStr: string): number => {
    const d = parseISO(dateStr);
    return d.getUTCHours();
  };

  const formatUTCTime = (dateStr: string) => {
    const d = parseISO(dateStr);
    const h = d.getUTCHours();
    const m = d.getUTCMinutes();
    if (h === 0 && m === 0) return "TBD";
    const hour12 = h % 12 || 12;
    const ampm = h >= 12 ? "PM" : "AM";
    return `${hour12}:${m.toString().padStart(2, "0")} ${ampm}`;
  };

  const isToday = isSameDay(currentDay, new Date());

  return (
    <div className="space-y-4">
      {/* Header bar */}
      <div className="flex items-center gap-3 flex-wrap">
        <Calendar className="w-5 h-5 text-primary" />
        <h2 className="text-xl font-bold">Team Calendar</h2>
        <div className="flex items-center gap-1 ml-auto">
          <Button variant="outline" size="sm" onClick={goToday} className={isToday ? "bg-primary/10" : ""}>
            Today
          </Button>
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setCurrentDay(subDays(currentDay, 1))}>
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setCurrentDay(addDays(currentDay, 1))}>
            <ChevronRight className="w-4 h-4" />
          </Button>
          <span className="text-sm font-semibold min-w-[160px] text-center">
            {format(currentDay, "EEEE, MMMM d, yyyy")}
          </span>
        </div>
      </div>

      {/* Schedule grid */}
      <Card className="overflow-hidden">
        <CardContent className="p-0 overflow-x-auto">
          <div
            className="grid min-w-[600px]"
            style={{ gridTemplateColumns: `60px repeat(${reps.length || 1}, minmax(150px, 1fr))` }}
          >
            {/* Header row: empty corner + rep columns */}
            <div className="sticky top-0 bg-background border-b border-border z-10" />
            {reps.map((rep) => (
              <div
                key={rep.email}
                className="sticky top-0 bg-background border-b border-l border-border z-10 p-3 flex items-center gap-2"
              >
                <Avatar className="h-8 w-8">
                  <AvatarFallback className="text-xs bg-primary/10 text-primary font-semibold">
                    {getInitials(rep.name)}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <p className="text-sm font-semibold truncate">{rep.name}</p>
                </div>
              </div>
            ))}
            {reps.length === 0 && (
              <div className="sticky top-0 bg-background border-b border-l border-border z-10 p-3 text-sm text-muted-foreground">
                No reps assigned
              </div>
            )}

            {/* Hour rows */}
            {HOURS.map((hour) => (
              <>
                {/* Time label */}
                <div
                  key={`time-${hour}`}
                  className="border-b border-border px-2 py-3 text-xs font-medium text-muted-foreground text-right pr-3"
                  style={{ minHeight: 72 }}
                >
                  {hour <= 12 ? hour : hour - 12}:00 {hour < 12 ? "AM" : "PM"}
                </div>

                {/* Rep cells */}
                {(reps.length === 0 ? [{ email: "__none", name: "" }] : reps).map((rep) => {
                  const repAppts = rep.email === "__none" ? [] : getRepAppointments(rep.email);
                  const cellAppts = repAppts.filter((a) => getEventHour(a.scheduled_at) === hour);

                  return (
                    <div
                      key={`${rep.email}-${hour}`}
                      className="border-b border-l border-border relative"
                      style={{ minHeight: 72 }}
                    >
                      {cellAppts.map((a: any) => (
                        <div
                          key={a.id}
                          className="absolute inset-x-1 top-1 bottom-1 rounded-md bg-sky-100 dark:bg-sky-900/30 border-l-4 border-sky-500 p-2 cursor-pointer hover:bg-sky-200 dark:hover:bg-sky-900/50 transition-colors overflow-hidden"
                          onClick={() => a.customer_id && onAppointmentClick?.(a.customer_id)}
                        >
                          <p className="text-xs font-bold truncate">
                            {a.customer?.first_name} {a.customer?.last_name}
                          </p>
                          <p className="text-[10px] text-muted-foreground flex items-center gap-0.5 mt-0.5">
                            <Clock className="w-2.5 h-2.5" /> {formatUTCTime(a.scheduled_at)}
                          </p>
                          {a.location && (
                            <p className="text-[10px] text-muted-foreground flex items-center gap-0.5 truncate">
                              <MapPin className="w-2.5 h-2.5" /> {a.location}
                            </p>
                          )}
                          <Badge variant="secondary" className="text-[9px] mt-0.5 px-1 py-0">
                            {a.status || "Scheduled"}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  );
                })}
              </>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
