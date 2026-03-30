import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Upload, CheckCircle2, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { validateFile } from "@/lib/onboardingValidation";

interface Props {
  label: string;
  companyId: string;
  folder: string;
  currentUrl: string;
  onUploaded: (url: string) => void;
}

export function OnboardingFileUpload({ label, companyId, folder, currentUrl, onUploaded }: Props) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validationError = validateFile(file);
    if (validationError) {
      setError(validationError);
      toast.error(validationError);
      if (inputRef.current) inputRef.current.value = '';
      return;
    }

    setError(null);
    setUploading(true);
    try {
      const ext = file.name.split('.').pop();
      const path = `${companyId}/${folder}/${Date.now()}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from('subcontractor-onboarding')
        .upload(path, file, { upsert: true });

      if (uploadError) throw uploadError;

      onUploaded(path);
      toast.success(`${label.replace(' *', '')} uploaded`);
    } catch (err: any) {
      toast.error("Upload failed: " + err.message);
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-4 p-3 rounded-lg border border-border bg-muted/30">
        <div className="flex items-center gap-2 min-w-0">
          {currentUrl ? (
            <CheckCircle2 className="w-4 h-4 text-green-500 shrink-0" />
          ) : (
            <Upload className="w-4 h-4 text-muted-foreground shrink-0" />
          )}
          <Label className="text-sm truncate">{label}</Label>
        </div>
        <div>
          <input
            ref={inputRef}
            type="file"
            className="hidden"
            accept=".pdf,.jpg,.jpeg,.png"
            onChange={handleUpload}
          />
          <Button
            size="sm"
            variant={currentUrl ? "outline" : "default"}
            onClick={() => inputRef.current?.click()}
            disabled={uploading}
          >
            {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : currentUrl ? "Replace" : "Upload"}
          </Button>
        </div>
      </div>
      {error && <p className="text-xs text-destructive pl-1">{error}</p>}
    </div>
  );
}
