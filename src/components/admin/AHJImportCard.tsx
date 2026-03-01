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
    const norm = headers.map(h => h.toLowerCase().replace(/[_\s()]+/g, ' ').trim());
    const targets = names.map(n => n.toLowerCase().replace(/[_\s()]+/g, ' ').trim());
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

      // Map columns from ClickUp AHJ CSV
      const colMap = {
        name: findCol(headers, ['AHJ Name', 'Task Name', 'city', 'name']),
        ahjType: findCol(headers, ['AHJ Type', 'ahj type drop down']),
        state: findCol(headers, ['State', 'State drop down']),
        bizLicReq: findCol(headers, ['Business License Req', 'business license req. drop down']),
        activeBizLic: findCol(headers, ['Active Business License', 'active business license drop down']),
        bizLicExp: findCol(headers, ['Business License Exp. Date', 'business license exp. date']),
        contractorLicReq: findCol(headers, ['Contractors License Req', 'contractors license req. drop down']),
        activeContractorLic: findCol(headers, ['Active Contractors License', 'active contractors license drop down']),
        contractorLicExp: findCol(headers, ['Contractors License Exp. Date', 'contractors license exp. date']),
        buildingPermit: findCol(headers, ['Building Permit Required', 'building permit required short text']),
        electricalPermit: findCol(headers, ['Electrical/Solar Permit Req', 'electrical solar permit req']),
        siteMapPlacard: findCol(headers, ['Site map placard']),
        roughInspection: findCol(headers, ['Rough inspection']),
        finalInspection: findCol(headers, ['Final Inspection']),
        otherPermitReqs: findCol(headers, ['Other Permit Requirements']),
        structuralStamp: findCol(headers, ['Structural Stamp']),
        electricalStamp: findCol(headers, ['Electrical Stamp']),
        planSetReqs: findCol(headers, ['Plan Set Requirements']),
        ibc: findCol(headers, ['IBC']),
        nec: findCol(headers, ['NEC']),
        portal: findCol(headers, ['Portal']),
        timeline: findCol(headers, ['Timeline']),
        contactDept: findCol(headers, ['Contact Department']),
        contactPerson: findCol(headers, ['Contact Person']),
        contactPhone: findCol(headers, ['Contact Phone']),
        extension: findCol(headers, ['Extension']),
        contactEmail: findCol(headers, ['Contact Email']),
        inspectionContact: findCol(headers, ['Inspection Contact']),
        inspectionAttendees: findCol(headers, ['Inspection Attendee']),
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

        const name = getVal(values, colMap.name) || 'Unknown';
        const ahjType = getVal(values, colMap.ahjType);
        const state = getVal(values, colMap.state) || 'IL';

        // Build inspection requirements from multiple columns
        const inspParts: string[] = [];
        const buildPermit = getVal(values, colMap.buildingPermit);
        const elecPermit = getVal(values, colMap.electricalPermit);
        const roughInsp = getVal(values, colMap.roughInspection);
        const finalInsp = getVal(values, colMap.finalInspection);
        const siteMap = getVal(values, colMap.siteMapPlacard);
        const structStamp = getVal(values, colMap.structuralStamp);
        const elecStamp = getVal(values, colMap.electricalStamp);
        const otherReqs = getVal(values, colMap.otherPermitReqs);
        const planSet = getVal(values, colMap.planSetReqs);
        if (buildPermit) inspParts.push(`Building Permit: ${buildPermit}`);
        if (elecPermit) inspParts.push(`Electrical/Solar Permit: ${elecPermit}`);
        if (siteMap) inspParts.push(`Site Map Placard: ${siteMap}`);
        if (roughInsp) inspParts.push(`Rough Inspection: ${roughInsp}`);
        if (finalInsp) inspParts.push(`Final Inspection: ${finalInsp}`);
        if (structStamp) inspParts.push(`Structural Stamp: ${structStamp}`);
        if (elecStamp) inspParts.push(`Electrical Stamp: ${elecStamp}`);
        if (planSet) inspParts.push(`Plan Set: ${planSet}`);
        if (otherReqs) inspParts.push(`Other: ${otherReqs}`);

        // Build licensing rules from license columns
        const licParts: string[] = [];
        const bizLicReq = getVal(values, colMap.bizLicReq);
        const activeBiz = getVal(values, colMap.activeBizLic);
        const bizExp = getVal(values, colMap.bizLicExp);
        const conLicReq = getVal(values, colMap.contractorLicReq);
        const activeCon = getVal(values, colMap.activeContractorLic);
        const conExp = getVal(values, colMap.contractorLicExp);
        if (bizLicReq) licParts.push(`Business License Req: ${bizLicReq}`);
        if (activeBiz) licParts.push(`Active Business License: ${activeBiz}`);
        if (bizExp) licParts.push(`Business License Exp: ${bizExp}`);
        if (conLicReq) licParts.push(`Contractors License Req: ${conLicReq}`);
        if (activeCon) licParts.push(`Active Contractors License: ${activeCon}`);
        if (conExp) licParts.push(`Contractors License Exp: ${conExp}`);

        // Build notes from remaining fields
        const notesParts: string[] = [];
        const ibc = getVal(values, colMap.ibc);
        const nec = getVal(values, colMap.nec);
        const portal = getVal(values, colMap.portal);
        const inspContact = getVal(values, colMap.inspectionContact);
        const inspAttendees = getVal(values, colMap.inspectionAttendees);
        const contactDept = getVal(values, colMap.contactDept);
        const ext = getVal(values, colMap.extension);
        if (ibc) notesParts.push(`IBC: ${ibc}`);
        if (nec) notesParts.push(`NEC: ${nec}`);
        if (portal && portal !== 'http://Yes') notesParts.push(`Portal: ${portal}`);
        if (contactDept) notesParts.push(`Dept: ${contactDept}`);
        if (inspContact) notesParts.push(`Inspection Contact: ${inspContact}`);
        if (inspAttendees) notesParts.push(`Inspection Attendees: ${inspAttendees}`);
        if (ext && ext !== 'n/a') notesParts.push(`Ext: ${ext}`);

        const timeline = getVal(values, colMap.timeline);
        const avgDays = timeline ? parseInt(timeline) : null;

        const phone = getVal(values, colMap.contactPhone).replace(/^\+1/, '');

        try {
          const { error } = await supabase.from('ahj_records').insert({
            city: name,
            county: ahjType || 'City',
            state,
            contact_name: getVal(values, colMap.contactPerson) || null,
            contact_phone: phone || null,
            contact_email: getVal(values, colMap.contactEmail) || null,
            inspection_requirements: inspParts.length > 0 ? inspParts.join('\n') : null,
            licensing_rules: licParts.length > 0 ? licParts.join('\n') : null,
            average_permit_days: isNaN(avgDays as number) ? null : avgDays,
            notes: notesParts.length > 0 ? notesParts.join('\n') : null,
            compliance_status: 'pending'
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
          Import AHJ records from ClickUp CSV export. Supports columns: Task Name, AHJ Name, AHJ Type, State, Business/Contractors License fields, Building/Electrical Permit, Inspections, Contact info, Timeline, and more.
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