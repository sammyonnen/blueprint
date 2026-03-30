import { useState, useRef, useEffect, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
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
  // Phase management
  const [phase, setPhase] = useState<Phase>(() => {
    if ((company as any)?.onboarding_step2_complete && (company as any)?.contract_status === "Signed") {
      return "confirmation";
    }
    return "consent";
  });

  // Consent state
  const [consentChecked, setConsentChecked] = useState(false);

  // Review state
  const [contractUrl, setContractUrl] = useState<string | null>(null);
  const [loadingContract, setLoadingContract] = useState(false);
  const [hasReviewed, setHasReviewed] = useState(false);

  // Sign state
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sigPadRef = useRef<SignaturePad | null>(null);
  const [signerName, setSignerName] = useState(company?.contact_name || "");
  const [signerTitle, setSignerTitle] = useState("");
  const [entityType, setEntityType] = useState("");
  const [nameMismatch, setNameMismatch] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Consent/IP tracking
  const [consentIp, setConsentIp] = useState("");
  const [consentTimestamp, setConsentTimestamp] = useState("");

  // Confirmation state
  const [signedPdfPath, setSignedPdfPath] = useState<string | null>(
    (company as any)?.signed_contract_url || null
  );

  // Revision request state
  const [revisionMode, setRevisionMode] = useState(false);
  const [revisionNotes, setRevisionNotes] = useState("");

  // Always use the bundled master agreement template
  const contractTemplateUrl = "/contracts/Valoa_Solar_Master_Subcontractor_Agreement.pdf";

  // Initialize signature pad when entering sign phase
  useEffect(() => {
    if (phase === "sign" && canvasRef.current && !sigPadRef.current) {
      const canvas = canvasRef.current;
      // Set canvas size for crisp drawing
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

  // Resize signature pad on window resize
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

  // Load contract URL for viewer
  const loadContractUrl = useCallback(async () => {
    if (!contractFilePath) return;
    setLoadingContract(true);
    try {
      const { data, error } = await supabase.storage
        .from("subcontractor-onboarding")
        .createSignedUrl(contractFilePath, 3600);
      if (error) throw error;
      setContractUrl(data.signedUrl);
    } catch (err: any) {
      toast.error("Failed to load contract: " + err.message);
    } finally {
      setLoadingContract(false);
    }
  }, [contractFilePath]);

  useEffect(() => {
    if (phase === "review" && !contractUrl) loadContractUrl();
  }, [phase, contractUrl, loadContractUrl]);

  // Track name mismatch
  useEffect(() => {
    if (company?.contact_name && signerName && signerName.trim().toLowerCase() !== company.contact_name.trim().toLowerCase()) {
      setNameMismatch(true);
    } else {
      setNameMismatch(false);
    }
  }, [signerName, company?.contact_name]);

  // -- Handlers --

  const handleConsent = async () => {
    const ip = await getClientIp();
    const ts = new Date().toISOString();
    setConsentIp(ip);
    setConsentTimestamp(ts);

    // Log consent to activity feed
    await supabase.from("onboarding_activities" as any).insert({
      subcontractor_id: companyId,
      event_type: "esign_consent",
      description: `Subcontractor consented to electronic signing — ${company?.contact_name || "Unknown"} — ${ts} — IP: ${ip}`,
    });

    setPhase("review");
  };

  const handleRequestRevision = async () => {
    if (!revisionNotes.trim()) {
      toast.error("Please describe the revision needed");
      return;
    }
    setSubmitting(true);
    try {
      await supabase
        .from("subcontractors")
        .update({
          contract_status: "Revision Requested",
          contract_notes: revisionNotes,
          onboarding_step2_complete: true,
        } as any)
        .eq("id", companyId);
      toast.success("Revision requested — Step 2 complete!");
      onComplete();
    } catch (err: any) {
      toast.error("Error: " + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handlePaperRequest = async () => {
    await supabase.from("onboarding_activities" as any).insert({
      subcontractor_id: companyId,
      event_type: "paper_signing_requested",
      description: `Subcontractor requested paper signing process — ${company?.contact_name || "Unknown"} — ${new Date().toISOString()}`,
    });

    // Notify admins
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

      // 1. Get signature as PNG
      const sigDataUrl = sigPadRef.current.toDataURL("image/png");
      const sigBytes = Uint8Array.from(atob(sigDataUrl.split(",")[1]), (c) => c.charCodeAt(0));

      // 2. Download original PDF
      const { data: urlData, error: urlErr } = await supabase.storage
        .from("subcontractor-onboarding")
        .createSignedUrl(contractFilePath, 300);
      if (urlErr) throw urlErr;

      const pdfResponse = await fetch(urlData.signedUrl);
      const originalPdfBytes = await pdfResponse.arrayBuffer();

      // 3. SHA-256 hash of original
      const docHash = await sha256(originalPdfBytes);

      // 4. Stamp the PDF with pdf-lib
      const pdfDoc = await PDFDocument.load(originalPdfBytes);
      const pages = pdfDoc.getPages();
      const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
      const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

      // Page 1 — pre-populate header
      if (pages.length >= 1) {
        const p1 = pages[0];
        const { height: p1h } = p1.getSize();
        // Company name near top
        p1.drawText(company?.company_name || "", {
          x: 72,
          y: p1h - 180,
          size: 11,
          font: fontBold,
          color: rgb(0, 0, 0),
        });
        // Address
        if (company?.address) {
          p1.drawText(company.address, {
            x: 72,
            y: p1h - 200,
            size: 10,
            font,
            color: rgb(0, 0, 0),
          });
        }
      }

      // Signature block page (try page 11, fallback to last pages)
      const sigPageIndex = Math.min(10, pages.length - 1); // Page 11 = index 10
      const sigPage = pages[sigPageIndex];
      const { width: pw } = sigPage.getSize();

      // Embed signature image
      const sigImage = await pdfDoc.embedPng(sigBytes);
      const sigDims = sigImage.scale(0.4);
      const sigX = 72;
      const sigY = 340;

      sigPage.drawImage(sigImage, {
        x: sigX,
        y: sigY,
        width: Math.min(sigDims.width, 200),
        height: Math.min(sigDims.height, 60),
      });

      // Effective date
      const today = new Date().toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
      });
      sigPage.drawText(today, { x: 300, y: 500, size: 10, font, color: rgb(0, 0, 0) });

      // Printed name
      sigPage.drawText(signerName, { x: 130, y: sigY - 20, size: 10, font, color: rgb(0, 0, 0) });

      // Title
      sigPage.drawText(signerTitle, { x: 130, y: sigY - 40, size: 10, font, color: rgb(0, 0, 0) });

      // Entity type
      sigPage.drawText(entityType, { x: 180, y: sigY - 60, size: 10, font, color: rgb(0, 0, 0) });

      // Tax ID
      if (company?.ein_tax_id) {
        sigPage.drawText(company.ein_tax_id, { x: 130, y: sigY - 80, size: 10, font, color: rgb(0, 0, 0) });
      }

      // License number
      if (company?.license_number) {
        sigPage.drawText(company.license_number, { x: 200, y: sigY - 100, size: 10, font, color: rgb(0, 0, 0) });
      }

      // Compliance footer
      const footerText = `Electronically signed via Valoa Solar Subcontractor Portal | ${signingTimestamp} | IP: ${signingIp} | Document Hash: ${docHash}`;
      sigPage.drawText(footerText, {
        x: 36,
        y: 40,
        size: 6,
        font,
        color: rgb(0.4, 0.4, 0.4),
      });

      // 5. Flatten - save as new PDF (pdf-lib doesn't have flatten but saving removes editability of stamped content)
      const signedPdfBytes = await pdfDoc.save();

      // 6. Upload signed PDF
      const signedPath = `${companyId}/signed-contract/signed_${Date.now()}.pdf`;
      const { error: uploadErr } = await supabase.storage
        .from("subcontractor-onboarding")
        .upload(signedPath, signedPdfBytes, {
          contentType: "application/pdf",
          upsert: true,
        });
      if (uploadErr) throw uploadErr;

      // 7. Save signature certificate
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
        document_version: contractFilePath,
        signed_pdf_path: signedPath,
        original_pdf_path: contractFilePath,
        pre_populated_fields: prePopulatedFields,
      });

      // 8. Update subcontractor record
      await supabase
        .from("subcontractors")
        .update({
          signed_contract_url: signedPath,
          contract_status: "Signed",
          onboarding_step2_complete: true,
        } as any)
        .eq("id", companyId);

      // 9. Activity log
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

  const isSigValid = sigPadRef.current ? !sigPadRef.current.isEmpty() : false;
  const canSubmit =
    signerName.trim() !== "" &&
    signerTitle.trim() !== "" &&
    entityType.trim() !== "" &&
    !submitting;

  // -- Renders --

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
          {!contractFilePath && (
            <div className="p-4 rounded-lg border border-dashed border-border text-center">
              <FileText className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">
                Contract has not been uploaded by admin yet.
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                You can request a revision below or wait for the admin to upload.
              </p>
            </div>
          )}

          {contractFilePath && (
            <>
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
                Continue to Sign
              </Button>

              <button
                onClick={handlePaperRequest}
                className="text-xs text-muted-foreground underline hover:text-foreground mx-auto block"
              >
                Prefer a paper copy? Contact your administrator.
              </button>
            </>
          )}

          {/* Revision request fallback */}
          {!revisionMode ? (
            <Button
              variant="outline"
              size="sm"
              className="w-full"
              onClick={() => setRevisionMode(true)}
            >
              Request Revision
            </Button>
          ) : (
            <div className="space-y-3 p-4 border border-border rounded-lg">
              <Label>Describe the revision needed</Label>
              <textarea
                className="w-full min-h-[80px] p-2 rounded-md border border-input bg-background text-sm"
                value={revisionNotes}
                onChange={(e) => setRevisionNotes(e.target.value)}
                placeholder="Please describe what needs to be changed..."
              />
              <div className="flex gap-2">
                <Button
                  onClick={handleRequestRevision}
                  disabled={!revisionNotes.trim() || submitting}
                  size="sm"
                  className="flex-1"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
                  Submit Revision Request
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setRevisionMode(false);
                    setRevisionNotes("");
                  }}
                >
                  Cancel
                </Button>
              </div>
            </div>
          )}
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
          {loadingContract ? (
            <div className="flex justify-center py-12">
              <Loader2 className="w-6 h-6 animate-spin text-primary" />
            </div>
          ) : contractUrl ? (
            <div className="border border-border rounded-lg overflow-hidden">
              <iframe
                src={contractUrl}
                className="w-full h-[500px] sm:h-[600px]"
                title="Contract Document"
              />
            </div>
          ) : (
            <p className="text-sm text-muted-foreground text-center py-8">
              Unable to load contract preview.
            </p>
          )}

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
            <Button
              variant="outline"
              onClick={() => setPhase("consent")}
              className="flex-1"
            >
              Back
            </Button>
            <Button
              onClick={() => setPhase("sign")}
              disabled={!hasReviewed}
              className="flex-1"
            >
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
          {/* Signature canvas */}
          <div className="space-y-2">
            <Label>Signature *</Label>
            <div className="border-2 border-dashed border-border rounded-lg bg-white overflow-hidden">
              <canvas
                ref={canvasRef}
                className="w-full touch-none"
                style={{ height: 160 }}
              />
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => sigPadRef.current?.clear()}
            >
              Clear Signature
            </Button>
          </div>

          <Separator />

          {/* Signer fields */}
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Full Name *</Label>
              <Input
                value={signerName}
                onChange={(e) => setSignerName(e.target.value)}
                placeholder="Your full legal name"
              />
              {nameMismatch && (
                <p className="text-xs text-amber-500 flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3" />
                  The name entered doesn't match the name on your account. Please
                  confirm this is correct.
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label>Title *</Label>
              <Input
                value={signerTitle}
                onChange={(e) => setSignerTitle(e.target.value)}
                placeholder='e.g. "Owner", "Operations Manager"'
              />
            </div>

            <div className="space-y-1.5">
              <Label>Type of Entity *</Label>
              <Input
                value={entityType}
                onChange={(e) => setEntityType(e.target.value)}
                placeholder='e.g. "LLC", "Sole Proprietor", "Corporation"'
              />
            </div>
          </div>

          <Separator />

          {/* Read-only verification fields */}
          <div className="space-y-2 p-4 rounded-lg bg-muted/30 border border-border">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
              Verify Your Information
            </p>
            <div className="grid grid-cols-2 gap-2 text-sm">
              <span className="text-muted-foreground">Tax ID / EIN:</span>
              <span className="font-medium">{company?.ein_tax_id || "—"}</span>
              <span className="text-muted-foreground">License No:</span>
              <span className="font-medium">
                {company?.license_number || "N/A"}
              </span>
            </div>
          </div>

          {/* Final disclosure */}
          <div className="p-4 rounded-lg border border-amber-500/30 bg-amber-500/5">
            <p className="text-xs text-amber-600 dark:text-amber-400 leading-relaxed">
              By clicking "Sign & Submit" you are signing the Valoa Solar Master
              Subcontractor Agreement electronically. This action is legally
              binding and cannot be undone.
            </p>
          </div>

          <div className="flex gap-3">
            <Button
              variant="outline"
              onClick={() => setPhase("review")}
              className="flex-1"
            >
              Back
            </Button>
            <Button
              onClick={handleSignAndSubmit}
              disabled={!canSubmit}
              className="flex-1"
            >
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
        <CardDescription>
          Your Master Subcontractor Agreement has been signed successfully.
        </CardDescription>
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
              {consentTimestamp
                ? new Date(consentTimestamp).toLocaleDateString()
                : new Date().toLocaleDateString()}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Document</span>
            <span className="font-medium text-right max-w-[60%] truncate">
              Valoa Solar Master Subcontractor Agreement
            </span>
          </div>
        </div>

        {signedPdfPath && (
          <Button
            variant="outline"
            onClick={handleDownloadSigned}
            className="w-full gap-2"
          >
            <Download className="w-4 h-4" />
            Download Signed Agreement
          </Button>
        )}

        <Button onClick={onComplete} className="w-full">
          Continue to Step 3
        </Button>
      </CardContent>
    </Card>
  );
}
