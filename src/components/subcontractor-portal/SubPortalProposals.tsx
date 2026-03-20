import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ProposalDetailDialog } from "@/components/shared/ProposalDetailDialog";
import { 
  FileText,
  CheckCircle2,
  XCircle,
  Clock,
  AlertTriangle,
  DollarSign,
  ChevronRight
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { format, parseISO } from "date-fns";

interface SubPortalProposalsProps {
  subcontractorCompanyId: string;
}

interface Proposal {
  id: string;
  project_id: string;
  proposed_amount: number;
  status: string;
  rejection_notes: string | null;
  line_items: any;
  created_at: string;
  updated_at: string;
  effective_event_id: string | null;
  project?: {
    address: string;
    city: string;
    state: string;
    system_size: number | null;
    panel_count: number | null;
    panel_name: string | null;
    adders: any;
    customers: {
      first_name: string;
      last_name: string;
    };
  };
  event?: {
    event_type: string;
    inspection_required: boolean | null;
    scheduled_start: string;
    scheduled_end: string;
    notes: string | null;
  } | null;
}

const STATUS_COLORS: Record<string, { bg: string; icon: any }> = {
  'Proposed': { bg: 'bg-blue-500/20 text-blue-500 border-blue-500/30', icon: Clock },
  'Revised': { bg: 'bg-yellow-500/20 text-yellow-500 border-yellow-500/30', icon: AlertTriangle },
  'Accepted': { bg: 'bg-green-500/20 text-green-500 border-green-500/30', icon: CheckCircle2 },
  'Rejected': { bg: 'bg-red-500/20 text-red-500 border-red-500/30', icon: XCircle },
};

export function SubPortalProposals({ subcontractorCompanyId }: SubPortalProposalsProps) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [selectedProposal, setSelectedProposal] = useState<Proposal | null>(null);
  const [viewOnlyProposal, setViewOnlyProposal] = useState<Proposal | null>(null);
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [rejectionNotes, setRejectionNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchProposals();
  }, [subcontractorCompanyId]);

  const fetchProposals = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('pay_proposals')
        .select(`
          *,
          project:projects!inner(
            address,
            city,
            state,
            system_size,
            panel_count,
            panel_name,
            adders,
            customers!inner(first_name, last_name)
          )
        `)
        .eq('assigned_subcontractor_company_id', subcontractorCompanyId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      
      // Fetch linked events separately via effective_event_id
      const eventIds = (data || []).map(p => p.effective_event_id).filter(Boolean) as string[];
      let eventsMap: Record<string, any> = {};
      if (eventIds.length > 0) {
        const { data: events } = await supabase
          .from('project_events')
          .select('id, event_type, inspection_required, scheduled_start, scheduled_end, notes')
          .in('id', eventIds);
        if (events) {
          eventsMap = Object.fromEntries(events.map(e => [e.id, e]));
        }
      }
      
      const transformed = (data || []).map(p => ({
        ...p,
        event: p.effective_event_id ? eventsMap[p.effective_event_id] || null : null
      }));
      
      setProposals(transformed);
    } catch (error) {
      console.error('Error fetching proposals:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAccept = async (proposal: Proposal) => {
    setSubmitting(true);
    try {
      const { error } = await supabase
        .from('pay_proposals')
        .update({ status: 'Accepted' })
        .eq('id', proposal.id);

      if (error) throw error;

      setProposals(prev => prev.map(p => 
        p.id === proposal.id ? { ...p, status: 'Accepted' } : p
      ));
      setSelectedProposal(null);
      toast({ title: "Proposal accepted" });
    } catch (error) {
      console.error('Error accepting proposal:', error);
      toast({ title: "Error accepting proposal", variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  const handleReject = async () => {
    if (!selectedProposal || !rejectionNotes.trim()) {
      toast({ title: "Rejection notes are required", variant: "destructive" });
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase
        .from('pay_proposals')
        .update({ 
          status: 'Rejected',
          rejection_notes: rejectionNotes.trim()
        })
        .eq('id', selectedProposal.id);

      if (error) throw error;

      setProposals(prev => prev.map(p => 
        p.id === selectedProposal.id 
          ? { ...p, status: 'Rejected', rejection_notes: rejectionNotes.trim() } 
          : p
      ));
      setRejectDialogOpen(false);
      setSelectedProposal(null);
      setRejectionNotes("");
      toast({ title: "Proposal rejected" });
    } catch (error) {
      console.error('Error rejecting proposal:', error);
      toast({ title: "Error rejecting proposal", variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  const pendingProposals = proposals.filter(p => p.status === 'Proposed' || p.status === 'Revised');
  const respondedProposals = proposals.filter(p => p.status === 'Accepted' || p.status === 'Rejected');

  if (loading) {
    return (
      <div className="p-4 md:p-6">
        <div className="animate-pulse text-muted-foreground">Loading proposals...</div>
      </div>
    );
  }

  return (
    <div className="p-3 md:p-6 space-y-6 w-full max-w-full overflow-x-hidden box-border">
      <h2 className="text-xl md:text-2xl font-bold text-foreground">Pay Proposals</h2>

      {/* Pending Proposals */}
      <div>
        <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
          <Clock className="w-5 h-5 text-blue-500" />
          Pending Review ({pendingProposals.length})
        </h3>
        {pendingProposals.length === 0 ? (
          <Card>
            <CardContent className="p-6 text-center">
              <p className="text-muted-foreground">No proposals awaiting your review.</p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {pendingProposals.map((proposal) => (
              <Card 
                key={proposal.id}
                className="cursor-pointer hover:border-valoa-orange/50 transition-colors"
                onClick={() => setSelectedProposal(proposal)}
              >
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0 space-y-1">
                      <p className="font-semibold text-foreground">
                        {proposal.project?.customers.first_name} {proposal.project?.customers.last_name}
                      </p>
                      <p className="text-sm text-muted-foreground truncate">
                        {proposal.project?.address}, {proposal.project?.city}
                      </p>
                      <div className="flex items-center gap-3 pt-1">
                        <Badge variant="outline" className={STATUS_COLORS[proposal.status]?.bg}>
                          {proposal.status}
                        </Badge>
                        <span className="text-lg font-bold text-valoa-teal">
                          ${proposal.proposed_amount.toLocaleString()}
                        </span>
                      </div>
                      {proposal.event?.scheduled_start && (
                        <p className="text-xs text-muted-foreground mt-1">
                          Scheduled: {format(parseISO(proposal.event.scheduled_start), "MMM d, yyyy h:mm a")}
                          {proposal.event.scheduled_end && ` – ${format(parseISO(proposal.event.scheduled_end), "h:mm a")}`}
                        </p>
                      )}
                    </div>
                    <ChevronRight className="w-5 h-5 text-muted-foreground flex-shrink-0 mt-1" />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Responded Proposals */}
      <div>
        <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
          <FileText className="w-5 h-5 text-muted-foreground" />
          History ({respondedProposals.length})
        </h3>
        {respondedProposals.length === 0 ? (
          <Card>
            <CardContent className="p-6 text-center">
              <p className="text-muted-foreground">No proposal history yet.</p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {respondedProposals.map((proposal) => {
              const StatusIcon = STATUS_COLORS[proposal.status]?.icon || FileText;
              return (
                <Card key={proposal.id} className="cursor-pointer hover:border-muted-foreground/30 transition-colors" onClick={() => setViewOnlyProposal(proposal)}>
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 min-w-0 space-y-1">
                        <p className="font-medium text-foreground">
                          {proposal.project?.customers.first_name} {proposal.project?.customers.last_name}
                        </p>
                        <p className="text-sm text-muted-foreground truncate">
                          {proposal.project?.address}, {proposal.project?.city}
                        </p>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <span>{format(parseISO(proposal.updated_at), "MMM d, yyyy")}</span>
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        <Badge variant="outline" className={STATUS_COLORS[proposal.status]?.bg}>
                          <StatusIcon className="w-3 h-3 mr-1" />
                          {proposal.status}
                        </Badge>
                        <span className="text-sm font-medium">
                          ${proposal.proposed_amount.toLocaleString()}
                        </span>
                      </div>
                    </div>
                    {proposal.rejection_notes && (
                      <p className="text-sm text-muted-foreground mt-2 italic border-t pt-2">
                        Rejection reason: {proposal.rejection_notes}
                      </p>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Proposal Detail Dialog */}
      <Dialog open={!!selectedProposal && !rejectDialogOpen} onOpenChange={(open) => !open && setSelectedProposal(null)}>
        <DialogContent className="max-w-md max-h-[90vh] flex flex-col overflow-hidden">
          <DialogHeader className="flex-shrink-0">
            <DialogTitle>Pay Proposal</DialogTitle>
            <DialogDescription>
              Review and respond to this proposal
            </DialogDescription>
          </DialogHeader>
          
          {selectedProposal && (
            <div className="flex-1 overflow-y-auto pr-2 -mr-2">
              <div className="space-y-4 pb-4">
                {/* Customer Name */}
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground">Customer</p>
                  <p className="font-semibold">
                    {selectedProposal.project?.customers.first_name} {selectedProposal.project?.customers.last_name}
                  </p>
                </div>

                {/* Project Address */}
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground">Project Address</p>
                  <p className="text-sm">
                    {selectedProposal.project?.address}, {selectedProposal.project?.city}, {selectedProposal.project?.state}
                  </p>
                </div>

                {/* System Info */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-muted-foreground">System Size</p>
                    <p className="font-medium">{selectedProposal.project?.system_size || 0} kW</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Panel Count</p>
                    <p className="font-medium">{selectedProposal.project?.panel_count || 0} panels</p>
                  </div>
                </div>

                {/* Panel Type */}
                {selectedProposal.project?.panel_name && (
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground">Panel Type</p>
                    <p className="text-sm">{selectedProposal.project?.panel_name}</p>
                  </div>
                )}

                {/* Included Adders - Only show adders from line_items */}
                {selectedProposal.line_items && Array.isArray(selectedProposal.line_items) && selectedProposal.line_items.filter((item: any) => item.name !== 'Base Rate').length > 0 && (
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground">Included Adders</p>
                    <div className="flex flex-wrap gap-1">
                      {(selectedProposal.line_items as any[])
                        .filter((item: any) => item.name !== 'Base Rate')
                        .map((item, idx) => (
                          <Badge key={idx} variant="secondary" className="text-xs">
                            {item.name}
                          </Badge>
                        ))}
                    </div>
                  </div>
                )}

                {/* Scheduled Date/Time */}
                {selectedProposal.event?.scheduled_start && (
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground">Scheduled Date/Time</p>
                    <p className="text-sm font-medium">
                      {format(parseISO(selectedProposal.event.scheduled_start), "MMMM d, yyyy 'at' h:mm a")}
                      {selectedProposal.event.scheduled_end && ` – ${format(parseISO(selectedProposal.event.scheduled_end), "h:mm a")}`}
                    </p>
                  </div>
                )}

                {/* Scope of Work / Notes */}
                {selectedProposal.event?.notes && (
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground">Scope of Work</p>
                    <p className="text-sm bg-muted/30 rounded-md p-3 whitespace-pre-wrap">
                      {selectedProposal.event.notes}
                    </p>
                  </div>
                )}

                {/* Inspection Required */}
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground">Inspection Required?</p>
                  <Badge variant={selectedProposal.event?.inspection_required ? "default" : "secondary"}>
                    {selectedProposal.event?.inspection_required ? 'Yes' : 'No'}
                  </Badge>
                </div>

                {/* Proposed Amount */}
                <div className="bg-muted/50 rounded-lg p-4 text-center">
                  <p className="text-sm text-muted-foreground">Proposed Amount</p>
                  <p className="text-3xl font-bold text-valoa-teal">
                    ${selectedProposal.proposed_amount.toLocaleString()}
                  </p>
                </div>

                {/* Line Items breakdown */}
                {selectedProposal.line_items && Array.isArray(selectedProposal.line_items) && selectedProposal.line_items.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-sm font-medium">Breakdown</p>
                    <div className="text-sm space-y-1">
                      {selectedProposal.line_items.map((item: any, idx: number) => (
                        <div key={idx} className="flex justify-between">
                          <span className="text-muted-foreground">{item.name}</span>
                          <span>${item.amount?.toLocaleString()}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <p className="text-xs text-muted-foreground">
                  Sent: {format(parseISO(selectedProposal.created_at), "MMMM d, yyyy 'at' h:mm a")}
                </p>

                {(selectedProposal.status === 'Proposed' || selectedProposal.status === 'Revised') && (
                  <div className="flex gap-3 pt-2">
                    <Button
                      variant="outline"
                      className="flex-1 border-red-500 text-red-500 hover:bg-red-500/10"
                      onClick={() => setRejectDialogOpen(true)}
                      disabled={submitting}
                    >
                      <XCircle className="w-4 h-4 mr-2" />
                      Reject
                    </Button>
                    <Button
                      className="flex-1 bg-green-600 hover:bg-green-700"
                      onClick={() => handleAccept(selectedProposal)}
                      disabled={submitting}
                    >
                      <CheckCircle2 className="w-4 h-4 mr-2" />
                      Accept
                    </Button>
                  </div>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Reject Dialog */}
      <Dialog open={rejectDialogOpen} onOpenChange={setRejectDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Reject Proposal</DialogTitle>
            <DialogDescription>
              Please provide a reason for rejection. This is required.
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="rejectionNotes">Reason for Rejection *</Label>
              <Textarea
                id="rejectionNotes"
                placeholder="Please explain why you're rejecting this proposal..."
                value={rejectionNotes}
                onChange={(e) => setRejectionNotes(e.target.value)}
                className="min-h-[100px]"
              />
            </div>

            <div className="flex gap-3">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => {
                  setRejectDialogOpen(false);
                  setRejectionNotes("");
                }}
                disabled={submitting}
              >
                Cancel
              </Button>
              <Button
                variant="destructive"
                className="flex-1"
                onClick={handleReject}
                disabled={submitting || !rejectionNotes.trim()}
              >
                {submitting ? 'Submitting...' : 'Submit Rejection'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Read-only proposal detail for history items */}
      <ProposalDetailDialog
        open={!!viewOnlyProposal}
        onOpenChange={(open) => !open && setViewOnlyProposal(null)}
        proposal={viewOnlyProposal ? {
          ...viewOnlyProposal,
          customerName: `${viewOnlyProposal.project?.customers.first_name} ${viewOnlyProposal.project?.customers.last_name}`,
          address: viewOnlyProposal.project?.address,
          city: viewOnlyProposal.project?.city,
          state: viewOnlyProposal.project?.state,
          system_size: viewOnlyProposal.project?.system_size,
          panel_count: viewOnlyProposal.project?.panel_count,
          panel_name: viewOnlyProposal.project?.panel_name,
        } : null}
      />
    </div>
  );
}
