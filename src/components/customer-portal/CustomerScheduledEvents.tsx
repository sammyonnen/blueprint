import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Calendar, Clock, Home, Zap, Wrench, ClipboardCheck, Send } from "lucide-react";
import { format } from "date-fns";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface ProjectEvent {
  id: string;
  event_type: string;
  scheduled_start: string;
  scheduled_end: string;
  status: string | null;
  notes: string | null;
}

interface CustomerScheduledEventsProps {
  events: ProjectEvent[];
  projectId: string;
  customerId: string;
}

const eventIcons: Record<string, any> = {
  site_survey: Home,
  install: Zap,
  inspection: ClipboardCheck,
  service: Wrench,
  correction: Wrench,
};

const eventLabels: Record<string, string> = {
  site_survey: "Site Survey",
  install: "Installation",
  inspection: "Inspection",
  service: "Service Visit",
  correction: "Correction",
};

export function CustomerScheduledEvents({ events, projectId, customerId }: CustomerScheduledEventsProps) {
  const [rescheduleEventId, setRescheduleEventId] = useState<string | null>(null);
  const [rescheduleReason, setRescheduleReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const upcomingEvents = events
    .filter(e => e.status !== 'Cancelled' && new Date(e.scheduled_start) >= new Date())
    .sort((a, b) => new Date(a.scheduled_start).getTime() - new Date(b.scheduled_start).getTime());

  const pastEvents = events
    .filter(e => new Date(e.scheduled_start) < new Date() && e.status !== 'Cancelled')
    .sort((a, b) => new Date(b.scheduled_start).getTime() - new Date(a.scheduled_start).getTime());

  const handleRescheduleRequest = async () => {
    if (!rescheduleReason.trim() || !rescheduleEventId) return;
    setIsSubmitting(true);

    try {
      // Create a service request for the reschedule
      const { error } = await supabase
        .from('service_requests')
        .insert({
          customer_id: customerId,
          project_id: projectId,
          description: `Reschedule Request: ${rescheduleReason}`,
          status: 'Submitted'
        });

      if (error) throw error;

      toast.success("Reschedule request submitted! We'll be in touch soon.");
      setRescheduleEventId(null);
      setRescheduleReason('');
    } catch (error) {
      console.error('Error submitting reschedule request:', error);
      toast.error("Failed to submit request. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderEvent = (event: ProjectEvent) => {
    const Icon = eventIcons[event.event_type] || Calendar;
    const label = eventLabels[event.event_type] || event.event_type;
    const startDate = new Date(event.scheduled_start);
    const endDate = new Date(event.scheduled_end);

    return (
      <div key={event.id} className="flex flex-col sm:flex-row items-start gap-3 sm:gap-4 p-3 sm:p-4 rounded-lg bg-secondary/30 border border-border">
        <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
          <Icon className="w-5 h-5 sm:w-6 sm:h-6 text-primary" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <p className="font-semibold text-foreground text-sm sm:text-base">{label}</p>
            {event.status && (
              <Badge variant="outline" className="text-xs">
                {event.status}
              </Badge>
            )}
          </div>
          <p className="text-xs sm:text-sm text-muted-foreground">
            {format(startDate, 'EEEE, MMMM d, yyyy')}
          </p>
          <p className="text-xs sm:text-sm text-muted-foreground flex items-center gap-1">
            <Clock className="w-3 h-3" />
            {format(startDate, 'h:mm a')} – {format(endDate, 'h:mm a')}
          </p>
        </div>
        {new Date(event.scheduled_start) >= new Date() && event.status !== 'Completed' && (
          <Button
            variant="outline"
            size="sm"
            className="w-full sm:w-auto text-xs"
            onClick={() => setRescheduleEventId(event.id)}
          >
            Request Reschedule
          </Button>
        )}
      </div>
    );
  };

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-full overflow-hidden">
      <div>
        <h2 className="text-xl md:text-2xl font-bold text-foreground mb-1">Scheduled Events</h2>
        <p className="text-sm text-muted-foreground">View your upcoming appointments and past events.</p>
      </div>

      {/* Upcoming Events */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calendar className="w-5 h-5 text-sisu-orange" />
            Upcoming
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {upcomingEvents.length === 0 ? (
            <p className="text-muted-foreground text-center py-6">
              No upcoming events scheduled yet
            </p>
          ) : (
            upcomingEvents.map(renderEvent)
          )}
        </CardContent>
      </Card>

      {/* Past Events */}
      {pastEvents.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base text-muted-foreground">Past Events</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {pastEvents.map(renderEvent)}
          </CardContent>
        </Card>
      )}

      {/* Reschedule Dialog */}
      <Dialog open={!!rescheduleEventId} onOpenChange={() => { setRescheduleEventId(null); setRescheduleReason(''); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Request a Reschedule</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Reason for Reschedule</Label>
              <Textarea
                placeholder="Let us know why you need to reschedule and any preferred dates/times..."
                value={rescheduleReason}
                onChange={(e) => setRescheduleReason(e.target.value)}
                rows={4}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setRescheduleEventId(null); setRescheduleReason(''); }}>
              Cancel
            </Button>
            <Button 
              onClick={handleRescheduleRequest} 
              disabled={!rescheduleReason.trim() || isSubmitting}
              className="gradient-sisu text-primary-foreground"
            >
              <Send className="w-4 h-4 mr-2" />
              {isSubmitting ? "Submitting..." : "Submit Request"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
