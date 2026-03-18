import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';
import {
  getPermittingStatus,
  getVisibleRequirements,
  isCompleteEnabledGeneric,
  resolveTransitionGeneric,
  canEditDepartment,
  PERMITTING_STATUS_KEYS,
  type PermittingStatusKey,
  type StatusDef,
} from '@/lib/permittingWorkflow';
import {
  determineFundingTrack,
  getFundingStatus,
  getFundingStatuses,
  getInitialFundingStatus,
  type FundingTrack,
} from '@/lib/fundingWorkflow';
import { getInstallStatus } from '@/lib/installWorkflow';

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
  const [fundingTrack, setFundingTrack] = useState<FundingTrack>('unknown');

  const fetchData = useCallback(async () => {
    if (!projectId) return;
    setLoading(true);
    try {
      const [statusRes, reqRes, logRes, projRes] = await Promise.all([
        supabase.from('project_department_status').select('*').eq('project_id', projectId),
        supabase.from('project_milestone_requirements').select('*').eq('project_id', projectId).order('sort_order', { ascending: true }),
        supabase.from('project_status_audit_log').select('*').eq('project_id', projectId).order('created_at', { ascending: false }).limit(50),
        supabase.from('projects').select('finance_type, lender').eq('id', projectId).maybeSingle(),
      ]);

      if (statusRes.error) throw statusRes.error;
      setDepartmentStatuses((statusRes.data || []) as unknown as DepartmentStatus[]);

      if (reqRes.error) throw reqRes.error;
      setRequirements((reqRes.data || []) as unknown as MilestoneRequirement[]);

      if (logRes.error) throw logRes.error;
      setAuditLog((logRes.data || []) as unknown as AuditLogEntry[]);

      // Determine funding track
      if (projRes.data) {
        setFundingTrack(determineFundingTrack(projRes.data.finance_type, projRes.data.lender));
      }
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

  /** Get the StatusDef for a department's current status */
  const getStatusDef = useCallback((department: string, statusKey: string): StatusDef | undefined => {
    if (department === 'Permitting') return getPermittingStatus(statusKey);
    if (department === 'Funding') return getFundingStatus(fundingTrack, statusKey);
    if (department === 'Install') return getInstallStatus(statusKey);
    return undefined;
  }, [fundingTrack]);

  /** Initialize department status if not yet created */
  const initializeDepartment = useCallback(async (department: string, initialStatusKey: string) => {
    if (!projectId) return;
    
    const existing = getDepartmentStatus(department);
    if (existing) return;

    try {
      const { error: statusError } = await supabase
        .from('project_department_status')
        .insert({
          project_id: projectId,
          department,
          current_status_key: initialStatusKey,
        });
      
      if (statusError) throw statusError;

      await generateRequirements(projectId, department, initialStatusKey);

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
    await supabase
      .from('project_milestone_requirements')
      .delete()
      .eq('project_id', projId)
      .eq('department', department);

    let statusDef: StatusDef | undefined;
    if (department === 'Permitting') {
      statusDef = getPermittingStatus(statusKey);
    } else if (department === 'Funding') {
      statusDef = getFundingStatus(fundingTrack, statusKey);
    } else if (department === 'Install') {
      statusDef = getInstallStatus(statusKey);
    }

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
    const statusDef = getStatusDef(department, currentKey);
    if (!statusDef) return;
    
    // Build values map from requirements
    const deptReqs = getDepartmentRequirements(department, currentKey);
    const values: Record<string, unknown> = {};
    deptReqs.forEach(req => {
      values[req.requirement_key] = req.value_json;
    });

    // Check if complete is enabled
    if (!isCompleteEnabledGeneric(statusDef, values)) {
      toast({ title: 'Requirements not met', description: 'Complete all required items first.', variant: 'destructive' });
      return;
    }

    // Resolve transition
    const result = resolveTransitionGeneric(statusDef, values);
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

      // Fire milestone notifications for ALL status transitions
      // Build the prefixed milestone key: e.g. "INSTALL_READY_FOR_INSPECTION", "PERMITTING_PTO_GRANTED", "FUNDING_LR_COMPLETE"
      let milestonePrefix = '';
      if (department === 'Install') {
        milestonePrefix = 'INSTALL_';
      } else if (department === 'Permitting') {
        milestonePrefix = 'PERMITTING_';
      } else if (department === 'Funding') {
        milestonePrefix = fundingTrack === 'lightreach' ? 'FUNDING_LR_' : 'FUNDING_EF_';
      }
      const milestoneKey = milestonePrefix + result.nextStatus;

      // Also fire legacy keys for backward compatibility
      const legacyMap: Record<string, string> = {
        'INSTALL_REVIEW_SITE_SURVEY': 'SITE_SURVEY_COMPLETE',
        'INSTALL_READY_FOR_INSPECTION': 'INSTALL_COMPLETE',
        'INSTALL_PENDING_UTILITY_SUBMISSION': 'INSPECTION_PASSED',
        'INSTALL_AHJ_INSPECTION_FAILED': 'INSPECTION_FAILED',
        'PERMITTING_PERMIT_APPROVED': 'PERMIT_APPROVED',
        'PERMITTING_PTO_GRANTED': 'PTO_APPROVED',
      };
      const legacyKey = legacyMap[milestoneKey] 
        || (department === 'Funding' && result.nextStatus === 'COMPLETE' ? 'FUNDING_COMPLETE' : null);

      // Get customer_id for this project
      const { data: proj } = await supabase
        .from('projects')
        .select('customer_id')
        .eq('id', projectId)
        .maybeSingle();

      if (proj?.customer_id) {
        import('@/lib/milestoneNotifications').then(({ fireMilestoneNotification }) => {
          // Fire new prefixed key
          fireMilestoneNotification(milestoneKey, proj.customer_id, projectId);
          // Fire legacy key if it exists (for users still on old preferences)
          if (legacyKey) {
            fireMilestoneNotification(legacyKey, proj.customer_id, projectId);
          }
        });
      }

      // Post activity message if specified (rejections)
      if (result.activityMessage) {
        // Find rejection reason from values
        const rejectionKeys = Object.keys(values).filter(k => k.includes('rejection_reason'));
        let rejectionDetail = '';
        for (const rk of rejectionKeys) {
          const val = values[rk];
          if (val && typeof val === 'object' && 'text' in val) {
            rejectionDetail = (val as { text: string }).text;
            break;
          }
        }

        await supabase.from('activities').insert({
          project_id: projectId,
          activity_type: 'system',
          content: rejectionDetail
            ? `${result.activityMessage}: ${rejectionDetail}`
            : result.activityMessage,
        });
      }

      // Post shutoff activity (permitting-specific)
      if (department === 'Permitting' && currentKey === 'SCHEDULE_SHUTOFF') {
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
            continue;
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

          await generateRequirements(projectId, effect.department, effect.toStatus);
        }
      }

      // Handle Permitting P9 PENDING_INSTALL cross-dept trigger on entry
      if (department === 'Permitting' && result.nextStatus === 'PENDING_INSTALL') {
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

      // Handle cross-dept auto-advance triggers for Funding
      // Install READY_FOR_INSPECTION → Lightreach PENDING_INSTALL → SUBMIT_INSTALL_PACKAGE
      if (department === 'Install' && result.nextStatus === 'READY_FOR_INSPECTION') {
        const fundingStatus = getDepartmentStatus('Funding');
        if (fundingStatus && fundingStatus.current_status_key === 'PENDING_INSTALL' && fundingTrack === 'lightreach') {
          await supabase
            .from('project_department_status')
            .update({
              current_status_key: 'SUBMIT_INSTALL_PACKAGE',
              status_started_at: new Date().toISOString(),
            })
            .eq('id', fundingStatus.id);

          await supabase.from('project_status_audit_log').insert({
            project_id: projectId,
            source: 'system',
            department: 'Funding',
            from_status_key: 'PENDING_INSTALL',
            to_status_key: 'SUBMIT_INSTALL_PACKAGE',
            reason: 'Install reached Ready for Inspection; auto-advancing Funding',
            triggered_by_user_id: user.id,
          });

          await generateRequirements(projectId, 'Funding', 'SUBMIT_INSTALL_PACKAGE');
        }
      }

      // Permitting PTO_GRANTED → Lightreach PENDING_PTO → SUBMIT_ACTIVATION_PACKAGE
      // Permitting PTO_GRANTED → Install UTILITY_INSP_REQUESTED or UTILITY_REINSP_REQUESTED → PENDING_FUNDING_M3
      if (department === 'Permitting' && result.nextStatus === 'PTO_GRANTED') {
        const fundingStatus = getDepartmentStatus('Funding');
        if (fundingStatus && fundingStatus.current_status_key === 'PENDING_PTO' && fundingTrack === 'lightreach') {
          await supabase
            .from('project_department_status')
            .update({
              current_status_key: 'SUBMIT_ACTIVATION_PACKAGE',
              status_started_at: new Date().toISOString(),
            })
            .eq('id', fundingStatus.id);

          await supabase.from('project_status_audit_log').insert({
            project_id: projectId,
            source: 'system',
            department: 'Funding',
            from_status_key: 'PENDING_PTO',
            to_status_key: 'SUBMIT_ACTIVATION_PACKAGE',
            reason: 'Permitting reached PTO Granted; auto-advancing Funding',
            triggered_by_user_id: user.id,
          });

          await generateRequirements(projectId, 'Funding', 'SUBMIT_ACTIVATION_PACKAGE');
        }

        // Also advance Install to PENDING_FUNDING_M3 if at utility inspection stages
        const installStatus = getDepartmentStatus('Install');
        if (installStatus && ['UTILITY_INSP_REQUESTED', 'UTILITY_REINSP_REQUESTED'].includes(installStatus.current_status_key)) {
          const fromKey = installStatus.current_status_key;
          await supabase
            .from('project_department_status')
            .update({
              current_status_key: 'PENDING_FUNDING_M3',
              status_started_at: new Date().toISOString(),
            })
            .eq('id', installStatus.id);

          await supabase.from('project_status_audit_log').insert({
            project_id: projectId,
            source: 'system',
            department: 'Install',
            from_status_key: fromKey,
            to_status_key: 'PENDING_FUNDING_M3',
            reason: 'Permitting reached PTO Granted; auto-advancing Install to Pending Funding',
            triggered_by_user_id: user.id,
          });

          await generateRequirements(projectId, 'Install', 'PENDING_FUNDING_M3');
        }
      }

      // Permitting UTILITY_INSPECTION_FAILED → Install → UTILITY_INSPECTION_FAILED
      if (department === 'Permitting' && result.nextStatus === 'UTILITY_INSPECTION_FAILED') {
        const installStatus = getDepartmentStatus('Install');
        if (installStatus && ['UTILITY_INSP_REQUESTED', 'UTILITY_REINSP_REQUESTED'].includes(installStatus.current_status_key)) {
          const fromKey = installStatus.current_status_key;
          await supabase
            .from('project_department_status')
            .update({
              current_status_key: 'UTILITY_INSPECTION_FAILED',
              status_started_at: new Date().toISOString(),
            })
            .eq('id', installStatus.id);

          await supabase.from('project_status_audit_log').insert({
            project_id: projectId,
            source: 'system',
            department: 'Install',
            from_status_key: fromKey,
            to_status_key: 'UTILITY_INSPECTION_FAILED',
            reason: 'Permitting utility inspection failed; updating Install',
            triggered_by_user_id: user.id,
          });

          await generateRequirements(projectId, 'Install', 'UTILITY_INSPECTION_FAILED');
        }
      }

      // Funding COMPLETE → Install PENDING_FUNDING_M3 → COMPLETE
      if (department === 'Funding' && result.nextStatus === 'COMPLETE') {
        const installStatus = getDepartmentStatus('Install');
        if (installStatus && installStatus.current_status_key === 'PENDING_FUNDING_M3') {
          await supabase
            .from('project_department_status')
            .update({
              current_status_key: 'COMPLETE',
              status_started_at: new Date().toISOString(),
            })
            .eq('id', installStatus.id);

          await supabase.from('project_status_audit_log').insert({
            project_id: projectId,
            source: 'system',
            department: 'Install',
            from_status_key: 'PENDING_FUNDING_M3',
            to_status_key: 'COMPLETE',
            reason: 'Funding complete; auto-advancing Install to Complete',
            triggered_by_user_id: user.id,
          });

          await generateRequirements(projectId, 'Install', 'COMPLETE');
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
  }, [projectId, user, roles, getDepartmentStatus, getDepartmentRequirements, getStatusDef, fundingTrack, fetchData, toast]);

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
    fundingTrack,
    getDepartmentStatus,
    getDepartmentRequirements,
    initializeDepartment,
    updateRequirement,
    completeAndAdvance,
    canEdit,
    fetchData,
  };
}
