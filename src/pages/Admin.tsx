import { useState, useEffect } from "react";
import { MainLayout } from "@/components/layout/MainLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { 
  Settings, 
  Users, 
  Key, 
  FileText, 
  Plug, 
  Shield,
  Plus,
  Search,
  Edit,
  ExternalLink,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  UserPlus,
  Clock,
  Check,
  X,
  Upload,
  Building2,
  Trash2,
  Lock,
  Eye
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { DataImportCard } from "@/components/admin/DataImportCard";
import { AHJImportCard } from "@/components/admin/AHJImportCard";
import { MondayAppointmentsImport } from "@/components/admin/MondayAppointmentsImport";
import { ClickUpImportCard } from "@/components/admin/ClickUpImportCard";
import { SalesRepManagement } from "@/components/admin/SalesRepManagement";
import { SalesOrgManagement } from "@/components/admin/SalesOrgManagement";
import { DeleteConfirmDialog } from "@/components/shared/DeleteConfirmDialog";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { useNavigate } from "react-router-dom";
import { format } from "date-fns";
import type { Database } from "@/integrations/supabase/types";

type AppRole = Database['public']['Enums']['app_role'];

const roleLabels: Record<string, string> = {
  admin: 'Admin',
  sales_rep: 'Sales Rep',
  sales_admin: 'Sales Admin',
  sales_rep_manager: 'Sales Rep Manager',
  setter: 'Setter',
  customer_service: 'CX',
  permitting: 'Permitting',
  field_ops: 'Field Ops',
  funding: 'Funding',
  subcontractor: 'Subcontractor',
  accounting: 'Accounting',
  customer: 'Customer'
};

const roleColors: Record<string, string> = {
  admin: 'bg-red-600/20 text-red-400 border-red-600/30',
  sales_rep: 'bg-sisu-orange/20 text-sisu-orange border-sisu-orange/30',
  sales_admin: 'bg-sisu-accent/20 text-sisu-accent border-sisu-accent/30',
  sales_rep_manager: 'bg-amber-600/20 text-amber-400 border-amber-600/30',
  setter: 'bg-yellow-600/20 text-yellow-400 border-yellow-600/30',
  customer_service: 'bg-blue-600/20 text-blue-400 border-blue-600/30',
  permitting: 'bg-purple-600/20 text-purple-400 border-purple-600/30',
  field_ops: 'bg-green-600/20 text-green-400 border-green-600/30',
  funding: 'bg-cyan-600/20 text-cyan-400 border-cyan-600/30',
  subcontractor: 'bg-sisu-blue/20 text-sisu-blue border-sisu-blue/30',
  accounting: 'bg-emerald-600/20 text-emerald-400 border-emerald-600/30',
  customer: 'bg-sky-600/20 text-sky-400 border-sky-600/30'
};

const pageLabels: Record<string, string> = {
  dashboard: 'Dashboard',
  sales: 'Sales',
  calendar: 'Calendar',
  cx: 'CX',
  permitting: 'Permitting',
  installs: 'Installs',
  funding: 'Funding',
  accounting: 'Accounting',
  subcontractors: 'Subcontractors',
  service_cases: 'Service Cases',
  marketing: 'Marketing',
  admin: 'Admin',
  subcontractor_portal: 'Subcontractor Portal',
  customer_portal: 'Customer Portal',
  sales_rep_portal: 'Sales Rep Portal'
};

interface UserWithRoles {
  id: string;
  email: string;
  first_name: string | null;
  last_name: string | null;
  phone: string | null;
  office: string | null;
  is_active: boolean;
  created_at: string;
  roles: AppRole[];
  subcontractor_company_id: string | null;
}

interface AccessRequest {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  office: string | null;
  status: string;
  created_at: string;
}

interface LeadSource {
  id: string;
  name: string;
  is_active: boolean;
}

interface RolePermission {
  id: string;
  role: string;
  page_key: string;
  can_access: boolean;
}

interface SubcontractorCompany {
  id: string;
  company_name: string;
  is_active: boolean;
}

interface ManagerAssignment {
  id: string;
  rep_email: string;
  manager_email: string;
  active: boolean;
}

export default function Admin() {
  const { toast } = useToast();
  const { user, startImpersonation } = useAuth();
  const navigate = useNavigate();
  const [userSearchTerm, setUserSearchTerm] = useState("");
  const [users, setUsers] = useState<UserWithRoles[]>([]);
  const [accessRequests, setAccessRequests] = useState<AccessRequest[]>([]);
  const [leadSources, setLeadSources] = useState<LeadSource[]>([]);
  const [rolePermissions, setRolePermissions] = useState<RolePermission[]>([]);
  const [subcontractorCompanies, setSubcontractorCompanies] = useState<SubcontractorCompany[]>([]);
  const [managerAssignments, setManagerAssignments] = useState<ManagerAssignment[]>([]);
  const [selectedManagerEmail, setSelectedManagerEmail] = useState<string>("");
  const [loading, setLoading] = useState(true);
  
  // Edit user dialog
  const [editRolesOpen, setEditRolesOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<UserWithRoles | null>(null);
  const [selectedRoles, setSelectedRoles] = useState<AppRole[]>([]);
  const [selectedSubcontractorCompanyId, setSelectedSubcontractorCompanyId] = useState<string | null>(null);
  const [editFirstName, setEditFirstName] = useState("");
  const [editLastName, setEditLastName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editOffice, setEditOffice] = useState("");
  const [editRedline, setEditRedline] = useState("");
  
  // Add lead source dialog
  const [addLeadSourceOpen, setAddLeadSourceOpen] = useState(false);
  const [newLeadSourceName, setNewLeadSourceName] = useState("");

  // Approve request dialog
  const [approveDialogOpen, setApproveDialogOpen] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState<AccessRequest | null>(null);
  const [approveRoles, setApproveRoles] = useState<AppRole[]>(['sales_rep']);
  const [tempPassword, setTempPassword] = useState("");
  const [approveSubcontractorCompanyId, setApproveSubcontractorCompanyId] = useState<string | null>(null);

  // Add user manually dialog
  const [addUserOpen, setAddUserOpen] = useState(false);
  const [newUserEmail, setNewUserEmail] = useState("");
  const [newUserFirstName, setNewUserFirstName] = useState("");
  const [newUserLastName, setNewUserLastName] = useState("");
  const [newUserOffice, setNewUserOffice] = useState("");
  const [newUserPassword, setNewUserPassword] = useState("");
  const [newUserRoles, setNewUserRoles] = useState<AppRole[]>(['sales_rep']);
  const [newUserSubcontractorCompanyId, setNewUserSubcontractorCompanyId] = useState<string | null>(null);
  const [creatingUser, setCreatingUser] = useState(false);

  // Delete user state
  const [deleteUserOpen, setDeleteUserOpen] = useState(false);
  const [deletingUser, setDeletingUser] = useState<UserWithRoles | null>(null);
  const [deletingUserLoading, setDeletingUserLoading] = useState(false);

  // Set temp password state
  const [tempPasswordDialogOpen, setTempPasswordDialogOpen] = useState(false);
  const [tempPasswordUser, setTempPasswordUser] = useState<UserWithRoles | null>(null);
  const [tempPasswordValue, setTempPasswordValue] = useState("");
  const [settingTempPassword, setSettingTempPassword] = useState(false);

  const handleImpersonate = async (userId: string) => {
    await startImpersonation(userId);
    // Determine where to navigate based on the user's roles
    const targetUser = users.find(u => u.id === userId);
    if (!targetUser) return;
    
    const userRoles = targetUser.roles;
    if (userRoles.includes('subcontractor') && !userRoles.includes('admin')) {
      navigate('/portal/subcontractor');
    } else if ((userRoles.includes('sales_rep') || userRoles.includes('setter') || userRoles.includes('sales_rep_manager') || userRoles.includes('sales_admin')) && !userRoles.includes('admin')) {
      navigate('/portal/rep');
    } else if (userRoles.includes('customer') && !userRoles.includes('admin')) {
      navigate('/portal/customer');
    } else {
      navigate('/');
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      // Fetch profiles with roles
      const { data: profilesData, error: profilesError } = await supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false });

      if (profilesError) throw profilesError;

      // Fetch all user roles
      const { data: rolesData, error: rolesError } = await supabase
        .from('user_roles')
        .select('*');

      if (rolesError) throw rolesError;

      // Combine profiles with roles
      const usersWithRoles: UserWithRoles[] = (profilesData || []).map(profile => ({
        id: profile.id,
        email: profile.email,
        first_name: profile.first_name,
        last_name: profile.last_name,
        phone: (profile as any).phone || null,
        office: profile.office,
        is_active: profile.is_active ?? true,
        created_at: profile.created_at || new Date().toISOString(),
        subcontractor_company_id: profile.subcontractor_company_id,
        roles: (rolesData || [])
          .filter(r => r.user_id === profile.id)
          .map(r => r.role)
      }));

      setUsers(usersWithRoles);

      // Fetch access requests
      const { data: requestsData, error: requestsError } = await supabase
        .from('access_requests')
        .select('*')
        .eq('status', 'pending')
        .order('created_at', { ascending: false });

      if (!requestsError && requestsData) {
        setAccessRequests(requestsData);
      }

      // Fetch lead sources
      const { data: leadSourcesData, error: leadSourcesError } = await supabase
        .from('lead_sources')
        .select('*')
        .order('name');

      if (leadSourcesError) throw leadSourcesError;
      setLeadSources(leadSourcesData || []);

      // Fetch role permissions
      const { data: permissionsData, error: permissionsError } = await supabase
        .from('role_permissions')
        .select('*')
        .order('role');

      if (!permissionsError && permissionsData) {
        setRolePermissions(permissionsData);
      }

      // Fetch subcontractor companies
      const { data: subcontractorsData, error: subcontractorsError } = await supabase
        .from('subcontractors')
        .select('id, company_name, is_active')
        .order('company_name');

      if (!subcontractorsError && subcontractorsData) {
        setSubcontractorCompanies(subcontractorsData);
      }

      // Fetch manager assignments
      const { data: assignmentsData, error: assignmentsError } = await supabase
        .from('rep_manager_assignments')
        .select('*')
        .eq('active', true);

      if (!assignmentsError && assignmentsData) {
        setManagerAssignments(assignmentsData);
      }
    } catch (error) {
      console.error('Error fetching data:', error);
      toast({ title: "Error loading data", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const staffUsers = users.filter(u => !u.roles.includes('customer') || u.roles.length > 1);
  const customerUsers = users.filter(u => u.roles.includes('customer'));

  const filteredStaffUsers = staffUsers.filter(u =>
    `${u.first_name || ''} ${u.last_name || ''}`.toLowerCase().includes(userSearchTerm.toLowerCase()) ||
    u.email.toLowerCase().includes(userSearchTerm.toLowerCase())
  );

  const filteredCustomerUsers = customerUsers.filter(u =>
    `${u.first_name || ''} ${u.last_name || ''}`.toLowerCase().includes(userSearchTerm.toLowerCase()) ||
    u.email.toLowerCase().includes(userSearchTerm.toLowerCase())
  );

  // Get managers (users with sales_rep_manager role)
  const managerUsers = users.filter(u => u.roles.includes('sales_rep_manager'));

  const getManagerForUser = (userEmail: string) => {
    const assignment = managerAssignments.find(a => a.rep_email.toLowerCase() === userEmail.toLowerCase());
    if (!assignment) return null;
    const manager = users.find(u => u.email.toLowerCase() === assignment.manager_email.toLowerCase());
    return manager ? `${manager.first_name || ''} ${manager.last_name || ''}`.trim() || assignment.manager_email : assignment.manager_email;
  };

  const openEditRoles = async (user: UserWithRoles) => {
    setSelectedUser(user);
    setSelectedRoles([...user.roles]);
    setSelectedSubcontractorCompanyId(user.subcontractor_company_id);
    setEditFirstName(user.first_name || "");
    setEditLastName(user.last_name || "");
    setEditEmail(user.email);
    setEditPhone(user.phone || "");
    setEditOffice(user.office || "");
    // Fetch redline from sales_reps table
    const { data: repData } = await supabase.from('sales_reps').select('redline').eq('email', user.email).maybeSingle();
    setEditRedline(repData?.redline != null ? String(repData.redline) : "");
    const assignment = managerAssignments.find(a => a.rep_email.toLowerCase() === user.email.toLowerCase());
    setSelectedManagerEmail(assignment?.manager_email || "");
    setEditRolesOpen(true);
  };

  const handleRoleToggle = (role: AppRole) => {
    setSelectedRoles(prev => 
      prev.includes(role) 
        ? prev.filter(r => r !== role)
        : [...prev, role]
    );
  };

  const handleSaveRoles = async () => {
    if (!selectedUser) return;

    try {
      // Update profile fields
      const { error: profileUpdateError } = await supabase
        .from('profiles')
        .update({
          first_name: editFirstName.trim() || null,
          last_name: editLastName.trim() || null,
          email: editEmail.trim(),
          phone: editPhone.trim() || null,
          office: editOffice.trim() || null,
        })
        .eq('id', selectedUser.id);

      if (profileUpdateError) throw profileUpdateError;

      // Sync roles: insert new ones first (before deleting old) to avoid losing admin access mid-operation
      const currentRolesSet = new Set(selectedUser.roles);
      const newRolesSet = new Set(selectedRoles);
      
      const rolesToAdd = selectedRoles.filter(r => !currentRolesSet.has(r));
      const rolesToRemove = selectedUser.roles.filter(r => !newRolesSet.has(r));

      if (rolesToAdd.length > 0) {
        const { error: insertError } = await supabase
          .from('user_roles')
          .insert(rolesToAdd.map(role => ({
            user_id: selectedUser.id,
            role
          })));
        if (insertError) throw insertError;
      }

      if (rolesToRemove.length > 0) {
        for (const role of rolesToRemove) {
          const { error: deleteError } = await supabase
            .from('user_roles')
            .delete()
            .eq('user_id', selectedUser.id)
            .eq('role', role);
          if (deleteError) throw deleteError;
        }
      }

      // Update subcontractor company link if user has subcontractor role
      if (selectedRoles.includes('subcontractor')) {
        const { error: profileError } = await supabase
          .from('profiles')
          .update({ subcontractor_company_id: selectedSubcontractorCompanyId })
          .eq('id', selectedUser.id);

        if (profileError) {
          console.error('Error updating subcontractor company:', profileError);
          toast({ title: "Error linking to company", variant: "destructive" });
        }
      } else {
        // Clear the link if not a subcontractor
        await supabase
          .from('profiles')
          .update({ subcontractor_company_id: null })
          .eq('id', selectedUser.id);
      }

      // Handle manager assignment for sales_rep or setter users
      if (selectedRoles.includes('sales_rep') || selectedRoles.includes('setter')) {
        // Delete existing assignment
        await supabase
          .from('rep_manager_assignments')
          .delete()
          .eq('rep_email', selectedUser.email);

        // Insert new assignment if a manager is selected
        if (selectedManagerEmail) {
          await supabase
            .from('rep_manager_assignments')
            .insert({
              rep_email: editEmail.trim(),
              manager_email: selectedManagerEmail,
              active: true,
            });
        }
      }

      // Save redline to sales_reps table for sales rep/manager users
      if (selectedRoles.includes('sales_rep') || selectedRoles.includes('sales_rep_manager')) {
        const redlineVal = editRedline.trim() !== '' ? Number(editRedline) : null;
        const { data: existingRep } = await supabase.from('sales_reps').select('id').eq('email', editEmail.trim()).maybeSingle();
        if (existingRep) {
          await supabase.from('sales_reps').update({ redline: redlineVal }).eq('id', existingRep.id);
        } else {
          // Create a sales_reps entry if one doesn't exist
          await supabase.from('sales_reps').insert({
            name: `${editFirstName.trim()} ${editLastName.trim()}`.trim(),
            email: editEmail.trim(),
            redline: redlineVal,
            rep_type: 'internal',
          });
        }
      }

      toast({ title: "User updated successfully" });
      setEditRolesOpen(false);
      setSelectedUser(null);
      setSelectedSubcontractorCompanyId(null);
      setSelectedManagerEmail("");
      fetchData();
    } catch (error) {
      console.error('Error updating user:', error);
      toast({ title: "Error updating user", variant: "destructive" });
    }
  };

  const handleApproveRequest = async () => {
    if (!selectedRequest || !tempPassword) {
      toast({ title: "Please provide a temporary password", variant: "destructive" });
      return;
    }

    if (tempPassword.length < 6) {
      toast({ title: "Password must be at least 6 characters", variant: "destructive" });
      return;
    }

    try {
      // Create the user account via edge function
      const { data, error: createError } = await supabase.functions.invoke('create-user', {
        body: {
          email: selectedRequest.email,
          password: tempPassword,
          first_name: selectedRequest.first_name,
          last_name: selectedRequest.last_name,
          office: selectedRequest.office,
          roles: approveRoles,
          subcontractor_company_id: approveRoles.includes('subcontractor') ? approveSubcontractorCompanyId : null
        }
      });

      if (createError) {
        console.error('Error creating user:', createError);
        toast({ 
          title: "Error creating user", 
          description: createError.message,
          variant: "destructive" 
        });
        return;
      }

      if (data?.error) {
        toast({ 
          title: "Error creating user", 
          description: data.error,
          variant: "destructive" 
        });
        return;
      }

      // Update the access request status
      const { error: updateError } = await supabase
        .from('access_requests')
        .update({ 
          status: 'approved',
          reviewed_by: user?.id,
          reviewed_at: new Date().toISOString()
        })
        .eq('id', selectedRequest.id);

      if (updateError) {
        console.error('Error updating request status:', updateError);
      }

      toast({ 
        title: "User created successfully", 
        description: `${selectedRequest.email} can now log in with the provided password.`
      });
      
      setApproveDialogOpen(false);
      setSelectedRequest(null);
      setTempPassword("");
      setApproveRoles(['sales_rep']);
      setApproveSubcontractorCompanyId(null);
      fetchData();
    } catch (error) {
      console.error('Error approving request:', error);
      toast({ title: "Error approving request", variant: "destructive" });
    }
  };

  const handleDenyRequest = async (request: AccessRequest) => {
    try {
      const { error } = await supabase
        .from('access_requests')
        .update({ 
          status: 'denied',
          reviewed_by: user?.id,
          reviewed_at: new Date().toISOString()
        })
        .eq('id', request.id);

      if (error) throw error;

      toast({ title: "Request denied" });
      fetchData();
    } catch (error) {
      console.error('Error denying request:', error);
      toast({ title: "Error denying request", variant: "destructive" });
    }
  };

  const handleAddUser = async () => {
    if (!newUserEmail || !newUserPassword || !newUserFirstName || !newUserLastName) {
      toast({ title: "Please fill in all required fields", variant: "destructive" });
      return;
    }

    if (newUserPassword.length < 6) {
      toast({ title: "Password must be at least 6 characters", variant: "destructive" });
      return;
    }

    setCreatingUser(true);
    try {
      const { data, error: createError } = await supabase.functions.invoke('create-user', {
        body: {
          email: newUserEmail.toLowerCase().trim(),
          password: newUserPassword,
          first_name: newUserFirstName.trim(),
          last_name: newUserLastName.trim(),
          office: newUserOffice || null,
          roles: newUserRoles,
          subcontractor_company_id: newUserRoles.includes('subcontractor') ? newUserSubcontractorCompanyId : null
        }
      });

      if (createError) {
        toast({ 
          title: "Error creating user", 
          description: createError.message,
          variant: "destructive" 
        });
        return;
      }

      if (data?.error) {
        toast({ 
          title: "Error creating user", 
          description: data.error,
          variant: "destructive" 
        });
        return;
      }

      toast({ 
        title: "User created successfully", 
        description: `${newUserEmail} can now log in.`
      });
      
      setAddUserOpen(false);
      setNewUserEmail("");
      setNewUserFirstName("");
      setNewUserLastName("");
      setNewUserOffice("");
      setNewUserPassword("");
      setNewUserRoles(['sales_rep']);
      setNewUserSubcontractorCompanyId(null);
      fetchData();
    } catch (error) {
      console.error('Error creating user:', error);
      toast({ title: "Error creating user", variant: "destructive" });
    } finally {
      setCreatingUser(false);
    }
  };

  const handleDeleteUser = async () => {
    if (!deletingUser) return;
    setDeletingUserLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('create-user', {
        body: { action: 'delete', user_id: deletingUser.id }
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      toast({ title: "User deleted successfully" });
      setDeleteUserOpen(false);
      setDeletingUser(null);
      fetchData();
    } catch (e: any) {
      toast({ title: e.message || "Error deleting user", variant: "destructive" });
    } finally {
      setDeletingUserLoading(false);
    }
  };

  const handleSetTempPassword = async () => {
    if (!tempPasswordUser || !tempPasswordValue) return;
    if (tempPasswordValue.length < 6) {
      toast({ title: "Password must be at least 6 characters", variant: "destructive" });
      return;
    }
    setSettingTempPassword(true);
    try {
      const { data, error } = await supabase.functions.invoke('create-user', {
        body: { action: 'set_temp_password', user_id: tempPasswordUser.id, password: tempPasswordValue }
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      toast({ title: "Temporary password set", description: `${tempPasswordUser.email} will be prompted to create a new password on next login.` });
      setTempPasswordDialogOpen(false);
      setTempPasswordValue("");
      setTempPasswordUser(null);
    } catch (e: any) {
      toast({ title: e.message || "Error setting password", variant: "destructive" });
    } finally {
      setSettingTempPassword(false);
    }
  };

  const handleAddLeadSource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLeadSourceName.trim()) return;

    try {
      const { error } = await supabase
        .from('lead_sources')
        .insert({ name: newLeadSourceName.trim() });

      if (error) throw error;

      toast({ title: "Lead source added" });
      setNewLeadSourceName("");
      setAddLeadSourceOpen(false);
      fetchData();
    } catch (error) {
      console.error('Error adding lead source:', error);
      toast({ title: "Error adding lead source", variant: "destructive" });
    }
  };

  const handleToggleLeadSource = async (id: string, isActive: boolean) => {
    try {
      const { error } = await supabase
        .from('lead_sources')
        .update({ is_active: isActive })
        .eq('id', id);

      if (error) throw error;
      fetchData();
    } catch (error) {
      console.error('Error toggling lead source:', error);
      toast({ title: "Error updating lead source", variant: "destructive" });
    }
  };

  const handleTogglePermission = async (role: string, pageKey: string, currentValue: boolean) => {
    try {
      // Use upsert to handle missing rows
      const { error } = await supabase
        .from('role_permissions')
        .upsert(
          { role, page_key: pageKey, can_access: !currentValue, updated_at: new Date().toISOString() },
          { onConflict: 'role,page_key' }
        );

      if (error) throw error;
      
      // Update local state - add or update
      setRolePermissions(prev => {
        const existing = prev.find(p => p.role === role && p.page_key === pageKey);
        if (existing) {
          return prev.map(p => 
            p.role === role && p.page_key === pageKey 
              ? { ...p, can_access: !currentValue } 
              : p
          );
        }
        return [...prev, { id: crypto.randomUUID(), role, page_key: pageKey, can_access: !currentValue }];
      });
    } catch (error) {
      console.error('Error updating permission:', error);
      toast({ title: "Error updating permission", variant: "destructive" });
    }
  };

  const getPermission = (role: string, pageKey: string): boolean => {
    const perm = rolePermissions.find(p => p.role === role && p.page_key === pageKey);
    return perm?.can_access ?? false;
  };

  const pendingCount = accessRequests.length;

  if (loading) {
    return (
      <MainLayout>
        <div className="p-4 md:p-8">
          <div className="flex items-center justify-center h-64">
            <div className="animate-pulse text-muted-foreground">Loading...</div>
          </div>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="p-4 md:p-8">
        {/* Header */}
        <div className="mb-6">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-lg gradient-sisu flex items-center justify-center">
              <Settings className="w-5 h-5 text-primary-foreground" />
            </div>
            <h1 className="text-2xl md:text-3xl font-bold text-foreground">Admin</h1>
          </div>
          <p className="text-muted-foreground text-sm md:text-base">
            Manage users, roles, integrations, and system settings
          </p>
        </div>

        <Tabs defaultValue="requests" className="space-y-6">
          <TabsList className="flex-wrap h-auto gap-1">
            <TabsTrigger value="requests" className="flex items-center gap-2">
              <UserPlus className="w-4 h-4" />
              <span className="hidden sm:inline">Access Requests</span>
              {pendingCount > 0 && (
                <Badge variant="destructive" className="ml-1 h-5 w-5 p-0 flex items-center justify-center text-xs">
                  {pendingCount}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="users" className="flex items-center gap-2">
              <Users className="w-4 h-4" />
              <span className="hidden sm:inline">Users</span>
            </TabsTrigger>
            <TabsTrigger value="roles" className="flex items-center gap-2">
              <Shield className="w-4 h-4" />
              <span className="hidden sm:inline">Role Permissions</span>
            </TabsTrigger>
            <TabsTrigger value="lead-sources" className="flex items-center gap-2">
              <FileText className="w-4 h-4" />
              <span className="hidden sm:inline">Lead Sources</span>
            </TabsTrigger>
            <TabsTrigger value="integrations" className="flex items-center gap-2">
              <Plug className="w-4 h-4" />
              <span className="hidden sm:inline">Integrations</span>
            </TabsTrigger>
            <TabsTrigger value="data-import" className="flex items-center gap-2">
              <Upload className="w-4 h-4" />
              <span className="hidden sm:inline">Data Import</span>
            </TabsTrigger>
            <TabsTrigger value="sales-management" className="flex items-center gap-2">
              <Building2 className="w-4 h-4" />
              <span className="hidden sm:inline">Sales Mgmt</span>
            </TabsTrigger>
          </TabsList>

          {/* Access Requests Tab */}
          <TabsContent value="requests" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Clock className="w-5 h-5" />
                  Pending Access Requests
                </CardTitle>
                <CardDescription>Review and approve user access requests</CardDescription>
              </CardHeader>
              <CardContent>
                {accessRequests.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <UserPlus className="w-12 h-12 mx-auto mb-3 opacity-50" />
                    <p>No pending access requests</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {accessRequests.map((request) => (
                      <div key={request.id} className="flex items-center justify-between p-4 rounded-lg border border-border bg-secondary/20">
                        <div className="space-y-1">
                          <p className="font-semibold text-foreground">
                            {request.first_name} {request.last_name}
                          </p>
                          <p className="text-sm text-muted-foreground">{request.email}</p>
                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <Badge variant="outline">{request.office || 'No office'}</Badge>
                            <span>•</span>
                            <span>{format(new Date(request.created_at), 'MMM d, yyyy h:mm a')}</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button 
                            variant="outline" 
                            size="sm"
                            onClick={() => handleDenyRequest(request)}
                            className="text-destructive hover:text-destructive"
                          >
                            <X className="w-4 h-4 mr-1" />
                            Deny
                          </Button>
                          <Button 
                            size="sm"
                            className="gradient-sisu text-primary-foreground"
                            onClick={() => {
                              setSelectedRequest(request);
                              setApproveDialogOpen(true);
                            }}
                          >
                            <Check className="w-4 h-4 mr-1" />
                            Approve
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Users Tab */}
          <TabsContent value="users" className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="relative flex-1 max-w-md">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  placeholder="Search users..."
                  value={userSearchTerm}
                  onChange={(e) => setUserSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>
              <Dialog open={addUserOpen} onOpenChange={setAddUserOpen}>
                <DialogTrigger asChild>
                  <Button className="gradient-sisu text-primary-foreground">
                    <UserPlus className="w-4 h-4 mr-2" />
                    Add User
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-md">
                  <DialogHeader>
                    <DialogTitle>Add New User</DialogTitle>
                    <DialogDescription>Create a new user account manually</DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-2">
                        <Label>First Name *</Label>
                        <Input
                          value={newUserFirstName}
                          onChange={(e) => setNewUserFirstName(e.target.value)}
                          placeholder="John"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Last Name *</Label>
                        <Input
                          value={newUserLastName}
                          onChange={(e) => setNewUserLastName(e.target.value)}
                          placeholder="Doe"
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label>Email *</Label>
                      <Input
                        type="email"
                        value={newUserEmail}
                        onChange={(e) => setNewUserEmail(e.target.value)}
                        placeholder="john@example.com"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Temporary Password *</Label>
                      <Input
                        type="password"
                        value={newUserPassword}
                        onChange={(e) => setNewUserPassword(e.target.value)}
                        placeholder="Min 6 characters"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Office</Label>
                      <Input
                        value={newUserOffice}
                        onChange={(e) => setNewUserOffice(e.target.value)}
                        placeholder="Kansas City"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Roles</Label>
                      <div className="grid grid-cols-2 gap-2">
                        {(Object.keys(roleLabels) as AppRole[]).map((role) => (
                          <label key={role} className="flex items-center gap-2 cursor-pointer">
                            <Checkbox
                              checked={newUserRoles.includes(role)}
                              onCheckedChange={(checked) => {
                                if (checked) {
                                  setNewUserRoles(prev => [...prev, role]);
                                } else {
                                  setNewUserRoles(prev => prev.filter(r => r !== role));
                                }
                              }}
                            />
                            <span className="text-sm">{roleLabels[role]}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                    {newUserRoles.includes('subcontractor') && (
                      <div className="space-y-2 p-4 rounded-lg border border-sisu-blue/30 bg-sisu-blue/5">
                        <Label>Subcontractor Company</Label>
                        <select
                          value={newUserSubcontractorCompanyId || ''}
                          onChange={(e) => setNewUserSubcontractorCompanyId(e.target.value || null)}
                          className="w-full h-10 px-3 rounded-md border border-input bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                        >
                          <option value="">Select a company...</option>
                          {subcontractorCompanies.map((company) => (
                            <option key={company.id} value={company.id}>
                              {company.company_name} {!company.is_active && '(Inactive)'}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                    <div className="flex justify-end gap-2 pt-4">
                      <Button variant="outline" onClick={() => setAddUserOpen(false)}>
                        Cancel
                      </Button>
                      <Button 
                        onClick={handleAddUser} 
                        disabled={creatingUser}
                        className="gradient-sisu text-primary-foreground"
                      >
                        {creatingUser ? "Creating..." : "Create User"}
                      </Button>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
            </div>

            <Tabs defaultValue="staff" className="space-y-4">
              <TabsList>
                <TabsTrigger value="staff">Staff ({staffUsers.length})</TabsTrigger>
                <TabsTrigger value="customers">Customers ({customerUsers.length})</TabsTrigger>
              </TabsList>

              {/* Staff Sub-Tab */}
              <TabsContent value="staff">
                <Card>
                  <CardContent className="p-0">
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>User</TableHead>
                            <TableHead className="hidden md:table-cell">Email</TableHead>
                            <TableHead>Roles</TableHead>
                            <TableHead className="hidden lg:table-cell">Company</TableHead>
                            <TableHead className="hidden lg:table-cell">Manager</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead className="hidden xl:table-cell">Created</TableHead>
                            <TableHead className="text-right">Actions</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {filteredStaffUsers.map((user) => {
                            const linkedCompany = user.subcontractor_company_id 
                              ? subcontractorCompanies.find(c => c.id === user.subcontractor_company_id)
                              : null;
                            return (
                              <TableRow key={user.id}>
                                <TableCell>
                                  <div>
                                    <p className="font-semibold text-foreground">
                                      {user.first_name} {user.last_name}
                                    </p>
                                    <p className="text-xs text-muted-foreground md:hidden">{user.email}</p>
                                  </div>
                                </TableCell>
                                <TableCell className="hidden md:table-cell">{user.email}</TableCell>
                                <TableCell>
                                  <div className="flex flex-wrap gap-1">
                                    {user.roles.length === 0 ? (
                                      <Badge variant="outline" className="text-muted-foreground">No roles</Badge>
                                    ) : (
                                      <>
                                        {user.roles.filter(r => r !== 'customer').slice(0, 2).map((role) => (
                                          <Badge key={role} variant="outline" className={roleColors[role]}>
                                            {roleLabels[role]}
                                          </Badge>
                                        ))}
                                        {user.roles.filter(r => r !== 'customer').length > 2 && (
                                          <Badge variant="outline">+{user.roles.filter(r => r !== 'customer').length - 2}</Badge>
                                        )}
                                      </>
                                    )}
                                  </div>
                                </TableCell>
                                <TableCell className="hidden lg:table-cell">
                                  {linkedCompany ? (
                                    <Badge variant="outline" className="bg-sisu-blue/10 text-sisu-blue border-sisu-blue/30">
                                      {linkedCompany.company_name}
                                    </Badge>
                                  ) : user.roles.includes('subcontractor') ? (
                                    <Badge variant="outline" className="bg-destructive/10 text-destructive border-destructive/30">
                                      Not Linked
                                    </Badge>
                                  ) : (
                                    <span className="text-muted-foreground text-xs">—</span>
                                  )}
                                </TableCell>
                                <TableCell className="hidden lg:table-cell">
                                  {user.roles.includes('sales_rep') ? (
                                    getManagerForUser(user.email) ? (
                                      <span className="text-sm">{getManagerForUser(user.email)}</span>
                                    ) : (
                                      <span className="text-xs text-muted-foreground">Unassigned</span>
                                    )
                                  ) : (
                                    <span className="text-muted-foreground text-xs">—</span>
                                  )}
                                </TableCell>
                                <TableCell>
                                  <Badge variant={user.is_active ? "default" : "secondary"} className={user.is_active ? "bg-green-600/20 text-green-400 border-green-600/30" : ""}>
                                    {user.is_active ? "Active" : "Inactive"}
                                  </Badge>
                                </TableCell>
                                <TableCell className="hidden xl:table-cell text-muted-foreground">
                                  {format(new Date(user.created_at), 'MMM d, yyyy')}
                                </TableCell>
                                <TableCell className="text-right">
                                  <div className="flex items-center justify-end gap-1">
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      title="View as this user"
                                      onClick={() => handleImpersonate(user.id)}
                                    >
                                      <Eye className="w-4 h-4" />
                                    </Button>
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      title="Set temporary password"
                                      onClick={() => {
                                        setTempPasswordUser(user);
                                        setTempPasswordValue("");
                                        setTempPasswordDialogOpen(true);
                                      }}
                                    >
                                      <Lock className="w-4 h-4" />
                                    </Button>
                                    <Button variant="outline" size="sm" onClick={() => openEditRoles(user)}>
                                      <Edit className="w-4 h-4 mr-1" />
                                      Edit
                                    </Button>
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      className="text-destructive hover:text-destructive"
                                      onClick={() => { setDeletingUser(user); setDeleteUserOpen(true); }}
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </Button>
                                  </div>
                                </TableCell>
                              </TableRow>
                            );
                          })}
                          {filteredStaffUsers.length === 0 && (
                            <TableRow>
                              <TableCell colSpan={8} className="text-center text-muted-foreground py-8">
                                No staff users found
                              </TableCell>
                            </TableRow>
                          )}
                        </TableBody>
                      </Table>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              {/* Customers Sub-Tab */}
              <TabsContent value="customers">
                <Card>
                  <CardContent className="p-0">
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Customer</TableHead>
                            <TableHead className="hidden md:table-cell">Email</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead className="hidden xl:table-cell">Created</TableHead>
                            <TableHead className="text-right">Actions</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {filteredCustomerUsers.map((user) => (
                            <TableRow key={user.id}>
                              <TableCell>
                                <div>
                                  <p className="font-semibold text-foreground">
                                    {user.first_name} {user.last_name}
                                  </p>
                                  <p className="text-xs text-muted-foreground md:hidden">{user.email}</p>
                                </div>
                              </TableCell>
                              <TableCell className="hidden md:table-cell">{user.email}</TableCell>
                              <TableCell>
                                <Badge variant={user.is_active ? "default" : "secondary"} className={user.is_active ? "bg-green-600/20 text-green-400 border-green-600/30" : ""}>
                                  {user.is_active ? "Active" : "Inactive"}
                                </Badge>
                              </TableCell>
                              <TableCell className="hidden xl:table-cell text-muted-foreground">
                                {format(new Date(user.created_at), 'MMM d, yyyy')}
                              </TableCell>
                              <TableCell className="text-right">
                                <div className="flex items-center justify-end gap-1">
                                  <Button variant="outline" size="sm" onClick={() => openEditRoles(user)}>
                                    <Edit className="w-4 h-4 mr-1" />
                                    Edit
                                  </Button>
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    className="text-destructive hover:text-destructive"
                                    onClick={() => { setDeletingUser(user); setDeleteUserOpen(true); }}
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </Button>
                                </div>
                              </TableCell>
                            </TableRow>
                          ))}
                          {filteredCustomerUsers.length === 0 && (
                            <TableRow>
                              <TableCell colSpan={5} className="text-center text-muted-foreground py-8">
                                No customer accounts found
                              </TableCell>
                            </TableRow>
                          )}
                        </TableBody>
                      </Table>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </TabsContent>

          {/* Role Permissions Tab */}
          <TabsContent value="roles" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Role Permissions</CardTitle>
                <CardDescription>Configure which pages each role can access</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="sticky left-0 bg-background">Role</TableHead>
                        {Object.keys(pageLabels).map(pageKey => (
                          <TableHead key={pageKey} className="text-center min-w-[100px]">
                            {pageLabels[pageKey]}
                          </TableHead>
                        ))}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {(Object.keys(roleLabels) as AppRole[]).map((role) => (
                        <TableRow key={role}>
                          <TableCell className="sticky left-0 bg-background">
                            <Badge variant="outline" className={roleColors[role]}>
                              {roleLabels[role]}
                            </Badge>
                          </TableCell>
                          {Object.keys(pageLabels).map(pageKey => (
                            <TableCell key={pageKey} className="text-center">
                              <Checkbox
                                checked={getPermission(role, pageKey)}
                                onCheckedChange={() => handleTogglePermission(role, pageKey, getPermission(role, pageKey))}
                                disabled={role === 'admin'} // Admin always has access
                              />
                            </TableCell>
                          ))}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
                <p className="text-xs text-muted-foreground mt-4">
                  Note: Admin role always has access to all pages and cannot be modified.
                </p>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Lead Sources Tab */}
          <TabsContent value="lead-sources" className="space-y-4">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>Lead Sources</CardTitle>
                    <CardDescription>Manage where your leads come from</CardDescription>
                  </div>
                  <Dialog open={addLeadSourceOpen} onOpenChange={setAddLeadSourceOpen}>
                    <DialogTrigger asChild>
                      <Button className="gradient-sisu text-primary-foreground">
                        <Plus className="w-4 h-4 mr-2" />
                        Add Lead Source
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>Add Lead Source</DialogTitle>
                      </DialogHeader>
                      <form onSubmit={handleAddLeadSource} className="space-y-4">
                        <div className="space-y-2">
                          <Label>Source Name</Label>
                          <Input
                            value={newLeadSourceName}
                            onChange={(e) => setNewLeadSourceName(e.target.value)}
                            placeholder="e.g., Referral, Web, Door Knock"
                          />
                        </div>
                        <div className="flex justify-end gap-2">
                          <Button type="button" variant="outline" onClick={() => setAddLeadSourceOpen(false)}>
                            Cancel
                          </Button>
                          <Button type="submit" className="gradient-sisu text-primary-foreground">
                            Add Source
                          </Button>
                        </div>
                      </form>
                    </DialogContent>
                  </Dialog>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {leadSources.length === 0 ? (
                    <p className="text-muted-foreground text-center py-8">No lead sources configured</p>
                  ) : (
                    leadSources.map((source) => (
                      <div key={source.id} className="flex items-center justify-between p-4 rounded-lg border border-border">
                        <div>
                          <p className="font-medium">{source.name}</p>
                        </div>
                        <div className="flex items-center gap-3">
                          <Switch
                            checked={source.is_active}
                            onCheckedChange={(checked) => handleToggleLeadSource(source.id, checked)}
                          />
                          <Badge variant={source.is_active ? "default" : "secondary"} className={source.is_active ? "bg-green-600/20 text-green-400 border-green-600/30" : ""}>
                            {source.is_active ? "Active" : "Inactive"}
                          </Badge>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Integrations Tab */}
          <TabsContent value="integrations" className="space-y-4">
            {/* OpenSolar Integration */}
            <Card className="border-sisu-orange/30">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-lg bg-sisu-orange/20 flex items-center justify-center">
                      <span className="text-2xl">☀️</span>
                    </div>
                    <div>
                      <CardTitle>OpenSolar</CardTitle>
                      <CardDescription>Design and proposal generation</CardDescription>
                    </div>
                  </div>
                  <Badge variant="outline" className="bg-amber-600/20 text-amber-400 border-amber-600/30">
                    <AlertTriangle className="w-3 h-3 mr-1" />
                    Not Configured
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  Connect to OpenSolar to receive sold deals and sync project data. Sales reps will continue to use OpenSolar for proposal creation and design.
                </p>
                <div className="grid gap-4 p-4 rounded-lg border border-border bg-secondary/20">
                  <div className="space-y-2">
                    <Label htmlFor="osBaseUrl">Base URL</Label>
                    <Input id="osBaseUrl" placeholder="https://api.opensolar.com/v1" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="osApiToken">API Token</Label>
                    <div className="relative">
                      <Input id="osApiToken" type="password" placeholder="Enter API token" />
                      <Key className="absolute right-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="osWebhookSecret">Webhook Secret</Label>
                    <Input id="osWebhookSecret" type="password" placeholder="Enter webhook secret" />
                  </div>
                  <div className="flex items-center justify-between pt-2">
                    <div className="flex items-center gap-2">
                      <Switch id="osEnabled" />
                      <Label htmlFor="osEnabled" className="text-sm">Enable Integration</Label>
                    </div>
                    <Button className="gradient-sisu text-primary-foreground">
                      Save Configuration
                    </Button>
                  </div>
                </div>
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <ExternalLink className="w-4 h-4" />
                  <a href="#" className="hover:text-primary">View OpenSolar API Documentation</a>
                </div>
              </CardContent>
            </Card>

            {/* Other Integrations */}
            <div className="grid md:grid-cols-2 gap-4">
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-blue-600/20 flex items-center justify-center">
                        <span className="text-xl">📧</span>
                      </div>
                      <CardTitle className="text-base">Email (SMTP)</CardTitle>
                    </div>
                    <Badge variant="outline" className="bg-green-600/20 text-green-400 border-green-600/30">
                      <CheckCircle2 className="w-3 h-3 mr-1" />
                      Connected
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground mb-3">Send emails to customers</p>
                  <Button variant="outline" size="sm" className="w-full">Configure</Button>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-red-600/20 flex items-center justify-center">
                        <span className="text-xl">📅</span>
                      </div>
                      <CardTitle className="text-base">Google Calendar</CardTitle>
                    </div>
                    <Badge variant="outline" className="bg-muted text-muted-foreground">
                      <XCircle className="w-3 h-3 mr-1" />
                      Not Connected
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground mb-3">Sync appointments</p>
                  <Button variant="outline" size="sm" className="w-full">Connect</Button>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-orange-600/20 flex items-center justify-center">
                        <span className="text-xl">⚡</span>
                      </div>
                      <CardTitle className="text-base">Zapier</CardTitle>
                    </div>
                    <Badge variant="outline" className="bg-muted text-muted-foreground">
                      <XCircle className="w-3 h-3 mr-1" />
                      Not Connected
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground mb-3">Automate workflows</p>
                  <Button variant="outline" size="sm" className="w-full">Connect</Button>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Data Import Tab */}
          <TabsContent value="data-import" className="space-y-4">
            <ClickUpImportCard />
            <div className="grid lg:grid-cols-2 gap-6">
              <DataImportCard />
              <AHJImportCard />
            </div>
            <MondayAppointmentsImport />
          </TabsContent>

          {/* Sales Management Tab */}
          <TabsContent value="sales-management" className="space-y-6">
            <SalesOrgManagement />
            <SalesRepManagement />
          </TabsContent>
        </Tabs>
      </div>

      {/* Edit User Dialog */}
      <Dialog open={editRolesOpen} onOpenChange={setEditRolesOpen}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit User</DialogTitle>
            <DialogDescription>
              {selectedUser?.email}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {/* Profile Fields */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>First Name</Label>
                <Input
                  value={editFirstName}
                  onChange={(e) => setEditFirstName(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>Last Name</Label>
                <Input
                  value={editLastName}
                  onChange={(e) => setEditLastName(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Email</Label>
              <Input
                type="email"
                value={editEmail}
                onChange={(e) => setEditEmail(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Phone</Label>
              <Input
                type="tel"
                value={editPhone}
                onChange={(e) => setEditPhone(e.target.value)}
                placeholder="(555) 123-4567"
              />
            </div>
            <div className="space-y-2">
              <Label>Office</Label>
              <Input
                value={editOffice}
                onChange={(e) => setEditOffice(e.target.value)}
                placeholder="Kansas City"
              />
            </div>

            <div>
              <Label className="mb-2 block">Roles</Label>
              <div className="grid grid-cols-2 gap-3">
                {(Object.keys(roleLabels) as AppRole[]).map((role) => (
                  <label 
                    key={role} 
                    className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                      selectedRoles.includes(role) 
                        ? 'border-sisu-blue bg-sisu-blue/10' 
                        : 'border-border hover:bg-secondary/50'
                    }`}
                  >
                    <Checkbox 
                      checked={selectedRoles.includes(role)}
                      onCheckedChange={() => handleRoleToggle(role)}
                    />
                    <span className="text-sm font-medium">{roleLabels[role]}</span>
                  </label>
                ))}
              </div>
            </div>
            
            {/* Subcontractor company selector - only show when subcontractor role is selected */}
            {selectedRoles.includes('subcontractor') && (
              <div className="space-y-2 p-4 rounded-lg border border-sisu-blue/30 bg-sisu-blue/5">
                <Label>Subcontractor Company</Label>
                <select
                  value={selectedSubcontractorCompanyId || ''}
                  onChange={(e) => setSelectedSubcontractorCompanyId(e.target.value || null)}
                  className="w-full h-10 px-3 rounded-md border border-input bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="">Select a company...</option>
                  {subcontractorCompanies.map((company) => (
                    <option key={company.id} value={company.id}>
                      {company.company_name} {!company.is_active && '(Inactive)'}
                    </option>
                  ))}
                </select>
                <p className="text-xs text-muted-foreground">
                  Link this user to a subcontractor company to grant portal access.
                </p>
              </div>
            )}

            {/* Manager assignment - show for sales_rep or setter roles */}
            {(selectedRoles.includes('sales_rep') || selectedRoles.includes('setter')) && (
              <div className="space-y-2 p-4 rounded-lg border border-amber-600/30 bg-amber-600/5">
                <Label>Assigned Manager</Label>
                <select
                  value={selectedManagerEmail}
                  onChange={(e) => setSelectedManagerEmail(e.target.value)}
                  className="w-full h-10 px-3 rounded-md border border-input bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="">No manager assigned</option>
                  {managerUsers.map((mgr) => (
                    <option key={mgr.id} value={mgr.email}>
                      {mgr.first_name} {mgr.last_name} ({mgr.email})
                    </option>
                  ))}
                </select>
                <p className="text-xs text-muted-foreground">
                  Assign a Sales Rep Manager to oversee this representative or setter.
                </p>
              </div>
            )}

            {/* Redline - show for sales rep or manager roles */}
            {(selectedRoles.includes('sales_rep') || selectedRoles.includes('sales_rep_manager')) && (
              <div className="space-y-2 p-4 rounded-lg border border-primary/30 bg-primary/5">
                <Label>Redline ($/W)</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={editRedline}
                  onChange={(e) => setEditRedline(e.target.value)}
                  placeholder="e.g. 2.50"
                />
                <p className="text-xs text-muted-foreground">
                  Used to calculate expected M1 and M2 payments.
                </p>
              </div>
            )}
            <div className="flex justify-end gap-3 pt-4">
              <Button variant="outline" onClick={() => setEditRolesOpen(false)}>
                Cancel
              </Button>
              <Button className="gradient-sisu text-primary-foreground" onClick={handleSaveRoles}>
                Save Changes
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Approve Request Dialog */}
      <Dialog open={approveDialogOpen} onOpenChange={setApproveDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Approve Access Request</DialogTitle>
            <DialogDescription>
              {selectedRequest?.first_name} {selectedRequest?.last_name} ({selectedRequest?.email})
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Assign Roles</Label>
              <div className="grid grid-cols-2 gap-2">
                {(Object.keys(roleLabels) as AppRole[]).map((role) => (
                  <label 
                    key={role} 
                    className={`flex items-center gap-2 p-2 rounded-lg border cursor-pointer transition-colors text-sm ${
                      approveRoles.includes(role) 
                        ? 'border-sisu-blue bg-sisu-blue/10' 
                        : 'border-border hover:bg-secondary/50'
                    }`}
                  >
                    <Checkbox 
                      checked={approveRoles.includes(role)}
                      onCheckedChange={() => {
                        setApproveRoles(prev => 
                          prev.includes(role) 
                            ? prev.filter(r => r !== role)
                            : [...prev, role]
                        );
                      }}
                    />
                    <span>{roleLabels[role]}</span>
                  </label>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="tempPassword">Temporary Password</Label>
              <Input
                id="tempPassword"
                type="text"
                value={tempPassword}
                onChange={(e) => setTempPassword(e.target.value)}
                placeholder="Enter temporary password for user"
              />
              <p className="text-xs text-muted-foreground">
                Create the user account with this password. They should change it on first login.
              </p>
            </div>
            {approveRoles.includes('subcontractor') && (
              <div className="space-y-2 p-4 rounded-lg border border-sisu-blue/30 bg-sisu-blue/5">
                <Label>Subcontractor Company</Label>
                <select
                  value={approveSubcontractorCompanyId || ''}
                  onChange={(e) => setApproveSubcontractorCompanyId(e.target.value || null)}
                  className="w-full h-10 px-3 rounded-md border border-input bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="">Select a company...</option>
                  {subcontractorCompanies.map((company) => (
                    <option key={company.id} value={company.id}>
                      {company.company_name} {!company.is_active && '(Inactive)'}
                    </option>
                  ))}
                </select>
                <p className="text-xs text-muted-foreground">
                  Link the account now, or leave it blank and assign it later from the staff list.
                </p>
              </div>
            )}
            <div className="flex justify-end gap-3 pt-4">
              <Button variant="outline" onClick={() => setApproveDialogOpen(false)}>
                Cancel
              </Button>
              <Button 
                className="gradient-sisu text-primary-foreground" 
                onClick={handleApproveRequest}
                disabled={!tempPassword || approveRoles.length === 0}
              >
                Approve & Create Account
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <DeleteConfirmDialog
        open={deleteUserOpen}
        onOpenChange={setDeleteUserOpen}
        onConfirm={handleDeleteUser}
        loading={deletingUserLoading}
        title="Delete User"
        description={`This will permanently delete the account for ${deletingUser?.first_name} ${deletingUser?.last_name} (${deletingUser?.email}). This action cannot be undone.`}
      />

      {/* Set Temp Password Dialog */}
      <Dialog open={tempPasswordDialogOpen} onOpenChange={setTempPasswordDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Set Temporary Password</DialogTitle>
            <DialogDescription>
              Set a temporary password for <span className="font-semibold">{tempPasswordUser?.email}</span>. They will be prompted to create their own password on next login.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-2">
              <Label>Temporary Password</Label>
              <Input
                type="text"
                value={tempPasswordValue}
                onChange={(e) => setTempPasswordValue(e.target.value)}
                placeholder="Min 6 characters"
              />
            </div>
            <Button
              className="w-full"
              disabled={settingTempPassword || tempPasswordValue.length < 6}
              onClick={handleSetTempPassword}
            >
              {settingTempPassword ? "Setting..." : "Set Temporary Password"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </MainLayout>
  );
}
