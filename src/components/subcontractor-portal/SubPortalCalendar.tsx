import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { 
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  User
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { format, parseISO, startOfMonth, endOfMonth, isSameDay, addMonths, subMonths } from "date-fns";

interface SubPortalCalendarProps {
  subcontractorCompanyId: string;
}

const EVENT_TYPE_COLORS: Record<string, string> = {
  'Install': 'bg-valoa-teal text-white',
  'Site Survey': 'bg-valoa-gold text-black',
  'Service': 'bg-blue-500 text-white',
  'Correction': 'bg-red-500 text-white',
  'Inspection': 'bg-purple-500 text-white',
};

const EVENT_DOT_COLORS: Record<string, string> = {
  'Install': 'bg-valoa-teal',
  'Site Survey': 'bg-valoa-gold',
  'Service': 'bg-blue-500',
  'Correction': 'bg-red-500',
  'Inspection': 'bg-purple-500',
};

export function SubPortalCalendar({ subcontractorCompanyId }: SubPortalCalendarProps) {
  const [loading, setLoading] = useState(true);
  const [events, setEvents] = useState<any[]>([]);
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [currentMonth, setCurrentMonth] = useState<Date>(new Date());

  useEffect(() => {
    fetchEvents();
  }, [subcontractorCompanyId, currentMonth]);

  const fetchEvents = async () => {
    setLoading(true);
    try {
      const monthStart = startOfMonth(currentMonth);
      const monthEnd = endOfMonth(currentMonth);

      // First get all accepted proposals for this subcontractor
      const { data: acceptedProposals, error: proposalsError } = await supabase
        .from('pay_proposals')
        .select('project_id, effective_event_id')
        .eq('assigned_subcontractor_company_id', subcontractorCompanyId)
        .eq('status', 'Accepted');

      if (proposalsError) throw proposalsError;

      const acceptedProjectIds = (acceptedProposals || []).map(p => p.project_id);
      
      if (acceptedProjectIds.length === 0) {
        setEvents([]);
        setLoading(false);
        return;
      }

      // Get projects with accepted proposals
      const { data: projects, error: projectsError } = await supabase
        .from('projects')
        .select('id, address, city, state, customers!inner(first_name, last_name)')
        .in('id', acceptedProjectIds);

      if (projectsError) throw projectsError;

      const projectIds = projects?.map(p => p.id) || [];

      // Get events for those projects
      const { data: eventsData, error: eventsError } = await supabase
        .from('project_events')
        .select('*')
        .in('project_id', projectIds.length > 0 ? projectIds : ['00000000-0000-0000-0000-000000000000'])
        .gte('scheduled_start', monthStart.toISOString())
        .lte('scheduled_start', monthEnd.toISOString())
        .order('scheduled_start', { ascending: true });

      if (eventsError) throw eventsError;

      // Combine event data with project data
      const enrichedEvents = (eventsData || []).map(event => {
        const project = projects?.find(p => p.id === event.project_id);
        return {
          ...event,
          customer_name: project ? `${project.customers.first_name} ${project.customers.last_name}` : 'Unknown',
          address: project ? `${project.address}, ${project.city}` : ''
        };
      });

      setEvents(enrichedEvents);
    } catch (error) {
      console.error('Error fetching events:', error);
    } finally {
      setLoading(false);
    }
  };

  const eventsOnSelectedDate = events.filter(event => 
    isSameDay(parseISO(event.scheduled_start), selectedDate)
  );

  const getEventDatesWithDots = () => {
    const dateMap: Record<string, string[]> = {};
    events.forEach(event => {
      const dateKey = format(parseISO(event.scheduled_start), 'yyyy-MM-dd');
      if (!dateMap[dateKey]) {
        dateMap[dateKey] = [];
      }
      if (!dateMap[dateKey].includes(event.event_type)) {
        dateMap[dateKey].push(event.event_type);
      }
    });
    return dateMap;
  };

  const eventDates = getEventDatesWithDots();

  const handlePrevMonth = () => {
    setCurrentMonth(prev => subMonths(prev, 1));
  };

  const handleNextMonth = () => {
    setCurrentMonth(prev => addMonths(prev, 1));
  };

  if (loading) {
    return (
      <div className="p-4 md:p-6">
        <div className="animate-pulse text-muted-foreground">Loading calendar...</div>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 space-y-4">
      <h2 className="text-xl md:text-2xl font-bold text-foreground">Calendar</h2>

      {/* Month Navigation */}
      <div className="flex items-center justify-between">
        <Button variant="ghost" size="icon" onClick={handlePrevMonth}>
          <ChevronLeft className="w-5 h-5" />
        </Button>
        <h3 className="text-lg font-semibold">{format(currentMonth, 'MMMM yyyy')}</h3>
        <Button variant="ghost" size="icon" onClick={handleNextMonth}>
          <ChevronRight className="w-5 h-5" />
        </Button>
      </div>

      {/* Calendar Component */}
      <Card>
        <CardContent className="p-4">
          <Calendar
            mode="single"
            selected={selectedDate}
            onSelect={(date) => date && setSelectedDate(date)}
            month={currentMonth}
            onMonthChange={setCurrentMonth}
            className="w-full"
            modifiers={{
              hasEvent: (date) => {
                const dateKey = format(date, 'yyyy-MM-dd');
                return !!eventDates[dateKey];
              }
            }}
            modifiersStyles={{
              hasEvent: {
                fontWeight: 'bold',
              }
            }}
            components={{
              DayContent: ({ date }) => {
                const dateKey = format(date, 'yyyy-MM-dd');
                const eventTypes = eventDates[dateKey] || [];
                return (
                  <div className="relative w-full h-full flex flex-col items-center justify-center">
                    <span>{date.getDate()}</span>
                    {eventTypes.length > 0 && (
                      <div className="flex gap-0.5 mt-0.5">
                        {eventTypes.slice(0, 3).map((type, idx) => (
                          <div 
                            key={idx}
                            className={`w-1.5 h-1.5 rounded-full ${EVENT_DOT_COLORS[type] || 'bg-muted'}`}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                );
              }
            }}
          />
        </CardContent>
      </Card>

      {/* Legend */}
      <div className="flex flex-wrap gap-2">
        {Object.entries(EVENT_DOT_COLORS).map(([type, color]) => (
          <div key={type} className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <div className={`w-2 h-2 rounded-full ${color}`} />
            {type}
          </div>
        ))}
      </div>

      {/* Events on Selected Date */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg">
            Events on {format(selectedDate, 'MMMM d, yyyy')}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {eventsOnSelectedDate.length === 0 ? (
            <p className="text-muted-foreground text-sm">No events scheduled for this day.</p>
          ) : (
            eventsOnSelectedDate.map((event) => (
              <div 
                key={event.id}
                className="p-4 bg-muted/50 rounded-lg space-y-2"
              >
                <div className="flex items-center justify-between">
                  <Badge className={EVENT_TYPE_COLORS[event.event_type] || 'bg-muted'}>
                    {event.event_type}
                  </Badge>
                  <Badge variant="outline">
                    {event.status}
                  </Badge>
                </div>
                
                <div className="flex items-center gap-2 text-sm">
                  <User className="w-4 h-4 text-muted-foreground" />
                  <span className="font-medium">{event.customer_name}</span>
                </div>
                
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Clock className="w-4 h-4" />
                  {format(parseISO(event.scheduled_start), "h:mm a")} - {format(parseISO(event.scheduled_end), "h:mm a")}
                </div>
                
                {event.address && (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <MapPin className="w-4 h-4" />
                    {event.address}
                  </div>
                )}

                {event.notes && (
                  <p className="text-sm text-muted-foreground italic">
                    Note: {event.notes}
                  </p>
                )}
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
