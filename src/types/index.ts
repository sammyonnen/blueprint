// Core data types for Valoa Blueprint

export type UserRole = 
  | 'admin' 
  | 'sales_rep' 
  | 'sales_admin' 
  | 'customer_service' 
  | 'permitting' 
  | 'field_ops' 
  | 'funding' 
  | 'subcontractor';

export interface User {
  id: string;
  email: string;
  name: string;
  roles: UserRole[];
  isActive: boolean;
  createdAt: Date;
}

export interface Customer {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  zip: string;
  createdAt: Date;
  openSolarCustomerId?: string;
}

export type LeadSource = 'referral' | 'web' | 'door_knock' | 'event' | 'partner' | 'other';
export type LeadStatus = 'new' | 'contacted' | 'qualified' | 'proposal_sent' | 'won' | 'lost';

export interface Lead {
  id: string;
  customerId: string;
  customer?: Customer;
  source: LeadSource;
  status: LeadStatus;
  assignedRepId: string;
  assignedRep?: User;
  notes: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Deal {
  id: string;
  leadId: string;
  lead?: Lead;
  customerId: string;
  customer?: Customer;
  systemSize: number;
  contractValue: number;
  openSolarProposalUrl?: string;
  openSolarProjectId?: string;
  soldAt: Date;
  createdAt: Date;
}

// Deal status from sales (Active, Cancelled, etc.)
export type DealStatus = 
  | 'Active'
  | 'Cancelled'
  | 'Complete'
  | 'Voided'
  | 'Pending';

// Install milestones (workflow progression)
export type InstallMilestone =
  | 'PENDING WELCOME CALL'
  | 'READY FOR SITE SURVEY'
  | 'SITE SURVEY SCHEDULED'
  | 'REVIEW SITE SURVEY'
  | 'READY FOR DESIGN'
  | 'SUBMITTED TO DESIGN'
  | 'PENDING CUSTOMER APPROVAL'
  | 'PENDING PERMIT'
  | 'ASSIGN & SCHEDULE INSTALL'
  | 'ORDER MATERIALS'
  | 'INSTALL SCHEDULED'
  | 'INSTALL IN PROGRESS'
  | 'READY FOR INSPECTION'
  | 'AHJ INSPECTION SCHEDULED'
  | 'PENDING CONTRACT APPROVAL'
  | 'AHJ INSPECTION FAILED'
  | 'AHJ RE-INSP. SCHEDULED'
  | 'PENDING UTILITY SUBMISSION'
  | 'UTILITY INSP. REQUESTED'
  | 'UTILITY INSPECTION FAILED'
  | 'UTILITY RE-INSP. SCHEDULED'
  | 'PENDING PTO'
  | 'PENDING FUNDING (M3)'
  | 'COMPLETE';

// Legacy alias for backwards compatibility
export type InstallStatus = InstallMilestone;

export type PermittingStatus =
  | 'Verify Approved System Size'
  | 'AHJ Discovery'
  | 'Pending Design'
  | 'Submit to Utility'
  | 'Submit Permit Application'
  | 'Permit Application Submitted'
  | 'Permit Approved'
  | 'Schedule Shut-Off'
  | 'Pending Install'
  | 'Verify/Schedule AHJ Inspection'
  | 'Request Utility Inspection'
  | 'Utility Inspection Requested'
  | 'Utility Inspection Failed'
  | 'PTO Granted';

export type ProjectType = 'valoa' | 'subcontract' | 'service';

export type FinanceType = 'lightreach' | 'enfin' | 'cash';

export interface Project {
  id: string;
  customerId: string;
  customer?: Customer;
  dealId?: string;
  deal?: Deal;
  type: ProjectType;
  financeType: FinanceType;
  installStatus: InstallStatus;
  permittingStatus: PermittingStatus;
  fundingMilestone: string;
  scheduledInstallDate?: Date;
  scheduledSurveyDate?: Date;
  assignedCrewId?: string;
  assignedSubcontractorId?: string;
  systemSize: number;
  contractValue: number;
  daysInStatus: number;
  lastStatusChange: Date;
  openSolarProjectId?: string;
  openSolarProposalUrl?: string;
  createdAt: Date;
  updatedAt: Date;
}

export type EventType = 'install' | 'site_survey' | 'service' | 'correction' | 'inspection';

export interface ProjectEvent {
  id: string;
  projectId: string;
  project?: Project;
  eventType: EventType;
  scheduledStart: Date;
  scheduledEnd: Date;
  subcontractorId?: string;
  subcontractor?: Subcontractor;
  inspectionRequired: boolean;
  notes: string;
  createdAt: Date;
  createdById: string;
}

export interface Subcontractor {
  id: string;
  companyName: string;
  contactName: string;
  phone: string;
  email: string;
  serviceArea: string;
  isActive: boolean;
  createdAt: Date;
}

export interface AHJRecord {
  id: string;
  city: string;
  county: string;
  state: string;
  contactName: string;
  contactPhone: string;
  contactEmail: string;
  inspectionRequirements: string;
  licensingRules: string;
  averagePermitDays: number;
  complianceStatus: 'compliant' | 'pending' | 'issue';
  notes: string;
  updatedAt: Date;
}

export type CallScriptType = 
  | 'docs_needed' 
  | 'misc_call' 
  | 'schedule_service' 
  | 'welcome_call' 
  | 'schedule_survey' 
  | 'schedule_install' 
  | 'mid_install_update' 
  | 'post_install_survey' 
  | 'pto_call';

export interface CallLog {
  id: string;
  projectId: string;
  project?: Project;
  customerId: string;
  customer?: Customer;
  callType: 'outbound' | 'incoming';
  scriptType?: CallScriptType;
  incomingType?: 'complaint' | 'service_request' | 'sales_inquiry';
  responses: Record<string, string>;
  notes: string;
  calledById: string;
  calledBy?: User;
  calledAt: Date;
  createdAt: Date;
}

export interface ServiceCase {
  id: string;
  projectId?: string;
  project?: Project;
  customerId: string;
  customer?: Customer;
  caseType: 'complaint' | 'service_request' | 'warranty';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  status: 'open' | 'in_progress' | 'pending_customer' | 'resolved' | 'closed';
  description: string;
  resolution?: string;
  assignedToId?: string;
  assignedTo?: User;
  createdAt: Date;
  updatedAt: Date;
}

export interface Appointment {
  id: string;
  leadId?: string;
  lead?: Lead;
  customerId: string;
  customer?: Customer;
  salesRepId: string;
  salesRep?: User;
  scheduledAt: Date;
  duration: number; // minutes
  type: 'consultation' | 'follow_up' | 'site_visit';
  notes: string;
  status: 'scheduled' | 'completed' | 'cancelled' | 'no_show';
  createdAt: Date;
}

export interface StatusChange {
  id: string;
  projectId: string;
  fromStatus: string;
  toStatus: string;
  changedById: string;
  changedBy?: User;
  changedAt: Date;
  notes?: string;
}

// Funding milestone types
export interface LightreachMilestone {
  stage: 'Intake' | 'Ready for NTP' | 'Submitted for NTP' | 'Pending Install' | 'Submit Install Package (M2)' | 'Install Package Submitted' | 'Pending PTO' | 'Submit Activation Package (M3)' | 'Activation Package Submitted' | 'Complete';
}

export interface EnFinMilestone {
  stage: 'Submit Contract' | 'Ready for M1' | 'M1 Submitted' | 'Ready for M2' | 'M2 Submitted' | 'Ready for M3' | 'M3 Submitted' | 'M3 Complete';
}

export interface CashMilestone {
  stage: '70% Due' | 'Pending Install' | '20% Due' | 'Pending PTO' | '10% Due' | 'Complete';
}
