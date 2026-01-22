import { useState } from "react";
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
  MoreHorizontal,
  ExternalLink,
  CheckCircle2,
  XCircle,
  AlertTriangle
} from "lucide-react";
import { mockUsers } from "@/data/mockData";
import { format } from "date-fns";
import { UserRole } from "@/types";

const roleLabels: Record<UserRole, string> = {
  admin: 'Admin',
  sales_rep: 'Sales Rep',
  sales_admin: 'Sales Admin',
  customer_service: 'Customer Service',
  permitting: 'Permitting',
  field_ops: 'Field Ops',
  funding: 'Funding',
  subcontractor: 'Subcontractor'
};

const roleColors: Record<UserRole, string> = {
  admin: 'bg-red-600/20 text-red-400 border-red-600/30',
  sales_rep: 'bg-valoa-gold/20 text-valoa-gold border-valoa-gold/30',
  sales_admin: 'bg-valoa-orange/20 text-valoa-orange border-valoa-orange/30',
  customer_service: 'bg-blue-600/20 text-blue-400 border-blue-600/30',
  permitting: 'bg-purple-600/20 text-purple-400 border-purple-600/30',
  field_ops: 'bg-green-600/20 text-green-400 border-green-600/30',
  funding: 'bg-cyan-600/20 text-cyan-400 border-cyan-600/30',
  subcontractor: 'bg-valoa-teal/20 text-valoa-teal border-valoa-teal/30'
};

export default function Admin() {
  const [userSearchTerm, setUserSearchTerm] = useState("");
  const [isAddUserOpen, setIsAddUserOpen] = useState(false);

  const filteredUsers = mockUsers.filter(u =>
    u.name.toLowerCase().includes(userSearchTerm.toLowerCase()) ||
    u.email.toLowerCase().includes(userSearchTerm.toLowerCase())
  );

  return (
    <MainLayout>
      <div className="p-4 md:p-8">
        {/* Header */}
        <div className="mb-6">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-lg gradient-valoa flex items-center justify-center">
              <Settings className="w-5 h-5 text-primary-foreground" />
            </div>
            <h1 className="text-2xl md:text-3xl font-bold text-foreground">Admin</h1>
          </div>
          <p className="text-muted-foreground text-sm md:text-base">
            Manage users, roles, integrations, and system settings
          </p>
        </div>

        <Tabs defaultValue="users" className="space-y-6">
          <TabsList className="flex-wrap h-auto gap-1">
            <TabsTrigger value="users" className="flex items-center gap-2">
              <Users className="w-4 h-4" />
              <span className="hidden sm:inline">Users</span>
            </TabsTrigger>
            <TabsTrigger value="roles" className="flex items-center gap-2">
              <Shield className="w-4 h-4" />
              <span className="hidden sm:inline">Roles</span>
            </TabsTrigger>
            <TabsTrigger value="integrations" className="flex items-center gap-2">
              <Plug className="w-4 h-4" />
              <span className="hidden sm:inline">Integrations</span>
            </TabsTrigger>
            <TabsTrigger value="scripts" className="flex items-center gap-2">
              <FileText className="w-4 h-4" />
              <span className="hidden sm:inline">Scripts</span>
            </TabsTrigger>
          </TabsList>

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
              <Dialog open={isAddUserOpen} onOpenChange={setIsAddUserOpen}>
                <DialogTrigger asChild>
                  <Button className="gradient-valoa text-primary-foreground font-semibold w-full sm:w-auto">
                    <Plus className="w-4 h-4 mr-2" />
                    Add User
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-md">
                  <DialogHeader>
                    <DialogTitle>Add New User</DialogTitle>
                    <DialogDescription>
                      Create a new user account and assign roles.
                    </DialogDescription>
                  </DialogHeader>
                  <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); setIsAddUserOpen(false); }}>
                    <div className="space-y-2">
                      <Label htmlFor="userName">Full Name</Label>
                      <Input id="userName" placeholder="Enter full name" />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="userEmail">Email</Label>
                      <Input id="userEmail" type="email" placeholder="email@valoa.com" />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="tempPassword">Temporary Password</Label>
                      <Input id="tempPassword" type="password" placeholder="Enter temporary password" />
                    </div>
                    <div className="space-y-2">
                      <Label>Roles</Label>
                      <div className="grid grid-cols-2 gap-2">
                        {Object.entries(roleLabels).map(([role, label]) => (
                          <label key={role} className="flex items-center gap-2 text-sm cursor-pointer p-2 rounded-lg hover:bg-secondary/50">
                            <input type="checkbox" className="rounded border-border" />
                            {label}
                          </label>
                        ))}
                      </div>
                    </div>
                    <div className="flex justify-end gap-3 pt-4">
                      <Button type="button" variant="outline" onClick={() => setIsAddUserOpen(false)}>
                        Cancel
                      </Button>
                      <Button type="submit" className="gradient-valoa text-primary-foreground">
                        Create User
                      </Button>
                    </div>
                  </form>
                </DialogContent>
              </Dialog>
            </div>

            <Card>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>User</TableHead>
                        <TableHead className="hidden md:table-cell">Email</TableHead>
                        <TableHead>Roles</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="hidden lg:table-cell">Created</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredUsers.map((user) => (
                        <TableRow key={user.id}>
                          <TableCell>
                            <div>
                              <p className="font-semibold text-foreground">{user.name}</p>
                              <p className="text-xs text-muted-foreground md:hidden">{user.email}</p>
                            </div>
                          </TableCell>
                          <TableCell className="hidden md:table-cell">{user.email}</TableCell>
                          <TableCell>
                            <div className="flex flex-wrap gap-1">
                              {user.roles.slice(0, 2).map((role) => (
                                <Badge key={role} variant="outline" className={roleColors[role]}>
                                  {roleLabels[role]}
                                </Badge>
                              ))}
                              {user.roles.length > 2 && (
                                <Badge variant="outline">+{user.roles.length - 2}</Badge>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant={user.isActive ? "default" : "secondary"} className={user.isActive ? "bg-green-600/20 text-green-400 border-green-600/30" : ""}>
                              {user.isActive ? "Active" : "Inactive"}
                            </Badge>
                          </TableCell>
                          <TableCell className="hidden lg:table-cell text-muted-foreground">
                            {format(user.createdAt, 'MMM d, yyyy')}
                          </TableCell>
                          <TableCell className="text-right">
                            <Button variant="ghost" size="icon">
                              <MoreHorizontal className="w-4 h-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Roles Tab */}
          <TabsContent value="roles" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Role Permissions</CardTitle>
                <CardDescription>Configure access levels for each role</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid gap-4">
                  {Object.entries(roleLabels).map(([role, label]) => (
                    <div key={role} className="flex items-center justify-between p-4 rounded-lg border border-border">
                      <div className="flex items-center gap-3">
                        <Badge variant="outline" className={roleColors[role as UserRole]}>
                          {label}
                        </Badge>
                        <span className="text-sm text-muted-foreground">
                          {mockUsers.filter(u => u.roles.includes(role as UserRole)).length} users
                        </span>
                      </div>
                      <Button variant="outline" size="sm">
                        <Edit className="w-4 h-4 mr-1" />
                        Configure
                      </Button>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Integrations Tab */}
          <TabsContent value="integrations" className="space-y-4">
            {/* OpenSolar Integration */}
            <Card className="border-valoa-gold/30">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-lg bg-valoa-gold/20 flex items-center justify-center">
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
                    <Button className="gradient-valoa text-primary-foreground">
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
            </div>
          </TabsContent>

          {/* Scripts Tab */}
          <TabsContent value="scripts" className="space-y-4">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>Call Scripts</CardTitle>
                    <CardDescription>Manage customer service call scripts</CardDescription>
                  </div>
                  <Button className="gradient-valoa text-primary-foreground">
                    <Plus className="w-4 h-4 mr-2" />
                    New Script
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {[
                    { name: 'Welcome Call', description: 'Initial customer onboarding call', active: true },
                    { name: 'Schedule Site Survey', description: 'Coordinate site survey appointment', active: true },
                    { name: 'Schedule Install', description: 'Coordinate installation date', active: true },
                    { name: 'Mid-Install Update', description: 'Check in during installation', active: true },
                    { name: 'Post-Install Survey', description: 'Collect feedback after installation', active: true },
                    { name: 'PTO Call', description: 'Notify customer of Permission to Operate', active: true },
                    { name: 'Docs/Info Needed', description: 'Request missing documentation', active: true },
                    { name: 'Schedule Service', description: 'Coordinate service appointments', active: true },
                    { name: 'Misc Call Required', description: 'General follow-up calls', active: false },
                  ].map((script) => (
                    <div key={script.name} className="flex items-center justify-between p-4 rounded-lg border border-border hover:bg-secondary/50 transition-colors">
                      <div>
                        <p className="font-medium text-foreground">{script.name}</p>
                        <p className="text-sm text-muted-foreground">{script.description}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <Badge variant={script.active ? "default" : "secondary"} className={script.active ? "bg-green-600/20 text-green-400 border-green-600/30" : ""}>
                          {script.active ? "Active" : "Inactive"}
                        </Badge>
                        <Button variant="ghost" size="sm">
                          <Edit className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </MainLayout>
  );
}
