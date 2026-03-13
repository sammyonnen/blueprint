import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Building2, Phone, Clock, Globe, User, Pencil, X, Save } from "lucide-react";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface AHJRecord {
  id: string;
  city: string;
  county: string;
  state: string;
  contact_name: string | null;
  contact_phone: string | null;
  contact_email: string | null;
  average_permit_days: number | null;
  compliance_status: string | null;
  ahj_name?: string | null;
  ahj_type?: string | null;
  portal?: string | null;
  contact_department?: string | null;
  contact_extension?: string | null;
  biz_lic_required?: string | null;
  active_biz_lic?: string | null;
  biz_lic_exp_date?: string | null;
  contractor_lic_required?: string | null;
  active_contractor_lic?: string | null;
  contractor_lic_exp_date?: string | null;
  building_permit_required?: string | null;
  electrical_permit_required?: string | null;
  other_permit_requirements?: string | null;
  ibc?: string | null;
  nec?: string | null;
  structural_stamp?: string | null;
  electrical_stamp?: string | null;
  plan_set_requirements?: string | null;
  site_map_placard?: string | null;
  inspection_contact?: string | null;
  inspection_attendees?: string | null;
  rough_inspection?: string | null;
  final_inspection?: string | null;
  timeline?: string | null;
  inspection_requirements?: string | null;
  licensing_rules?: string | null;
  notes?: string | null;
}

interface AHJDetailPanelProps {
  ahj: AHJRecord | null;
  onUpdated?: () => void;
}

function DetailRow({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div className="flex justify-between items-start gap-4 py-1.5 border-b border-border/50 last:border-0">
      <span className="text-sm text-muted-foreground shrink-0">{label}</span>
      <span className="text-sm font-medium text-right">{value || '—'}</span>
    </div>
  );
}

function EditRow({ label, value, onChange, type = "text" }: { label: string; value: string; onChange: (v: string) => void; type?: string }) {
  return (
    <div className="flex flex-col gap-1 py-1.5 border-b border-border/50 last:border-0">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      {type === "textarea" ? (
        <Textarea value={value} onChange={e => onChange(e.target.value)} rows={2} className="text-sm" />
      ) : (
        <Input value={value} onChange={e => onChange(e.target.value)} className="text-sm h-8" type={type} />
      )}
    </div>
  );
}

export function AHJDetailPanel({ ahj, onUpdated }: AHJDetailPanelProps) {
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<Record<string, string>>({});

  useEffect(() => {
    setEditing(false);
  }, [ahj?.id]);

  const startEditing = () => {
    if (!ahj) return;
    setForm({
      ahj_type: ahj.ahj_type || '',
      city: ahj.city || '',
      county: ahj.county || '',
      state: ahj.state || '',
      portal: ahj.portal || '',
      contact_department: ahj.contact_department || '',
      contact_name: ahj.contact_name || '',
      contact_phone: ahj.contact_phone || '',
      contact_extension: ahj.contact_extension || '',
      contact_email: ahj.contact_email || '',
      biz_lic_required: ahj.biz_lic_required || '',
      active_biz_lic: ahj.active_biz_lic || '',
      biz_lic_exp_date: ahj.biz_lic_exp_date || '',
      contractor_lic_required: ahj.contractor_lic_required || '',
      active_contractor_lic: ahj.active_contractor_lic || '',
      contractor_lic_exp_date: ahj.contractor_lic_exp_date || '',
      timeline: ahj.timeline || (ahj.average_permit_days ? String(ahj.average_permit_days) : ''),
      building_permit_required: ahj.building_permit_required || '',
      electrical_permit_required: ahj.electrical_permit_required || '',
      other_permit_requirements: ahj.other_permit_requirements || '',
      ibc: ahj.ibc || '',
      nec: ahj.nec || '',
      structural_stamp: ahj.structural_stamp || '',
      electrical_stamp: ahj.electrical_stamp || '',
      plan_set_requirements: ahj.plan_set_requirements || '',
      site_map_placard: ahj.site_map_placard || '',
      inspection_contact: ahj.inspection_contact || '',
      inspection_attendees: ahj.inspection_attendees || '',
      rough_inspection: ahj.rough_inspection || '',
      final_inspection: ahj.final_inspection || '',
      notes: ahj.notes || '',
    });
    setEditing(true);
  };

  const handleSave = async () => {
    if (!ahj) return;
    setSaving(true);
    const { error } = await supabase.from('ahj_records').update({
      ahj_type: form.ahj_type || null,
      city: form.city || ahj.city,
      county: form.county || ahj.county,
      state: form.state || ahj.state,
      portal: form.portal || null,
      contact_department: form.contact_department || null,
      contact_name: form.contact_name || null,
      contact_phone: form.contact_phone || null,
      contact_extension: form.contact_extension || null,
      contact_email: form.contact_email || null,
      biz_lic_required: form.biz_lic_required || null,
      active_biz_lic: form.active_biz_lic || null,
      biz_lic_exp_date: form.biz_lic_exp_date || null,
      contractor_lic_required: form.contractor_lic_required || null,
      active_contractor_lic: form.active_contractor_lic || null,
      contractor_lic_exp_date: form.contractor_lic_exp_date || null,
      timeline: form.timeline || null,
      building_permit_required: form.building_permit_required || null,
      electrical_permit_required: form.electrical_permit_required || null,
      other_permit_requirements: form.other_permit_requirements || null,
      ibc: form.ibc || null,
      nec: form.nec || null,
      structural_stamp: form.structural_stamp || null,
      electrical_stamp: form.electrical_stamp || null,
      plan_set_requirements: form.plan_set_requirements || null,
      site_map_placard: form.site_map_placard || null,
      inspection_contact: form.inspection_contact || null,
      inspection_attendees: form.inspection_attendees || null,
      rough_inspection: form.rough_inspection || null,
      final_inspection: form.final_inspection || null,
      notes: form.notes || null,
      updated_at: new Date().toISOString(),
    }).eq('id', ahj.id);

    setSaving(false);
    if (error) {
      toast.error("Failed to save AHJ record");
    } else {
      toast.success("AHJ record updated");
      setEditing(false);
      onUpdated?.();
    }
  };

  const updateField = (key: string) => (val: string) => setForm(prev => ({ ...prev, [key]: val }));

  if (!ahj) {
    return (
      <Card className="lg:col-span-2">
        <CardContent className="flex items-center justify-center h-64 text-muted-foreground">
          <div className="text-center">
            <Building2 className="w-12 h-12 mx-auto mb-3 opacity-50" />
            <p>Select a city from the list to view details</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const portalUrl = ahj.portal && ahj.portal !== 'http://Yes' && ahj.portal.startsWith('http') ? ahj.portal : null;
  const ahjType = ahj.ahj_type || 'City';

  return (
    <Card className="lg:col-span-2">
      <CardHeader>
        <div className="flex items-start justify-between">
          <div>
            <CardTitle className="text-lg">{ahj.city}</CardTitle>
            <CardDescription className="mt-1">
              {ahj.county} · {ahj.state}
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className={cn(
              "text-[10px] px-1.5 py-0 h-5 font-medium",
              ahjType === 'City' && "bg-blue-500/10 text-blue-600 border-blue-300",
              ahjType === 'County' && "bg-amber-500/10 text-amber-600 border-amber-300",
              ahjType === 'Village' && "bg-emerald-500/10 text-emerald-600 border-emerald-300",
            )}>
              {ahjType}
            </Badge>
            {!editing ? (
              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={startEditing} title="Edit AHJ record">
                <Pencil className="w-4 h-4" />
              </Button>
            ) : (
              <div className="flex gap-1">
                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setEditing(false)} title="Cancel">
                  <X className="w-4 h-4" />
                </Button>
                <Button variant="default" size="icon" className="h-7 w-7" onClick={handleSave} disabled={saving} title="Save">
                  <Save className="w-4 h-4" />
                </Button>
              </div>
            )}
          </div>
        </div>
        {portalUrl && (
          <a href={portalUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-sm text-primary hover:underline mt-1">
            <Globe className="w-3.5 h-3.5" /> Portal
          </a>
        )}
        {ahj.portal && !portalUrl && ahj.portal !== 'http://Yes' && (
          <p className="text-sm text-muted-foreground mt-1">Portal: {ahj.portal}</p>
        )}
      </CardHeader>
      <CardContent className="space-y-5">
        {editing ? (
          <>
            {/* Edit Mode */}
            <div className="rounded-lg border bg-card p-4 space-y-1">
              <h4 className="font-semibold text-sm mb-2">General</h4>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs text-muted-foreground">AHJ Type</Label>
                  <Select value={form.ahj_type} onValueChange={updateField('ahj_type')}>
                    <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="Select type" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="City">City</SelectItem>
                      <SelectItem value="County">County</SelectItem>
                      <SelectItem value="Village">Village</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <EditRow label="Portal URL" value={form.portal} onChange={updateField('portal')} />
              </div>
            </div>

            <div className="rounded-lg border bg-card p-4 space-y-1">
              <h4 className="font-semibold text-sm flex items-center gap-2 mb-2"><User className="w-4 h-4 text-muted-foreground" /> Contact Info</h4>
              <EditRow label="Department" value={form.contact_department} onChange={updateField('contact_department')} />
              <EditRow label="Name" value={form.contact_name} onChange={updateField('contact_name')} />
              <EditRow label="Phone" value={form.contact_phone} onChange={updateField('contact_phone')} />
              <EditRow label="Extension" value={form.contact_extension} onChange={updateField('contact_extension')} />
              <EditRow label="Email" value={form.contact_email} onChange={updateField('contact_email')} />
            </div>

            <div className="rounded-lg border bg-card p-4 space-y-1">
              <h4 className="font-semibold text-sm flex items-center gap-2 mb-2"><Building2 className="w-4 h-4 text-muted-foreground" /> Licensing</h4>
              <EditRow label="Business License Required" value={form.biz_lic_required} onChange={updateField('biz_lic_required')} />
              <EditRow label="Active Business License" value={form.active_biz_lic} onChange={updateField('active_biz_lic')} />
              <EditRow label="Business License Exp. Date" value={form.biz_lic_exp_date} onChange={updateField('biz_lic_exp_date')} />
              <EditRow label="Contractors License Required" value={form.contractor_lic_required} onChange={updateField('contractor_lic_required')} />
              <EditRow label="Active Contractors License" value={form.active_contractor_lic} onChange={updateField('active_contractor_lic')} />
              <EditRow label="Contractors License Exp. Date" value={form.contractor_lic_exp_date} onChange={updateField('contractor_lic_exp_date')} />
            </div>

            <div className="rounded-lg border bg-card p-4 space-y-1">
              <h4 className="font-semibold text-sm flex items-center gap-2 mb-2"><Clock className="w-4 h-4 text-muted-foreground" /> Permits & Plans</h4>
              <EditRow label="Average Permit Timeline" value={form.timeline} onChange={updateField('timeline')} />
              <EditRow label="Building Permit Required" value={form.building_permit_required} onChange={updateField('building_permit_required')} />
              <EditRow label="Electrical/Solar Permit Required" value={form.electrical_permit_required} onChange={updateField('electrical_permit_required')} />
              <EditRow label="Other Permit Requirements" value={form.other_permit_requirements} onChange={updateField('other_permit_requirements')} type="textarea" />
              <EditRow label="IBC" value={form.ibc} onChange={updateField('ibc')} />
              <EditRow label="NEC" value={form.nec} onChange={updateField('nec')} />
              <EditRow label="Structural Stamp Required" value={form.structural_stamp} onChange={updateField('structural_stamp')} />
              <EditRow label="Electrical Stamp Required" value={form.electrical_stamp} onChange={updateField('electrical_stamp')} />
              <EditRow label="Plan Set Requirements" value={form.plan_set_requirements} onChange={updateField('plan_set_requirements')} type="textarea" />
              <EditRow label="Site Map Placard Required" value={form.site_map_placard} onChange={updateField('site_map_placard')} />
            </div>

            <div className="rounded-lg border bg-card p-4 space-y-1">
              <h4 className="font-semibold text-sm flex items-center gap-2 mb-2"><Phone className="w-4 h-4 text-muted-foreground" /> Inspections</h4>
              <EditRow label="Inspection Contact" value={form.inspection_contact} onChange={updateField('inspection_contact')} />
              <EditRow label="Inspection Attendee Required" value={form.inspection_attendees} onChange={updateField('inspection_attendees')} />
              <EditRow label="Rough Inspection Required" value={form.rough_inspection} onChange={updateField('rough_inspection')} />
              <EditRow label="Final Inspection Required" value={form.final_inspection} onChange={updateField('final_inspection')} />
            </div>

            <div className="rounded-lg border bg-card p-4 space-y-1">
              <h4 className="font-semibold text-sm mb-2">Notes</h4>
              <Textarea value={form.notes} onChange={e => updateField('notes')(e.target.value)} rows={3} />
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setEditing(false)}>Cancel</Button>
              <Button onClick={handleSave} disabled={saving}>{saving ? "Saving..." : "Save Changes"}</Button>
            </div>
          </>
        ) : (
          <>
            {/* View Mode */}
            <div className="rounded-lg border bg-card p-4 space-y-1">
              <h4 className="font-semibold text-sm flex items-center gap-2 mb-2"><User className="w-4 h-4 text-muted-foreground" /> Contact Info</h4>
              <DetailRow label="Department" value={ahj.contact_department} />
              <DetailRow label="Name" value={ahj.contact_name} />
              <DetailRow label="Phone" value={ahj.contact_phone} />
              <DetailRow label="Extension" value={ahj.contact_extension} />
              <DetailRow label="Email" value={ahj.contact_email} />
            </div>

            <div className="rounded-lg border bg-card p-4 space-y-1">
              <h4 className="font-semibold text-sm flex items-center gap-2 mb-2"><Building2 className="w-4 h-4 text-muted-foreground" /> Licensing</h4>
              <DetailRow label="Business License Required" value={ahj.biz_lic_required} />
              <DetailRow label="Active Business License" value={ahj.active_biz_lic} />
              <DetailRow label="Business License Exp. Date" value={ahj.biz_lic_exp_date} />
              <DetailRow label="Contractors License Required" value={ahj.contractor_lic_required} />
              <DetailRow label="Active Contractors License" value={ahj.active_contractor_lic} />
              <DetailRow label="Contractors License Exp. Date" value={ahj.contractor_lic_exp_date} />
            </div>

            <div className="rounded-lg border bg-card p-4 space-y-1">
              <h4 className="font-semibold text-sm flex items-center gap-2 mb-2"><Clock className="w-4 h-4 text-muted-foreground" /> Permits & Plans</h4>
              <DetailRow label="Average Permit Timeline" value={ahj.timeline || (ahj.average_permit_days ? `${ahj.average_permit_days} days` : null)} />
              <DetailRow label="Building Permit Required" value={ahj.building_permit_required} />
              <DetailRow label="Electrical/Solar Permit Required" value={ahj.electrical_permit_required} />
              <DetailRow label="Other Permit Requirements" value={ahj.other_permit_requirements} />
              <div className="border-t border-border/50 my-2" />
              <DetailRow label="IBC" value={ahj.ibc} />
              <DetailRow label="NEC" value={ahj.nec} />
              <DetailRow label="Structural Stamp Required" value={ahj.structural_stamp} />
              <DetailRow label="Electrical Stamp Required" value={ahj.electrical_stamp} />
              <DetailRow label="Plan Set Requirements" value={ahj.plan_set_requirements} />
              <DetailRow label="Site Map Placard Required" value={ahj.site_map_placard} />
            </div>

            <div className="rounded-lg border bg-card p-4 space-y-1">
              <h4 className="font-semibold text-sm flex items-center gap-2 mb-2"><Phone className="w-4 h-4 text-muted-foreground" /> Inspections</h4>
              <DetailRow label="Inspection Contact" value={ahj.inspection_contact} />
              <DetailRow label="Inspection Attendee Required" value={ahj.inspection_attendees} />
              <DetailRow label="Rough Inspection Required" value={ahj.rough_inspection} />
              <DetailRow label="Final Inspection Required" value={ahj.final_inspection} />
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
