import { useState, useRef } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Calendar, FileText, Loader2, Upload } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";

export function MondayAppointmentsImport() {
  const { toast } = useToast();
  const { user } = useAuth();
  const [csvContent, setCsvContent] = useState("");
  const [clearExisting, setClearExisting] = useState(false);
  const [createEvents, setCreateEvents] = useState(true);
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<{
    success: boolean;
    successCount: number;
    errorCount: number;
    eventsCreated: number;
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

  // Parse time strings like "2pm", "9am", "5:30pm", "730 pm"
  const parseTimeString = (timeStr: string): string | null => {
    if (!timeStr) return null;
    
    const normalized = timeStr.toLowerCase().replace(/\s+/g, '');
    
    // Match patterns like "2pm", "930am", "5:30pm", "730pm"
    const match = normalized.match(/^(\d{1,2}):?(\d{2})?\s*(am|pm)?$/i);
    if (!match) return null;
    
    let hours = parseInt(match[1]);
    const minutes = match[2] ? parseInt(match[2]) : 0;
    const meridiem = match[3]?.toLowerCase();
    
    // Handle cases like "730pm" where hours is 730
    if (hours > 12 && hours < 100) {
      // Likely something like "730" meaning 7:30
      return null;
    } else if (hours >= 100) {
      // e.g., "730" -> 7:30
      const h = Math.floor(hours / 100);
      const m = hours % 100;
      hours = h;
      if (meridiem === 'pm' && hours < 12) hours += 12;
      if (meridiem === 'am' && hours === 12) hours = 0;
      return `${hours.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:00`;
    }
    
    if (meridiem === 'pm' && hours < 12) hours += 12;
    if (meridiem === 'am' && hours === 12) hours = 0;
    
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:00`;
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
        await supabase.from('appointment_status_history').delete().neq('id', '00000000-0000-0000-0000-000000000000');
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
      let eventsCreated = 0;
      const errors: string[] = [];

      for (let i = 1; i < lines.length; i++) {
        const values = parseCSVLine(lines[i]);
        const row: Record<string, string> = {};
        headers.forEach((h, idx) => {
          row[h] = values[idx] || '';
        });

        try {
          // Generate a unique monday_item_id
          const mondayItemId = row.monday_item_id || row.item_id || row.id || `import-${Date.now()}-${i}`;
          const mondayBoardId = row.monday_board_id || row.board_id || 'imported';

          // Build full address from separate columns
          const addressParts: string[] = [];
          if (row.address) addressParts.push(row.address);
          if (row.city) addressParts.push(row.city);
          if (row.state) addressParts.push(row.state);
          if (row.zip) addressParts.push(row.zip);
          const fullAddress = addressParts.length > 0 ? addressParts.join(', ') : 'TBD';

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
              address: fullAddress,
              city: row.city || null,
              state: row.state || null,
              zip: row.zip || null,
              email: row.email || null,
              phone: row.phone || null,
              lead_source_id: leadSource?.id || null,
              lead_status: row.status || 'Scheduled',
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

          // Parse time
          const appointmentTime = parseTimeString(row.appointment_time || row.time || '');

          const { data: appointment, error } = await supabase.from('monday_appointments').upsert({
            monday_item_id: mondayItemId,
            monday_board_id: mondayBoardId,
            name: customerName,
            status: row.status || null,
            appointment_date: appointmentDate,
            appointment_time: appointmentTime,
            assigned_rep: row.assigned_rep || row.rep || null,
            location: fullAddress,
            lead_source: 'IMPACC',
            call_center_notes: row.call_center_notes || null,
            rep_notes: row.sales_rep_notes || row.rep_notes || null,
            language: row.language || row.lg || null,
            customer_id: customer?.id || null,
          }, {
            onConflict: 'monday_item_id',
          }).select('id').single();

          if (error) throw error;

          // Create project event if we have date/time and createEvents is enabled
          if (createEvents && customer?.id && appointmentDate) {
            // First create a project for this lead if none exists
            const { data: existingProject } = await supabase
              .from('projects')
              .select('id')
              .eq('customer_id', customer.id)
              .maybeSingle();

            let projectId = existingProject?.id;

            if (!projectId) {
              // Create a project for this lead
              const { data: newProject } = await supabase
                .from('projects')
                .insert({
                  customer_id: customer.id,
                  address: row.address || null,
                  city: row.city || null,
                  state: row.state || null,
                  zip: row.zip || null,
                  deal_status: 'Active',
                  install_status: 'PENDING WELCOME CALL',
                })
                .select('id')
                .single();
              
              projectId = newProject?.id;
            }

            if (projectId) {
              // Create event from appointment date/time
              const startDate = new Date(appointmentDate);
              if (appointmentTime) {
                const [hours, minutes] = appointmentTime.split(':').map(Number);
                startDate.setHours(hours, minutes, 0, 0);
              } else {
                startDate.setHours(9, 0, 0, 0); // Default to 9am
              }

              const endDate = new Date(startDate);
              endDate.setHours(startDate.getHours() + 1); // 1 hour duration

              const { error: eventError } = await supabase
                .from('project_events')
                .insert({
                  project_id: projectId,
                  event_type: 'sales_appointment',
                  scheduled_start: startDate.toISOString(),
                  scheduled_end: endDate.toISOString(),
                  notes: `Sales appointment - Rep: ${row.assigned_rep || 'Unassigned'}`,
                  created_by_id: user?.id || null,
                });

              if (!eventError) {
                eventsCreated++;
              }
            }
          }

          successCount++;
        } catch (err: any) {
          errorCount++;
          errors.push(`Row ${i}: ${err.message}`);
        }
      }

      setResult({ success: true, successCount, errorCount, eventsCreated, errors: errors.slice(0, 10) });
      toast({
        title: "Import Complete",
        description: `${successCount} appointments imported, ${eventsCreated} events created${errorCount > 0 ? `, ${errorCount} errors` : ''}`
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
          Import appointment records from CSV. Supports separate address columns (address, city, state, zip).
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
            placeholder="name,status,appointment_date,assigned_rep,address,city,state,zip,..."
            className="min-h-[150px] font-mono text-xs"
          />
        </div>

        <div className="space-y-3">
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

          <div className="flex items-center space-x-2">
            <Checkbox
              id="createEvents"
              checked={createEvents}
              onCheckedChange={(checked) => setCreateEvents(checked === true)}
            />
            <Label htmlFor="createEvents" className="text-sm text-muted-foreground">
              Create calendar events from appointment dates
            </Label>
          </div>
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
              {result.successCount} records imported, {result.eventsCreated} events created, {result.errorCount} errors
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
