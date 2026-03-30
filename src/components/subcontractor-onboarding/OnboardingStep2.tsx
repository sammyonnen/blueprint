import { useState, useRef, useEffect, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Separator } from "@/components/ui/separator";
import {
  Loader2, FileText, CheckCircle2, Download, AlertTriangle, Pen,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import SignaturePad from "signature_pad";

interface Props {
  companyId: string;
  company: any;
  onComplete: () => void;
}

type Phase = "consent" | "review" | "sign" | "confirmation";

const CONTRACT_TEMPLATE_URL = "/contracts/Valoa_Solar_Master_Subcontractor_Agreement.pdf";

async function getClientIp(): Promise<string> {
  try {
    const res = await fetch("https://api.ipify.org?format=json");
    const data = await res.json();
    return data.ip || "unknown";
  } catch {
    return "unknown";
  }
}

async function sha256(buffer: ArrayBuffer): Promise<string> {
  const hashBuffer = await crypto.subtle.digest("SHA-256", buffer);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function OnboardingStep2({ companyId, company, onComplete }: Props) {
  const [phase, setPhase] = useState<Phase>(() => {
    if ((company as any)?.onboarding_step2_complete && (company as any)?.contract_status === "Signed") {
      return "confirmation";
    }
    return "consent";
  });

  const [consentChecked, setConsentChecked] = useState(false);
  const [hasReviewed, setHasReviewed] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sigPadRef = useRef<SignaturePad | null>(null);
  const [signerName, setSignerName] = useState(company?.contact_name || "");
  const [signerTitle, setSignerTitle] = useState("");
  const [entityType, setEntityType] = useState("");
  const [nameMismatch, setNameMismatch] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [consentIp, setConsentIp] = useState("");
  const [consentTimestamp, setConsentTimestamp] = useState("");

  const [signedPdfPath, setSignedPdfPath] = useState<string | null>(
    (company as any)?.signed_contract_url || null
  );

  // Initialize signature pad
  useEffect(() => {
    if (phase === "sign" && canvasRef.current && !sigPadRef.current) {
      const canvas = canvasRef.current;
      const ratio = Math.max(window.devicePixelRatio || 1, 1);
      canvas.width = canvas.offsetWidth * ratio;
      canvas.height = canvas.offsetHeight * ratio;
      const ctx = canvas.getContext("2d");
      if (ctx) ctx.scale(ratio, ratio);
      sigPadRef.current = new SignaturePad(canvas, {
        backgroundColor: "rgb(255, 255, 255)",
        penColor: "rgb(0, 0, 0)",
      });
    }
  }, [phase]);

  // Resize signature pad
  useEffect(() => {
    if (phase !== "sign") return;
    const handleResize = () => {
      if (canvasRef.current && sigPadRef.current) {
        const canvas = canvasRef.current;
        const data = sigPadRef.current.toData();
        const ratio = Math.max(window.devicePixelRatio || 1, 1);
        canvas.width = canvas.offsetWidth * ratio;
        canvas.height = canvas.offsetHeight * ratio;
        const ctx = canvas.getContext("2d");
        if (ctx) ctx.scale(ratio, ratio);
        sigPadRef.current.clear();
        sigPadRef.current.fromData(data);
      }
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [phase]);

  // Track name mismatch
  useEffect(() => {
    if (company?.contact_name && signerName && signerName.trim().toLowerCase() !== company.contact_name.trim().toLowerCase()) {
      setNameMismatch(true);
    } else {
      setNameMismatch(false);
    }
  }, [signerName, company?.contact_name]);

  const handleConsent = async () => {
    const ip = await getClientIp();
    const ts = new Date().toISOString();
    setConsentIp(ip);
    setConsentTimestamp(ts);

    await supabase.from("onboarding_activities" as any).insert({
      subcontractor_id: companyId,
      event_type: "esign_consent",
      description: `Subcontractor consented to electronic signing — ${company?.contact_name || "Unknown"} — ${ts} — IP: ${ip}`,
    });

    setPhase("review");
  };

  const handlePaperRequest = async () => {
    await supabase.from("onboarding_activities" as any).insert({
      subcontractor_id: companyId,
      event_type: "paper_signing_requested",
      description: `Subcontractor requested paper signing process — ${company?.contact_name || "Unknown"} — ${new Date().toISOString()}`,
    });

    const { data: admins } = await supabase
      .from("user_roles")
      .select("user_id")
      .eq("role", "admin" as any);
    for (const a of (admins as any[]) || []) {
      await supabase.from("onboarding_notifications" as any).insert({
        recipient_user_id: a.user_id,
        subcontractor_id: companyId,
        title: "Paper Signing Requested",
        message: `${company?.company_name || "A subcontractor"} has requested a paper copy of the contract.`,
        notification_type: "contract",
      });
    }

    toast.success("Request sent — your administrator has been notified.");
  };

  const handleSignAndSubmit = async () => {
    if (!sigPadRef.current || sigPadRef.current.isEmpty()) {
      toast.error("Please draw your signature");
      return;
    }
    if (!signerName.trim() || !signerTitle.trim() || !entityType.trim()) {
      toast.error("Please fill in all required fields");
      return;
    }

    setSubmitting(true);
    try {
      const signingIp = await getClientIp();
      const signingTimestamp = new Date().toISOString();

      const sigDataUrl = sigPadRef.current.toDataURL("image/png");
      const sigBytes = Uint8Array.from(atob(sigDataUrl.split(",")[1]), (c) => c.charCodeAt(0));

      // Download template PDF from public folder
      const pdfResponse = await fetch(CONTRACT_TEMPLATE_URL);
      const originalPdfBytes = await pdfResponse.arrayBuffer();

      const docHash = await sha256(originalPdfBytes);

      const pdfDoc = await PDFDocument.load(originalPdfBytes);
      const pages = pdfDoc.getPages();
      const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
      const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

      // Page 1 — fill in company name and address on the blanks
      if (pages.length >= 1) {
        const p1 = pages[0];
        // Blank after "between": x starts ~415, baseline y ~640 (top=143.3 → y=792-143.3-8≈641)
        p1.drawText(company?.company_name || "", {
          x: 415, y: 641, size: 10, font: fontBold, color: rgb(0, 0, 0),
        });
        // Blank after "located at": x starts ~337, baseline y ~629 (top=154.8 → y=792-154.8-8≈629)
        if (company?.address) {
          p1.drawText(company.address, {
            x: 338, y: 629, size: 9, font, color: rgb(0, 0, 0),
          });
        }
      }

      // Signature block — page 11 (index 10)
      const sigPageIndex = Math.min(10, pages.length - 1);
      const sigPage = pages[sigPageIndex];

      // Date blank after "effective as of": x starts ~427, y ~378
      const today = new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
      sigPage.drawText(today, { x: 427, y: 378, size: 10, font, color: rgb(0, 0, 0) });

      // Signature image — placed above the "By:" line (y~285), so image bottom at ~290
      const sigImage = await pdfDoc.embedPng(sigBytes);
      const sigDims = sigImage.scale(0.35);
      const sigImgWidth = Math.min(sigDims.width, 170);
      const sigImgHeight = Math.min(sigDims.height, 50);
      sigPage.drawImage(sigImage, {
        x: 90, y: 290,
        width: sigImgWidth,
        height: sigImgHeight,
      });

      // "By:" blank at x~89, baseline y ~285
      sigPage.drawText(signerName, { x: 90, y: 285, size: 10, font, color: rgb(0, 0, 0) });
      // "Printed Name:" blank at x~133, baseline y ~252
      sigPage.drawText(signerName, { x: 133, y: 252, size: 10, font, color: rgb(0, 0, 0) });
      // "Title:" blank at x~96, baseline y ~219
      sigPage.drawText(signerTitle, { x: 97, y: 219, size: 10, font, color: rgb(0, 0, 0) });
      // "Type of Entity:" blank at x~136, baseline y ~186
      sigPage.drawText(entityType, { x: 136, y: 186, size: 10, font, color: rgb(0, 0, 0) });
      // "Tax ID:" blank at x~106, baseline y ~153
      if (company?.ein_tax_id) {
        sigPage.drawText(company.ein_tax_id, { x: 106, y: 153, size: 10, font, color: rgb(0, 0, 0) });
      }
      // "License No (if applicable):" blank at x~182, baseline y ~120
      if (company?.license_number) {
        sigPage.drawText(company.license_number, { x: 182, y: 120, size: 10, font, color: rgb(0, 0, 0) });
      }

      // Compliance footer
      const footerText = `Electronically signed via Valoa Solar Subcontractor Portal | ${signingTimestamp} | IP: ${signingIp} | Document Hash: ${docHash}`;
      sigPage.drawText(footerText, { x: 36, y: 30, size: 6, font, color: rgb(0.4, 0.4, 0.4) });

      const signedPdfBytes = await pdfDoc.save();

      const signedPath = `${companyId}/signed-contract/signed_${Date.now()}.pdf`;
      const { error: uploadErr } = await supabase.storage
        .from("subcontractor-onboarding")
        .upload(signedPath, signedPdfBytes, { contentType: "application/pdf", upsert: true });
      if (uploadErr) throw uploadErr;

      const prePopulatedFields = {
        company_name: company?.company_name,
        address: company?.address,
        ein_tax_id: company?.ein_tax_id,
        license_number: company?.license_number,
        contact_name: company?.contact_name,
      };

      await supabase.from("signature_certificates" as any).insert({
        subcontractor_id: companyId,
        company_name: company?.company_name,
        contact_name: company?.contact_name,
        signer_name: signerName,
        signer_title: signerTitle,
        signer_entity_type: entityType,
        signer_email: company?.email,
        consent_timestamp: consentTimestamp,
        consent_ip: consentIp,
        signing_timestamp: signingTimestamp,
        signing_ip: signingIp,
        document_hash: docHash,
        document_version: "Valoa_Solar_Master_Subcontractor_Agreement.pdf",
        signed_pdf_path: signedPath,
        original_pdf_path: CONTRACT_TEMPLATE_URL,
        pre_populated_fields: prePopulatedFields,
      });

      await supabase
        .from("subcontractors")
        .update({
          signed_contract_url: signedPath,
          contract_status: "Signed",
          onboarding_step2_complete: true,
        } as any)
        .eq("id", companyId);

      await supabase.from("onboarding_activities" as any).insert({
        subcontractor_id: companyId,
        event_type: "contract_signed",
        description: `Master Subcontractor Agreement signed electronically — ${signerName} — ${signingTimestamp} — IP: ${signingIp} — Document hash: ${docHash}`,
      });

      setSignedPdfPath(signedPath);
      setPhase("confirmation");
      toast.success("Contract signed successfully!");
    } catch (err: any) {
      toast.error("Signing failed: " + err.message);
      console.error("Signing error:", err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadSigned = async () => {
    if (!signedPdfPath) return;
    const { data, error } = await supabase.storage
      .from("subcontractor-onboarding")
      .createSignedUrl(signedPdfPath, 3600);
    if (error) {
      toast.error("Failed to get download link");
      return;
    }
    window.open(data.signedUrl, "_blank");
  };

  const canSubmit =
    signerName.trim() !== "" &&
    signerTitle.trim() !== "" &&
    entityType.trim() !== "" &&
    !submitting;

  // CONSENT PHASE
  if (phase === "consent") {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Step 2 — Contract</CardTitle>
          <CardDescription>
            Valoa Solar Master Subcontractor Agreement
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="p-5 rounded-lg border border-border bg-muted/30 space-y-4">
            <p className="text-sm leading-relaxed text-foreground">
              By checking the box below, you consent to signing this document
              electronically. You understand that your electronic signature is
              legally binding and carries the same weight as a handwritten
              signature. If you prefer to sign a paper copy, please contact
              your administrator.
            </p>

            <div className="flex items-start gap-3">
              <Checkbox
                id="consent"
                checked={consentChecked}
                onCheckedChange={(v) => setConsentChecked(!!v)}
              />
              <Label htmlFor="consent" className="text-sm cursor-pointer leading-snug">
                I agree to use electronic signatures for this document
              </Label>
            </div>
          </div>

          <Button
            onClick={handleConsent}
            disabled={!consentChecked}
            className="w-full"
          >
            Continue to Review Contract
          </Button>

          <button
            onClick={handlePaperRequest}
            className="text-xs text-muted-foreground underline hover:text-foreground mx-auto block"
          >
            Prefer a paper copy? Contact your administrator.
          </button>
        </CardContent>
      </Card>
    );
  }

  // REVIEW PHASE
  if (phase === "review") {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Step 2 — Review Contract</CardTitle>
          <CardDescription>
            Please review the entire contract before signing.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="border border-border rounded-lg overflow-hidden">
            <object
              data={CONTRACT_TEMPLATE_URL}
              type="application/pdf"
              className="w-full h-[500px] sm:h-[600px]"
            >
              <div className="flex flex-col items-center justify-center h-[400px] gap-4 bg-muted/30">
                <FileText className="w-10 h-10 text-muted-foreground" />
                <p className="text-sm text-muted-foreground text-center px-4">
                  Your browser cannot display the PDF inline.
                </p>
                <Button variant="outline" size="sm" asChild>
                  <a href={CONTRACT_TEMPLATE_URL} target="_blank" rel="noopener noreferrer">
                    <Download className="w-4 h-4 mr-2" /> Open Contract PDF
                  </a>
                </Button>
              </div>
            </object>
          </div>

          <div className="flex items-start gap-3 p-4 rounded-lg border border-border bg-muted/30">
            <Checkbox
              id="reviewed"
              checked={hasReviewed}
              onCheckedChange={(v) => setHasReviewed(!!v)}
            />
            <Label htmlFor="reviewed" className="text-sm cursor-pointer leading-snug">
              I confirm I have reviewed the entire Valoa Solar Master
              Subcontractor Agreement, including the signature block on the
              final pages.
            </Label>
          </div>

          <div className="flex gap-3">
            <Button variant="outline" onClick={() => setPhase("consent")} className="flex-1">
              Back
            </Button>
            <Button onClick={() => setPhase("sign")} disabled={!hasReviewed} className="flex-1">
              <Pen className="w-4 h-4 mr-2" />
              Proceed to Sign
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  // SIGN PHASE
  if (phase === "sign") {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Step 2 — Sign Agreement</CardTitle>
          <CardDescription>
            Draw your signature and confirm your details below.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="space-y-2">
            <Label>Signature *</Label>
            <div className="border-2 border-dashed border-border rounded-lg bg-white overflow-hidden">
              <canvas ref={canvasRef} className="w-full touch-none" style={{ height: 160 }} />
            </div>
            <Button variant="outline" size="sm" onClick={() => sigPadRef.current?.clear()}>
              Clear Signature
            </Button>
          </div>

          <Separator />

          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Full Name *</Label>
              <Input value={signerName} onChange={(e) => setSignerName(e.target.value)} placeholder="Your full legal name" />
              {nameMismatch && (
                <p className="text-xs text-amber-500 flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3" />
                  The name entered doesn't match the name on your account.
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label>Title *</Label>
              <Input value={signerTitle} onChange={(e) => setSignerTitle(e.target.value)} placeholder='e.g. "Owner", "Operations Manager"' />
            </div>
            <div className="space-y-1.5">
              <Label>Type of Entity *</Label>
              <Input value={entityType} onChange={(e) => setEntityType(e.target.value)} placeholder='e.g. "LLC", "Sole Proprietor", "Corporation"' />
            </div>
          </div>

          <Separator />

          <div className="space-y-2 p-4 rounded-lg bg-muted/30 border border-border">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Verify Your Information</p>
            <div className="grid grid-cols-2 gap-2 text-sm">
              <span className="text-muted-foreground">Tax ID / EIN:</span>
              <span className="font-medium">{company?.ein_tax_id || "—"}</span>
              <span className="text-muted-foreground">License No:</span>
              <span className="font-medium">{company?.license_number || "N/A"}</span>
            </div>
          </div>

          <div className="p-4 rounded-lg border border-destructive/30 bg-destructive/5">
            <p className="text-xs text-destructive leading-relaxed">
              By clicking "Sign & Submit" you are signing the Valoa Solar Master
              Subcontractor Agreement electronically. This action is legally
              binding and cannot be undone.
            </p>
          </div>

          <div className="flex gap-3">
            <Button variant="outline" onClick={() => setPhase("review")} className="flex-1">Back</Button>
            <Button onClick={handleSignAndSubmit} disabled={!canSubmit} className="flex-1">
              {submitting && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
              Sign & Submit
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  // CONFIRMATION PHASE
  return (
    <Card>
      <CardHeader className="text-center">
        <div className="mx-auto w-12 h-12 rounded-full bg-green-500/10 flex items-center justify-center mb-2">
          <CheckCircle2 className="w-6 h-6 text-green-500" />
        </div>
        <CardTitle>Agreement Signed Successfully</CardTitle>
        <CardDescription>Your Master Subcontractor Agreement has been signed.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="p-4 rounded-lg border border-border bg-muted/30 space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Signer Name</span>
            <span className="font-medium">{signerName || company?.contact_name || "—"}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Title</span>
            <span className="font-medium">{signerTitle || "—"}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Entity Type</span>
            <span className="font-medium">{entityType || "—"}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Date Signed</span>
            <span className="font-medium">
              {consentTimestamp ? new Date(consentTimestamp).toLocaleDateString() : new Date().toLocaleDateString()}
            </span>
          </div>
        </div>

        {signedPdfPath && (
          <Button variant="outline" onClick={handleDownloadSigned} className="w-full gap-2">
            <Download className="w-4 h-4" />
            Download Signed Agreement
          </Button>
        )}

        <Button onClick={onComplete} className="w-full">Continue to Step 3</Button>
      </CardContent>
    </Card>
  );
}
