import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { format, parseISO } from "date-fns";

interface ProposalDetail {
  id: string;
  proposed_amount: number;
  status: string;
  rejection_notes?: string | null;
  line_items?: any;
  created_at: string;
  updated_at?: string;
  customerName?: string;
  address?: string;
  city?: string;
  state?: string;
  system_size?: number | null;
  panel_count?: number | null;
  panel_name?: string | null;
  event?: {
    event_type?: string;
    inspection_required?: boolean | null;
    scheduled_start?: string;
    scheduled_end?: string;
  } | null;
  subcontractorName?: string;
}

interface ProposalDetailDialogProps {
  proposal: ProposalDetail | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const STATUS_STYLES: Record<string, string> = {
  Proposed: "bg-blue-500/20 text-blue-500 border-blue-500/30",
  Revised: "bg-yellow-500/20 text-yellow-500 border-yellow-500/30",
  Accepted: "bg-green-500/20 text-green-500 border-green-500/30",
  Rejected: "bg-red-500/20 text-red-500 border-red-500/30",
};

export function ProposalDetailDialog({ proposal, open, onOpenChange }: ProposalDetailDialogProps) {
  if (!proposal) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] flex flex-col overflow-hidden">
        <DialogHeader className="flex-shrink-0">
          <DialogTitle className="flex items-center justify-between">
            Pay Proposal
            <Badge variant="outline" className={STATUS_STYLES[proposal.status] || ""}>
              {proposal.status === "Proposed" ? "Pending Approval" : proposal.status}
            </Badge>
          </DialogTitle>
          <DialogDescription>Proposal details</DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto pr-2 -mr-2">
          <div className="space-y-4 pb-4">
            {proposal.customerName && (
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">Customer</p>
                <p className="font-semibold">{proposal.customerName}</p>
              </div>
            )}

            {proposal.address && (
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">Project Address</p>
                <p className="text-sm">
                  {proposal.address}{proposal.city ? `, ${proposal.city}` : ""}{proposal.state ? `, ${proposal.state}` : ""}
                </p>
              </div>
            )}

            {proposal.subcontractorName && (
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">Subcontractor</p>
                <p className="text-sm font-medium">{proposal.subcontractorName}</p>
              </div>
            )}

            <div className="grid grid-cols-2 gap-4">
              {proposal.system_size != null && (
                <div>
                  <p className="text-xs text-muted-foreground">System Size</p>
                  <p className="font-medium">{proposal.system_size} kW</p>
                </div>
              )}
              {proposal.panel_count != null && (
                <div>
                  <p className="text-xs text-muted-foreground">Panel Count</p>
                  <p className="font-medium">{proposal.panel_count} panels</p>
                </div>
              )}
            </div>

            {proposal.panel_name && (
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">Panel Type</p>
                <p className="text-sm">{proposal.panel_name}</p>
              </div>
            )}

            {proposal.line_items && Array.isArray(proposal.line_items) && proposal.line_items.filter((item: any) => item.name !== "Base Rate").length > 0 && (
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">Included Adders</p>
                <div className="flex flex-wrap gap-1">
                  {(proposal.line_items as any[])
                    .filter((item: any) => item.name !== "Base Rate")
                    .map((item, idx) => (
                      <Badge key={idx} variant="secondary" className="text-xs">
                        {item.name}
                      </Badge>
                    ))}
                </div>
              </div>
            )}

            {proposal.event?.scheduled_start && (
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">Scheduled Date/Time</p>
                <p className="text-sm font-medium">
                  {format(parseISO(proposal.event.scheduled_start), "MMMM d, yyyy 'at' h:mm a")}
                  {proposal.event.scheduled_end && ` – ${format(parseISO(proposal.event.scheduled_end), "h:mm a")}`}
                </p>
              </div>
            )}

            {proposal.event && (
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">Inspection Required?</p>
                <Badge variant={proposal.event.inspection_required ? "default" : "secondary"}>
                  {proposal.event.inspection_required ? "Yes" : "No"}
                </Badge>
              </div>
            )}

            <div className="bg-muted/50 rounded-lg p-4 text-center">
              <p className="text-sm text-muted-foreground">Proposed Amount</p>
              <p className="text-3xl font-bold text-valoa-teal">
                ${proposal.proposed_amount.toLocaleString()}
              </p>
            </div>

            {proposal.line_items && Array.isArray(proposal.line_items) && proposal.line_items.length > 0 && (
              <div className="space-y-2">
                <p className="text-sm font-medium">Breakdown</p>
                <div className="text-sm space-y-1">
                  {proposal.line_items.map((item: any, idx: number) => (
                    <div key={idx} className="flex justify-between">
                      <span className="text-muted-foreground">{item.name}</span>
                      <span>${item.amount?.toLocaleString()}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {proposal.rejection_notes && (
              <div className="space-y-1 border-t pt-3">
                <p className="text-xs text-muted-foreground">Rejection Notes</p>
                <p className="text-sm italic text-destructive">{proposal.rejection_notes}</p>
              </div>
            )}

            <p className="text-xs text-muted-foreground">
              Sent: {format(parseISO(proposal.created_at), "MMMM d, yyyy 'at' h:mm a")}
            </p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
