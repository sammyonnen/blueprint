import { useState, useRef } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Upload, FileText, Loader2, AlertTriangle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Alert, AlertDescription } from "@/components/ui/alert";

export function ClickUpImportCard() {
  const { toast } = useToast();
  const [csvContent, setCsvContent] = useState("");
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<{
    success: boolean;
    message: string;
    createdCount: number;
    mergedCount: number;
    errorCount: number;
    inactivatedCount: number;
    errors: string[];
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        setCsvContent(event.target?.result as string);
      };
      reader.readAsText(file);
    }
  };

  const handleImport = async () => {
    if (!csvContent.trim()) {
      toast({
        title: "No data",
        description: "Please paste CSV content or upload a file",
        variant: "destructive",
      });
      return;
    }

    setImporting(true);
    setResult(null);

    try {
      const { data, error } = await supabase.functions.invoke("import-clickup", {
        body: { csvContent },
      });

      if (error) throw error;

      setResult(data);

      if (data.success) {
        toast({
          title: "ClickUp Import Complete",
          description: data.message,
        });
      }
    } catch (err) {
      console.error("ClickUp import error:", err);
      toast({
        title: "Import Failed",
        description: err instanceof Error ? err.message : "An error occurred",
        variant: "destructive",
      });
    } finally {
      setImporting(false);
    }
  };

  return (
    <Card className="border-primary/20">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Upload className="w-5 h-5 text-primary" />
          ClickUp Import
        </CardTitle>
        <CardDescription>
          Import projects from ClickUp CSV export. Updates department statuses only — existing project data (address, equipment, finance type) is preserved.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Alert variant="default" className="border-amber-500/30 bg-amber-500/5">
          <AlertTriangle className="h-4 w-4 text-amber-500" />
          <AlertDescription className="text-sm">
            This import will: merge by customer name (+ address for multi-project customers), update department statuses 
            (Permit Milestone, Utility Status, Funding Status, CX Status), and set non-ClickUp "Active" projects to "Inactive". 
            Existing data (address, equipment, finance type) is never overwritten. Terminal statuses (Cancelled, Voided) are preserved.
          </AlertDescription>
        </Alert>

        <div className="space-y-2">
          <Label>CSV File</Label>
          <input
            type="file"
            accept=".csv"
            ref={fileInputRef}
            onChange={handleFileUpload}
            className="hidden"
          />
          <Button
            variant="outline"
            onClick={() => fileInputRef.current?.click()}
            className="w-full"
          >
            <FileText className="w-4 h-4 mr-2" />
            Choose ClickUp CSV File
          </Button>
        </div>

        <div className="space-y-2">
          <Label>Or paste CSV content</Label>
          <Textarea
            value={csvContent}
            onChange={(e) => setCsvContent(e.target.value)}
            placeholder="customer_firstName,customer_lastName,customer_address,..."
            className="min-h-[150px] font-mono text-xs"
          />
        </div>

        <Button
          onClick={handleImport}
          disabled={importing || !csvContent.trim()}
          className="w-full"
        >
          {importing ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Importing from ClickUp...
            </>
          ) : (
            <>
              <Upload className="w-4 h-4 mr-2" />
              Import ClickUp Data
            </>
          )}
        </Button>

        {result && (
          <div
            className={`p-4 rounded-lg ${
              result.success
                ? "bg-green-900/20 border border-green-600/30"
                : "bg-red-900/20 border border-red-600/30"
            }`}
          >
            <p className="font-medium">
              {result.success ? "Import completed" : "Import failed"}
            </p>
            <div className="text-sm text-muted-foreground space-y-1 mt-1">
              <p>✅ {result.createdCount} new projects created</p>
              <p>🔄 {result.mergedCount} projects merged with existing records</p>
              <p>⏸ {result.inactivatedCount} non-ClickUp projects set to Inactive</p>
              {result.errorCount > 0 && (
                <p>❌ {result.errorCount} errors</p>
              )}
            </div>
            {result.errors.length > 0 && (
              <div className="mt-2 text-xs text-red-400">
                <p className="font-medium">Errors:</p>
                <ul className="list-disc list-inside">
                  {result.errors.map((err, idx) => (
                    <li key={idx}>{err}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
