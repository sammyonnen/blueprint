import { useState, useRef } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Calendar, FileText, Loader2, Upload } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

export function MondayAppointmentsImport() {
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
        await supabase.from('monday_appointments').delete().neq('id', '00000000-0000-0000-0000-000000000000');
      }

      // Get IMPACC lead source
      const { data: leadSource } = await supabase
        .from('lead_sources')
        .select('id')
        .eq('name', 'IMPACC')
        .single();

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
          // Generate a unique monday_item_id if not provided
          const mondayItemId = row.monday_item_id || row.item_id || `import-${Date.now()}-${i}`;
          const mondayBoardId = row.monday_board_id || row.board_id || 'imported';

          // Create customer first
          const customerName = row.name || row.customer_name || 'Unknown';
          const nameParts = customerName.split(' ');
          const firstName = nameParts[0] || 'Unknown';
          const lastName = nameParts.slice(1).join(' ') || 'Customer';

          const { data: customer, error: customerError } = await supabase
            .from('customers')
            .insert({
              first_name: firstName,
              last_name: lastName,
              address: row.location || row.address || 'TBD',
              lead_source_id: leadSource?.id || null,
              lead_status: 'Scheduled',
              is_lead: true,
            })
            .select('id')
            .single();

          if (customerError) {
            console.error('Customer creation error:', customerError);
          }

          // Parse date
          let appointmentDate = null;
          if (row.appointment_date || row.date) {
            const dateStr = row.appointment_date || row.date;
            // Try to parse various date formats
            const parsed = new Date(dateStr);
            if (!isNaN(parsed.getTime())) {
              appointmentDate = parsed.toISOString().split('T')[0];
            }
          }

          const { error } = await supabase.from('monday_appointments').upsert({
            monday_item_id: mondayItemId,
            monday_board_id: mondayBoardId,
            name: customerName,
            status: row.status || null,
            appointment_date: appointmentDate,
            appointment_time: row.appointment_time || row.time || null,
            assigned_rep: row.assigned_rep || row.rep || null,
            location: row.location || row.address || null,
            call_center_notes: row.call_center_notes || null,
            rep_notes: row.rep_notes || null,
            language: row.language || null,
            customer_id: customer?.id || null,
          }, {
            onConflict: 'monday_item_id',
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
        description: `${successCount} appointments imported${errorCount > 0 ? `, ${errorCount} errors` : ''}`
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
          <Calendar className="w-5 h-5" />
          Monday Appointments Import
        </CardTitle>
        <CardDescription>
          Import appointment records from CSV. Expected columns: name, status, appointment_date, appointment_time, assigned_rep, location, call_center_notes, rep_notes, language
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
            placeholder="name,status,appointment_date,assigned_rep,location,..."
            className="min-h-[150px] font-mono text-xs"
          />
        </div>

        <div className="flex items-center space-x-2">
          <Checkbox
            id="clearExistingAppointments"
            checked={clearExisting}
            onCheckedChange={(checked) => setClearExisting(checked === true)}
          />
          <Label htmlFor="clearExistingAppointments" className="text-sm text-muted-foreground">
            Clear existing appointment data before import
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
              Import Appointments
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