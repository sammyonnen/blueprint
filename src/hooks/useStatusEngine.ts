import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';
import {
  getPermittingStatus,
  isCompleteEnabled,
  resolveTransition,
  canEditDepartment,
  PERMITTING_STATUS_KEYS,
  type PermittingStatusKey,
} from '@/lib/permittingWorkflow';

interface DepartmentStatus {
  id: string;
  project_id: string;
  department: string;
  current_status_key: string;
  status_started_at: string;
  metadata_json: Record<string, unknown>;
}

interface MilestoneRequirement {
  department: string;
  status_key: string;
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

interface AuditLogEntry {
  id: string;
  created_at: string;
  source: string;
  department: string;
  from_status_key: string | null;
  to_status_key: string;
  reason: string | null;
  triggered_by_user_id: string | null;
}

export function useStatusEngine(projectId: string | null) {
  const { user, roles } = useAuth();
  const { toast } = useToast();
  
  const [departmentStatuses, setDepartmentStatuses] = useState<DepartmentStatus[]>([]);
  const [requirements, setRequirements] = useState<MilestoneRequirement[]>([]);
  const [auditLog, setAuditLog] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [transitioning, setTransitioning] = useState(false);
  const [selectedDepartment, setSelectedDepartment] = useState<string>('Permitting');

  const fetchData = useCallback(async () => {
    if (!projectId) return;
    setLoading(true);
    try {
      // Fetch department statuses
      const { data: statuses, error: statusError } = await supabase
        .from('project_department_status')
        .select('*')
        .eq('project_id', projectId);
      
      if (statusError) throw statusError;
      setDepartmentStatuses((statuses || []) as unknown as DepartmentStatus[]);

      // Fetch requirements for current department
      const { data: reqs, error: reqError } = await supabase
        .from('project_milestone_requirements')
        .select('*')
        .eq('project_id', projectId)
        .order('sort_order', { ascending: true });
      
      if (reqError) throw reqError;
      setRequirements((reqs || []) as unknown as MilestoneRequirement[]);

      // Fetch audit log
      const { data: logs, error: logError } = await supabase
        .from('project_status_audit_log')
        .select('*')
        .eq('project_id', projectId)
        .order('created_at', { ascending: false })
        .limit(50);
      
      if (logError) throw logError;
      setAuditLog((logs || []) as unknown as AuditLogEntry[]);
    } catch (error) {
      console.error('Error fetching status engine data:', error);
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const getDepartmentStatus = useCallback((department: string): DepartmentStatus | undefined => {
    return departmentStatuses.find(s => s.department === department);
  }, [departmentStatuses]);

  const getDepartmentRequirements = useCallback((department: string, statusKey: string): MilestoneRequirement[] => {
    return requirements.filter(r => r.department === department && r.status_key === statusKey);
  }, [requirements]);

  /** Initialize department status if not yet created */
  const initializeDepartment = useCallback(async (department: string, initialStatusKey: string) => {
    if (!projectId) return;
    
    const existing = getDepartmentStatus(department);
    if (existing) return;

    try {
      // Create department status
      const { error: statusError } = await supabase
        .from('project_department_status')
        .insert({
          project_id: projectId,
          department,
          current_status_key: initialStatusKey,
        });
      
      if (statusError) throw statusError;

      // Generate requirements for initial status
      await generateRequirements(projectId, department, initialStatusKey);

      // Create audit log
      await supabase.from('project_status_audit_log').insert({
        project_id: projectId,
        source: 'system',
        department,
        to_status_key: initialStatusKey,
        reason: `Initialized ${department} department`,
        triggered_by_user_id: user?.id || null,
      });

      await fetchData();
    } catch (error) {
      console.error('Error initializing department:', error);
      toast({ title: 'Error initializing department status', variant: 'destructive' });
    }
  }, [projectId, getDepartmentStatus, user, fetchData, toast]);

  /** Generate requirements in DB for a given status */
  const generateRequirements = async (projId: string, department: string, statusKey: string) => {
    // Clear existing requirements for this department
    await supabase
      .from('project_milestone_requirements')
      .delete()
      .eq('project_id', projId)
      .eq('department', department);

    if (department === 'Permitting') {
      const statusDef = getPermittingStatus(statusKey);
      if (!statusDef || statusDef.requirements.length === 0) return;

      const reqInserts = statusDef.requirements.map((req, idx) => ({
        project_id: projId,
        department,
        status_key: statusKey,
        requirement_key: req.key,
        requirement_type: req.type,
        label: req.label,
        options: req.options ? { values: req.options } : null,
        is_required: req.isRequired,
        sort_order: idx,
      }));

      const { error } = await supabase
        .from('project_milestone_requirements')
        .insert(reqInserts);
      
      if (error) console.error('Error generating requirements:', error);
    }
  };

  /** Update a requirement value */
  const updateRequirement = useCallback(async (requirementId: string, valueJson: unknown, isComplete: boolean) => {
    try {
      const { error } = await supabase
        .from('project_milestone_requirements')
        .update({ value_json: valueJson as any, is_complete: isComplete })
        .eq('id', requirementId);
      
      if (error) throw error;
      await fetchData();
    } catch (error) {
      console.error('Error updating requirement:', error);
      toast({ title: 'Error updating requirement', variant: 'destructive' });
    }
  }, [fetchData, toast]);

  /** Complete current status and advance to next */
  const completeAndAdvance = useCallback(async (department: string) => {
    if (!projectId || !user) return;
    
    const deptStatus = getDepartmentStatus(department);
    if (!deptStatus) return;

    const currentKey = deptStatus.current_status_key;
    
    // Build values map from requirements
    const deptReqs = getDepartmentRequirements(department, currentKey);
    const values: Record<string, unknown> = {};
    deptReqs.forEach(req => {
      values[req.requirement_key] = req.value_json;
    });

    // Check if complete is enabled
    if (!isCompleteEnabled(currentKey, values)) {
      toast({ title: 'Requirements not met', description: 'Complete all required items first.', variant: 'destructive' });
      return;
    }

    // Resolve transition
    const result = resolveTransition(currentKey, values);
    if (!result) {
      toast({ title: 'No transition defined', variant: 'destructive' });
      return;
    }

    setTransitioning(true);
    try {
      // Update department status
      const { error: updateError } = await supabase
        .from('project_department_status')
        .update({
          current_status_key: result.nextStatus,
          status_started_at: new Date().toISOString(),
          status_completed_at: null,
          last_completed_by_user_id: user.id,
          last_completed_by_role: roles[0] || null,
          metadata_json: values as any,
        })
        .eq('id', deptStatus.id);
      
      if (updateError) throw updateError;

      // Write audit log
      await supabase.from('project_status_audit_log').insert({
        project_id: projectId,
        source: 'user',
        department,
        from_status_key: currentKey,
        to_status_key: result.nextStatus,
        reason: result.auditReason,
        triggered_by_user_id: user.id,
        metadata_json: values as any,
      });

      // Post activity feed if specified (e.g., shutoff scheduled)
      if (currentKey === 'SCHEDULE_SHUTOFF') {
        const shutoffReq = values.shutoff_required;
        const isYes = shutoffReq && typeof shutoffReq === 'object' && 'selected' in shutoffReq && (shutoffReq as any).selected === 'Yes';
        if (isYes) {
          const dateVal = values.shutoff_date;
          const dateStr = dateVal && typeof dateVal === 'object' && 'date' in dateVal ? (dateVal as any).date : '';
          if (dateStr) {
            await supabase.from('activities').insert({
              project_id: projectId,
              activity_type: 'system',
              content: `Shutoff scheduled for ${dateStr}`,
            });
          }
        }
      }

      // Execute cross-department effects
      for (const effect of result.crossDeptEffects) {
        const targetDept = getDepartmentStatus(effect.department);
        if (targetDept) {
          if (effect.fromStatus && targetDept.current_status_key !== effect.fromStatus) {
            continue; // Skip if the target is not in the expected status
          }
          
          await supabase
            .from('project_department_status')
            .update({
              current_status_key: effect.toStatus,
              status_started_at: new Date().toISOString(),
            })
            .eq('id', targetDept.id);

          await supabase.from('project_status_audit_log').insert({
            project_id: projectId,
            source: 'system',
            department: effect.department,
            from_status_key: targetDept.current_status_key,
            to_status_key: effect.toStatus,
            reason: `Cross-department effect from ${department} completing ${currentKey}`,
            triggered_by_user_id: user.id,
          });

          // Regenerate requirements for the affected department
          await generateRequirements(projectId, effect.department, effect.toStatus);
        }
      }

      // Handle P9 PENDING_INSTALL cross-dept trigger on entry
      if (result.nextStatus === 'PENDING_INSTALL') {
        const installStatus = getDepartmentStatus('Install');
        if (installStatus && installStatus.current_status_key === 'PENDING_PERMIT') {
          await supabase
            .from('project_department_status')
            .update({
              current_status_key: 'ASSIGN_SCHEDULE_INSTALL',
              status_started_at: new Date().toISOString(),
            })
            .eq('id', installStatus.id);

          await supabase.from('project_status_audit_log').insert({
            project_id: projectId,
            source: 'system',
            department: 'Install',
            from_status_key: 'PENDING_PERMIT',
            to_status_key: 'ASSIGN_SCHEDULE_INSTALL',
            reason: 'Permitting entered Pending Install',
            triggered_by_user_id: user.id,
          });

          await generateRequirements(projectId, 'Install', 'ASSIGN_SCHEDULE_INSTALL');
        }
      }

      // Generate requirements for new status
      await generateRequirements(projectId, department, result.nextStatus);

      toast({ title: 'Status advanced', description: `Moved to ${result.nextStatus.replace(/_/g, ' ')}` });
      await fetchData();
    } catch (error) {
      console.error('Error completing status:', error);
      toast({ title: 'Error advancing status', variant: 'destructive' });
    } finally {
      setTransitioning(false);
    }
  }, [projectId, user, roles, getDepartmentStatus, getDepartmentRequirements, fetchData, toast]);

  const canEdit = useCallback((department: string): boolean => {
    return canEditDepartment(department, roles);
  }, [roles]);

  return {
    departmentStatuses,
    requirements,
    auditLog,
    loading,
    transitioning,
    selectedDepartment,
    setSelectedDepartment,
    getDepartmentStatus,
    getDepartmentRequirements,
    initializeDepartment,
    updateRequirement,
    completeAndAdvance,
    canEdit,
    fetchData,
  };
}
