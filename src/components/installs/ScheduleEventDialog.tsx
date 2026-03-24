import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Loader2, Search, Plus, Trash2, DollarSign } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { 
  calculateSubcontractorPayment, 
  SubcontractorRates,
  isAdderNonBillable
} from "@/lib/subContractorRates";
import type { Json } from "@/integrations/supabase/types";

interface Customer {
  id: string;
  first_name: string;
  last_name: string;
  address: string;
  city: string | null;
  state: string | null;
  zip: string | null;
  phone: string | null;
  email: string | null;
}

interface Project {
  id: string;
  customer_id: string;
  system_size: number | null;
  panel_count: number | null;
  panel_name: string | null;
  inverter_name: string | null;
  inverter_count: number | null;
  adders: Json | null;
  address: string | null;
  city: string | null;
  state: string | null;
  zip: string | null;
  equipment: Json | null;
  sales_rep_name: string | null;
  sales_rep_email: string | null;
}

interface SubcontractorUser {
  id: string;
  email: string;
  first_name: string | null;
  last_name: string | null;
  subcontractor_company_id: string | null;
}

interface Subcontractor {
  id: string;
  company_name: string;
  is_active: boolean | null;
  adder_rates: Json | null;
  email: string | null;
  primary_email: string | null;
}

interface ScheduleEventDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
  customers: Customer[];
  subcontractors: Subcontractor[];
}

interface LineItem {
  name: string;
  amount: number;
  rateType: string;
}

// Display label -> Database value mapping
const EVENT_TYPES: { label: string; value: string }[] = [
  { label: "Service", value: "service" },
  { label: "Site Survey", value: "site_survey" },
  { label: "Install", value: "install" },
  { label: "Inspection", value: "inspection" },
  { label: "Correction", value: "correction" }
];

export function ScheduleEventDialog({ 
  open, 
  onOpenChange, 
  onSuccess, 
  customers,
  subcontractors 
}: ScheduleEventDialogProps) {
  const { user } = useAuth();
  const [submitting, setSubmitting] = useState(false);
  const [customerSearch, setCustomerSearch] = useState("");
  
  // Form state
  const [selectedCustomerId, setSelectedCustomerId] = useState("");
  const [startDateTime, setStartDateTime] = useState("");
  const [endDateTime, setEndDateTime] = useState("");
  const [eventType, setEventType] = useState("");
  const [isInternal, setIsInternal] = useState(true);
  const [selectedSubcontractorId, setSelectedSubcontractorId] = useState("");
  const [notes, setNotes] = useState("");
  const [inspectionRequired, setInspectionRequired] = useState(false);
  const [selectedAssigneeId, setSelectedAssigneeId] = useState("");
  const [subUsers, setSubUsers] = useState<SubcontractorUser[]>([]);
  
  // Project and proposal data
  const [allProjects, setAllProjects] = useState<Project[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [project, setProject] = useState<Project | null>(null);
  const [loadingProject, setLoadingProject] = useState(false);
  
  // Adders management
  const [selectedAdders, setSelectedAdders] = useState<string[]>([]);
  const [customAdders, setCustomAdders] = useState<{ name: string; amount: number }[]>([]);
  const [newAdderName, setNewAdderName] = useState("");
  const [newAdderAmount, setNewAdderAmount] = useState("");
  
  // Event-type-specific fixed pricing
  const [fixedPrice, setFixedPrice] = useState<number | null>(null);
  
  // Calculated payment
  const [lineItems, setLineItems] = useState<LineItem[]>([]);
  const [totalAmount, setTotalAmount] = useState(0);

  const filteredCustomers = customers.filter(c => {
    if (!customerSearch) return true;
    const searchLower = customerSearch.toLowerCase();
    return (
      c.first_name.toLowerCase().includes(searchLower) ||
      c.last_name.toLowerCase().includes(searchLower) ||
      c.address.toLowerCase().includes(searchLower) ||
      c.city?.toLowerCase().includes(searchLower)
    );
  });

  const selectedCustomer = customers.find(c => c.id === selectedCustomerId);
  const selectedSubcontractor = subcontractors.find(s => s.id === selectedSubcontractorId);

  // Fetch projects when customer is selected
  useEffect(() => {
    if (selectedCustomerId) {
      fetchProjects();
    } else {
      setProject(null);
      setAllProjects([]);
      setSelectedProjectId("");
      setSelectedAdders([]);
    }
  }, [selectedCustomerId]);

  // Update active project when selection changes
  useEffect(() => {
    if (selectedProjectId) {
      const p = allProjects.find(proj => proj.id === selectedProjectId) || null;
      setProject(p);
      // Only auto-populate adders for install events
      if (eventType === 'install' && p?.adders && Array.isArray(p.adders)) {
        const adderNames = (p.adders as any[])
          .map(a => typeof a === 'string' ? a : (a.name || a.title || ''))
          .filter(name => name && !isAdderNonBillable(name));
        setSelectedAdders(adderNames);
      } else if (eventType !== 'install') {
        setSelectedAdders([]);
      } else {
        setSelectedAdders([]);
      }
    } else {
      setProject(null);
      setSelectedAdders([]);
    }
  }, [selectedProjectId, allProjects, eventType]);

  // Fetch subcontractor users when subcontractor changes
  useEffect(() => {
    if (selectedSubcontractorId) {
      fetchSubUsers(selectedSubcontractorId);
    } else {
      setSubUsers([]);
      setSelectedAssigneeId("");
    }
  }, [selectedSubcontractorId]);

  // Calculate matched adder amounts from subcontractor rates (for non-install event types)
  const calculateSelectedAdderAmounts = (): { items: LineItem[]; total: number } => {
    if (!selectedSubcontractor || selectedAdders.length === 0) return { items: [], total: 0 };
    const rates = selectedSubcontractor.adder_rates as SubcontractorRates | null;
    if (!rates) return { items: [], total: 0 };
    const panelCount = project?.panel_count || 0;
    const systemSize = project?.system_size || 0;

    // First try the normalization engine
    const result = calculateSubcontractorPayment(selectedAdders, rates, panelCount, systemSize);
    const items: LineItem[] = result.matchedAdders
      .filter(a => a.amount > 0)
      .map(a => ({ name: a.adderName, amount: a.amount, rateType: a.matchedRate || 'matched' }));

    // For any adders that weren't matched by the normalization engine (amount === 0),
    // try a direct lookup against the rate card since these may have been selected
    // from the subcontractor's rate dropdown using raw key names (e.g. "over 125 miles")
    const unmatchedAdders = result.matchedAdders.filter(a => a.amount === 0);
    const rateCategories = rates as Record<string, Record<string, number | null>>;
    for (const unmatched of unmatchedAdders) {
      const normalizedKey = unmatched.adderName.toLowerCase().replace(/\s+/g, '_');
      for (const [, categoryRates] of Object.entries(rateCategories)) {
        if (typeof categoryRates === 'object' && categoryRates !== null) {
          for (const [rateKey, rateValue] of Object.entries(categoryRates)) {
            if (rateKey === normalizedKey && rateValue !== null && rateValue > 0) {
              items.push({ name: unmatched.adderName, amount: rateValue, rateType: 'matched' });
            }
          }
        }
      }
    }

    const total = items.reduce((sum, i) => sum + i.amount, 0);
    return { items, total };
  };

  // Recalculate payment when relevant fields change
  useEffect(() => {
    if (!isInternal && selectedSubcontractor && project && eventType === 'install') {
      calculatePayment();
    } else if (!isInternal && selectedSubcontractorId) {
      const items: LineItem[] = [];
      let runningTotal = 0;

      // Add fixed price if applicable (site_survey / service)
      if (fixedPrice !== null) {
        items.push({ name: `${EVENT_TYPES.find(t => t.value === eventType)?.label || eventType} Fee`, amount: fixedPrice, rateType: 'fixed' });
        runningTotal += fixedPrice;
      }

      // Add selected adders from subcontractor rates
      const adderCalc = calculateSelectedAdderAmounts();
      items.push(...adderCalc.items);
      runningTotal += adderCalc.total;

      // Add custom adders
      for (const custom of customAdders) {
        items.push({ name: custom.name, amount: custom.amount, rateType: 'custom' });
        runningTotal += custom.amount;
      }

      if (items.length > 0) {
        setLineItems(items);
        setTotalAmount(runningTotal);
      } else {
        setLineItems([]);
        setTotalAmount(0);
      }
    } else {
      setLineItems([]);
      setTotalAmount(0);
    }
  }, [isInternal, selectedSubcontractorId, selectedAdders, customAdders, project, eventType, fixedPrice]);

  // Set default fixed price when event type changes
  useEffect(() => {
    if (eventType === 'site_survey') {
      setFixedPrice(200);
    } else if (eventType === 'service') {
      setFixedPrice(0);
    } else {
      setFixedPrice(null);
    }
  }, [eventType]);

  const fetchProjects = async () => {
    setLoadingProject(true);
    try {
      const { data, error } = await supabase
        .from('projects')
        .select(`
          id,
          customer_id,
          system_size,
          panel_count,
          panel_name,
          inverter_name,
          inverter_count,
          adders,
          address,
          city,
          state,
          zip,
          equipment,
          sales_rep_name,
          sales_rep_email
        `)
        .eq('customer_id', selectedCustomerId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      
      const projects = data || [];
      setAllProjects(projects);
      
      if (projects.length === 1) {
        // Auto-select if only one project
        setSelectedProjectId(projects[0].id);
      } else if (projects.length > 1) {
        // Reset selection so user picks the right one
        setSelectedProjectId("");
        setProject(null);
      } else {
        setSelectedProjectId("");
        setProject(null);
      }
    } catch (error) {
      console.error('Error fetching projects:', error);
    } finally {
      setLoadingProject(false);
    }
  };

  const fetchSubUsers = async (companyId: string) => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, email, first_name, last_name, subcontractor_company_id')
        .eq('subcontractor_company_id', companyId)
        .eq('is_active', true);
      if (error) throw error;
      setSubUsers(data || []);
      setSelectedAssigneeId("");
    } catch (err) {
      console.error('Error fetching sub users:', err);
      setSubUsers([]);
    }
  };

  const calculatePayment = () => {
    if (!selectedSubcontractor || !project) {
      setLineItems([]);
      setTotalAmount(0);
      return;
    }

    const rates = selectedSubcontractor.adder_rates as SubcontractorRates | null;
    if (!rates) {
      // No rates configured for subcontractor
      setLineItems([]);
      setTotalAmount(0);
      return;
    }

    const panelCount = project.panel_count || 0;
    const systemSize = project.system_size || 0;

    // Use only the currently selected adders (user can remove adders from the list)
    // The selectedAdders state is the source of truth after user modifications
    const result = calculateSubcontractorPayment(
      selectedAdders,
      rates,
      panelCount,
      systemSize
    );

    const items: LineItem[] = [];
    
    // Add main rate
    if (result.mainRate > 0) {
      items.push({
        name: 'Base Install Rate',
        amount: result.mainRate,
        rateType: `${panelCount} panels`
      });
    }

    // Add matched adders (only those with amounts > 0)
    for (const adder of result.matchedAdders) {
      if (adder.amount > 0) {
        items.push({
          name: adder.adderName,
          amount: adder.amount,
          rateType: adder.matchedRate || 'matched'
        });
      }
    }

    // For any adders that weren't matched by the normalization engine (amount === 0),
    // try a direct lookup against the rate card (e.g. "over 125 miles" from dropdown)
    const unmatchedInstallAdders = result.matchedAdders.filter(a => a.amount === 0);
    const rateCategories = rates as Record<string, Record<string, number | null>>;
    for (const unmatched of unmatchedInstallAdders) {
      const normalizedKey = unmatched.adderName.toLowerCase().replace(/\s+/g, '_');
      for (const [, categoryRates] of Object.entries(rateCategories)) {
        if (typeof categoryRates === 'object' && categoryRates !== null) {
          for (const [rateKey, rateValue] of Object.entries(categoryRates)) {
            if (rateKey === normalizedKey && rateValue !== null && rateValue > 0) {
              items.push({ name: unmatched.adderName, amount: rateValue, rateType: 'matched' });
            }
          }
        }
      }
    }

    // Add custom adders
    for (const custom of customAdders) {
      items.push({
        name: custom.name,
        amount: custom.amount,
        rateType: 'custom'
      });
    }

    const customTotal = customAdders.reduce((sum, a) => sum + a.amount, 0);
    const fallbackTotal = items.reduce((sum, i) => sum + i.amount, 0);
    setLineItems(items);
    setTotalAmount(fallbackTotal + customTotal);
  };

  const handleAddCustomAdder = () => {
    if (!newAdderName || !newAdderAmount) return;
    setCustomAdders(prev => [...prev, { 
      name: newAdderName, 
      amount: parseFloat(newAdderAmount) 
    }]);
    setNewAdderName("");
    setNewAdderAmount("");
  };

  const handleRemoveCustomAdder = (index: number) => {
    setCustomAdders(prev => prev.filter((_, i) => i !== index));
  };

  const toggleAdder = (adderName: string) => {
    setSelectedAdders(prev => 
      prev.includes(adderName)
        ? prev.filter(a => a !== adderName)
        : [...prev, adderName]
    );
  };

  const resetForm = () => {
    setSelectedCustomerId("");
    setStartDateTime("");
    setEndDateTime("");
    setEventType("");
    setIsInternal(true);
    setSelectedSubcontractorId("");
    setNotes("");
    setInspectionRequired(false);
    setProject(null);
    setAllProjects([]);
    setSelectedProjectId("");
    setSelectedAdders([]);
    setCustomAdders([]);
    setNewAdderName("");
    setNewAdderAmount("");
    setLineItems([]);
    setTotalAmount(0);
    setFixedPrice(null);
    setCustomerSearch("");
    setSelectedAssigneeId("");
    setSubUsers([]);
  };

  const handleRemoveAdder = (adderName: string) => {
    setSelectedAdders(prev => prev.filter(a => a !== adderName));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!selectedCustomerId || !eventType || !startDateTime || !endDateTime) {
      toast.error("Please fill in all required fields");
      return;
    }

    if (!isInternal && !selectedSubcontractorId) {
      toast.error("Please select a subcontractor for external events");
      return;
    }

    setSubmitting(true);

    // Auto-create project if none exists (e.g. partner installs)
    let activeProject = project;
    if (!activeProject) {
      const projectType = (!isInternal && selectedSubcontractorId) ? 'partner' : 'valoa';
      const { data: newProject, error: newProjectError } = await supabase
        .from('projects')
        .insert({
          customer_id: selectedCustomerId,
          project_type: projectType,
          type: projectType,
          deal_status: 'Active',
          install_status: 'ASSIGN & SCHEDULE INSTALL',
          address: selectedCustomer?.address || '',
          city: selectedCustomer?.city || null,
          state: selectedCustomer?.state || null,
          zip: selectedCustomer?.zip || null,
          sold_date: new Date().toISOString().split('T')[0],
        })
        .select('id, customer_id, system_size, panel_count, panel_name, inverter_name, inverter_count, adders, address, city, state, zip, equipment, sales_rep_name, sales_rep_email')
        .single();

      if (newProjectError) {
        setSubmitting(false);
        toast.error("Failed to create project: " + newProjectError.message);
        return;
      }
      activeProject = newProject;
      setProject(newProject);
      toast.info(`Project auto-created as "${projectType}" for ${selectedCustomer?.first_name} ${selectedCustomer?.last_name}`);
    }


    try {
      // Create the event in the database
      const { data: eventData, error: eventError } = await supabase
        .from('project_events')
        .insert({
          project_id: activeProject.id,
          event_type: eventType,
          scheduled_start: new Date(startDateTime).toISOString(),
          scheduled_end: new Date(endDateTime).toISOString(),
          assigned_subcontractor_company_id: isInternal ? null : selectedSubcontractorId,
          notes: notes || null,
          inspection_required: inspectionRequired,
          created_by_id: user?.id
        })
        .select('id')
        .single();

      if (eventError) throw eventError;

      // Fire milestone notifications for survey/inspection scheduling
      import('@/lib/milestoneNotifications').then(({ fireMilestoneNotification }) => {
        if (eventType === 'site_survey') {
          fireMilestoneNotification('SITE_SURVEY_SCHEDULED', selectedCustomerId, activeProject.id);
        } else if (eventType === 'inspection') {
          fireMilestoneNotification('INSPECTION_SCHEDULED', selectedCustomerId, activeProject.id);
        }
      });

      // If external subcontractor, create a proposal and assign sub to project
      if (!isInternal && selectedSubcontractorId) {
        // Assign the subcontractor to the project
        const { error: assignError } = await supabase
          .from('projects')
          .update({ assigned_subcontractor_id: selectedSubcontractorId })
          .eq('id', activeProject.id);

        if (assignError) throw assignError;

        // Always create a proposal for external subcontractor events (even $0 corrections)
        const { error: proposalError } = await supabase
          .from('pay_proposals')
          .insert({
            project_id: activeProject.id,
            assigned_subcontractor_company_id: selectedSubcontractorId,
            proposed_amount: totalAmount,
            effective_event_id: eventData.id,
            line_items: lineItems.length > 0 ? lineItems.map(item => ({
              name: item.name,
              amount: item.amount,
              rateType: item.rateType
            })) : [{ name: notes || 'Correction', amount: 0, rateType: 'fixed' }],
            status: 'Proposed',
            created_by: user?.id
          });

        if (proposalError) throw proposalError;
      }

      // Send to Zapier webhook (Google Calendar event)
      const webhookUrl = 'https://hooks.zapier.com/hooks/catch/20977365/u08qgma/';
      
      const selectedAssignee = subUsers.find(u => u.id === selectedAssigneeId);

      // Lookup sales rep manager
      let managerName = '';
      let managerEmail = '';
      if (activeProject.sales_rep_email) {
        const { data: managerData } = await supabase
          .from('rep_manager_assignments')
          .select('manager_email')
          .eq('rep_email', activeProject.sales_rep_email!)
          .eq('active', true)
          .maybeSingle();
        if (managerData?.manager_email) {
          managerEmail = managerData.manager_email;
          const { data: managerProfile } = await supabase
            .from('profiles')
            .select('first_name, last_name')
            .eq('email', managerData.manager_email)
            .maybeSingle();
          if (managerProfile) {
            managerName = `${managerProfile.first_name || ''} ${managerProfile.last_name || ''}`.trim();
          }
        }
      }

      await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer_name: `${selectedCustomer?.first_name} ${selectedCustomer?.last_name}`,
          customer_address: `${activeProject.address || selectedCustomer?.address}, ${activeProject.city || selectedCustomer?.city}, ${activeProject.state || selectedCustomer?.state} ${activeProject.zip || selectedCustomer?.zip}`,
          customer_phone: selectedCustomer?.phone || '',
          customer_email: selectedCustomer?.email || '',
          subcontractor: isInternal ? 'Valoa Crew (Internal)' : (selectedSubcontractor?.company_name || ''),
          scheduled_start: new Date(startDateTime).toISOString(),
          scheduled_end: new Date(endDateTime).toISOString(),
          subcontractor_email: isInternal ? '' : (selectedSubcontractor?.primary_email || selectedSubcontractor?.email || ''),
          event_type: EVENT_TYPES.find(t => t.value === eventType)?.label || eventType,
          sales_rep_name: activeProject.sales_rep_name || '',
          sales_rep_email: activeProject.sales_rep_email || '',
          sales_rep_manager_name: managerName,
          sales_rep_manager_email: managerEmail,
        }),
        mode: 'no-cors'
      });

      // Send notification webhook for subcontractor assignee
      if (!isInternal && selectedAssignee) {
        const notifyWebhookUrl = 'https://hooks.zapier.com/hooks/catch/20977365/u09mdwt/';
        await fetch(notifyWebhookUrl, {
          method: 'POST',
          body: JSON.stringify({
            project_id: activeProject?.id || '',
            customer_name: `${selectedCustomer?.first_name} ${selectedCustomer?.last_name}`,
            customer_phone: selectedCustomer?.phone || '',
            customer_email: selectedCustomer?.email || '',
            customer_address: activeProject?.address || selectedCustomer?.address || '',
            customer_city: activeProject?.city || selectedCustomer?.city || '',
            customer_state: activeProject?.state || selectedCustomer?.state || '',
            customer_zip: activeProject?.zip || selectedCustomer?.zip || '',
            event_type: EVENT_TYPES.find(t => t.value === eventType)?.label || eventType,
            start_datetime: startDateTime,
            end_datetime: endDateTime,
            inspection_required: inspectionRequired,
            notes: notes || '',
            panel_type: activeProject?.panel_name || '',
            system_size: activeProject?.system_size || '',
            battery_count: (activeProject?.equipment as any)?.battery_count || '',
            adders: selectedAdders.join(', '),
            assignee_name: `${selectedAssignee.first_name || ''} ${selectedAssignee.last_name || ''}`.trim(),
            assignee_email: selectedAssignee.email,
          }),
          mode: 'no-cors'
        });
      }

      toast.success("Event scheduled" + (!isInternal ? " and proposal created!" : "!"));
      resetForm();
      onOpenChange(false);
      onSuccess();
    } catch (error: any) {
      console.error('Error scheduling event:', error);
      toast.error('Error scheduling event: ' + error.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Get billable project adders (filter out monitoring, survey, etc.)
  // Handle both string arrays ["Adder1", "Adder2"] and object arrays [{name: "Adder1", price: 100}]
  const projectAdders = project?.adders && Array.isArray(project.adders) 
    ? (project.adders as any[])
        .map(a => {
          // Handle string format
          if (typeof a === 'string') {
            return { name: a, price: 0 };
          }
          // Handle object format
          return { name: a.name || a.title || '', price: a.price || a.amount || 0 };
        })
        .filter(a => a.name && !isAdderNonBillable(a.name))
    : [];

  // Get subcontractor available adders
  const subcontractorAdderOptions = selectedSubcontractor?.adder_rates 
    ? Object.entries(selectedSubcontractor.adder_rates as Record<string, any>)
        .flatMap(([category, rates]) => {
          if (typeof rates === 'object' && rates !== null) {
            return Object.entries(rates as Record<string, number | null>)
              .filter(([_, value]) => value !== null)
              .map(([key, value]) => ({
                name: key.replace(/_/g, ' '),
                category,
                rate: value as number
              }));
          }
          return [];
        })
        .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }))
    : [];

  return (
    <Dialog open={open} onOpenChange={(open) => { if (!open) resetForm(); onOpenChange(open); }}>
      <DialogContent className="max-w-2xl max-h-[85vh] p-0 flex flex-col">
        <DialogHeader className="px-6 pt-6 pb-2 flex-shrink-0">
          <DialogTitle>Schedule Event</DialogTitle>
          <DialogDescription>
            Schedule a site survey, install, or other event. External events generate proposals.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-6 pb-6">
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Customer Selection */}
            <div className="space-y-2">
              <Label>Customer *</Label>
              <div className="relative mb-2">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  placeholder="Search customers..."
                  value={customerSearch}
                  onChange={(e) => setCustomerSearch(e.target.value)}
                  className="pl-9"
                />
              </div>
              <Select value={selectedCustomerId} onValueChange={setSelectedCustomerId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select customer..." />
                </SelectTrigger>
                <SelectContent>
                  {filteredCustomers.slice(0, 50).map(c => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.first_name} {c.last_name} - {c.address}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Project Selection (when multiple projects) */}
            {selectedCustomer && allProjects.length > 1 && (
              <div className="space-y-2">
                <Label>Select Project *</Label>
                <Select value={selectedProjectId} onValueChange={setSelectedProjectId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select project address..." />
                  </SelectTrigger>
                  <SelectContent>
                    {allProjects.map(p => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.address || 'No address'}{p.city ? `, ${p.city}` : ''}{p.state ? `, ${p.state}` : ''} {p.zip || ''}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Customer/Project Info */}
            {selectedCustomer && (
              <div className="p-3 rounded-lg bg-muted text-sm space-y-2">
                <p className="font-medium">{selectedCustomer.first_name} {selectedCustomer.last_name}</p>
                <p className="text-muted-foreground">
                  {project?.address || selectedCustomer.address}{project?.city ? `, ${project.city}` : selectedCustomer.city ? `, ${selectedCustomer.city}` : ''}{project?.state ? `, ${project.state}` : selectedCustomer.state ? `, ${selectedCustomer.state}` : ''} {project?.zip || selectedCustomer.zip || ''}
                </p>
                {loadingProject ? (
                  <p className="text-muted-foreground">Loading project...</p>
                ) : allProjects.length > 1 && !selectedProjectId ? (
                  <p className="text-valoa-orange">Please select a project above</p>
                ) : project ? (
                  <div className="pt-2 border-t border-border">
                    <p className="font-medium">Project Details:</p>
                    <p className="text-muted-foreground">
                      System: {project.system_size || 0} kW • {project.panel_count || 0} panels
                    </p>
                    {project.panel_name && (
                      <p className="text-muted-foreground">Panels: {project.panel_name}</p>
                    )}
                    {project.inverter_name && (
                      <p className="text-muted-foreground">Inverter: {project.inverter_name}</p>
                    )}
                  </div>
                ) : (
                  <p className="text-valoa-orange">No project found for this customer</p>
                )}
              </div>
            )}

            {/* Event Type & Dates */}
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Event Type *</Label>
                <Select value={eventType} onValueChange={setEventType}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select event type..." />
                  </SelectTrigger>
                  <SelectContent>
                    {EVENT_TYPES.map(type => (
                      <SelectItem key={type.value} value={type.value}>{type.label}</SelectItem>
                    ))}
                  </SelectContent>
              </Select>

              {/* Event-type-specific pricing */}
              {eventType === 'site_survey' && !isInternal && selectedSubcontractorId && (
                <div className="space-y-2 p-3 rounded-lg bg-muted">
                  <Label className="text-sm font-medium">Site Survey Price</Label>
                  <div className="flex gap-2">
                    {[150, 200, 250].map(price => (
                      <Button
                        key={price}
                        type="button"
                        variant={fixedPrice === price ? "default" : "outline"}
                        size="sm"
                        onClick={() => setFixedPrice(price)}
                        className={fixedPrice === price ? "gradient-valoa text-primary-foreground" : ""}
                      >
                        ${price}
                      </Button>
                    ))}
                  </div>
                </div>
              )}

              {eventType === 'service' && !isInternal && selectedSubcontractorId && (
                <div className="space-y-2 p-3 rounded-lg bg-muted">
                  <Label className="text-sm font-medium">Service Price: ${fixedPrice ?? 0}</Label>
                  <Slider
                    value={[fixedPrice ?? 0]}
                    onValueChange={([val]) => setFixedPrice(val)}
                    min={0}
                    max={5000}
                    step={25}
                    className="w-full"
                  />
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>$0</span>
                    <span>$5,000</span>
                  </div>
                </div>
              )}

              {(eventType === 'inspection' || eventType === 'correction') && !isInternal && selectedSubcontractorId && (
                <div className="p-3 rounded-lg bg-muted">
                  <p className="text-sm text-muted-foreground">No pricing for {EVENT_TYPES.find(t => t.value === eventType)?.label} events.</p>
                </div>
              )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>Start Date/Time *</Label>
                  <Input
                    type="datetime-local"
                    value={startDateTime}
                    onChange={(e) => setStartDateTime(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label>End Date/Time *</Label>
                  <Input
                    type="datetime-local"
                    value={endDateTime}
                    onChange={(e) => setEndDateTime(e.target.value)}
                  />
                </div>
              </div>

              {/* Inspection Required Toggle */}
              <div className="flex items-center gap-2 mt-3">
                <Checkbox
                  id="inspectionRequired"
                  checked={inspectionRequired}
                  onCheckedChange={(checked) => setInspectionRequired(checked === true)}
                />
                <Label htmlFor="inspectionRequired" className="cursor-pointer">
                  Inspection required?
                </Label>
              </div>
            </div>

            {/* Internal vs External */}
            <div className="space-y-3">
              <Label>Assignment Type *</Label>
              <div className="flex gap-4">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    checked={isInternal}
                    onChange={() => {
                      setIsInternal(true);
                      setSelectedSubcontractorId("");
                    }}
                    className="accent-primary"
                  />
                  <span>Internal (Valoa Crew)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    checked={!isInternal}
                    onChange={() => setIsInternal(false)}
                    className="accent-primary"
                  />
                  <span>External (Subcontractor)</span>
                </label>
              </div>

              {!isInternal && (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label>Select Subcontractor *</Label>
                    <Select value={selectedSubcontractorId} onValueChange={setSelectedSubcontractorId}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select subcontractor..." />
                      </SelectTrigger>
                      <SelectContent>
                        {subcontractors.map(sub => (
                          <SelectItem key={sub.id} value={sub.id}>
                            {sub.company_name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {selectedSubcontractorId && subUsers.length > 0 && (
                    <div className="space-y-2">
                      <Label>Notify Assignee</Label>
                      <Select value={selectedAssigneeId} onValueChange={setSelectedAssigneeId}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select person to notify..." />
                        </SelectTrigger>
                        <SelectContent>
                          {subUsers.map(u => (
                            <SelectItem key={u.id} value={u.id}>
                              {u.first_name} {u.last_name} — {u.email}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Adders Section - For all external event types (service events don't require a project) */}
            {!isInternal && selectedSubcontractorId && (project || eventType === 'service') && (
              <div className="space-y-4 border rounded-lg p-4">
                <Label className="text-base font-semibold">Adders & Pricing</Label>
                
                {/* Project Adders - with delete option (auto-populated only for installs) */}
                {selectedAdders.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-sm text-muted-foreground">Included Adders (click X to remove):</p>
                    <div className="flex flex-wrap gap-2">
                      {selectedAdders.map((adderName, idx) => (
                        <Badge key={idx} variant="secondary" className="text-xs flex items-center gap-1 pr-1">
                          {adderName}
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-4 w-4 p-0 hover:bg-destructive/20"
                            onClick={() => handleRemoveAdder(adderName)}
                          >
                            <Trash2 className="w-3 h-3" />
                          </Button>
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                {/* Additional Adders from Subcontractor Rates */}
                {subcontractorAdderOptions.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-sm text-muted-foreground">Add from subcontractor rates:</p>
                    <Select onValueChange={(name) => {
                      if (!selectedAdders.includes(name)) {
                        setSelectedAdders(prev => [...prev, name]);
                      }
                    }}>
                      <SelectTrigger>
                        <SelectValue placeholder="Add an adder..." />
                      </SelectTrigger>
                      <SelectContent>
                        {subcontractorAdderOptions
                          .filter(opt => !selectedAdders.some(a => a && opt.name && a.toLowerCase().includes(opt.name.toLowerCase())))
                          .map((opt, idx) => (
                            <SelectItem key={idx} value={opt.name}>
                              {opt.name} - ${opt.rate} ({opt.category})
                            </SelectItem>
                          ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                {/* Custom Adders */}
                <div className="space-y-2">
                  <p className="text-sm text-muted-foreground">Custom adders:</p>
                  {customAdders.map((adder, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <Badge variant="secondary" className="flex-1">
                        {adder.name}: ${adder.amount.toFixed(2)}
                      </Badge>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6"
                        onClick={() => handleRemoveCustomAdder(idx)}
                      >
                        <Trash2 className="w-3 h-3" />
                      </Button>
                    </div>
                  ))}
                  <div className="flex gap-2">
                    <Input
                      placeholder="Adder name"
                      value={newAdderName}
                      onChange={(e) => setNewAdderName(e.target.value)}
                      className="flex-1"
                    />
                    <Input
                      type="number"
                      placeholder="Amount"
                      value={newAdderAmount}
                      onChange={(e) => setNewAdderAmount(e.target.value)}
                      className="w-24"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      onClick={handleAddCustomAdder}
                      disabled={!newAdderName || !newAdderAmount}
                    >
                      <Plus className="w-4 h-4" />
                    </Button>
                  </div>
                </div>

                {/* Payment Summary */}
                {lineItems.length > 0 && (
                  <div className="space-y-2 pt-4 border-t">
                    <p className="text-sm font-medium flex items-center gap-2">
                      <DollarSign className="w-4 h-4" />
                      Expected Payout:
                    </p>
                    <div className="space-y-1 text-sm">
                      {lineItems.map((item, idx) => (
                        <div key={idx} className="flex justify-between">
                          <span className="text-muted-foreground">{item.name}</span>
                          <span>${item.amount.toFixed(2)}</span>
                        </div>
                      ))}
                      <div className="flex justify-between font-bold pt-2 border-t">
                        <span>Total</span>
                        <span className="text-valoa-teal">${totalAmount.toFixed(2)}</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="space-y-2">
              <Label>Notes</Label>
              <Textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Any additional notes..."
                rows={3}
              />
            </div>

            {/* Actions */}
            <div className="flex justify-end gap-3 pt-4">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button 
                type="submit" 
                className="gradient-valoa text-primary-foreground" 
                disabled={submitting || !project}
              >
                {submitting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                {!isInternal && totalAmount > 0 ? 'Schedule & Create Proposal' : 'Schedule Event'}
              </Button>
            </div>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  );
}
