import { useState, useRef } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Building2, FileText, Loader2, Upload } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

export function AHJImportCard() {
  const { toast } = useToast();
  const [csvContent, setCsvContent] = useState("");
  const [clearExisting, setClearExisting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<{
    success: boolean;
    successCount: number;
    errorCount: number;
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

  const parseCSVLine = (line: string): string[] => {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;
    
    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (char === '"') {
        inQuotes = !inQuotes;
      } else if (char === ',' && !inQuotes) {
        result.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }
    result.push(current.trim());
    return result;
  };

  const handleImport = async () => {
    if (!csvContent.trim()) {
      toast({
        title: "No data",
        description: "Please paste CSV content or upload a file",
        variant: "destructive"
      });
      return;
    }

    setImporting(true);
    setResult(null);

    try {
      const lines = csvContent.split('\n').filter(l => l.trim());
      const headers = parseCSVLine(lines[0]).map(h => h.toLowerCase().replace(/\s+/g, '_'));
      
      if (clearExisting) {
        await supabase.from('ahj_records').delete().neq('id', '00000000-0000-0000-0000-000000000000');
      }

      let successCount = 0;
      let errorCount = 0;
      const errors: string[] = [];

      for (let i = 1; i < lines.length; i++) {
        const values = parseCSVLine(lines[i]);
        const row: Record<string, string> = {};
        headers.forEach((h, idx) => {
          row[h] = values[idx] || '';
        });

        try {
          const { error } = await supabase.from('ahj_records').insert({
            city: row.city || row.name || 'Unknown',
            county: row.county || 'Unknown',
            state: row.state || 'IL',
            contact_name: row.contact_name || row.contact || null,
            contact_phone: row.contact_phone || row.phone || null,
            contact_email: row.contact_email || row.email || null,
            inspection_requirements: row.inspection_requirements || row.inspections || null,
            licensing_rules: row.licensing_rules || row.licensing || null,
            average_permit_days: row.average_permit_days ? parseInt(row.average_permit_days) : null,
            notes: row.notes || null,
            compliance_status: row.compliance_status || 'pending'
          });

          if (error) throw error;
          successCount++;
        } catch (err: any) {
          errorCount++;
          errors.push(`Row ${i}: ${err.message}`);
        }
      }

      setResult({ success: true, successCount, errorCount, errors: errors.slice(0, 10) });
      toast({
        title: "Import Complete",
        description: `${successCount} AHJ records imported${errorCount > 0 ? `, ${errorCount} errors` : ''}`
      });
    } catch (err) {
      console.error('Import error:', err);
      toast({
        title: "Import Failed",
        description: err instanceof Error ? err.message : "An error occurred",
        variant: "destructive"
      });
    } finally {
      setImporting(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Building2 className="w-5 h-5" />
          AHJ Data Import
        </CardTitle>
        <CardDescription>
          Import AHJ records from CSV file. Expected columns: city, county, state, contact_name, contact_phone, contact_email, inspection_requirements, licensing_rules, average_permit_days, notes
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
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
            Choose CSV File
          </Button>
        </div>

        <div className="space-y-2">
          <Label>Or paste CSV content</Label>
          <Textarea
            value={csvContent}
            onChange={(e) => setCsvContent(e.target.value)}
            placeholder="city,county,state,contact_name,..."
            className="min-h-[150px] font-mono text-xs"
          />
        </div>

        <div className="flex items-center space-x-2">
          <Checkbox
            id="clearExistingAHJ"
            checked={clearExisting}
            onCheckedChange={(checked) => setClearExisting(checked === true)}
          />
          <Label htmlFor="clearExistingAHJ" className="text-sm text-muted-foreground">
            Clear existing AHJ data before import
          </Label>
        </div>

        <Button 
          onClick={handleImport} 
          disabled={importing || !csvContent.trim()}
          className="w-full"
        >
          {importing ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Importing...
            </>
          ) : (
            <>
              <Upload className="w-4 h-4 mr-2" />
              Import AHJ Data
            </>
          )}
        </Button>

        {result && (
          <div className={`p-4 rounded-lg ${result.success ? 'bg-green-900/20 border border-green-600/30' : 'bg-red-900/20 border border-red-600/30'}`}>
            <p className="font-medium">
              {result.success ? 'Import completed' : 'Import failed'}
            </p>
            <p className="text-sm text-muted-foreground">
              {result.successCount} records imported, {result.errorCount} errors
            </p>
            {result.errors.length > 0 && (
              <div className="mt-2 text-xs text-red-400">
                <p className="font-medium">Errors (first 10):</p>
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