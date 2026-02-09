import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Loader2, CheckCircle2, Clock, ChevronRight } from 'lucide-react';
import {
  getPermittingStatus,
  getPermittingStatusLabel,
  getVisibleRequirements,
  isCompleteEnabled,
  type RequirementDef,
} from '@/lib/permittingWorkflow';

interface MilestoneRequirement {
  id: string;
  requirement_key: string;
  requirement_type: string;
  label: string;
  options: unknown;
  value_json: unknown;
  is_required: boolean;
  is_complete: boolean;
  sort_order: number;
}

interface MilestoneRequirementsCardProps {
  department: string;
  statusKey: string | undefined;
  requirements: MilestoneRequirement[];
  canEdit: boolean;
  transitioning: boolean;
  onUpdateRequirement: (id: string, valueJson: unknown, isComplete: boolean) => Promise<void>;
  onComplete: () => void;
  onDepartmentChange: (dept: string) => void;
  ahjRecords?: Array<{ id: string; city: string; county: string; state: string }>;
}

export function MilestoneRequirementsCard({
  department,
  statusKey,
  requirements,
  canEdit,
  transitioning,
  onUpdateRequirement,
  onComplete,
  onDepartmentChange,
  ahjRecords = [],
}: MilestoneRequirementsCardProps) {
  // Build values map from requirements
  const values: Record<string, unknown> = {};
  requirements.forEach(req => {
    values[req.requirement_key] = req.value_json;
  });

  const statusDef = department === 'Permitting' && statusKey
    ? getPermittingStatus(statusKey)
    : undefined;

  const statusLabel = statusKey
    ? (department === 'Permitting' ? getPermittingStatusLabel(statusKey) : statusKey.replace(/_/g, ' '))
    : 'Not initialized';

  // Get visible requirements based on current values
  const visibleReqDefs = statusDef ? getVisibleRequirements(statusDef, values) : [];
  const visibleReqKeys = new Set(visibleReqDefs.map(r => r.key));

  // Filter DB requirements to only show visible ones
  const visibleRequirements = requirements.filter(r => visibleReqKeys.has(r.requirement_key));

  const completeEnabled = statusKey ? isCompleteEnabled(statusKey, values) : false;
  const noManualComplete = statusDef?.transition.noManualComplete;
  const waitingMessage = statusDef?.transition.waitingMessage;

  const getDropdownOptions = (req: MilestoneRequirement, def?: RequirementDef): string[] => {
    // Special case: AHJ selection dropdown
    if (req.requirement_key === 'ahj_selection' && ahjRecords.length > 0) {
      return ahjRecords.map(a => `${a.city}, ${a.county}, ${a.state}`);
    }
    // Use definition options
    if (def?.options && def.options.length > 0) return def.options;
    // Fallback to DB options
    if (req.options && typeof req.options === 'object' && 'values' in req.options) {
      return (req.options as { values: string[] }).values;
    }
    return [];
  };

  const handleCheckboxChange = async (req: MilestoneRequirement, checked: boolean) => {
    await onUpdateRequirement(req.id, { checked }, checked);
  };

  const handleDropdownChange = async (req: MilestoneRequirement, selected: string) => {
    await onUpdateRequirement(req.id, { selected }, selected !== '');
  };

  const handleDateChange = async (req: MilestoneRequirement, date: string) => {
    await onUpdateRequirement(req.id, { date }, date !== '');
  };

  const handleTextChange = async (req: MilestoneRequirement, text: string) => {
    await onUpdateRequirement(req.id, { text }, text.trim() !== '');
  };

  return (
    <Card className="h-fit">
      <CardHeader className="pb-2 pt-3 px-4">
        <CardTitle className="text-base font-semibold">Milestone Requirements</CardTitle>
        {/* Department tabs */}
        <Tabs value={department} onValueChange={onDepartmentChange} className="mt-2">
          <TabsList className="h-8">
            <TabsTrigger value="Permitting" className="text-xs px-3 h-7">Permitting</TabsTrigger>
            <TabsTrigger value="Install" className="text-xs px-3 h-7">Install</TabsTrigger>
            <TabsTrigger value="Funding" className="text-xs px-3 h-7">Funding</TabsTrigger>
          </TabsList>
        </Tabs>
      </CardHeader>
      <CardContent className="px-4 pb-3 space-y-3">
        {/* Current status label */}
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="text-xs">
            {statusLabel}
          </Badge>
        </div>

        {/* No status initialized */}
        {!statusKey && (
          <p className="text-sm text-muted-foreground">
            Status not yet initialized for this department.
          </p>
        )}

        {/* Waiting message for no-manual-complete statuses */}
        {statusKey && noManualComplete && waitingMessage && (
          <div className="flex items-center gap-2 p-3 rounded-lg bg-muted/50 border">
            <Clock className="w-4 h-4 text-muted-foreground flex-shrink-0" />
            <p className="text-sm text-muted-foreground">{waitingMessage}</p>
          </div>
        )}

        {/* Auto-complete trigger message */}
        {statusKey && noManualComplete && !waitingMessage && statusDef?.transition.autoCompleteTrigger && (
          <div className="flex items-center gap-2 p-3 rounded-lg bg-muted/50 border">
            <Clock className="w-4 h-4 text-muted-foreground flex-shrink-0" />
            <p className="text-sm text-muted-foreground">
              Pending action from the {statusDef.transition.autoCompleteTrigger.department} Department
            </p>
          </div>
        )}

        {/* Terminal state */}
        {statusKey === 'PTO_GRANTED' && (
          <div className="flex items-center gap-2 p-3 rounded-lg bg-primary/10 border border-primary/20">
            <CheckCircle2 className="w-4 h-4 text-primary flex-shrink-0" />
            <p className="text-sm text-primary font-medium">Permitting Complete — PTO Granted</p>
          </div>
        )}

        {/* Requirements list */}
        {visibleRequirements.length > 0 && (
          <div className="space-y-3">
            {visibleRequirements.map(req => {
              const def = visibleReqDefs.find(d => d.key === req.requirement_key);
              const currentValue = req.value_json as Record<string, unknown> | null;
              
              return (
                <div key={req.id} className="space-y-1">
                  {req.requirement_type === 'checkbox' && (
                    <div className="flex items-start gap-3 p-2 rounded hover:bg-muted/30">
                      <Checkbox
                        checked={currentValue?.checked === true}
                        onCheckedChange={(checked) => handleCheckboxChange(req, checked === true)}
                        disabled={!canEdit}
                        className="mt-0.5"
                      />
                      <label className="text-sm leading-tight cursor-pointer">
                        {req.label}
                        {req.is_required && <span className="text-destructive ml-1">*</span>}
                      </label>
                    </div>
                  )}

                  {req.requirement_type === 'dropdown' && (
                    <div className="space-y-1.5 p-2">
                      <label className="text-sm font-medium">
                        {req.label}
                        {req.is_required && <span className="text-destructive ml-1">*</span>}
                      </label>
                      <Select
                        value={(currentValue?.selected as string) || ''}
                        onValueChange={(val) => handleDropdownChange(req, val)}
                        disabled={!canEdit}
                      >
                        <SelectTrigger className="h-8 text-sm">
                          <SelectValue placeholder="Select..." />
                        </SelectTrigger>
                        <SelectContent>
                          {getDropdownOptions(req, def).map(opt => (
                            <SelectItem key={opt} value={opt}>{opt}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}

                  {req.requirement_type === 'date' && (
                    <div className="space-y-1.5 p-2">
                      <label className="text-sm font-medium">
                        {req.label}
                        {req.is_required && <span className="text-destructive ml-1">*</span>}
                      </label>
                      <Input
                        type="date"
                        value={(currentValue?.date as string) || ''}
                        onChange={(e) => handleDateChange(req, e.target.value)}
                        disabled={!canEdit}
                        className="h-8 text-sm"
                      />
                    </div>
                  )}

                  {req.requirement_type === 'text' && (
                    <div className="space-y-1.5 p-2">
                      <label className="text-sm font-medium">
                        {req.label}
                        {req.is_required && <span className="text-destructive ml-1">*</span>}
                      </label>
                      <Input
                        value={(currentValue?.text as string) || ''}
                        onChange={(e) => handleTextChange(req, e.target.value)}
                        disabled={!canEdit}
                        className="h-8 text-sm"
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Non-editor message */}
        {statusKey && !canEdit && visibleRequirements.length > 0 && (
          <div className="flex items-center gap-2 p-3 rounded-lg bg-muted/50 border">
            <Clock className="w-4 h-4 text-muted-foreground flex-shrink-0" />
            <p className="text-sm text-muted-foreground">
              Pending action from the {department} Department
            </p>
          </div>
        )}

        {/* Complete / Next button (editors only) */}
        {canEdit && statusKey && !noManualComplete && (
          <Button
            className="w-full gradient-valoa text-primary-foreground h-8 text-sm"
            onClick={onComplete}
            disabled={!completeEnabled || transitioning}
          >
            {transitioning ? (
              <Loader2 className="w-4 h-4 animate-spin mr-2" />
            ) : (
              <ChevronRight className="w-4 h-4 mr-2" />
            )}
            Complete / Next
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
