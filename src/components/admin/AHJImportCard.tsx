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

  const findCol = (headers: string[], names: string[]): number => {
    const norm = headers.map(h => h.toLowerCase().replace(/[_\s()]+/g, ' ').replace(/\?/g, '').trim());
    const targets = names.map(n => n.toLowerCase().replace(/[_\s()]+/g, ' ').replace(/\?/g, '').trim());
    for (const t of targets) {
      const idx = norm.findIndex(h => h === t);
      if (idx !== -1) return idx;
    }
    for (const t of targets) {
      const idx = norm.findIndex(h => h.includes(t));
      if (idx !== -1) return idx;
    }
    return -1;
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
      const headers = parseCSVLine(lines[0]);

      const colMap = {
        taskName: findCol(headers, ['Task Name']),
        ahjName: findCol(headers, ['AHJ Name', 'ahj name short text']),
        ahjType: findCol(headers, ['AHJ Type', 'ahj type drop down']),
        state: findCol(headers, ['State', 'State drop down']),
        bizLicReq: findCol(headers, ['Business License Req', 'business license req. drop down', 'business license req']),
        activeBizLic: findCol(headers, ['Active Business License', 'active business license drop down', 'active business license']),
        bizLicExp: findCol(headers, ['Business License Exp. Date', 'business license exp. date', 'business license exp date']),
        contractorLicReq: findCol(headers, ['Contractors License Req', 'contractors license req. drop down', 'contractors license req']),
        activeContractorLic: findCol(headers, ['Active Contractors License', 'active contractors license drop down', 'active contractors license']),
        contractorLicExp: findCol(headers, ['Contractors License Exp. Date', 'contractors license exp. date', 'contractors license exp date']),
        buildingPermit: findCol(headers, ['Building Permit Required', 'building permit required short text', 'building permit required']),
        electricalPermit: findCol(headers, ['Electrical/Solar Permit Req', 'electrical solar permit req']),
        siteMapPlacard: findCol(headers, ['Site map placard', 'site map placard drop down']),
        roughInspection: findCol(headers, ['Rough inspection', 'rough inspection drop down']),
        finalInspection: findCol(headers, ['Final Inspection', 'final inspection drop down']),
        otherPermitReqs: findCol(headers, ['Other Permit Requirements', 'other permit requirements short text']),
        structuralStamp: findCol(headers, ['Structural Stamp', 'structural stamp drop down']),
        electricalStamp: findCol(headers, ['Electrical Stamp', 'electrical stamp drop down']),
        planSetReqs: findCol(headers, ['Plan Set Requirements', 'plan set requirements short text']),
        ibc: findCol(headers, ['IBC', 'ibc short text']),
        nec: findCol(headers, ['NEC', 'nec short text']),
        portal: findCol(headers, ['Portal', 'portal url']),
        timeline: findCol(headers, ['Timeline', 'timeline short text']),
        contactDept: findCol(headers, ['Contact Department', 'contact department short text']),
        contactPerson: findCol(headers, ['Contact Person', 'contact person short text']),
        contactPhone: findCol(headers, ['Contact Phone', 'contact phone phone']),
        extension: findCol(headers, ['Extension', 'extension short text']),
        contactEmail: findCol(headers, ['Contact Email', 'contact email email']),
        inspectionContact: findCol(headers, ['Inspection Contact', 'inspection contact short text']),
        inspectionAttendees: findCol(headers, ['Inspection Attendee', 'inspection attendee s short text', 'inspection attendees']),
      };

      const getVal = (values: string[], col: number) => col >= 0 ? (values[col] || '').trim() : '';

      if (clearExisting) {
        await supabase.from('ahj_records').delete().neq('id', '00000000-0000-0000-0000-000000000000');
      }

      let successCount = 0;
      let errorCount = 0;
      const errors: string[] = [];

      for (let i = 1; i < lines.length; i++) {
        const values = parseCSVLine(lines[i]);
        if (values.length < 2) continue;

        const taskName = getVal(values, colMap.taskName);
        const ahjName = getVal(values, colMap.ahjName);
        const name = taskName || ahjName || 'Unknown';
        const ahjType = getVal(values, colMap.ahjType);
        const state = getVal(values, colMap.state) || 'IL';
        const phone = getVal(values, colMap.contactPhone).replace(/^\+1/, '');
        const timeline = getVal(values, colMap.timeline);
        const avgDays = timeline ? parseInt(timeline) : null;

        try {
          const { error } = await (supabase.from('ahj_records') as any).insert({
            city: name,
            county: ahjType || 'City',
            state,
            ahj_name: ahjName || name,
            ahj_type: ahjType || null,
            portal: getVal(values, colMap.portal) || null,
            contact_department: getVal(values, colMap.contactDept) || null,
            contact_name: getVal(values, colMap.contactPerson) || null,
            contact_phone: phone || null,
            contact_extension: getVal(values, colMap.extension) || null,
            contact_email: getVal(values, colMap.contactEmail) || null,
            biz_lic_required: getVal(values, colMap.bizLicReq) || null,
            active_biz_lic: getVal(values, colMap.activeBizLic) || null,
            biz_lic_exp_date: getVal(values, colMap.bizLicExp) || null,
            contractor_lic_required: getVal(values, colMap.contractorLicReq) || null,
            active_contractor_lic: getVal(values, colMap.activeContractorLic) || null,
            contractor_lic_exp_date: getVal(values, colMap.contractorLicExp) || null,
            building_permit_required: getVal(values, colMap.buildingPermit) || null,
            electrical_permit_required: getVal(values, colMap.electricalPermit) || null,
            other_permit_requirements: getVal(values, colMap.otherPermitReqs) || null,
            ibc: getVal(values, colMap.ibc) || null,
            nec: getVal(values, colMap.nec) || null,
            structural_stamp: getVal(values, colMap.structuralStamp) || null,
            electrical_stamp: getVal(values, colMap.electricalStamp) || null,
            plan_set_requirements: getVal(values, colMap.planSetReqs) || null,
            site_map_placard: getVal(values, colMap.siteMapPlacard) || null,
            inspection_contact: getVal(values, colMap.inspectionContact) || null,
            inspection_attendees: getVal(values, colMap.inspectionAttendees) || null,
            rough_inspection: getVal(values, colMap.roughInspection) || null,
            final_inspection: getVal(values, colMap.finalInspection) || null,
            timeline: timeline || null,
            average_permit_days: isNaN(avgDays as number) ? null : avgDays,
            compliance_status: 'pending',
            // Keep legacy consolidated fields for backward compat
            inspection_requirements: null,
            licensing_rules: null,
            notes: null,
          });

          if (error) throw error;
          successCount++;
        } catch (err: any) {
          errorCount++;
          errors.push(`Row ${i} (${name}): ${err.message}`);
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
          Import AHJ records from ClickUp CSV export. Supports all ClickUp AHJ columns including licensing, permits, inspections, and contact info.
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
            placeholder="Task Name,AHJ Type,State,..."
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
