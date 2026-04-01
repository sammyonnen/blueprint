import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Zap, FileText, ExternalLink, Sun, CheckCircle2, XCircle, Clock, AlertCircle } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface CustomerProjectDetailsProps {
  projectId: string;
  customerId: string;
  panelName: string | null;
  panelCount: number | null;
  inverterName: string | null;
  inverterCount: number | null;
  systemSize: number | null;
  designDocumentUrl: string | null;
  designApprovalStatus: string | null;
  designRejectionReason: string | null;
  customerName?: string;
  customerAddress?: string;
  onRefresh: () => void;
}

export function CustomerProjectDetails({
  projectId,
  customerId,
  panelName,
  panelCount,
  inverterName,
  inverterCount,
  systemSize,
  designDocumentUrl,
  designApprovalStatus,
  designRejectionReason,
  customerName,
  customerAddress,
  onRefresh
}: CustomerProjectDetailsProps) {
  const [showRejectDialog, setShowRejectDialog] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const status = designApprovalStatus || 'pending';

  const fireDesignWebhook = (webhookStatus: string, notes: string) => {
    const payload = JSON.stringify({
      customer_name: customerName || '',
      customer_id: customerId,
      customer_address: customerAddress || '',
      status: webhookStatus,
      notes: notes,
    });
    console.log("Firing design webhook with payload:", payload);
    
    // Use sendBeacon as primary (survives page unloads/re-renders)
    const beaconUrl = "https://hooks.zapier.com/hooks/catch/20977365/ux2gh6a/";
    const sent = navigator.sendBeacon(beaconUrl, new Blob([payload], { type: "text/plain" }));
    console.log("Design webhook sendBeacon result:", sent);
    
    // Also fire fetch as backup
    fetch(beaconUrl, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "text/plain" },
      body: payload,
    }).catch(err => console.error("Design webhook fetch error (non-blocking):", err));
  };

  const handleApprove = async () => {
    setIsSubmitting(true);
    try {
      const { error } = await supabase
        .from('projects')
        .update({ 
          design_approval_status: 'approved',
          design_rejection_reason: null 
        })
        .eq('id', projectId);

      if (error) throw error;

      fireDesignWebhook('approved', '');

      // Fire milestone notification
      import('@/lib/milestoneNotifications').then(({ fireMilestoneNotification }) => {
        fireMilestoneNotification('PLANS_APPROVED', customerId, projectId);
      });

      toast.success("Design approved! Your project will move to permitting.");
      onRefresh();
    } catch (err) {
      console.error('Error approving design:', err);
      toast.error("Failed to submit approval. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReject = async () => {
    if (!rejectionReason.trim()) return;
    setIsSubmitting(true);
    try {
      const submittedReason = rejectionReason.trim();
      const { error } = await supabase
        .from('projects')
        .update({ 
          design_approval_status: 'rejected',
          design_rejection_reason: submittedReason
        })
        .eq('id', projectId);

      if (error) throw error;

      fireDesignWebhook('rejected', submittedReason);

      // Fire milestone notification
      import('@/lib/milestoneNotifications').then(({ fireMilestoneNotification }) => {
        fireMilestoneNotification('PLANS_REJECTED', customerId, projectId, { rejection_reason: submittedReason });
      });

      toast.success("Feedback submitted. We'll revise the design and get back to you.");
      setShowRejectDialog(false);
      setRejectionReason('');
      onRefresh();
    } catch (err) {
      console.error('Error rejecting design:', err);
      toast.error("Failed to submit feedback. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-full overflow-hidden">
      <div>
        <h2 className="text-xl md:text-2xl font-bold text-foreground mb-1">Project Details</h2>
        <p className="text-sm text-muted-foreground">Your solar system specifications and design documents.</p>
      </div>

      {/* Design Review & Approval */}
      {designDocumentUrl && (
        <Card className={
          status === 'approved' ? "border-green-600/30" : 
          status === 'rejected' ? "border-destructive/30" : 
          "border-primary/30"
        }>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="w-5 h-5 text-primary" />
              System Design
            </CardTitle>
            <CardDescription>
              {status === 'pending' 
                ? "Please review your system design and approve or request changes."
                : status === 'approved'
                ? "You've approved this design."
                : "You've requested changes to this design."
              }
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Status badge */}
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">Status:</span>
              {status === 'approved' && (
                <Badge className="bg-green-600/20 text-green-400 border-green-600/30">
                  <CheckCircle2 className="w-3 h-3 mr-1" /> Approved
                </Badge>
              )}
              {status === 'rejected' && (
                <Badge className="bg-destructive/20 text-destructive border-destructive/30">
                  <XCircle className="w-3 h-3 mr-1" /> Changes Requested
                </Badge>
              )}
              {status === 'pending' && (
                <Badge className="bg-sisu-orange/20 text-sisu-orange border-sisu-orange/30">
                  <Clock className="w-3 h-3 mr-1" /> Awaiting Your Review
                </Badge>
              )}
            </div>

            {/* Rejection reason display */}
            {status === 'rejected' && designRejectionReason && (
              <Card className="border-destructive/20 bg-destructive/5">
                <CardContent className="p-3">
                  <p className="text-sm text-muted-foreground font-medium mb-1">Your feedback:</p>
                  <p className="text-sm text-foreground">{designRejectionReason}</p>
                </CardContent>
              </Card>
            )}

            {/* View document */}
            <Button asChild variant="outline">
              <a href={designDocumentUrl} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="w-4 h-4 mr-2" />
                View Design Document
              </a>
            </Button>

            {/* Approve / Reject buttons */}
            {status === 'pending' && (
              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <Button 
                  onClick={handleApprove} 
                  disabled={isSubmitting}
                  className="bg-green-600 hover:bg-green-700 text-white"
                >
                  <CheckCircle2 className="w-4 h-4 mr-2" />
                  Approve Design
                </Button>
                <Button 
                  variant="outline"
                  onClick={() => setShowRejectDialog(true)} 
                  disabled={isSubmitting}
                  className="border-destructive/50 text-destructive hover:bg-destructive/10"
                >
                  <XCircle className="w-4 h-4 mr-2" />
                  Request Changes
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Pending upload notice when no design document yet */}
      {!designDocumentUrl && (
        <Card className="border-border">
          <CardContent className="p-6 text-center space-y-3">
            <div className="w-12 h-12 mx-auto rounded-full bg-muted flex items-center justify-center">
              <FileText className="w-6 h-6 text-muted-foreground" />
            </div>
            <p className="text-muted-foreground">
              Your system design will appear here once it's ready for review.
            </p>
          </CardContent>
        </Card>
      )}

      {/* System Specs */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sun className="w-5 h-5 text-sisu-orange" />
            System Specifications
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {systemSize && (
            <div className="flex justify-between items-center p-3 rounded-lg bg-secondary/50">
              <span className="text-muted-foreground">System Size</span>
              <span className="font-bold text-foreground">{systemSize} kW</span>
            </div>
          )}
          {panelName && (
            <div className="flex justify-between items-center p-3 rounded-lg bg-secondary/50">
              <span className="text-muted-foreground">Panel Type</span>
              <span className="font-bold text-foreground">{panelName}</span>
            </div>
          )}
          {panelCount && (
            <div className="flex justify-between items-center p-3 rounded-lg bg-secondary/50">
              <span className="text-muted-foreground">Panel Count</span>
              <span className="font-bold text-foreground">{panelCount} panels</span>
            </div>
          )}
          {inverterName && (
            <div className="flex justify-between items-center p-3 rounded-lg bg-secondary/50">
              <span className="text-muted-foreground">Inverter</span>
              <span className="font-bold text-foreground">{inverterName}</span>
            </div>
          )}
          {inverterCount && (
            <div className="flex justify-between items-center p-3 rounded-lg bg-secondary/50">
              <span className="text-muted-foreground">Inverter Count</span>
              <span className="font-bold text-foreground">{inverterCount}</span>
            </div>
          )}
          {!systemSize && !panelName && !panelCount && (
            <p className="text-muted-foreground text-center py-6">
              System details will be available once your design is finalized.
            </p>
          )}
        </CardContent>
      </Card>

      {/* Rejection Dialog */}
      <Dialog open={showRejectDialog} onOpenChange={() => { setShowRejectDialog(false); setRejectionReason(''); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-destructive" />
              Request Design Changes
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Please describe what changes you'd like made to the design. Our team will revise it and send you an updated version for review.
            </p>
            <div className="space-y-2">
              <Label htmlFor="rejection-reason">What would you like changed? *</Label>
              <Textarea
                id="rejection-reason"
                placeholder="e.g., I'd like the panels moved to the south-facing roof, or I need fewer panels..."
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                rows={4}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setShowRejectDialog(false); setRejectionReason(''); }}>
              Cancel
            </Button>
            <Button 
              onClick={handleReject} 
              disabled={!rejectionReason.trim() || isSubmitting}
              variant="destructive"
            >
              {isSubmitting ? "Submitting..." : "Submit Feedback"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
