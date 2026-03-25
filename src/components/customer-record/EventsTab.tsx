import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Calendar, Trash2, Edit, MessageSquare, Plus, Loader2, AlertTriangle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { SubcontractorMessagesCard } from "./SubcontractorMessagesCard";
import { ProposalDetailDialog } from "@/components/shared/ProposalDetailDialog";
import { InspectionRequiredModal } from "./InspectionRequiredModal";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";

interface EventsTabProps {
  events: any[];
  proposals: any[];
  appointments: any[];
  selectedProjectId: string | null;
  customerId: string;
  customerName: string;
  subcontractors: Array<{ id: string; company_name: string }>;
  isAdmin: boolean;
  onCancelEvent: (event: any) => void;
  onEditAppointment: (appt: any) => void;
  onDeleteAppointment: (id: string) => void;
  onScheduleEvent: (prefill?: { eventType: string; notes: string }) => void;
  onEventUpdated: () => void;
}

const EVENT_TYPE_COLORS: Record<string, string> = {
  'Install': 'bg-valoa-teal text-white',
  'install': 'bg-valoa-teal text-white',
  'Site Survey': 'bg-valoa-gold text-black',
  'site_survey': 'bg-valoa-gold text-black',
  'Service': 'bg-blue-500 text-white',
  'service': 'bg-blue-500 text-white',
  'Correction': 'bg-red-500 text-white',
  'correction': 'bg-red-500 text-white',
  'Inspection': 'bg-purple-500 text-white',
  'inspection': 'bg-purple-500 text-white',
};

const EVENT_STATUSES = [
  'Scheduled',
  'In Progress',
  'Install Complete',
  'Complete',
  'Cancelled',
  'Rescheduled',
  'Pending Inspection',
  'Pending — Sub Scheduling',
  'Inspection Passed',
  'Inspection Failed',
];

function normalizeEventType(type: string): string {
  const map: Record<string, string> = {
    'install': 'Install',
    'site_survey': 'Site Survey',
    'service': 'Service',
    'correction': 'Correction',
    'inspection': 'Inspection',
  };
  return map[type.toLowerCase()] || type;
}

export function EventsTab({
  events,
  proposals,
  appointments,
  selectedProjectId,
  customerId,
  customerName,
  subcontractors,
  isAdmin,
  onCancelEvent,
  onEditAppointment,
  onDeleteAppointment,
  onScheduleEvent,
  onEventUpdated,
}: EventsTabProps) {
  const { toast } = useToast();
  const { hasRole, isAdmin: isAdminFn } = useAuth();
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [viewingProposal, setViewingProposal] = useState<any>(null);
  const [unreadMap, setUnreadMap] = useState<Record<string, boolean>>({});

  // Inspection workflow state
  const [pendingInspectionTasks, setPendingInspectionTasks] = useState<any[]>([]);
  const [inspectionModalOpen, setInspectionModalOpen] = useState(false);
  const [selectedInspectionTask, setSelectedInspectionTask] = useState<any>(null);

  // Edit event state
  const [editEventOpen, setEditEventOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<any>(null);
  const [editEventStart, setEditEventStart] = useState("");
  const [editEventEnd, setEditEventEnd] = useState("");
  const [editEventStatus, setEditEventStatus] = useState("");
  const [editEventNotes, setEditEventNotes] = useState("");
  const [savingEvent, setSavingEvent] = useState(false);

  // Reset selected event when events list changes (e.g. project switch)
  useEffect(() => {
    if (events.length > 0) {
      // If current selection is not in new list, reset
      if (!selectedEventId || !events.find(e => e.id === selectedEventId)) {
        setSelectedEventId(events[0].id);
      }
    } else {
      setSelectedEventId(null);
    }
  }, [events]);

  // Check for unread messages per event
  useEffect(() => {
    checkUnreadMessages();
  }, [events, selectedProjectId]);

  // Fetch pending inspection tasks for this project
  useEffect(() => {
    fetchPendingInspectionTasks();
  }, [selectedProjectId, events]);

  const fetchPendingInspectionTasks = async () => {
    if (!selectedProjectId) {
      setPendingInspectionTasks([]);
      return;
    }
    const { data } = await supabase
      .from('inspection_tasks')
      .select('*')
      .eq('project_id', selectedProjectId)
      .eq('status', 'pending');
    setPendingInspectionTasks(data || []);
  };

  const checkUnreadMessages = async () => {
    if (!selectedProjectId || events.length === 0) return;
    const { data: msgs } = await supabase
      .from('project_messages')
      .select('event_id, created_at')
      .eq('project_id', selectedProjectId)
      .eq('is_visible_to_subcontractor', true)
      .eq('author_type', 'subcontractor')
      .order('created_at', { ascending: false });

    if (!msgs) return;
    const now = new Date();
    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const map: Record<string, boolean> = {};
    for (const msg of msgs) {
      if (msg.event_id && new Date(msg.created_at) > weekAgo) {
        map[msg.event_id] = true;
      }
    }
    setUnreadMap(map);
  };

  const openEditEvent = (event: any) => {
    setEditingEvent(event);
    // Format for datetime-local input
    const startLocal = new Date(event.scheduled_start).toISOString().slice(0, 16);
    const endLocal = new Date(event.scheduled_end).toISOString().slice(0, 16);
    setEditEventStart(startLocal);
    setEditEventEnd(endLocal);
    setEditEventStatus(event.status || 'Scheduled');
    setEditEventNotes(event.notes || '');
    setEditEventOpen(true);
  };

  const handleSaveEvent = async () => {
    if (!editingEvent) return;
    setSavingEvent(true);
    try {
      const { error } = await supabase
        .from('project_events')
        .update({
          scheduled_start: new Date(editEventStart).toISOString(),
          scheduled_end: new Date(editEventEnd).toISOString(),
          status: editEventStatus,
          notes: editEventNotes || null,
          status_updated_at: new Date().toISOString(),
        })
        .eq('id', editingEvent.id);

      if (error) throw error;
      toast({ title: "Event updated" });
      setEditEventOpen(false);
      onEventUpdated();
    } catch (err: any) {
      toast({ title: "Error updating event", description: err.message, variant: "destructive" });
    } finally {
      setSavingEvent(false);
    }
  };

  const selectedEvent = events.find(e => e.id === selectedEventId);
  const eventProposals = proposals.filter(p => p.effective_event_id === selectedEventId);
  const activeProposal = eventProposals.find(p => p.status !== 'Rejected');
  const olderProposals = eventProposals.filter(p => p !== activeProposal);

  const getSubcontractorName = (subId: string | null) => {
    if (!subId) return null;
    return subcontractors.find(s => s.id === subId)?.company_name;
  };

  const hasSubcontractor = selectedEvent?.subcontractor_id || selectedEvent?.assigned_subcontractor_company_id;

  const canSeeInspectionBanner = isAdminFn() || hasRole('field_ops');

  return (
    <div className="space-y-4">
      {/* Pending Inspection Banner */}
      {canSeeInspectionBanner && pendingInspectionTasks.length > 0 && (
        <div
          className="flex items-center gap-2 p-3 rounded-lg border border-amber-500/30 bg-amber-500/10 cursor-pointer hover:bg-amber-500/20 transition-colors"
          onClick={() => {
            const task = pendingInspectionTasks[0];
            setSelectedInspectionTask(task);
            setInspectionModalOpen(true);
          }}
        >
          <AlertTriangle className="w-4 h-4 text-amber-400 flex-shrink-0" />
          <span className="text-sm font-medium text-amber-300">
            Action needed: Inspection decision pending
          </span>
          <span className="text-xs text-muted-foreground ml-auto">Click to review</span>
        </div>
      )}
      {appointments.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <Calendar className="w-4 h-4" />
              Appointments
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {appointments.map(appt => (
              <div key={appt.id} className="flex items-start justify-between p-3 rounded-lg border bg-muted/30">
                <div className="space-y-1">
                  <p className="font-medium text-sm">
                    {format(new Date(appt.scheduled_at), 'MMM d, yyyy')}
                    {(() => {
                      const date = new Date(appt.scheduled_at);
                      const hours = date.getUTCHours();
                      const minutes = date.getUTCMinutes();
                      if (hours === 0 && minutes === 0) return '';
                      const hour12 = hours % 12 || 12;
                      const ampm = hours >= 12 ? 'PM' : 'AM';
                      return ` at ${hour12}:${minutes.toString().padStart(2, '0')} ${ampm}`;
                    })()}
                  </p>
                  {appt.assigned_rep && <p className="text-xs text-muted-foreground">Rep: {appt.assigned_rep}</p>}
                  {appt.location && <p className="text-xs text-muted-foreground">{appt.location}</p>}
                  {appt.call_center_notes && <p className="text-xs text-muted-foreground italic">{appt.call_center_notes}</p>}
                </div>
                <div className="flex items-center gap-1">
                  <Badge variant="outline" className="text-xs">{appt.status || 'Scheduled'}</Badge>
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => onEditAppointment(appt)}>
                    <Edit className="w-3 h-3" />
                  </Button>
                  <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => onDeleteAppointment(appt.id)}>
                    <Trash2 className="w-3 h-3" />
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Events Split Panel */}
      <div className="flex flex-col lg:flex-row gap-4">
        {/* Left: Event List */}
        <div className="lg:w-1/3 space-y-2">
          <div className="flex items-center justify-between px-1">
            <p className="text-sm font-medium text-muted-foreground">Project Events</p>
            <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => onScheduleEvent()}>
              <Plus className="w-3 h-3 mr-1" /> Schedule Event
            </Button>
          </div>
          {events.length === 0 ? (
            <Card>
              <CardContent className="p-6 text-center">
                <Calendar className="w-10 h-10 mx-auto text-muted-foreground mb-2" />
                <p className="text-sm text-muted-foreground">No project events scheduled</p>
              </CardContent>
            </Card>
          ) : (
            events.map(event => (
              <Card
                key={event.id}
                className={cn(
                  "cursor-pointer transition-colors",
                  selectedEventId === event.id
                    ? "border-primary ring-1 ring-primary/50"
                    : "hover:border-muted-foreground/30"
                )}
                onClick={() => setSelectedEventId(event.id)}
              >
                <CardContent className="p-3 space-y-1">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Badge className={EVENT_TYPE_COLORS[event.event_type] || 'bg-muted'}>
                        {normalizeEventType(event.event_type)}
                      </Badge>
                      {unreadMap[event.id] && (
                        <div className="w-2 h-2 rounded-full bg-valoa-teal flex-shrink-0" />
                      )}
                    </div>
                    <Badge variant="outline" className={cn("text-[10px]", 
                      (event.status || '').toLowerCase().includes('complete') || (event.status || '').toLowerCase().includes('passed')
                        ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' : ''
                    )}>{event.status || 'Scheduled'}</Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {format(new Date(event.scheduled_start), 'MMM d, yyyy h:mm a')}
                  </p>
                  {event.subcontractor_id && (
                    <p className="text-[10px] text-muted-foreground">
                      {getSubcontractorName(event.subcontractor_id)}
                    </p>
                  )}
                </CardContent>
              </Card>
            ))
          )}
        </div>

        {/* Right: Event Detail */}
        <div className="lg:w-2/3 space-y-4">
          {!selectedEvent ? (
            <Card>
              <CardContent className="p-8 text-center text-muted-foreground">
                <MessageSquare className="w-10 h-10 mx-auto mb-2 opacity-50" />
                <p className="text-sm">Select an event to view its details and messages.</p>
              </CardContent>
            </Card>
          ) : (
            <>
              {/* Event Details Card */}
              <Card>
                <CardHeader className="pb-2 pt-3 px-4">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base flex items-center gap-2">
                      <Badge className={EVENT_TYPE_COLORS[selectedEvent.event_type] || 'bg-muted'}>
                        {normalizeEventType(selectedEvent.event_type)}
                      </Badge>
                      <Badge variant="outline">{selectedEvent.status || 'Scheduled'}</Badge>
                    </CardTitle>
                    <div className="flex items-center gap-1">
                      {isAdmin && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7"
                          onClick={() => openEditEvent(selectedEvent)}
                        >
                          <Edit className="w-3 h-3 mr-1" /> Edit
                        </Button>
                      )}
                      {isAdmin && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-destructive hover:text-destructive hover:bg-destructive/10 h-7"
                          onClick={() => onCancelEvent(selectedEvent)}
                        >
                          <Trash2 className="w-3 h-3 mr-1" /> Cancel
                        </Button>
                      )}
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="px-4 pb-3 space-y-2 text-sm">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <p className="text-xs text-muted-foreground">Start</p>
                      <p className="font-medium">{format(new Date(selectedEvent.scheduled_start), 'MMM d, yyyy h:mm a')}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">End</p>
                      <p className="font-medium">{format(new Date(selectedEvent.scheduled_end), 'MMM d, yyyy h:mm a')}</p>
                    </div>
                  </div>
                  {selectedEvent.inspection_required && (
                    <Badge variant="outline" className="bg-purple-500/10 text-purple-400 border-purple-500/30">
                      Inspection Required
                    </Badge>
                  )}
                  {selectedEvent.notes && (
                    <div>
                      <p className="text-xs text-muted-foreground">Notes</p>
                      <p className="text-sm whitespace-pre-wrap">{selectedEvent.notes}</p>
                    </div>
                  )}
                  {selectedEvent.subcontractor_id && (
                    <div>
                      <p className="text-xs text-muted-foreground">Subcontractor</p>
                      <p className="font-medium">{getSubcontractorName(selectedEvent.subcontractor_id)}</p>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Scope of Work / Proposals */}
              {eventProposals.length > 0 && (
                <Card>
                  <CardHeader className="pb-2 pt-3 px-4">
                    <CardTitle className="text-base">Scope of Work</CardTitle>
                  </CardHeader>
                  <CardContent className="px-4 pb-3 space-y-2">
                    {activeProposal && (
                      <div
                        className="p-3 rounded-lg border cursor-pointer hover:bg-muted/60 transition-colors"
                        onClick={() => setViewingProposal({
                          ...activeProposal,
                          event: {
                            event_type: selectedEvent.event_type,
                            inspection_required: selectedEvent.inspection_required,
                            scheduled_start: selectedEvent.scheduled_start,
                            scheduled_end: selectedEvent.scheduled_end,
                          }
                        })}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-medium text-sm">${activeProposal.proposed_amount?.toLocaleString()}</span>
                          <Badge
                            variant={activeProposal.status === 'Accepted' ? 'default' : activeProposal.status === 'Rejected' ? 'destructive' : 'secondary'}
                            className="text-xs"
                          >
                            {activeProposal.status === 'Proposed' ? 'Pending Approval' : activeProposal.status}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">
                          {activeProposal.subcontractors?.company_name || 'Unknown sub'} • {format(new Date(activeProposal.created_at), 'MMM d, yyyy')}
                        </p>
                      </div>
                    )}
                    {olderProposals.length > 0 && (
                      <details className="text-xs">
                        <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
                          {olderProposals.length} older proposal{olderProposals.length > 1 ? 's' : ''}
                        </summary>
                        <div className="space-y-1 mt-1">
                          {olderProposals.map(p => (
                            <div
                              key={p.id}
                              className="p-2 rounded border cursor-pointer hover:bg-muted/40"
                              onClick={() => setViewingProposal({
                                ...p,
                                event: {
                                  event_type: selectedEvent.event_type,
                                  inspection_required: selectedEvent.inspection_required,
                                  scheduled_start: selectedEvent.scheduled_start,
                                  scheduled_end: selectedEvent.scheduled_end,
                                }
                              })}
                            >
                              <div className="flex justify-between">
                                <span>${p.proposed_amount?.toLocaleString()}</span>
                                <Badge variant="outline" className="text-[10px]">{p.status}</Badge>
                              </div>
                            </div>
                          ))}
                        </div>
                      </details>
                    )}
                  </CardContent>
                </Card>
              )}

              {/* Subcontractor Messages scoped to this event */}
              {selectedProjectId && hasSubcontractor && (
                <SubcontractorMessagesCard
                  projectId={selectedProjectId}
                  customerId={customerId}
                  customerName={customerName}
                  eventId={selectedEventId || undefined}
                />
              )}
            </>
          )}
        </div>
      </div>

      {/* Proposal Detail Dialog */}
      <ProposalDetailDialog
        proposal={viewingProposal}
        open={!!viewingProposal}
        onOpenChange={(open) => { if (!open) setViewingProposal(null); }}
      />

      {/* Edit Event Dialog */}
      <Dialog open={editEventOpen} onOpenChange={setEditEventOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Event</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Start Date/Time</Label>
              <Input
                type="datetime-local"
                value={editEventStart}
                onChange={(e) => setEditEventStart(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>End Date/Time</Label>
              <Input
                type="datetime-local"
                value={editEventEnd}
                onChange={(e) => setEditEventEnd(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Status</Label>
              <Select value={editEventStatus} onValueChange={setEditEventStatus}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {EVENT_STATUSES.map(s => (
                    <SelectItem key={s} value={s}>{s}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Notes</Label>
              <Textarea
                value={editEventNotes}
                onChange={(e) => setEditEventNotes(e.target.value)}
                placeholder="Event notes..."
                className="min-h-[80px]"
              />
            </div>
            <Button
              className="w-full gradient-valoa text-primary-foreground"
              onClick={handleSaveEvent}
              disabled={savingEvent}
            >
              {savingEvent && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
              Save Changes
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      {/* Inspection Required Modal */}
      {selectedInspectionTask && (() => {
        const trigEvent = events.find(e => e.id === selectedInspectionTask.triggering_event_id);
        return (
          <InspectionRequiredModal
            open={inspectionModalOpen}
            onOpenChange={setInspectionModalOpen}
            task={selectedInspectionTask}
            customerName={customerName}
            customerAddress=""
            eventType={trigEvent ? normalizeEventType(trigEvent.event_type) : "Install"}
            onResolved={() => {
              fetchPendingInspectionTasks();
              onEventUpdated();
            }}
            onOpenScheduleEvent={(prefill) => {
              setInspectionModalOpen(false);
              onScheduleEvent(prefill);
            }}
          />
        );
      })()}
    </div>
  );
}