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
    customersCreated: number;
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

  // Parse time strings like "2pm", "9am", "5:30pm", "730 pm", "12:00 PM"
  const parseTimeString = (timeStr: string): string | null => {
    if (!timeStr) return null;
    
    const normalized = timeStr.toLowerCase().replace(/\s+/g, '').trim();
    if (!normalized) return null;
    
    // Match patterns like "2pm", "930am", "5:30pm", "730pm", "12:00pm"
    const match = normalized.match(/^(\d{1,4}):?(\d{2})?\s*(am|pm)?$/i);
    if (!match) return null;
    
    let hoursRaw = parseInt(match[1]);
    let minutes = match[2] ? parseInt(match[2]) : 0;
    const meridiem = match[3]?.toLowerCase();
    
    // Handle cases like "730pm" where hoursRaw is 730
    let hours = hoursRaw;
    if (hoursRaw >= 100 && hoursRaw < 2400) {
      hours = Math.floor(hoursRaw / 100);
      minutes = hoursRaw % 100;
    }
    
    // Apply AM/PM
    if (meridiem === 'pm' && hours < 12) hours += 12;
    if (meridiem === 'am' && hours === 12) hours = 0;
    
    // Validate
    if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
    
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:00`;
  };

  // Parse full CSV content into rows, handling multiline quoted fields
  const parseCSVRows = (content: string): string[][] => {
    const rows: string[][] = [];
    let currentRow: string[] = [];
    let currentField = '';
    let inQuotes = false;
    
    for (let i = 0; i < content.length; i++) {
      const char = content[i];
      const nextChar = content[i + 1];
      
      if (char === '"') {
        if (inQuotes && nextChar === '"') {
          // Escaped quote
          currentField += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (char === ',' && !inQuotes) {
        currentRow.push(currentField.trim());
        currentField = '';
      } else if ((char === '\n' || (char === '\r' && nextChar === '\n')) && !inQuotes) {
        currentRow.push(currentField.trim());
        if (currentRow.some(f => f !== '')) {
          rows.push(currentRow);
        }
        currentRow = [];
        currentField = '';
        if (char === '\r') i++; // skip \n in \r\n
      } else if (char === '\r' && !inQuotes) {
        currentRow.push(currentField.trim());
        if (currentRow.some(f => f !== '')) {
          rows.push(currentRow);
        }
        currentRow = [];
        currentField = '';
      } else {
        currentField += char;
      }
    }
    // Push last field/row
    currentRow.push(currentField.trim());
    if (currentRow.some(f => f !== '')) {
      rows.push(currentRow);
    }
    return rows;
  };

  const VALID_LEAD_STATUSES = new Set([
    'New Lead', 'Scheduled', 'Re-Scheduled', 'Confirmed Appointment', 'Left VM',
    'Follow Up', 'Not Interested', 'Bad - Unqualified Lead', 'DNC - Didn\'t Req Info',
    'Still Pitching', 'Needs to Reschedule', 'Attempted', 'Contacted', 'Appointment Set',
    'Bad Number', 'Do Not Call', 'No Show', 'No Sale', 'Sat - Follow Up', 'DQ',
    'Missed', 'Reschedule - SR', 'Reschedule - Call Center', 'Reschedule - CC',
    'Solar', 'Sale', 'Credit Fail', 'Virtual', 'Appointment Sat', 'Canceled',
  ]);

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
      const allRows = parseCSVRows(csvContent);
      if (allRows.length < 2) {
        throw new Error('CSV must have a header row and at least one data row');
      }
      
      // Parse headers - normalize by converting to lowercase and replacing spaces with underscores
      const headers = allRows[0].map(h => h.toLowerCase().replace(/\s+/g, '_').trim());
      
      console.log('Parsed headers:', headers);
      console.log('Total data rows:', allRows.length - 1);
      
      if (clearExisting) {
        await supabase.from('appointment_status_history').delete().neq('id', '00000000-0000-0000-0000-000000000000');
        await supabase.from('appointments').delete().neq('id', '00000000-0000-0000-0000-000000000000');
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
      let customersCreated = 0;
      const errors: string[] = [];

      for (let i = 1; i < allRows.length; i++) {
        const values = allRows[i];
        const row: Record<string, string> = {};
        headers.forEach((h, idx) => {
          row[h] = values[idx] || '';
        });

        // CSV headers (normalized): customer_name, status, lg, assigned_rep, appointment_time, 
        // appointment_date, phone, address, city, state, zip, email, call_center_notes, 
        // sales_rep_notes, screen_shot, utility_bill, date_submitted, team, item_id
        
        const customerName = (row.name || row.customer_name)?.trim() || '';
        
        // Skip empty rows and junk data (note lines starting with ~ or -, 
        // single-word fragments, or rows where name contains URLs/commas/long text)
        if (!customerName) continue;
        if (customerName.startsWith('~') || customerName.startsWith('-')) continue;
        if (customerName.length > 60) continue; // Real names shouldn't be this long
        if (customerName.includes('://') || customerName.includes('.com') || customerName.includes('.png') || customerName.includes('.jpg')) continue;
        
        // Must have at least a first and last name (2+ words), skip single fragments
        const nameWords = customerName.split(/\s+/).filter(w => w.length > 0);
        if (nameWords.length < 2) continue;

        try {
          // Use Item ID from Monday.com as the unique identifier
          const mondayItemId = row.item_id || `import-${Date.now()}-${i}`;
          const mondayBoardId = 'imported';

          // Build full address from separate columns
          const addressParts: string[] = [];
          if (row.address) addressParts.push(row.address);
          if (row.city) addressParts.push(row.city);
          if (row.state) addressParts.push(row.state);
          if (row.zip) addressParts.push(row.zip);
          const fullAddress = addressParts.length > 0 ? addressParts.join(', ') : null;

          // Parse name into first/last
          const nameParts = customerName.split(' ');
          const firstName = nameParts[0] || 'Unknown';
          const lastName = nameParts.slice(1).join(' ') || 'Customer';

          // Check if customer already exists by name (case-insensitive)
          const { data: existingCustomer } = await supabase
            .from('customers')
            .select('id, address, phone, email')
            .ilike('first_name', firstName)
            .ilike('last_name', lastName)
            .maybeSingle();

          let customerId = existingCustomer?.id;

          if (!customerId) {
            // Create new customer
            const { data: customer, error: customerError } = await supabase
              .from('customers')
              .insert({
                first_name: firstName,
                last_name: lastName,
                address: fullAddress || 'TBD',
                city: row.city || null,
                state: row.state || null,
                zip: row.zip || null,
                email: row.email || null,
                phone: row.phone || null,
                lead_source_id: leadSource?.id || null,
                lead_status: (row.status && VALID_LEAD_STATUSES.has(row.status)) ? row.status : 'Scheduled',
                is_lead: true,
              })
              .select('id')
              .single();

            if (customerError) {
              console.error('Customer creation error:', customerError);
              throw customerError;
            }
            customerId = customer?.id;
            customersCreated++;
          } else if (existingCustomer) {
            // Update customer with any missing info
            const updates: Record<string, any> = {};
            if ((!existingCustomer.address || existingCustomer.address === 'TBD') && fullAddress) {
              updates.address = fullAddress;
              if (row.city) updates.city = row.city;
              if (row.state) updates.state = row.state;
              if (row.zip) updates.zip = row.zip;
            }
            if (!existingCustomer.phone && row.phone) updates.phone = row.phone;
            if (!existingCustomer.email && row.email) updates.email = row.email;
            
            if (Object.keys(updates).length > 0) {
              await supabase.from('customers').update(updates).eq('id', existingCustomer.id);
            }
          }

          // Parse date - support formats like "2026-01-07" or "1/7/2026"
          let appointmentDate: string | null = null;
          const dateStr = row.appointment_date;
          if (dateStr) {
            const parsed = new Date(dateStr);
            if (!isNaN(parsed.getTime())) {
              appointmentDate = parsed.toISOString().split('T')[0];
            }
          }

          // Parse time
          const appointmentTime = parseTimeString(row.appointment_time || '');

          // Parse date_submitted for created_at
          let createdAt: string | undefined = undefined;
          const dateSubmittedStr = row.date_submitted;
          if (dateSubmittedStr) {
            const parsedSubmitted = new Date(dateSubmittedStr);
            if (!isNaN(parsedSubmitted.getTime())) {
              createdAt = parsedSubmitted.toISOString();
            }
          }

          // Insert appointment - map columns correctly per CSV structure
          const { error } = await supabase.from('monday_appointments').upsert({
            monday_item_id: mondayItemId,
            monday_board_id: mondayBoardId,
            name: customerName,
            status: row.status || null,
            appointment_date: appointmentDate,
            appointment_time: appointmentTime,
            assigned_rep: row.assigned_rep || null,
            location: fullAddress,
            lead_source: 'IMPACC',
            call_center_notes: row.call_center_notes || null,
            rep_notes: row.sales_rep_notes || null,
            language: row.language || row.lg || null,
            customer_id: customerId,
            ...(createdAt ? { created_at: createdAt } : {}),
          }, {
            onConflict: 'monday_item_id',
          });

          if (error) throw error;

          // Also sync to the unified appointments table
          if (customerId) {
            // Build scheduled_at from date + time
            let scheduledAt: string;
            if (appointmentDate && appointmentTime) {
              scheduledAt = `${appointmentDate}T${appointmentTime}Z`;
            } else if (appointmentDate) {
              scheduledAt = `${appointmentDate}T00:00:00Z`;
            } else {
              scheduledAt = new Date().toISOString();
            }

            await supabase.from('appointments').upsert({
              customer_id: customerId,
              monday_item_id: mondayItemId,
              monday_board_id: mondayBoardId,
              scheduled_at: scheduledAt,
              status: row.status || 'Scheduled',
              assigned_rep: row.assigned_rep || null,
              location: fullAddress,
              lead_source: 'IMPACC',
              call_center_notes: row.call_center_notes || null,
              rep_notes: row.sales_rep_notes || null,
              language: row.language || row.lg || null,
              notes: `Monday Item: ${customerName}`,
            }, {
              onConflict: 'monday_item_id',
            });
          }

          successCount++;
        } catch (err: any) {
          errorCount++;
          errors.push(`Row ${i} (${customerName || 'Unknown'}): ${err.message}`);
        }
      }

      setResult({ success: true, successCount, errorCount, customersCreated, errors: errors.slice(0, 10) });
      toast({
        title: "Import Complete",
        description: `${successCount} appointments imported, ${customersCreated} customers created${errorCount > 0 ? `, ${errorCount} errors` : ''}`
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
          Import appointment records from CSV. Expected columns: Name, Status, Appointment Date, Appointment Time, Assigned Rep, Address, City, State, Zip, Phone, Email, Call Center Notes, Sales Rep Notes, LG (language)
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
            placeholder="Name,Status,Appointment Date,Appointment Time,Assigned Rep,Address,City,State,Zip..."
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
              {result.successCount} appointments imported, {result.customersCreated} customers created, {result.errorCount} errors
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
