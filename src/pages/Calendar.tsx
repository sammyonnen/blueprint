import { useState, useEffect } from "react";
import { MainLayout } from "@/components/layout/MainLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { 
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  User,
  Filter,
  Plus,
  Trash2
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { format, parseISO, startOfMonth, endOfMonth, isSameDay, addMonths, subMonths } from "date-fns";
import { ScheduleEventDialog } from "@/components/installs/ScheduleEventDialog";
import { useAuth } from "@/hooks/useAuth";
import { DeleteConfirmDialog } from "@/components/shared/DeleteConfirmDialog";
import { toast } from "sonner";

const EVENT_TYPE_COLORS: Record<string, string> = {
  'install': 'bg-valoa-teal text-white',
  'site_survey': 'bg-valoa-gold text-black',
  'service': 'bg-blue-500 text-white',
  'correction': 'bg-red-500 text-white',
  'inspection': 'bg-purple-500 text-white',
};

const EVENT_DOT_COLORS: Record<string, string> = {
  'install': 'bg-valoa-teal',
  'site_survey': 'bg-valoa-gold',
  'service': 'bg-blue-500',
  'correction': 'bg-red-500',
  'inspection': 'bg-purple-500',
};

const EVENT_TYPE_LABELS: Record<string, string> = {
  'install': 'Install',
  'site_survey': 'Site Survey',
  'service': 'Service',
  'correction': 'Correction',
  'inspection': 'Inspection',
};

const US_STATES = [
  'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'FL', 'GA',
  'HI', 'ID', 'IL', 'IN', 'IA', 'KS', 'KY', 'LA', 'ME', 'MD',
  'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NJ',
  'NM', 'NY', 'NC', 'ND', 'OH', 'OK', 'OR', 'PA', 'RI', 'SC',
  'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY'
];

interface EventWithProject {
  id: string;
  event_type: string;
  scheduled_start: string;
  scheduled_end: string;
  status: string | null;
  notes: string | null;
  inspection_required: boolean | null;
  project_id: string;
  assigned_subcontractor_company_id: string | null;
  customer_name: string;
  address: string;
  state: string | null;
  subcontractor_name: string | null;
}

interface Subcontractor {
  id: string;
  company_name: string;
  is_active: boolean | null;
  adder_rates: any;
  email: string | null;
  primary_email: string | null;
}

interface Customer {
  id: string;
  first_name: string;
  last_name: string;
  address: string;
  city: string | null;
  state: string | null;
  zip: string | null;
  phone: string | null;
  email: string | null;
}

export default function CalendarPage() {
  const { hasRole } = useAuth();
  const isAdmin = hasRole('admin');
  const [loading, setLoading] = useState(true);
  const [events, setEvents] = useState<EventWithProject[]>([]);
  const [subcontractors, setSubcontractors] = useState<Subcontractor[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [currentMonth, setCurrentMonth] = useState<Date>(new Date());
  
  // Filters
  const [stateFilter, setStateFilter] = useState<string>("all");
  const [subcontractorFilter, setSubcontractorFilter] = useState<string>("all");
  
  // Schedule dialog
  const [scheduleDialogOpen, setScheduleDialogOpen] = useState(false);

  // Delete state
  const [deleteEventId, setDeleteEventId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const handleDeleteEvent = async () => {
    if (!deleteEventId) return;
    setDeleting(true);
    try {
      const { error } = await supabase
        .from('project_events')
        .delete()
        .eq('id', deleteEventId);
      if (error) throw error;
      toast.success("Event deleted successfully");
      setDeleteEventId(null);
      fetchData();
    } catch (err: any) {
      toast.error("Failed to delete event: " + err.message);
    } finally {
      setDeleting(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [currentMonth]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const monthStart = startOfMonth(currentMonth);
      const monthEnd = endOfMonth(currentMonth);

      // Fetch events with project and customer info
      const { data: eventsData, error: eventsError } = await supabase
        .from('project_events')
        .select(`
          id,
          event_type,
          scheduled_start,
          scheduled_end,
          status,
          notes,
          inspection_required,
          project_id,
          assigned_subcontractor_company_id,
          projects!inner(
            address,
            city,
            state,
            customers!inner(first_name, last_name)
          )
        `)
        .gte('scheduled_start', monthStart.toISOString())
        .lte('scheduled_start', monthEnd.toISOString())
        .order('scheduled_start', { ascending: true });

      if (eventsError) throw eventsError;

      // Fetch subcontractors
      const { data: subsData, error: subsError } = await supabase
        .from('subcontractors')
        .select('id, company_name, is_active, adder_rates, email, primary_email')
        .eq('is_active', true);

      if (subsError) throw subsError;
      setSubcontractors(subsData || []);

      // Create subcontractor map
      const subMap = new Map((subsData || []).map(s => [s.id, s.company_name]));

      // Transform events
      const transformedEvents: EventWithProject[] = (eventsData || []).map(event => {
        const project = event.projects as any;
        return {
          id: event.id,
          event_type: event.event_type,
          scheduled_start: event.scheduled_start,
          scheduled_end: event.scheduled_end,
          status: event.status,
          notes: event.notes,
          inspection_required: event.inspection_required,
          project_id: event.project_id,
          assigned_subcontractor_company_id: event.assigned_subcontractor_company_id,
          customer_name: `${project?.customers?.first_name || ''} ${project?.customers?.last_name || ''}`.trim(),
          address: `${project?.address || ''}, ${project?.city || ''}`.trim(),
          state: project?.state || null,
          subcontractor_name: event.assigned_subcontractor_company_id 
            ? subMap.get(event.assigned_subcontractor_company_id) || null 
            : null
        };
      });

      setEvents(transformedEvents);

      // Fetch customers for schedule dialog
      const { data: customersData } = await supabase
        .from('customers')
        .select('id, first_name, last_name, address, city, state, zip, phone, email')
        .order('last_name');

      setCustomers(customersData || []);
    } catch (error) {
      console.error('Error fetching calendar data:', error);
    } finally {
      setLoading(false);
    }
  };

  // Apply filters
  const filteredEvents = events.filter(event => {
    if (stateFilter !== 'all' && event.state !== stateFilter) return false;
    if (subcontractorFilter !== 'all') {
      if (subcontractorFilter === 'internal' && event.assigned_subcontractor_company_id) return false;
      if (subcontractorFilter !== 'internal' && event.assigned_subcontractor_company_id !== subcontractorFilter) return false;
    }
    return true;
  });

  const eventsOnSelectedDate = filteredEvents.filter(event => 
    isSameDay(parseISO(event.scheduled_start), selectedDate)
  );

  const getEventDatesWithDots = () => {
    const dateMap: Record<string, string[]> = {};
    filteredEvents.forEach(event => {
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

  // Get unique states from events
  const uniqueStates = [...new Set(events.map(e => e.state).filter(Boolean) as string[])].sort();

  return (
    <MainLayout title="Calendar">
      <div className="space-y-6">
        {/* Header with filters and Schedule button */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4 flex-wrap">
            {/* State Filter */}
            <div className="flex items-center gap-2">
              <Label className="text-sm text-muted-foreground">State:</Label>
              <Select value={stateFilter} onValueChange={setStateFilter}>
                <SelectTrigger className="w-[120px]">
                  <SelectValue placeholder="All States" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All States</SelectItem>
                  {uniqueStates.map(state => (
                    <SelectItem key={state} value={state}>{state}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Subcontractor Filter */}
            <div className="flex items-center gap-2">
              <Label className="text-sm text-muted-foreground">Subcontractor:</Label>
              <Select value={subcontractorFilter} onValueChange={setSubcontractorFilter}>
                <SelectTrigger className="w-[180px]">
                  <SelectValue placeholder="All" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All</SelectItem>
                  <SelectItem value="internal">Internal (Valoa)</SelectItem>
                  {subcontractors.map(sub => (
                    <SelectItem key={sub.id} value={sub.id}>{sub.company_name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <Button 
            className="gradient-valoa text-primary-foreground"
            onClick={() => setScheduleDialogOpen(true)}
          >
            <Plus className="w-4 h-4 mr-2" />
            Schedule Event
          </Button>
        </div>

        <div className="grid lg:grid-cols-2 gap-6">
          {/* Calendar */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <Button variant="ghost" size="icon" onClick={handlePrevMonth}>
                  <ChevronLeft className="w-5 h-5" />
                </Button>
                <CardTitle className="text-lg">{format(currentMonth, 'MMMM yyyy')}</CardTitle>
                <Button variant="ghost" size="icon" onClick={handleNextMonth}>
                  <ChevronRight className="w-5 h-5" />
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <CalendarComponent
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

              {/* Legend */}
              <div className="flex flex-wrap gap-3 mt-4 pt-4 border-t">
                {Object.entries(EVENT_DOT_COLORS).map(([type, color]) => (
                  <div key={type} className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <div className={`w-2 h-2 rounded-full ${color}`} />
                    {EVENT_TYPE_LABELS[type] || type}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Events on Selected Date */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">
                Events on {format(selectedDate, 'MMMM d, yyyy')}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 max-h-[500px] overflow-y-auto">
              {loading ? (
                <p className="text-muted-foreground text-sm">Loading...</p>
              ) : eventsOnSelectedDate.length === 0 ? (
                <p className="text-muted-foreground text-sm">No events scheduled for this day.</p>
              ) : (
                eventsOnSelectedDate.map((event) => (
                  <div 
                    key={event.id}
                    className="p-4 bg-muted/50 rounded-lg space-y-2 border"
                  >
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <Badge className={EVENT_TYPE_COLORS[event.event_type] || 'bg-muted'}>
                        {EVENT_TYPE_LABELS[event.event_type] || event.event_type}
                      </Badge>
                      <div className="flex items-center gap-2">
                        {event.inspection_required && (
                          <Badge variant="outline" className="text-xs">Inspection</Badge>
                        )}
                        <Badge variant="outline">
                          {event.status || 'Scheduled'}
                        </Badge>
                      </div>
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

                    {event.subcontractor_name && (
                      <p className="text-xs text-valoa-teal">
                        Assigned to: {event.subcontractor_name}
                      </p>
                    )}

                    {event.notes && (
                      <p className="text-sm text-muted-foreground italic">
                        Note: {event.notes}
                      </p>
                    )}

                    {isAdmin && (
                      <div className="flex justify-end pt-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-destructive hover:text-destructive hover:bg-destructive/10 h-7 px-2"
                          onClick={() => setDeleteEventId(event.id)}
                        >
                          <Trash2 className="w-3.5 h-3.5 mr-1" />
                          Delete
                        </Button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Schedule Event Dialog */}
      <ScheduleEventDialog
        open={scheduleDialogOpen}
        onOpenChange={setScheduleDialogOpen}
        onSuccess={fetchData}
        customers={customers}
        subcontractors={subcontractors}
      />

      {/* Delete Confirmation */}
      <DeleteConfirmDialog
        open={!!deleteEventId}
        onOpenChange={(open) => !open && setDeleteEventId(null)}
        onConfirm={handleDeleteEvent}
        title="Delete Event"
        description="This will permanently delete this event. It will be removed from both the internal calendar and the subcontractor portal. This action cannot be undone."
        loading={deleting}
      />
    </MainLayout>
  );
}
