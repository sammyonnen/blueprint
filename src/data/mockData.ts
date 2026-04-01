import { 
  Customer, Lead, Deal, Project, Subcontractor, AHJRecord, 
  CallLog, ServiceCase, Appointment, ProjectEvent, User
} from '@/types';

// Mock Users
export const mockUsers: User[] = [
  { id: 'u1', email: 'admin@sisuhome.co', name: 'Alex Admin', roles: ['admin'], isActive: true, createdAt: new Date('2024-01-01') },
  { id: 'u2', email: 'john@sisuhome.co', name: 'John Smith', roles: ['sales_rep'], isActive: true, createdAt: new Date('2024-01-15') },
  { id: 'u3', email: 'sarah@sisuhome.co', name: 'Sarah Johnson', roles: ['sales_admin', 'sales_rep'], isActive: true, createdAt: new Date('2024-02-01') },
  { id: 'u4', email: 'mike@sisuhome.co', name: 'Mike Wilson', roles: ['customer_service'], isActive: true, createdAt: new Date('2024-02-15') },
  { id: 'u5', email: 'emily@sisuhome.co', name: 'Emily Brown', roles: ['permitting'], isActive: true, createdAt: new Date('2024-03-01') },
  { id: 'u6', email: 'david@sisuhome.co', name: 'David Lee', roles: ['field_ops'], isActive: true, createdAt: new Date('2024-03-15') },
  { id: 'u7', email: 'lisa@sisuhome.co', name: 'Lisa Chen', roles: ['funding'], isActive: true, createdAt: new Date('2024-04-01') },
];

// Mock Customers
export const mockCustomers: Customer[] = [
  { id: 'c1', firstName: 'Robert', lastName: 'Anderson', email: 'robert@email.com', phone: '(312) 555-0101', address: '123 Oak Street', city: 'Chicago', state: 'IL', zip: '60601', createdAt: new Date('2024-06-01') },
  { id: 'c2', firstName: 'Jennifer', lastName: 'Martinez', email: 'jennifer@email.com', phone: '(312) 555-0102', address: '456 Maple Ave', city: 'Naperville', state: 'IL', zip: '60540', createdAt: new Date('2024-06-05') },
  { id: 'c3', firstName: 'Michael', lastName: 'Thompson', email: 'michael@email.com', phone: '(312) 555-0103', address: '789 Pine Road', city: 'Evanston', state: 'IL', zip: '60201', createdAt: new Date('2024-06-10') },
  { id: 'c4', firstName: 'Amanda', lastName: 'Garcia', email: 'amanda@email.com', phone: '(312) 555-0104', address: '321 Elm Blvd', city: 'Aurora', state: 'IL', zip: '60502', createdAt: new Date('2024-06-15') },
  { id: 'c5', firstName: 'Christopher', lastName: 'Davis', email: 'chris@email.com', phone: '(312) 555-0105', address: '654 Cedar Lane', city: 'Joliet', state: 'IL', zip: '60431', createdAt: new Date('2024-06-20') },
  { id: 'c6', firstName: 'Jessica', lastName: 'Wilson', email: 'jessica@email.com', phone: '(312) 555-0106', address: '987 Birch Court', city: 'Rockford', state: 'IL', zip: '61101', createdAt: new Date('2024-06-25') },
  { id: 'c7', firstName: 'Daniel', lastName: 'Brown', email: 'daniel@email.com', phone: '(312) 555-0107', address: '147 Walnut Way', city: 'Springfield', state: 'IL', zip: '62701', createdAt: new Date('2024-07-01') },
  { id: 'c8', firstName: 'Ashley', lastName: 'Miller', email: 'ashley@email.com', phone: '(312) 555-0108', address: '258 Ash Street', city: 'Peoria', state: 'IL', zip: '61602', createdAt: new Date('2024-07-05') },
];

// Mock Projects with various statuses
export const mockProjects: Project[] = [
  {
    id: 'p1', customerId: 'c1', type: 'valoa', financeType: 'lightreach',
    installStatus: 'PENDING WELCOME CALL', permittingStatus: 'Verify Approved System Size',
    fundingMilestone: 'Intake', systemSize: 8.5, contractValue: 32000, daysInStatus: 2,
    lastStatusChange: new Date('2025-01-18'), createdAt: new Date('2025-01-18'), updatedAt: new Date('2025-01-18')
  },
  {
    id: 'p2', customerId: 'c2', type: 'valoa', financeType: 'enfin',
    installStatus: 'SITE SURVEY SCHEDULED', permittingStatus: 'AHJ Discovery',
    fundingMilestone: 'Submit Contract', systemSize: 10.2, contractValue: 38500, daysInStatus: 5,
    scheduledSurveyDate: new Date('2025-01-22'),
    lastStatusChange: new Date('2025-01-15'), createdAt: new Date('2025-01-10'), updatedAt: new Date('2025-01-15')
  },
  {
    id: 'p3', customerId: 'c3', type: 'valoa', financeType: 'cash',
    installStatus: 'PENDING PERMIT', permittingStatus: 'Submit Permit Application',
    fundingMilestone: '70% Due', systemSize: 12.0, contractValue: 45000, daysInStatus: 8,
    lastStatusChange: new Date('2025-01-12'), createdAt: new Date('2024-12-20'), updatedAt: new Date('2025-01-12')
  },
  {
    id: 'p4', customerId: 'c4', type: 'valoa', financeType: 'lightreach',
    installStatus: 'INSTALL SCHEDULED', permittingStatus: 'Permit Approved',
    fundingMilestone: 'Pending Install', systemSize: 7.8, contractValue: 29500, daysInStatus: 3,
    scheduledInstallDate: new Date('2025-01-25'),
    lastStatusChange: new Date('2025-01-17'), createdAt: new Date('2024-12-01'), updatedAt: new Date('2025-01-17')
  },
  {
    id: 'p5', customerId: 'c5', type: 'subcontract', financeType: 'enfin',
    installStatus: 'INSTALL IN PROGRESS', permittingStatus: 'Pending Install',
    fundingMilestone: 'Ready for M2', systemSize: 9.5, contractValue: 36000, daysInStatus: 1,
    assignedSubcontractorId: 's1',
    lastStatusChange: new Date('2025-01-19'), createdAt: new Date('2024-11-15'), updatedAt: new Date('2025-01-19')
  },
  {
    id: 'p6', customerId: 'c6', type: 'valoa', financeType: 'lightreach',
    installStatus: 'READY FOR INSPECTION', permittingStatus: 'Verify/Schedule AHJ Inspection',
    fundingMilestone: 'Submit Install Package (M2)', systemSize: 11.3, contractValue: 42500, daysInStatus: 4,
    lastStatusChange: new Date('2025-01-16'), createdAt: new Date('2024-10-20'), updatedAt: new Date('2025-01-16')
  },
  {
    id: 'p7', customerId: 'c7', type: 'service', financeType: 'cash',
    installStatus: 'PENDING PTO', permittingStatus: 'Utility Inspection Requested',
    fundingMilestone: '10% Due', systemSize: 6.5, contractValue: 8500, daysInStatus: 12,
    lastStatusChange: new Date('2025-01-08'), createdAt: new Date('2024-09-01'), updatedAt: new Date('2025-01-08')
  },
  {
    id: 'p8', customerId: 'c8', type: 'valoa', financeType: 'enfin',
    installStatus: 'PENDING FUNDING (M3)', permittingStatus: 'PTO Granted',
    fundingMilestone: 'Ready for M3', systemSize: 13.0, contractValue: 49000, daysInStatus: 6,
    lastStatusChange: new Date('2025-01-14'), createdAt: new Date('2024-08-15'), updatedAt: new Date('2025-01-14')
  },
];

// Mock Subcontractors
export const mockSubcontractors: Subcontractor[] = [
  { id: 's1', companyName: 'SunPro Installations', contactName: 'Tom Harris', phone: '(312) 555-0201', email: 'tom@sunpro.com', serviceArea: 'Chicago Metro', isActive: true, createdAt: new Date('2024-01-01') },
  { id: 's2', companyName: 'Midwest Solar Crew', contactName: 'Rachel Green', phone: '(312) 555-0202', email: 'rachel@midwestsolar.com', serviceArea: 'Northern Illinois', isActive: true, createdAt: new Date('2024-02-01') },
  { id: 's3', companyName: 'Prairie Power Install', contactName: 'Kevin White', phone: '(312) 555-0203', email: 'kevin@prairiepower.com', serviceArea: 'Central Illinois', isActive: true, createdAt: new Date('2024-03-01') },
];

// Mock AHJ Records (sample of ~20, representing structure for 250+)
export const mockAHJRecords: AHJRecord[] = [
  { id: 'ahj1', city: 'Chicago', county: 'Cook', state: 'IL', contactName: 'Building Dept', contactPhone: '(312) 744-3449', contactEmail: 'permits@chicago.gov', inspectionRequirements: 'Final electrical, structural', licensingRules: 'State electrical license required', averagePermitDays: 14, complianceStatus: 'compliant', notes: 'Online portal available', updatedAt: new Date('2025-01-01') },
  { id: 'ahj2', city: 'Naperville', county: 'DuPage', state: 'IL', contactName: 'Development Services', contactPhone: '(630) 420-6100', contactEmail: 'permits@naperville.il.us', inspectionRequirements: 'Electrical only', licensingRules: 'City registration required', averagePermitDays: 10, complianceStatus: 'compliant', notes: 'Fast turnaround', updatedAt: new Date('2025-01-01') },
  { id: 'ahj3', city: 'Aurora', county: 'Kane', state: 'IL', contactName: 'Building Division', contactPhone: '(630) 256-3080', contactEmail: 'building@aurora-il.org', inspectionRequirements: 'Electrical, final', licensingRules: 'State license accepted', averagePermitDays: 12, complianceStatus: 'compliant', notes: '', updatedAt: new Date('2025-01-01') },
  { id: 'ahj4', city: 'Joliet', county: 'Will', state: 'IL', contactName: 'Inspection Services', contactPhone: '(815) 724-4040', contactEmail: 'inspections@joliet.gov', inspectionRequirements: 'Rough, final electrical', licensingRules: 'Local registration', averagePermitDays: 18, complianceStatus: 'pending', notes: 'Backlog reported', updatedAt: new Date('2025-01-01') },
  { id: 'ahj5', city: 'Rockford', county: 'Winnebago', state: 'IL', contactName: 'Community Development', contactPhone: '(779) 348-7158', contactEmail: 'permits@rockfordil.gov', inspectionRequirements: 'Standard electrical', licensingRules: 'State license', averagePermitDays: 8, complianceStatus: 'compliant', notes: 'Very efficient', updatedAt: new Date('2025-01-01') },
  { id: 'ahj6', city: 'Elgin', county: 'Kane', state: 'IL', contactName: 'Building Permits', contactPhone: '(847) 931-6060', contactEmail: 'building@cityofelgin.org', inspectionRequirements: 'Electrical inspection', licensingRules: 'State electrical license', averagePermitDays: 11, complianceStatus: 'compliant', notes: '', updatedAt: new Date('2025-01-01') },
  { id: 'ahj7', city: 'Waukegan', county: 'Lake', state: 'IL', contactName: 'Building & Zoning', contactPhone: '(847) 599-2585', contactEmail: 'building@waukeganil.gov', inspectionRequirements: 'All phases', licensingRules: 'City contractor license', averagePermitDays: 21, complianceStatus: 'issue', notes: 'Recent policy changes', updatedAt: new Date('2025-01-01') },
  { id: 'ahj8', city: 'Champaign', county: 'Champaign', state: 'IL', contactName: 'Neighborhood Services', contactPhone: '(217) 403-7070', contactEmail: 'permits@champaignil.gov', inspectionRequirements: 'Final only', licensingRules: 'State license accepted', averagePermitDays: 7, complianceStatus: 'compliant', notes: 'University area may require extra review', updatedAt: new Date('2025-01-01') },
  { id: 'ahj9', city: 'Springfield', county: 'Sangamon', state: 'IL', contactName: 'Office of Planning', contactPhone: '(217) 789-2377', contactEmail: 'planning@springfield.il.us', inspectionRequirements: 'Electrical, structural', licensingRules: 'State certification', averagePermitDays: 15, complianceStatus: 'compliant', notes: 'State capital - strict codes', updatedAt: new Date('2025-01-01') },
  { id: 'ahj10', city: 'Peoria', county: 'Peoria', state: 'IL', contactName: 'Development Services', contactPhone: '(309) 494-8600', contactEmail: 'permits@peoriagov.org', inspectionRequirements: 'Standard inspections', licensingRules: 'Local registration', averagePermitDays: 13, complianceStatus: 'compliant', notes: '', updatedAt: new Date('2025-01-01') },
];

// Mock Appointments
export const mockAppointments: Appointment[] = [
  { id: 'apt1', customerId: 'c1', salesRepId: 'u2', scheduledAt: new Date('2025-01-21T10:00:00'), duration: 60, type: 'consultation', notes: 'Initial solar consultation', status: 'scheduled', createdAt: new Date('2025-01-15') },
  { id: 'apt2', customerId: 'c2', salesRepId: 'u3', scheduledAt: new Date('2025-01-21T14:00:00'), duration: 45, type: 'follow_up', notes: 'Follow up on proposal', status: 'scheduled', createdAt: new Date('2025-01-16') },
  { id: 'apt3', customerId: 'c3', salesRepId: 'u2', scheduledAt: new Date('2025-01-22T09:00:00'), duration: 90, type: 'site_visit', notes: 'Roof assessment', status: 'scheduled', createdAt: new Date('2025-01-17') },
];

// Mock Call Logs
export const mockCallLogs: CallLog[] = [
  { id: 'cl1', projectId: 'p1', customerId: 'c1', callType: 'outbound', scriptType: 'welcome_call', responses: { 'confirmed_address': 'yes', 'available_dates': 'next week' }, notes: 'Customer excited to proceed', calledById: 'u4', calledAt: new Date('2025-01-18T11:00:00'), createdAt: new Date('2025-01-18') },
  { id: 'cl2', projectId: 'p2', customerId: 'c2', callType: 'outbound', scriptType: 'schedule_survey', responses: { 'preferred_time': 'morning', 'access_notes': 'gate code 1234' }, notes: 'Survey scheduled for Jan 22', calledById: 'u4', calledAt: new Date('2025-01-17T14:30:00'), createdAt: new Date('2025-01-17') },
  { id: 'cl3', projectId: 'p3', customerId: 'c3', callType: 'incoming', incomingType: 'service_request', responses: {}, notes: 'Question about permit timeline', calledById: 'u4', calledAt: new Date('2025-01-16T09:15:00'), createdAt: new Date('2025-01-16') },
];

// Mock Service Cases
export const mockServiceCases: ServiceCase[] = [
  { id: 'sc1', projectId: 'p7', customerId: 'c7', caseType: 'service_request', priority: 'medium', status: 'open', description: 'Inverter showing error code E15', assignedToId: 'u4', createdAt: new Date('2025-01-19'), updatedAt: new Date('2025-01-19') },
  { id: 'sc2', customerId: 'c5', caseType: 'complaint', priority: 'high', status: 'in_progress', description: 'Production lower than expected', assignedToId: 'u4', createdAt: new Date('2025-01-18'), updatedAt: new Date('2025-01-19') },
];

// Mock Project Events
export const mockProjectEvents: ProjectEvent[] = [
  { id: 'ev1', projectId: 'p2', eventType: 'site_survey', scheduledStart: new Date('2025-01-22T09:00:00'), scheduledEnd: new Date('2025-01-22T11:00:00'), inspectionRequired: false, notes: 'Access via back gate', createdAt: new Date('2025-01-17'), createdById: 'u6' },
  { id: 'ev2', projectId: 'p4', eventType: 'install', scheduledStart: new Date('2025-01-25T07:00:00'), scheduledEnd: new Date('2025-01-25T17:00:00'), subcontractorId: 's1', inspectionRequired: true, notes: '8.5kW system, 20 panels', createdAt: new Date('2025-01-17'), createdById: 'u6' },
  { id: 'ev3', projectId: 'p5', eventType: 'install', scheduledStart: new Date('2025-01-19T07:00:00'), scheduledEnd: new Date('2025-01-20T17:00:00'), subcontractorId: 's1', inspectionRequired: true, notes: 'Two-day install', createdAt: new Date('2025-01-15'), createdById: 'u6' },
];

// Mock Leads
export const mockLeads: Lead[] = [
  { id: 'l1', customerId: 'c1', source: 'web', status: 'won', assignedRepId: 'u2', notes: 'Interested in battery storage', createdAt: new Date('2025-01-10'), updatedAt: new Date('2025-01-18') },
  { id: 'l2', customerId: 'c2', source: 'referral', status: 'won', assignedRepId: 'u3', notes: 'Referred by neighbor', createdAt: new Date('2025-01-05'), updatedAt: new Date('2025-01-10') },
  { id: 'l3', customerId: 'c3', source: 'door_knock', status: 'won', assignedRepId: 'u2', notes: '', createdAt: new Date('2024-12-15'), updatedAt: new Date('2024-12-20') },
];

// Helper functions
export function getCustomerById(id: string): Customer | undefined {
  return mockCustomers.find(c => c.id === id);
}

export function getProjectsWithCustomers(): (Project & { customer: Customer })[] {
  return mockProjects.map(p => ({
    ...p,
    customer: getCustomerById(p.customerId)!
  }));
}

export function getProjectsByType(type: Project['type']) {
  return getProjectsWithCustomers().filter(p => p.type === type);
}

export function getProjectsByFinanceType(financeType: Project['financeType']) {
  return getProjectsWithCustomers().filter(p => p.financeType === financeType);
}

export function getAgingProjects(daysThreshold: number = 7) {
  return getProjectsWithCustomers().filter(p => p.daysInStatus >= daysThreshold);
}
