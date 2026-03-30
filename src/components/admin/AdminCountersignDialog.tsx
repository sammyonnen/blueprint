import { useState, useRef, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import SignaturePad from "signature_pad";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sub: any;
  adminName: string;
  adminUserId?: string;
  onComplete: () => void;
}

export function AdminCountersignDialog({ open, onOpenChange, sub, adminName, adminUserId, onComplete }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sigPadRef = useRef<SignaturePad | null>(null);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [loadingPdf, setLoadingPdf] = useState(false);
  const [printedName, setPrintedName] = useState("");
  const [title, setTitle] = useState("");
  const [consent, setConsent] = useState(false);
  const [hasSig, setHasSig] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Load the signed PDF for preview
  useEffect(() => {
    if (open && sub?.signed_contract_url) {
      setLoadingPdf(true);
      supabase.storage.from('subcontractor-onboarding').createSignedUrl(sub.signed_contract_url, 3600)
        .then(({ data }) => {
          if (data) setPdfUrl(data.signedUrl);
          setLoadingPdf(false);
        });
    }
    if (!open) {
      setPdfUrl(null);
      setPrintedName("");
      setTitle("");
      setConsent(false);
      setHasSig(false);
    }
  }, [open, sub?.signed_contract_url]);

  // Init signature pad — delay to let dialog animation finish rendering
  useEffect(() => {
    if (!open) return;

    const timer = setTimeout(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;

      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 2;
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      const ctx = canvas.getContext("2d");
      if (ctx) ctx.scale(dpr, dpr);

      const pad = new SignaturePad(canvas, {
        backgroundColor: "rgba(255,255,255,0)",
        penColor: "rgb(0,0,0)",
      });
      sigPadRef.current = pad;

      pad.addEventListener("endStroke", () => setHasSig(!pad.isEmpty()));
    }, 350);

    return () => {
      clearTimeout(timer);
      sigPadRef.current?.off();
    };
  }, [open]);

  const clearSig = () => {
    sigPadRef.current?.clear();
    setHasSig(false);
  };

  const canSubmit = hasSig && printedName.trim() && title.trim() && consent;

  const handleSubmit = async () => {
    if (!canSubmit || !sub?.signed_contract_url) return;
    setSubmitting(true);

    try {
      // 1. Download the signed PDF
      const { data: fileData, error: dlError } = await supabase.storage
        .from('subcontractor-onboarding')
        .download(sub.signed_contract_url);
      if (dlError || !fileData) throw new Error("Failed to download signed contract");

      const pdfBytes = await fileData.arrayBuffer();
      const pdfDoc = await PDFDocument.load(pdfBytes);
      const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
      const pages = pdfDoc.getPages();

      // 2. Get signature image
      const sigDataUrl = sigPadRef.current!.toDataURL("image/png");
      const sigBytes = Uint8Array.from(atob(sigDataUrl.split(",")[1]), c => c.charCodeAt(0));
      const sigImage = await pdfDoc.embedPng(sigBytes);

      // 3. Stamp Valoa Solar signature block on page 11-12
      // The Valoa Solar block is on page 12 (index 11) — right side
      const sigPageIndex = Math.min(11, pages.length - 1);
      const sigPage = pages[sigPageIndex];
      const today = new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });

      // Valoa Solar signature block positioning (left column of page 12)
      // Fields: "By: ___", "Printed Name: ___", "Title: ___"
      const sigDims = sigImage.scale(0.25);
      
      // Draw signature image on the "By:" line
      sigPage.drawImage(sigImage, {
        x: 185,
        y: 390,
        width: Math.min(sigDims.width, 160),
        height: Math.min(sigDims.height, 40),
      });

      // Draw printed name on the "Printed Name:" line
      sigPage.drawText(printedName, { x: 255, y: 345, size: 11, font, color: rgb(0, 0, 0) });

      // Draw title on the "Title:" line
      sigPage.drawText(title, { x: 195, y: 298, size: 11, font, color: rgb(0, 0, 0) });

      // 4. Save the fully executed PDF
      const executedPdfBytes = await pdfDoc.save();
      const executedPath = `${sub.id}/executed-contract/${Date.now()}.pdf`;

      const { error: uploadError } = await supabase.storage
        .from('subcontractor-onboarding')
        .upload(executedPath, executedPdfBytes, { contentType: "application/pdf", upsert: true });
      if (uploadError) throw uploadError;

      // 5. Update subcontractor record
      const { error: updateError } = await supabase
        .from('subcontractors')
        .update({
          contract_status: 'Fully Executed',
          fully_executed_contract_url: executedPath,
        } as any)
        .eq('id', sub.id);
      if (updateError) throw updateError;

      // 6. Log to activity feed
      await supabase.from('onboarding_activities' as any).insert({
        subcontractor_id: sub.id,
        event_type: 'contract_countersigned',
        description: `Contract countersigned by Valoa Solar — ${printedName} — ${new Date().toLocaleString()}`,
        triggered_by_user_id: adminUserId || null,
        triggered_by_name: adminName,
      });

      // 7. Fire Zapier webhook
      try {
        const { data: urlData } = await supabase.storage
          .from('subcontractor-onboarding')
          .createSignedUrl(executedPath, 60 * 60 * 24 * 7); // 7 day link

        await fetch("https://hooks.zapier.com/hooks/catch/20977365/un81a3b/", {
          method: "POST",
          mode: "no-cors",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            event: "contract_fully_executed",
            signed_at: new Date().toISOString(),
            signed_date_readable: today,
            signed_time_readable: new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZoneName: "short" }),
            subcontractor: {
              company_name: sub.company_name,
              email: sub.email,
              phone: sub.phone,
            },
            document: {
              contract_url: urlData?.signedUrl || "",
            },
            admin_signer: {
              name: printedName,
              title: title,
            },
          }),
        });
      } catch (webhookErr) {
        console.error("Webhook failed:", webhookErr);
        await supabase.from('onboarding_activities' as any).insert({
          subcontractor_id: sub.id,
          event_type: 'webhook_failed',
          description: `Zapier webhook failed for contract countersign. Error: ${(webhookErr as Error).message}`,
          triggered_by_user_id: adminUserId || null,
          triggered_by_name: adminName,
        });
      }

      toast.success("Contract countersigned — Fully Executed");
      onOpenChange(false);
      onComplete();
    } catch (err: any) {
      toast.error("Error: " + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Countersign — Valoa Solar</DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {/* PDF Preview */}
          <div className="border border-border rounded-lg overflow-hidden bg-muted/30">
            <p className="text-xs text-muted-foreground p-2 border-b border-border">Signed Contract Preview</p>
            {loadingPdf ? (
              <div className="flex items-center justify-center h-64">
                <Loader2 className="w-6 h-6 animate-spin" />
              </div>
            ) : pdfUrl ? (
              <iframe src={pdfUrl} className="w-full h-[400px]" title="Contract Preview" />
            ) : (
              <div className="flex items-center justify-center h-64 text-muted-foreground text-sm">
                No signed contract available
              </div>
            )}
          </div>

          {/* Signature Block */}
          <div className="space-y-4 p-4 border border-border rounded-lg">
            <h3 className="font-semibold text-sm">Valoa Solar Signature Block</h3>

            {/* Signature Pad */}
            <div className="space-y-1">
              <Label>Signature *</Label>
              <div className="border border-border rounded-lg bg-white relative">
                <canvas
                  ref={canvasRef}
                  className="w-full h-32 cursor-crosshair"
                  style={{ touchAction: "none" }}
                />
              </div>
              <Button type="button" variant="ghost" size="sm" onClick={clearSig} className="text-xs">
                Clear
              </Button>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <Label>Printed Name *</Label>
                <Input value={printedName} onChange={(e) => setPrintedName(e.target.value)} placeholder="Full name" />
              </div>
              <div className="space-y-1">
                <Label>Title *</Label>
                <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. CEO" />
              </div>
            </div>

            {/* Consent */}
            <div className="flex items-start gap-2 p-3 rounded-lg bg-muted/30 border border-border">
              <Checkbox
                id="admin-consent"
                checked={consent}
                onCheckedChange={(c) => setConsent(c === true)}
                className="mt-0.5"
              />
              <label htmlFor="admin-consent" className="text-xs leading-relaxed cursor-pointer">
                By checking the box below, you consent to signing this document electronically on behalf of Valoa Solar, LLC. This signature is legally binding.
              </label>
            </div>

            {/* Disclosure */}
            <p className="text-xs text-muted-foreground border-t border-border pt-3">
              By clicking "Sign & Submit" you are countersigning the Valoa Solar Master Subcontractor Agreement on behalf of Valoa Solar, LLC. This action is legally binding and cannot be undone.
            </p>

            <Button
              onClick={handleSubmit}
              disabled={!canSubmit || submitting}
              className="w-full"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
              Sign & Submit
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}