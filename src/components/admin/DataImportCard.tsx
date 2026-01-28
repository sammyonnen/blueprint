import { useState, useRef } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { Upload, FileText, Loader2, Users, RefreshCw } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

export function DataImportCard() {
  const { toast } = useToast();
  const [csvContent, setCsvContent] = useState("");
  const [clearExisting, setClearExisting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [restructuring, setRestructuring] = useState(false);
  const [result, setResult] = useState<{
    success: boolean;
    successCount: number;
    errorCount: number;
    errors: string[];
  } | null>(null);
  const [restructureResult, setRestructureResult] = useState<{
    success: boolean;
    customersCreated: number;
    projectsUpdated: number;
    deletedCount: number;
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
        variant: "destructive"
      });
      return;
    }

    setImporting(true);
    setResult(null);

    try {
      const { data, error } = await supabase.functions.invoke('import-csv', {
        body: { csvContent, clearExisting }
      });

      if (error) {
        throw error;
      }

      setResult(data);
      
      if (data.success) {
        toast({
          title: "Import Complete",
          description: `${data.successCount} records imported successfully${data.errorCount > 0 ? `, ${data.errorCount} errors` : ''}`,
        });
      }
    } catch (err) {
      console.error('Import error:', err);
      toast({
        title: "Import Failed",
        description: err instanceof Error ? err.message : "An error occurred during import",
        variant: "destructive"
      });
    } finally {
      setImporting(false);
    }
  };

  const handleRestructureCustomers = async () => {
    setRestructuring(true);
    setRestructureResult(null);

    try {
      const { data, error } = await supabase.functions.invoke('restructure-customers');

      if (error) {
        throw error;
      }

      setRestructureResult(data);
      
      if (data.success) {
        toast({
          title: "Customer Restructuring Complete",
          description: `Created ${data.customersCreated} unique customers, updated ${data.projectsUpdated} projects`,
        });
      }
    } catch (err) {
      console.error('Restructure error:', err);
      toast({
        title: "Restructuring Failed",
        description: err instanceof Error ? err.message : "An error occurred during restructuring",
        variant: "destructive"
      });
    } finally {
      setRestructuring(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Upload className="w-5 h-5" />
          Data Import
        </CardTitle>
        <CardDescription>
          Import customers and projects from CSV file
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
            placeholder="office,sales_company,customer_firstName,customer_lastName,..."
            className="min-h-[200px] font-mono text-xs"
          />
        </div>

        <div className="flex items-center space-x-2">
          <Checkbox
            id="clearExisting"
            checked={clearExisting}
            onCheckedChange={(checked) => setClearExisting(checked === true)}
          />
          <Label htmlFor="clearExisting" className="text-sm text-muted-foreground">
            Clear existing data before import (WARNING: This will delete all existing customers and projects!)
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
              Import Data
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

        <Separator className="my-4" />

        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5" />
            <Label className="text-base font-medium">Customer Restructuring</Label>
          </div>
          <p className="text-sm text-muted-foreground">
            Consolidate duplicate customers by name. This will create one customer record per unique person and link all their projects together.
          </p>
          <Button 
            onClick={handleRestructureCustomers} 
            disabled={restructuring}
            variant="secondary"
            className="w-full"
          >
            {restructuring ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Restructuring Customers...
              </>
            ) : (
              <>
                <RefreshCw className="w-4 h-4 mr-2" />
                Consolidate Duplicate Customers
              </>
            )}
          </Button>

          {restructureResult && (
            <div className={`p-4 rounded-lg ${restructureResult.success ? 'bg-green-900/20 border border-green-600/30' : 'bg-red-900/20 border border-red-600/30'}`}>
              <p className="font-medium">
                {restructureResult.success ? 'Restructuring completed' : 'Restructuring failed'}
              </p>
              <p className="text-sm text-muted-foreground">
                Created {restructureResult.customersCreated} unique customers, updated {restructureResult.projectsUpdated} projects, removed {restructureResult.deletedCount} duplicates
              </p>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
