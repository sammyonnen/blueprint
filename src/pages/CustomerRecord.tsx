import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { MainLayout } from "@/components/layout/MainLayout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { 
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { 
  User, 
  Phone, 
  Mail, 
  MapPin, 
  Building,
  MessageSquare,
  Clock,
  Send,
  ArrowLeft,
  Wrench,
  DollarSign,
  AlertCircle,
  CheckCircle2,
  Edit
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";

interface Customer {
  id: string;
  first_name: string;
  last_name: string;
  email: string | null;
  phone: string | null;
  address: string;
  city: string | null;
  state: string | null;
  zip: string | null;
  office: string | null;
  lead_source_id: string | null;
  assigned_rep_id: string | null;
}

interface Project {
  id: string;
  install_status: string;
  permitting_status: string;
  funding_milestone: string;
  finance_type: string;
  system_size: number | null;
  contract_value: number | null;
}

interface Activity {
  id: string;
  activity_type: string;
  content: string;
  created_at: string;
  user_id: string | null;
  project_id: string | null;
  metadata: unknown;
  profile?: {
    first_name: string | null;
    last_name: string | null;
  };
}

interface Profile {
  id: string;
  first_name: string | null;
  last_name: string | null;
  email: string;
}

const activityIcons: Record<string, React.ReactNode> = {
  note: <MessageSquare className="w-4 h-4" />,
  status_change: <AlertCircle className="w-4 h-4" />,
  call: <Phone className="w-4 h-4" />,
  email: <Mail className="w-4 h-4" />,
  payment: <DollarSign className="w-4 h-4" />,
  system: <CheckCircle2 className="w-4 h-4" />
};

const activityColors: Record<string, string> = {
  note: "bg-blue-600/20 text-blue-400",
  status_change: "bg-amber-600/20 text-amber-400",
  call: "bg-green-600/20 text-green-400",
  email: "bg-purple-600/20 text-purple-400",
  payment: "bg-valoa-gold/20 text-valoa-gold",
  system: "bg-muted text-muted-foreground"
};

const INSTALL_STATUSES = [
  'PENDING WELCOME CALL',
  'READY FOR SITE SURVEY',
  'SITE SURVEY SCHEDULED',
  'REVIEW SITE SURVEY',
  'READY FOR DESIGN',
  'SUBMITTED TO DESIGN',
  'PENDING PERMIT',
  'ASSIGN & SCHEDULE INSTALL',
  'ORDER MATERIALS',
  'INSTALL SCHEDULED',
  'INSTALL IN PROGRESS',
  'READY FOR INSPECTION',
  'AHJ INSPECTION SCHEDULED',
  'PENDING CONTRACT APPROVAL',
  'AHJ INSPECTION FAILED',
  'AHJ RE-INSP. SCHEDULED',
  'PENDING UTILITY SUBMISSION',
  'UTILITY INSP. REQUESTED',
  'UTILITY INSPECTION FAILED',
  'UTILITY RE-INSP. SCHEDULED',
  'PENDING PTO',
  'PENDING FUNDING (M3)',
  'COMPLETE'
];

const PERMITTING_STATUSES = [
  'Verify Approved System Size',
  'AHJ Discovery',
  'Pending Design',
  'Submit to Utility',
  'Submit Permit Application',
  'Permit Application Submitted',
  'Permit Approved',
  'Schedule Shut-Off',
  'Pending Install',
  'Verify/Schedule AHJ Inspection',
  'Request Utility Inspection',
  'Utility Inspection Requested',
  'Utility Inspection Failed',
  'PTO Granted'
];

export default function CustomerRecord() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, profile: currentUserProfile } = useAuth();
  const { toast } = useToast();

  const [customer, setCustomer] = useState<Customer | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [allProfiles, setAllProfiles] = useState<Profile[]>([]);
  const [newNote, setNewNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  
  // Status update dialog
  const [statusDialogOpen, setStatusDialogOpen] = useState(false);
  const [statusType, setStatusType] = useState<'install' | 'permitting'>('install');
  const [newStatus, setNewStatus] = useState("");

  useEffect(() => {
    if (id) fetchData();
  }, [id]);

  useEffect(() => {
    if (projects.length > 0 && !selectedProjectId) {
      setSelectedProjectId(projects[0].id);
    }
  }, [projects, selectedProjectId]);

  const fetchData = async () => {
    setLoading(true);
    try {
      // Fetch customer
      const { data: customerData, error: customerError } = await supabase
        .from('customers')
        .select('*')
        .eq('id', id)
        .maybeSingle();

      if (customerError) throw customerError;
      if (!customerData) {
        navigate('/');
        return;
      }
      setCustomer(customerData);

      // Fetch projects
      const { data: projectsData, error: projectsError } = await supabase
        .from('projects')
        .select('*')
        .eq('customer_id', id);

      if (projectsError) throw projectsError;
      setProjects(projectsData || []);

      // Fetch all profiles for tagging
      const { data: profilesData, error: profilesError } = await supabase
        .from('profiles')
        .select('id, first_name, last_name, email')
        .eq('is_active', true);

      if (profilesError) throw profilesError;
      setAllProfiles(profilesData || []);

      // Fetch activities with user profiles
      const { data: activitiesData, error: activitiesError } = await supabase
        .from('activities')
        .select(`
          *,
          profile:profiles(first_name, last_name)
        `)
        .eq('customer_id', id)
        .order('created_at', { ascending: false });

      if (activitiesError) throw activitiesError;
      
      const transformedActivities = (activitiesData || []).map(a => ({
        ...a,
        profile: Array.isArray(a.profile) ? a.profile[0] : a.profile
      }));
      setActivities(transformedActivities);
    } catch (error) {
      console.error('Error fetching data:', error);
      toast({
        title: "Error loading customer",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const handleAddNote = async () => {
    if (!newNote.trim() || !user) return;

    setSubmitting(true);
    try {
      const { error } = await supabase
        .from('activities')
        .insert({
          customer_id: id,
          project_id: selectedProjectId,
          user_id: user.id,
          activity_type: 'note',
          content: newNote.trim()
        });

      if (error) throw error;

      toast({
        title: "Note added",
        description: "Your note has been saved"
      });
      setNewNote("");
      fetchData();
    } catch (error) {
      console.error('Error adding note:', error);
      toast({
        title: "Error adding note",
        variant: "destructive"
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateStatus = async () => {
    if (!selectedProjectId || !newStatus) return;

    try {
      const updateData = statusType === 'install' 
        ? { install_status: newStatus }
        : { permitting_status: newStatus };

      const { error } = await supabase
        .from('projects')
        .update(updateData)
        .eq('id', selectedProjectId);

      if (error) throw error;

      toast({ title: "Status updated successfully" });
      setStatusDialogOpen(false);
      setNewStatus("");
      fetchData();
    } catch (error) {
      console.error('Error updating status:', error);
      toast({ title: "Error updating status", variant: "destructive" });
    }
  };

  const openStatusDialog = (type: 'install' | 'permitting') => {
    setStatusType(type);
    const currentProject = projects.find(p => p.id === selectedProjectId);
    setNewStatus(type === 'install' ? currentProject?.install_status || '' : currentProject?.permitting_status || '');
    setStatusDialogOpen(true);
  };

  // Parse note content to highlight @mentions
  const parseNoteContent = (content: string) => {
    const mentionRegex = /@(\w+\s\w+)/g;
    const parts = content.split(mentionRegex);
    
    return parts.map((part, index) => {
      const isMatch = allProfiles.some(p => `${p.first_name} ${p.last_name}` === part);
      if (isMatch) {
        return (
          <span key={index} className="text-valoa-teal font-medium">
            @{part}
          </span>
        );
      }
      return part;
    });
  };

  // Filter activities for selected project
  const projectActivities = selectedProjectId 
    ? activities.filter(a => a.project_id === selectedProjectId || a.project_id === null)
    : activities;

  if (loading) {
    return (
      <MainLayout>
        <div className="flex items-center justify-center h-64">
          <div className="animate-pulse text-muted-foreground">Loading...</div>
        </div>
      </MainLayout>
    );
  }

  if (!customer) {
    return (
      <MainLayout>
        <div className="flex items-center justify-center h-64">
          <p className="text-muted-foreground">Customer not found</p>
        </div>
      </MainLayout>
    );
  }

  const selectedProject = projects.find(p => p.id === selectedProjectId);

  return (
    <MainLayout title={`${customer.first_name} ${customer.last_name}`}>
      <div className="space-y-6">
        {/* Header with back button */}
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold">
              {customer.first_name} {customer.last_name}
            </h1>
            <p className="text-muted-foreground">{customer.address}</p>
          </div>
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          {/* Left Column - Customer Info & Projects */}
          <div className="lg:col-span-2 space-y-6">
            {/* Customer Info */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <User className="w-5 h-5" />
                  Customer Information
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="flex items-center gap-3">
                    <Mail className="w-4 h-4 text-muted-foreground" />
                    <div>
                      <p className="text-sm text-muted-foreground">Email</p>
                      <p className="font-medium">{customer.email || 'Not provided'}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Phone className="w-4 h-4 text-muted-foreground" />
                    <div>
                      <p className="text-sm text-muted-foreground">Phone</p>
                      <p className="font-medium">{customer.phone || 'Not provided'}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <MapPin className="w-4 h-4 text-muted-foreground" />
                    <div>
                      <p className="text-sm text-muted-foreground">Address</p>
                      <p className="font-medium">
                        {customer.address}
                        {customer.city && `, ${customer.city}`}
                        {customer.state && `, ${customer.state}`}
                        {customer.zip && ` ${customer.zip}`}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Building className="w-4 h-4 text-muted-foreground" />
                    <div>
                      <p className="text-sm text-muted-foreground">Office</p>
                      <p className="font-medium">{customer.office || 'Not assigned'}</p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Project Selector (if multiple projects) */}
            {projects.length > 1 && (
              <div className="flex items-center gap-4">
                <Label>Select Project:</Label>
                <Select value={selectedProjectId || ''} onValueChange={setSelectedProjectId}>
                  <SelectTrigger className="w-64">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {projects.map(p => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.finance_type} - {p.system_size}kW
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Project Status */}
            {selectedProject && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Wrench className="w-5 h-5" />
                    Project Status
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid sm:grid-cols-3 gap-4">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <p className="text-sm text-muted-foreground">Install Status</p>
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          className="h-6 w-6"
                          onClick={() => openStatusDialog('install')}
                        >
                          <Edit className="w-3 h-3" />
                        </Button>
                      </div>
                      <Badge variant="outline" className="bg-valoa-teal/20 text-valoa-teal border-valoa-teal/30">
                        {selectedProject.install_status}
                      </Badge>
                    </div>
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <p className="text-sm text-muted-foreground">Permitting Status</p>
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          className="h-6 w-6"
                          onClick={() => openStatusDialog('permitting')}
                        >
                          <Edit className="w-3 h-3" />
                        </Button>
                      </div>
                      <Badge variant="outline" className="bg-purple-600/20 text-purple-400 border-purple-600/30">
                        {selectedProject.permitting_status}
                      </Badge>
                    </div>
                    <div className="space-y-2">
                      <p className="text-sm text-muted-foreground">Funding Milestone</p>
                      <Badge variant="outline" className="bg-valoa-gold/20 text-valoa-gold border-valoa-gold/30">
                        {selectedProject.funding_milestone}
                      </Badge>
                    </div>
                  </div>

                  <Separator className="my-4" />

                  <div className="grid sm:grid-cols-3 gap-4">
                    <div>
                      <p className="text-sm text-muted-foreground">Finance Type</p>
                      <p className="font-medium capitalize">{selectedProject.finance_type}</p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">System Size</p>
                      <p className="font-medium">{selectedProject.system_size} kW</p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Contract Value</p>
                      <p className="font-medium">${selectedProject.contract_value?.toLocaleString()}</p>
                    </div>
                  </div>

                  <div className="flex gap-2 mt-4">
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={() => navigate(`/projects/${selectedProject.id}`)}
                    >
                      View Full Details
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>

          {/* Right Column - Activity Feed / Chat */}
          <div className="space-y-4">
            <Card className="h-[600px] flex flex-col">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2">
                  <MessageSquare className="w-5 h-5" />
                  Project Chat
                </CardTitle>
                <CardDescription>
                  Notes and updates for this project. Use @name to tag team members.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex-1 flex flex-col">
                {/* Add Note Form */}
                <div className="space-y-2 pb-4">
                  <Textarea
                    placeholder="Add a note... Use @name to tag team members"
                    value={newNote}
                    onChange={(e) => setNewNote(e.target.value)}
                    className="resize-none"
                    rows={2}
                  />
                  <Button 
                    size="sm" 
                    className="w-full gradient-valoa text-primary-foreground"
                    onClick={handleAddNote}
                    disabled={!newNote.trim() || submitting}
                  >
                    <Send className="w-4 h-4 mr-2" />
                    {submitting ? "Adding..." : "Add Note"}
                  </Button>
                </div>

                <Separator />

                {/* Activity List */}
                <ScrollArea className="flex-1 mt-4">
                  <div className="space-y-4 pr-4">
                    {projectActivities.length === 0 ? (
                      <p className="text-sm text-muted-foreground text-center py-8">
                        No activity yet for this project
                      </p>
                    ) : (
                      projectActivities.map((activity) => (
                        <div key={activity.id} className="flex gap-3">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${activityColors[activity.activity_type]}`}>
                            {activityIcons[activity.activity_type]}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              <span className="text-sm font-medium">
                                {activity.profile?.first_name || 'System'} {activity.profile?.last_name || ''}
                              </span>
                              <span className="text-xs text-muted-foreground">
                                {format(new Date(activity.created_at), 'MMM d, h:mm a')}
                              </span>
                            </div>
                            <p className="text-sm text-muted-foreground break-words">
                              {parseNoteContent(activity.content)}
                            </p>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      {/* Status Update Dialog */}
      <Dialog open={statusDialogOpen} onOpenChange={setStatusDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Update {statusType === 'install' ? 'Install' : 'Permitting'} Status
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>New Status</Label>
              <Select value={newStatus} onValueChange={setNewStatus}>
                <SelectTrigger>
                  <SelectValue placeholder="Select status" />
                </SelectTrigger>
                <SelectContent>
                  {(statusType === 'install' ? INSTALL_STATUSES : PERMITTING_STATUSES).map(status => (
                    <SelectItem key={status} value={status}>{status}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setStatusDialogOpen(false)}>Cancel</Button>
              <Button className="gradient-valoa text-primary-foreground" onClick={handleUpdateStatus}>
                Update Status
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </MainLayout>
  );
}
