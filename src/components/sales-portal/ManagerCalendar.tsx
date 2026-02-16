import { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Calendar, Clock, MapPin } from "lucide-react";
import { format, parseISO, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay, isSameMonth, addMonths, subMonths, getDay } from "date-fns";

interface ManagerCalendarProps {
  appointments: any[];
  projectEvents: any[];
  repNames: Map<string, string>; // email -> name
  assignedRepEmails: string[];
  onAppointmentClick?: (customerId: string) => void;
  onProjectClick?: (projectId: string) => void;
}

export function ManagerCalendar({
  appointments,
  projectEvents,
  repNames,
  assignedRepEmails,
  onAppointmentClick,
  onProjectClick,
}: ManagerCalendarProps) {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [enabledReps, setEnabledReps] = useState<Set<string>>(new Set(assignedRepEmails));

  const toggleRep = (email: string) => {
    setEnabledReps(prev => {
      const next = new Set(prev);
      if (next.has(email)) next.delete(email);
      else next.add(email);
      return next;
    });
  };

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const days = eachDayOfInterval({ start: monthStart, end: monthEnd });

  // Pad start of month
  const startPad = getDay(monthStart); // 0=Sun

  // Filter appointments by enabled reps
  const filteredAppointments = useMemo(() => {
    return appointments.filter(a => {
      const rep = a.assigned_rep?.toLowerCase()?.trim() || '';
      return Array.from(enabledReps).some(email => {
        const name = repNames.get(email)?.toLowerCase()?.trim() || '';
        return rep === name || rep === email.toLowerCase();
      });
    });
  }, [appointments, enabledReps, repNames]);

  // Get events for a specific day
  const getEventsForDay = (day: Date) => {
    const dayAppts = filteredAppointments.filter(a => isSameDay(parseISO(a.scheduled_at), day));
    const dayEvents = projectEvents.filter(e => isSameDay(parseISO(e.scheduled_start), day));
    return { appointments: dayAppts, events: dayEvents };
  };

  // Selected day for detail view
  const [selectedDay, setSelectedDay] = useState<Date | null>(null);
  const selectedDayData = selectedDay ? getEventsForDay(selectedDay) : null;

  const formatUTCTime = (dateStr: string) => {
    const d = parseISO(dateStr);
    const h = d.getUTCHours();
    const m = d.getUTCMinutes();
    if (h === 0 && m === 0) return 'TBD';
    const hour12 = h % 12 || 12;
    const ampm = h >= 12 ? 'PM' : 'AM';
    return `${hour12}:${m.toString().padStart(2, '0')} ${ampm}`;
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Calendar className="w-5 h-5 text-primary" />
        <h2 className="text-xl font-bold">Team Calendar</h2>
      </div>

      {/* Rep filters */}
      <Card>
        <CardContent className="p-3">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Filter by Rep</p>
          <div className="flex flex-wrap gap-3">
            {assignedRepEmails.map(email => (
              <label key={email} className="flex items-center gap-2 text-sm cursor-pointer">
                <Checkbox
                  checked={enabledReps.has(email)}
                  onCheckedChange={() => toggleRep(email)}
                />
                <span>{repNames.get(email) || email}</span>
              </label>
            ))}
            {assignedRepEmails.length === 0 && (
              <p className="text-sm text-muted-foreground">No reps assigned</p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Calendar */}
      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <Button variant="ghost" size="sm" onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}>←</Button>
            <CardTitle className="text-base">{format(currentMonth, 'MMMM yyyy')}</CardTitle>
            <Button variant="ghost" size="sm" onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}>→</Button>
          </div>
        </CardHeader>
        <CardContent className="p-2">
          <div className="grid grid-cols-7 gap-px">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => (
              <div key={d} className="text-center text-xs font-semibold text-muted-foreground py-2">{d}</div>
            ))}
            {/* Pad start */}
            {Array.from({ length: startPad }).map((_, i) => (
              <div key={`pad-${i}`} className="min-h-[60px]" />
            ))}
            {days.map(day => {
              const { appointments: dayAppts, events: dayEvents } = getEventsForDay(day);
              const hasEvents = dayAppts.length > 0 || dayEvents.length > 0;
              const isSelected = selectedDay && isSameDay(day, selectedDay);
              const isToday = isSameDay(day, new Date());

              return (
                <div
                  key={day.toISOString()}
                  className={`min-h-[60px] p-1 border border-border/50 rounded cursor-pointer transition-colors
                    ${isSelected ? 'bg-primary/10 border-primary' : 'hover:bg-muted/50'}
                    ${isToday ? 'ring-1 ring-primary/50' : ''}
                  `}
                  onClick={() => setSelectedDay(day)}
                >
                  <div className="text-xs font-medium text-right">{format(day, 'd')}</div>
                  {hasEvents && (
                    <div className="flex flex-wrap gap-0.5 mt-0.5">
                      {dayAppts.length > 0 && (
                        <div className="w-2 h-2 rounded-full bg-sky-400" title={`${dayAppts.length} appointment(s)`} />
                      )}
                      {dayEvents.length > 0 && (
                        <div className="w-2 h-2 rounded-full bg-green-500" title={`${dayEvents.length} event(s)`} />
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Selected Day Detail */}
      {selectedDay && selectedDayData && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">{format(selectedDay, 'EEEE, MMMM d, yyyy')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {selectedDayData.appointments.length === 0 && selectedDayData.events.length === 0 && (
              <p className="text-sm text-muted-foreground py-4 text-center">No events on this day</p>
            )}
            {selectedDayData.appointments.map((a: any) => (
              <div
                key={a.id}
                className="p-3 rounded-lg border border-sky-500/30 bg-sky-500/5 cursor-pointer hover:bg-sky-500/10 transition-colors"
                onClick={() => a.customer_id && onAppointmentClick?.(a.customer_id)}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-sm">
                      {a.customer?.first_name} {a.customer?.last_name}
                    </p>
                    <p className="text-xs text-muted-foreground flex items-center gap-1">
                      <Clock className="w-3 h-3" /> {formatUTCTime(a.scheduled_at)}
                    </p>
                    {a.location && (
                      <p className="text-xs text-muted-foreground flex items-center gap-1">
                        <MapPin className="w-3 h-3" /> {a.location}
                      </p>
                    )}
                  </div>
                  <div className="text-right">
                    <Badge variant="outline" className="text-xs">{a.assigned_rep || '—'}</Badge>
                    <Badge variant="secondary" className="text-xs ml-1">{a.status || 'Scheduled'}</Badge>
                  </div>
                </div>
              </div>
            ))}
            {selectedDayData.events.map((e: any) => (
              <div
                key={e.id}
                className="p-3 rounded-lg border border-green-500/30 bg-green-500/5 cursor-pointer hover:bg-green-500/10 transition-colors"
                onClick={() => onProjectClick?.(e.project_id)}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-sm">{e.event_type}</p>
                    <p className="text-xs text-muted-foreground">{e.notes || 'Project event'}</p>
                  </div>
                  <Badge variant="outline" className="text-xs">{e.status || 'Scheduled'}</Badge>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
