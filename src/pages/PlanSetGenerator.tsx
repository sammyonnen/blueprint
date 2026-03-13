import { useState, useEffect, useMemo } from "react";
import { MainLayout } from "@/components/layout/MainLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Copy, Check, FileText, Search, Zap } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { ACTIVE_PROJECT_CUTOFF_DATE } from "@/lib/projectFilters";

interface ProjectRecord {
  id: string;
  customer_id: string;
  panel_count: number | null;
  panel_name: string | null;
  inverter_count: number | null;
  inverter_name: string | null;
  battery_count: number | null;
  battery_type: string | null;
  roof_material: string | null;
  address: string | null;
  city: string | null;
  county: string | null;
  state: string | null;
  ahj_id: string | null;
  system_size: number | null;
  install_status: string | null;
  deal_status: string | null;
  adders: unknown;
  customers: { first_name: string; last_name: string; address: string } | null;
}

interface AHJRecord {
  id: string;
  ahj_name: string | null;
  ahj_type: string | null;
  city: string;
  county: string;
  state: string;
  ibc: string | null;
  nec: string | null;
  notes: string | null;
  plan_set_requirements: string | null;
  other_permit_requirements: string | null;
  structural_stamp: string | null;
  electrical_stamp: string | null;
}

// Known battery adder names (case-insensitive partial match)
const BATTERY_PATTERNS = [
  'IQ Battery 5P',
  'IQ Battery 10C',
  'Q Save 10',
  'Q Save 15',
  'UBAT-10K1PS0B',
  'BAT-10K1PS0B',
  'Powerwall',
  'Battery (SolarEdge)',
  'Battery',
];

function extractBatteryFromAdders(adders: unknown): { type: string; count: number } | null {
  if (!adders || !Array.isArray(adders)) return null;

  let batteryType = '';
  let batteryCount = 0;

  for (const adder of adders) {
    const name = typeof adder === 'string' ? adder : (adder as Record<string, unknown>)?.name as string;
    if (!name) continue;

    const nameLower = name.toLowerCase();
    const isBattery = BATTERY_PATTERNS.some(p => nameLower.includes(p.toLowerCase()));
    if (isBattery) {
      batteryCount++;
      if (!batteryType) {
        // Clean up the name for display
        batteryType = name.replace(/-1P-NA-DOM/g, '').replace(/^Enphase:\s*/i, 'Enphase: ').trim();
      }
    }
  }

  return batteryCount > 0 ? { type: batteryType, count: batteryCount } : null;
}

export default function PlanSetGenerator() {
  const [projects, setProjects] = useState<ProjectRecord[]>([]);
  const [ahjRecords, setAhjRecords] = useState<AHJRecord[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [selectedAhjId, setSelectedAhjId] = useState("");
  const [projectSearch, setProjectSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);

  // Editable fields
  const [panelType, setPanelType] = useState("");
  const [panelCount, setPanelCount] = useState("");
  const [inverterType, setInverterType] = useState("");
  const [inverterCount, setInverterCount] = useState("");
  const [batteryType, setBatteryType] = useState("");
  const [batteryCount, setBatteryCount] = useState("");
  const [roofMaterial, setRoofMaterial] = useState("");
  const [necCode, setNecCode] = useState("");
  const [ibcCode, setIbcCode] = useState("");
  const [specialInstructions, setSpecialInstructions] = useState("");

  useEffect(() => {
    const fetchData = async () => {
      const [projectsRes, ahjRes] = await Promise.all([
        supabase
          .from("projects")
          .select("id, customer_id, panel_count, panel_name, inverter_count, inverter_name, battery_count, battery_type, roof_material, address, city, county, state, ahj_id, system_size, install_status, deal_status, adders, customers(first_name, last_name, address)")
          .not("install_status", "is", null)
          .gte("created_at", ACTIVE_PROJECT_CUTOFF_DATE)
          .order("created_at", { ascending: false }),
        supabase
          .from("ahj_records")
          .select("id, ahj_name, ahj_type, city, county, state, ibc, nec, notes, plan_set_requirements, other_permit_requirements, structural_stamp, electrical_stamp")
          .order("city"),
      ]);

      if (projectsRes.data) {
        const allProjects = projectsRes.data as unknown as ProjectRecord[];
        // Deduplicate: group by customer_id + address, keep the best project
        const projectMap = new Map<string, ProjectRecord>();
        for (const p of allProjects) {
          const key = `${p.customer_id}::${(p.address || '').toLowerCase().trim()}`;
          const existing = projectMap.get(key);
          if (!existing) {
            projectMap.set(key, p);
          } else {
            // Prefer Active deal_status, then one with more equipment data
            const existingIsActive = (existing.deal_status || '').toLowerCase() === 'active';
            const newIsActive = (p.deal_status || '').toLowerCase() === 'active';
            if (newIsActive && !existingIsActive) {
              projectMap.set(key, p);
            } else if (existingIsActive === newIsActive) {
              // Prefer the one with more data (panel_name populated)
              const existingScore = (existing.panel_name ? 1 : 0) + (existing.system_size ? 1 : 0);
              const newScore = (p.panel_name ? 1 : 0) + (p.system_size ? 1 : 0);
              if (newScore > existingScore) {
                projectMap.set(key, p);
              }
            }
          }
        }
        setProjects(Array.from(projectMap.values()));
      }
      if (ahjRes.data) setAhjRecords(ahjRes.data as unknown as AHJRecord[]);
      setLoading(false);
    };
    fetchData();
  }, []);

  const selectedProject = useMemo(() => projects.find(p => p.id === selectedProjectId), [projects, selectedProjectId]);
  const selectedAhj = useMemo(() => ahjRecords.find(a => a.id === selectedAhjId), [ahjRecords, selectedAhjId]);

  // Auto-match AHJ when project is selected
  useEffect(() => {
    if (!selectedProject) return;

    // If project has an AHJ already linked, use it
    if (selectedProject.ahj_id) {
      setSelectedAhjId(selectedProject.ahj_id);
    } else {
      // Try to match by city
      const projectCity = (selectedProject.city || "").toLowerCase().trim();
      const match = ahjRecords.find(a => a.city.toLowerCase().trim() === projectCity);
      if (match) {
        setSelectedAhjId(match.id);
      } else {
        setSelectedAhjId("");
      }
    }

    // Populate editable fields from project
    setPanelType(selectedProject.panel_name || "");
    setPanelCount(String(selectedProject.panel_count || ""));
    setInverterType(selectedProject.inverter_name || "");
    setInverterCount(String(selectedProject.inverter_count || ""));
    setRoofMaterial(selectedProject.roof_material || "");

    // Battery: prefer stored values, fallback to extracting from adders
    if (selectedProject.battery_type) {
      setBatteryType(selectedProject.battery_type);
      setBatteryCount(String(selectedProject.battery_count || ""));
    } else {
      const extracted = extractBatteryFromAdders(selectedProject.adders);
      if (extracted) {
        setBatteryType(extracted.type);
        setBatteryCount(String(extracted.count));
      } else {
        setBatteryType("");
        setBatteryCount("");
      }
    }
  }, [selectedProjectId]);

  // Populate AHJ fields when AHJ changes
  useEffect(() => {
    if (selectedAhj) {
      setNecCode(selectedAhj.nec || "");
      setIbcCode(selectedAhj.ibc || "");
      // Build special instructions from AHJ permit/plan set requirements
      const instrParts: string[] = [];
      if (selectedAhj.other_permit_requirements) {
        instrParts.push(`Other Permit Requirements: ${selectedAhj.other_permit_requirements}`);
      }
      if (selectedAhj.plan_set_requirements) {
        instrParts.push(`Plan Set Requirements: ${selectedAhj.plan_set_requirements}`);
      }
      if (selectedAhj.notes) {
        instrParts.push(selectedAhj.notes);
      }
      setSpecialInstructions(instrParts.join("\n\n"));
    } else {
      setNecCode("");
      setIbcCode("");
      setSpecialInstructions("");
    }
  }, [selectedAhjId]);

  const filteredProjects = useMemo(() => {
    if (!projectSearch) return projects;
    const q = projectSearch.toLowerCase();
    return projects.filter(p => {
      const name = p.customers ? `${p.customers.first_name} ${p.customers.last_name}`.toLowerCase() : "";
      const addr = (p.address || "").toLowerCase();
      return name.includes(q) || addr.includes(q);
    });
  }, [projects, projectSearch]);

  const generatedOutput = useMemo(() => {
    const lines: string[] = [];
    if (ibcCode) lines.push(`IBC Code: ${ibcCode}`);
    if (necCode) lines.push(`NEC Code: ${necCode}`);
    if (panelCount) lines.push(`Panel Count: ${panelCount}`);
    if (panelType) lines.push(`Panel Type: ${panelType}`);
    if (inverterCount) lines.push(`Inverter Count: ${inverterCount}`);
    if (inverterType) lines.push(`Inverter Type: ${inverterType}`);
    if (batteryCount) lines.push(`Battery Count: ${batteryCount}`);
    if (batteryType) lines.push(`Battery Type: ${batteryType}`);
    if (roofMaterial) lines.push(`Roof Material: ${roofMaterial}`);
    if (specialInstructions) lines.push(`\nSpecial Instructions:\n${specialInstructions}`);
    return lines.join("\n");
  }, [ibcCode, necCode, panelCount, panelType, inverterCount, inverterType, batteryCount, batteryType, roofMaterial, specialInstructions]);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(generatedOutput);
    setCopied(true);
    toast.success("Copied to clipboard");
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSave = async () => {
    if (!selectedProjectId) return;
    setSaving(true);
    const { error } = await supabase
      .from("projects")
      .update({
        panel_name: panelType || null,
        panel_count: panelCount ? parseInt(panelCount) : null,
        inverter_name: inverterType || null,
        inverter_count: inverterCount ? parseInt(inverterCount) : null,
        battery_type: batteryType || null,
        battery_count: batteryCount ? parseInt(batteryCount) : null,
        roof_material: roofMaterial || null,
      })
      .eq("id", selectedProjectId);

    if (error) {
      toast.error("Failed to save changes");
    } else {
      toast.success("Project updated");
    }
    setSaving(false);
  };

  const customerLabel = (p: ProjectRecord) => {
    const name = p.customers ? `${p.customers.first_name} ${p.customers.last_name}` : "Unknown";
    const addr = p.address || p.customers?.address || "";
    return `${name} — ${addr}`;
  };

  return (
    <MainLayout>
      <div className="p-4 md:p-8 max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex items-center gap-3 mb-6">
          <div className="p-2 rounded-lg bg-primary/10">
            <FileText className="w-6 h-6 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-foreground">Plan Set Generator</h1>
            <p className="text-sm text-muted-foreground">Generate engineer instructions for solar plan set design</p>
          </div>
        </div>

        {/* Top Selectors */}
        <Card className="mb-6">
          <CardContent className="pt-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Project Selector */}
              <div className="space-y-2">
                <Label className="text-sm font-medium">Active Install</Label>
                <Select value={selectedProjectId} onValueChange={setSelectedProjectId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select an active install..." />
                  </SelectTrigger>
                  <SelectContent>
                    <div className="px-2 pb-2">
                      <Input
                        placeholder="Search by name or address..."
                        value={projectSearch}
                        onChange={e => setProjectSearch(e.target.value)}
                        className="h-8"
                      />
                    </div>
                    {filteredProjects.map(p => (
                      <SelectItem key={p.id} value={p.id}>
                        <span className="truncate">{customerLabel(p)}</span>
                      </SelectItem>
                    ))}
                    {filteredProjects.length === 0 && (
                      <p className="text-sm text-muted-foreground px-2 py-1">No projects found</p>
                    )}
                  </SelectContent>
                </Select>
              </div>

              {/* AHJ Selector */}
              <div className="space-y-2">
                <Label className="text-sm font-medium">AHJ / Jurisdiction</Label>
                <Select value={selectedAhjId} onValueChange={setSelectedAhjId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select AHJ..." />
                  </SelectTrigger>
                  <SelectContent>
                    {ahjRecords.map(a => {
                      const ahjType = a.ahj_type || 'City';
                      return (
                        <SelectItem key={a.id} value={a.id}>
                          <span className="flex items-center gap-2">
                            {a.ahj_name || a.city}
                            <Badge variant="outline" className={cn(
                              "text-[10px] px-1.5 py-0 h-4 font-medium",
                              ahjType === 'City' && "bg-blue-500/10 text-blue-600 border-blue-300",
                              ahjType === 'County' && "bg-amber-500/10 text-amber-600 border-amber-300",
                              ahjType === 'Village' && "bg-emerald-500/10 text-emerald-600 border-emerald-300",
                            )}>
                              {ahjType}
                            </Badge>
                          </span>
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
                {selectedProject && selectedAhj && (
                  <p className="text-xs text-muted-foreground">
                    Auto-matched from project city. Override above if needed.
                  </p>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {selectedProjectId ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Left Panel - Editable Fields */}
            <Card>
              <CardHeader className="pb-4">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Zap className="w-4 h-4 text-primary" />
                  Project &amp; AHJ Data
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground">Panel Type</Label>
                    <Input value={panelType} onChange={e => setPanelType(e.target.value)} placeholder="e.g. JinkoSolar JKM390M" />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground">Panel Count</Label>
                    <Input type="number" value={panelCount} onChange={e => setPanelCount(e.target.value)} placeholder="0" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground">Inverter Type</Label>
                    <Input value={inverterType} onChange={e => setInverterType(e.target.value)} placeholder="e.g. Enphase IQ 8+" />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground">Inverter Count</Label>
                    <Input type="number" value={inverterCount} onChange={e => setInverterCount(e.target.value)} placeholder="0" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground">Battery Type</Label>
                    <Input value={batteryType} onChange={e => setBatteryType(e.target.value)} placeholder="e.g. IQ Battery 5P" />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground">Battery Count</Label>
                    <Input type="number" value={batteryCount} onChange={e => setBatteryCount(e.target.value)} placeholder="0" />
                  </div>
                </div>

                <Separator />

                <div className="space-y-1.5">
                  <Label className="text-xs text-muted-foreground">Roof Material</Label>
                  <Input value={roofMaterial} onChange={e => setRoofMaterial(e.target.value)} placeholder="e.g. ASPHALT_SHINGLES" />
                </div>

                <Separator />

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground">IBC Code</Label>
                    <Input value={ibcCode} onChange={e => setIbcCode(e.target.value)} placeholder="e.g. 2023" />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs text-muted-foreground">NEC Code</Label>
                    <Input value={necCode} onChange={e => setNecCode(e.target.value)} placeholder="e.g. 2022" />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs text-muted-foreground">Special Instructions</Label>
                  <Textarea
                    value={specialInstructions}
                    onChange={e => setSpecialInstructions(e.target.value)}
                    placeholder="Any special notes for engineers..."
                    rows={3}
                  />
                </div>

                <Button onClick={handleSave} disabled={saving} className="w-full">
                  {saving ? "Saving..." : "Save to Project"}
                </Button>
              </CardContent>
            </Card>

            {/* Right Panel - Live Output */}
            <Card>
              <CardHeader className="pb-4">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg">Engineering Instructions</CardTitle>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleCopy}
                    disabled={!generatedOutput}
                    className="gap-2"
                  >
                    {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    {copied ? "Copied!" : "Copy"}
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {selectedProject?.customers && (
                  <div className="mb-4 p-3 rounded-lg bg-muted/50 border border-border">
                    <p className="text-sm font-medium text-foreground">
                      {selectedProject.customers.first_name} {selectedProject.customers.last_name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {selectedProject.address || selectedProject.customers.address}
                      {selectedProject.city && `, ${selectedProject.city}`}
                      {selectedProject.state && `, ${selectedProject.state}`}
                    </p>
                    {selectedProject.system_size && (
                      <Badge variant="secondary" className="mt-1 text-xs">
                        {selectedProject.system_size} kW
                      </Badge>
                    )}
                  </div>
                )}

                <pre className="whitespace-pre-wrap font-mono text-sm bg-background border border-border rounded-lg p-4 min-h-[300px] text-foreground leading-relaxed">
                  {generatedOutput || "Select a project to generate instructions..."}
                </pre>
              </CardContent>
            </Card>
          </div>
        ) : (
          <Card>
            <CardContent className="py-16 text-center">
              <Search className="w-12 h-12 text-muted-foreground/50 mx-auto mb-3" />
              <p className="text-muted-foreground">Select an active install above to generate engineer instructions</p>
            </CardContent>
          </Card>
        )}
      </div>
    </MainLayout>
  );
}
