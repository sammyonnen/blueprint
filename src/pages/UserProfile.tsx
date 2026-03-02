import { useState, useEffect } from "react";
import { MainLayout } from "@/components/layout/MainLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Separator } from "@/components/ui/separator";
import { 
  User, 
  Shield, 
  Bell, 
  Key,
  Users,
  Mail,
  Phone,
  MessageSquare,
  Loader2,
  CheckCircle2
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";

// Notification groups
const NOTIFICATION_GROUPS = [
  { id: 'cx', name: 'CX Team', description: 'Get notified when @cx is mentioned in activity feeds' },
  { id: 'sales', name: 'Sales Team', description: 'Get notified on sales-related updates' },
  { id: 'installs', name: 'Installs Team', description: 'Get notified on install scheduling and updates' },
  { id: 'permitting', name: 'Permitting Team', description: 'Get notified on permitting status changes' },
  { id: 'funding', name: 'Funding Team', description: 'Get notified on funding milestone updates' },
];

const NOTIFICATION_TYPES = [
  { id: 'mentions', name: 'Direct Mentions', description: 'When someone @mentions you in a note' },
  { id: 'status_changes', name: 'Status Changes', description: 'When projects you\'re assigned to change status' },
  { id: 'callbacks', name: 'Callback Reminders', description: 'Reminders for scheduled callbacks' },
  { id: 'assignments', name: 'New Assignments', description: 'When a project is assigned to you' },
];

interface UserRole {
  role: string;
}

export default function UserProfile() {
  const { user, profile, roles } = useAuth();
  const { toast } = useToast();
  
  const [loading, setLoading] = useState(false);
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [phoneNumber, setPhoneNumber] = useState(profile?.phone || "");
  const [savingPhone, setSavingPhone] = useState(false);

  useEffect(() => {
    if (profile?.phone) setPhoneNumber(profile.phone);
  }, [profile?.phone]);

  const handleSavePhone = async () => {
    if (!user) return;
    setSavingPhone(true);
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ phone: phoneNumber || null })
        .eq('id', user.id);
      if (error) throw error;
      toast({ title: "Phone number updated" });
    } catch (error: any) {
      toast({ title: "Error updating phone", description: error.message, variant: "destructive" });
    } finally {
      setSavingPhone(false);
    }
  };
  
  // Password change
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  
  // Notification preferences (mock state - would be persisted in real app)
  const [subscribedGroups, setSubscribedGroups] = useState<string[]>([]);
  const [notificationPrefs, setNotificationPrefs] = useState<Record<string, boolean>>({
    mentions: true,
    status_changes: true,
    callbacks: true,
    assignments: true,
  });
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [pushNotifications, setPushNotifications] = useState(false);

  const handlePasswordChange = async () => {
    if (!newPassword || !confirmPassword) {
      toast({
        title: "Missing fields",
        description: "Please fill in all password fields",
        variant: "destructive"
      });
      return;
    }

    if (newPassword !== confirmPassword) {
      toast({
        title: "Passwords don't match",
        description: "New password and confirmation must match",
        variant: "destructive"
      });
      return;
    }

    if (newPassword.length < 6) {
      toast({
        title: "Password too short",
        description: "Password must be at least 6 characters",
        variant: "destructive"
      });
      return;
    }

    setPasswordLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword
      });

      if (error) throw error;

      toast({
        title: "Password updated",
        description: "Your password has been changed successfully"
      });
      
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (error: any) {
      toast({
        title: "Error updating password",
        description: error.message,
        variant: "destructive"
      });
    } finally {
      setPasswordLoading(false);
    }
  };

  const toggleGroup = (groupId: string) => {
    setSubscribedGroups(prev => 
      prev.includes(groupId) 
        ? prev.filter(g => g !== groupId)
        : [...prev, groupId]
    );
    toast({
      title: subscribedGroups.includes(groupId) ? "Left group" : "Joined group",
      description: `You ${subscribedGroups.includes(groupId) ? 'left' : 'joined'} the ${NOTIFICATION_GROUPS.find(g => g.id === groupId)?.name} notification group`
    });
  };

  const getRoleLabel = (role: string): string => {
    const labels: Record<string, string> = {
      admin: 'Administrator',
      sales_rep: 'Sales Rep',
      sales_admin: 'Sales Admin',
      customer_service: 'Customer Service',
      permitting: 'Permitting',
      field_ops: 'Field Operations',
      funding: 'Funding',
      subcontractor: 'Subcontractor',
      accounting: 'Accounting'
    };
    return labels[role] || role;
  };

  return (
    <MainLayout title="User Profile">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-gradient-to-br from-valoa-teal to-valoa-mint flex items-center justify-center">
            <User className="w-8 h-8 text-primary-foreground" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">
              {profile?.first_name} {profile?.last_name}
            </h1>
            <p className="text-muted-foreground">{user?.email}</p>
            {profile?.office && (
              <Badge variant="secondary" className="mt-1">{profile.office} Office</Badge>
            )}
          </div>
        </div>

        <Tabs defaultValue="permissions" className="space-y-6">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="permissions" className="flex items-center gap-2">
              <Shield className="w-4 h-4" />
              Permissions
            </TabsTrigger>
            <TabsTrigger value="security" className="flex items-center gap-2">
              <Key className="w-4 h-4" />
              Security
            </TabsTrigger>
            <TabsTrigger value="notifications" className="flex items-center gap-2">
              <Bell className="w-4 h-4" />
              Notifications
            </TabsTrigger>
          </TabsList>

          {/* Permissions Tab */}
          <TabsContent value="permissions">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Shield className="w-5 h-5" />
                  Your Permissions
                </CardTitle>
                <CardDescription>
                  These are the roles and permissions assigned to your account
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Assigned Roles */}
                <div className="space-y-3">
                  <Label className="text-base">Assigned Roles</Label>
                  <div className="flex flex-wrap gap-2">
                    {roles && roles.length > 0 ? (
                      roles.map((role: string) => (
                        <Badge 
                          key={role} 
                          variant="outline" 
                          className="text-sm py-1 px-3 bg-valoa-teal/10 border-valoa-teal/30 text-valoa-teal"
                        >
                          <CheckCircle2 className="w-3 h-3 mr-1" />
                          {getRoleLabel(role)}
                        </Badge>
                      ))
                    ) : (
                      <p className="text-muted-foreground text-sm">No roles assigned</p>
                    )}
                  </div>
                </div>

                <Separator />

                {/* Page Access */}
                <div className="space-y-3">
                  <Label className="text-base">Page Access</Label>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                    {[
                      { name: 'Dashboard', access: true },
                      { name: 'Sales', access: roles?.includes('admin') || roles?.includes('sales_rep') || roles?.includes('sales_admin') },
                      { name: 'Installs', access: true },
                      { name: 'Permitting', access: roles?.includes('admin') || roles?.includes('permitting') },
                      { name: 'Funding', access: roles?.includes('admin') || roles?.includes('funding') },
                      { name: 'CX', access: roles?.includes('admin') || roles?.includes('customer_service') },
                      { name: 'Subcontractors', access: roles?.includes('admin') || roles?.includes('field_ops') },
                      { name: 'Accounting', access: roles?.includes('admin') || roles?.includes('accounting') },
                      { name: 'Admin', access: roles?.includes('admin') },
                    ].map((page) => (
                      <div 
                        key={page.name}
                        className={`p-3 rounded-lg border ${page.access ? 'bg-green-900/10 border-green-600/30' : 'bg-muted/50 border-border'}`}
                      >
                        <div className="flex items-center gap-2">
                          {page.access ? (
                            <CheckCircle2 className="w-4 h-4 text-green-500" />
                          ) : (
                            <div className="w-4 h-4 rounded-full border-2 border-muted-foreground" />
                          )}
                          <span className={page.access ? 'text-foreground' : 'text-muted-foreground'}>
                            {page.name}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Security Tab */}
          <TabsContent value="security">
            <div className="space-y-6">
              {/* Phone Number */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Phone className="w-5 h-5" />
                    Phone Number
                  </CardTitle>
                  <CardDescription>
                    Your phone number for notification delivery
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="phone-number">Phone Number</Label>
                    <Input
                      id="phone-number"
                      type="tel"
                      value={phoneNumber}
                      onChange={(e) => setPhoneNumber(e.target.value)}
                      placeholder="(555) 123-4567"
                    />
                  </div>
                  <Button
                    onClick={handleSavePhone}
                    disabled={savingPhone}
                    className="w-full gradient-valoa text-primary-foreground"
                  >
                    {savingPhone ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Saving...
                      </>
                    ) : (
                      'Save Phone Number'
                    )}
                  </Button>
                </CardContent>
              </Card>

              {/* Change Password */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Key className="w-5 h-5" />
                    Change Password
                  </CardTitle>
                  <CardDescription>
                    Update your password to keep your account secure
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="new-password">New Password</Label>
                    <Input 
                      id="new-password"
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Enter new password"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="confirm-password">Confirm New Password</Label>
                    <Input 
                      id="confirm-password"
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Confirm new password"
                    />
                  </div>
                  <Button 
                    onClick={handlePasswordChange}
                    disabled={passwordLoading}
                    className="w-full gradient-valoa text-primary-foreground"
                  >
                    {passwordLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Updating...
                      </>
                    ) : (
                      'Update Password'
                    )}
                  </Button>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Notifications Tab */}
          <TabsContent value="notifications">
            <div className="space-y-6">
              {/* Notification Groups */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Users className="w-5 h-5" />
                    Notification Groups
                  </CardTitle>
                  <CardDescription>
                    Join groups to receive notifications when they're @mentioned in activity feeds
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {NOTIFICATION_GROUPS.map((group) => (
                    <div 
                      key={group.id}
                      className="flex items-center justify-between p-4 rounded-lg border"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-medium">@{group.id}</span>
                          <span className="text-muted-foreground">•</span>
                          <span className="text-sm text-muted-foreground">{group.name}</span>
                        </div>
                        <p className="text-sm text-muted-foreground">{group.description}</p>
                      </div>
                      <Switch 
                        checked={subscribedGroups.includes(group.id)}
                        onCheckedChange={() => toggleGroup(group.id)}
                      />
                    </div>
                  ))}
                </CardContent>
              </Card>

              {/* Notification Types */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Bell className="w-5 h-5" />
                    Notification Types
                  </CardTitle>
                  <CardDescription>
                    Choose which types of notifications you'd like to receive
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {NOTIFICATION_TYPES.map((type) => (
                    <div 
                      key={type.id}
                      className="flex items-center justify-between p-4 rounded-lg border"
                    >
                      <div className="space-y-1">
                        <span className="font-medium">{type.name}</span>
                        <p className="text-sm text-muted-foreground">{type.description}</p>
                      </div>
                      <Switch 
                        checked={notificationPrefs[type.id]}
                        onCheckedChange={(checked) => setNotificationPrefs(prev => ({
                          ...prev,
                          [type.id]: checked
                        }))}
                      />
                    </div>
                  ))}
                </CardContent>
              </Card>

              {/* Delivery Methods */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Mail className="w-5 h-5" />
                    Delivery Methods
                  </CardTitle>
                  <CardDescription>
                    How would you like to receive notifications?
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between p-4 rounded-lg border">
                    <div className="space-y-1">
                      <span className="font-medium">Email Notifications</span>
                      <p className="text-sm text-muted-foreground">Receive notifications via email</p>
                    </div>
                    <Switch 
                      checked={emailNotifications}
                      onCheckedChange={setEmailNotifications}
                    />
                  </div>
                  <div className="flex items-center justify-between p-4 rounded-lg border">
                    <div className="space-y-1">
                      <span className="font-medium">Push Notifications</span>
                      <p className="text-sm text-muted-foreground">Receive push notifications in browser (coming soon)</p>
                    </div>
                    <Switch 
                      checked={pushNotifications}
                      onCheckedChange={setPushNotifications}
                      disabled
                    />
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </MainLayout>
  );
}
