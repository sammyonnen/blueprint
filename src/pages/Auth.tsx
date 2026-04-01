import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Mail, Lock, User, Building, CheckCircle2 } from "lucide-react";
import sisuPrimary from "@/assets/sisu_primary.png";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { z } from "zod";
import { useNavigate } from "react-router-dom";

const loginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(6, "Password must be at least 6 characters")
});

const requestAccessSchema = z.object({
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  email: z.string().email("Invalid email address"),
  office: z.string().min(1, "Office is required")
});

export default function Auth() {
  const navigate = useNavigate();
  const { signIn } = useAuth();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [requestSubmitted, setRequestSubmitted] = useState(false);

  // Login state
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  // Request Access state
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [requestEmail, setRequestEmail] = useState("");
  const [office, setOffice] = useState("");

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    
    const result = loginSchema.safeParse({ email: loginEmail, password: loginPassword });
    if (!result.success) {
      const fieldErrors: Record<string, string> = {};
      result.error.errors.forEach(err => {
        if (err.path[0]) fieldErrors[err.path[0].toString()] = err.message;
      });
      setErrors(fieldErrors);
      return;
    }

    setIsLoading(true);
    try {
      await signIn(loginEmail, loginPassword);
      
      // Fetch user roles and profile to determine redirect
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const [{ data: roles }, { data: profileData }] = await Promise.all([
          supabase.from('user_roles').select('role').eq('user_id', user.id),
          supabase.from('profiles').select('must_reset_password').eq('id', user.id).maybeSingle()
        ]);

        // Check if user must reset password
        if (profileData?.must_reset_password) {
          navigate("/reset-password?force=true");
          return;
        }
        
        const roleList = roles?.map(r => r.role) || [];
        const isAdmin = roleList.includes('admin');
        const isSalesRep = roleList.includes('sales_rep') || roleList.includes('sales_admin');
        const isCustomer = roleList.includes('customer');
        const isSub = roleList.includes('subcontractor');

        if (isCustomer && !isAdmin) {
          navigate("/portal/customer");
        } else if (isSub && !isAdmin) {
          navigate("/portal/subcontractor");
        } else if (isSalesRep && !isAdmin) {
          navigate("/portal/rep");
        } else {
          navigate("/");
        }
      } else {
        navigate("/");
      }
    } catch (error) {
      // Error handled in useAuth
    } finally {
      setIsLoading(false);
    }
  };

  const handleRequestAccess = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});

    const result = requestAccessSchema.safeParse({
      firstName,
      lastName,
      email: requestEmail,
      office
    });

    if (!result.success) {
      const fieldErrors: Record<string, string> = {};
      result.error.errors.forEach(err => {
        if (err.path[0]) fieldErrors[err.path[0].toString()] = err.message;
      });
      setErrors(fieldErrors);
      return;
    }

    setIsLoading(true);
    try {
      // Insert new access request.
      // We intentionally do NOT read from access_requests here (PII / privacy).
      // The DB enforces one request per email and will return a unique-violation error.
      const normalizedEmail = requestEmail.toLowerCase().trim();

      const { error } = await supabase
        .from('access_requests')
        .insert({
          email: normalizedEmail,
          first_name: firstName.trim(),
          last_name: lastName.trim(),
          office
        });

      if (error) {
        // Unique constraint: access_requests_email_unique
        if (error.code === '23505') {
          toast({
            title: "Request already received",
            description: "If you’ve already been approved, try signing in. Otherwise, an administrator will review your request.",
          });
          return;
        }
        throw error;
      }

      setRequestSubmitted(true);
      toast({
        title: "Request submitted!",
        description: "An administrator will review your request soon."
      });
    } catch (error) {
      console.error('Error submitting request:', error);
      toast({
        title: "Error submitting request",
        description: "Please try again later.",
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        {/* Logo */}
        <div className="text-center space-y-2">
          <div className="flex items-center justify-center gap-3">
            <div className="w-12 h-12 rounded-lg gradient-sisu flex items-center justify-center">
              <Sun className="w-7 h-7 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-foreground">Blueprint</h1>
              <p className="text-xs text-muted-foreground">by Sisu</p>
            </div>
          </div>
        </div>

        <Card className="border-border">
          <Tabs defaultValue="login" className="w-full">
            <CardHeader className="pb-4">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="login">Sign In</TabsTrigger>
                <TabsTrigger value="request">Request Access</TabsTrigger>
              </TabsList>
            </CardHeader>

            <CardContent>
              <TabsContent value="login" className="mt-0">
                <form onSubmit={handleLogin} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="loginEmail">Email</Label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <Input
                        id="loginEmail"
                        type="email"
                        placeholder="email@sisuhome.co"
                        className="pl-10"
                        value={loginEmail}
                        onChange={(e) => setLoginEmail(e.target.value)}
                      />
                    </div>
                    {errors.email && <p className="text-sm text-destructive">{errors.email}</p>}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="loginPassword">Password</Label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <Input
                        id="loginPassword"
                        type="password"
                        placeholder="••••••••"
                        className="pl-10"
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                      />
                    </div>
                    {errors.password && <p className="text-sm text-destructive">{errors.password}</p>}
                  </div>

                  <Button 
                    type="submit" 
                    className="w-full gradient-sisu text-primary-foreground font-semibold"
                    disabled={isLoading}
                  >
                    {isLoading ? "Signing in..." : "Sign In"}
                  </Button>
                </form>
              </TabsContent>

              <TabsContent value="request" className="mt-0">
                {requestSubmitted ? (
                  <div className="text-center py-8 space-y-4">
                    <div className="w-16 h-16 mx-auto rounded-full bg-green-600/20 flex items-center justify-center">
                      <CheckCircle2 className="w-8 h-8 text-green-500" />
                    </div>
                    <div>
                      <h3 className="text-lg font-semibold text-foreground">Request Submitted!</h3>
                      <p className="text-sm text-muted-foreground mt-2">
                        An administrator will review your request and create your account. 
                        You'll receive an email when your access is approved.
                      </p>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleRequestAccess} className="space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-2">
                        <Label htmlFor="firstName">First Name</Label>
                        <div className="relative">
                          <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                          <Input
                            id="firstName"
                            placeholder="John"
                            className="pl-10"
                            value={firstName}
                            onChange={(e) => setFirstName(e.target.value)}
                          />
                        </div>
                        {errors.firstName && <p className="text-sm text-destructive">{errors.firstName}</p>}
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="lastName">Last Name</Label>
                        <Input
                          id="lastName"
                          placeholder="Doe"
                          value={lastName}
                          onChange={(e) => setLastName(e.target.value)}
                        />
                        {errors.lastName && <p className="text-sm text-destructive">{errors.lastName}</p>}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="requestEmail">Email</Label>
                      <div className="relative">
                        <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                        <Input
                          id="requestEmail"
                          type="email"
                          placeholder="email@sisuhome.co"
                          className="pl-10"
                          value={requestEmail}
                          onChange={(e) => setRequestEmail(e.target.value)}
                        />
                      </div>
                      {errors.email && <p className="text-sm text-destructive">{errors.email}</p>}
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="office">Office</Label>
                      <Select value={office} onValueChange={setOffice}>
                        <SelectTrigger>
                          <Building className="w-4 h-4 mr-2 text-muted-foreground" />
                          <SelectValue placeholder="Select office" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Kansas City">Kansas City</SelectItem>
                          <SelectItem value="STL">STL</SelectItem>
                          <SelectItem value="Wichita">Wichita</SelectItem>
                        </SelectContent>
                      </Select>
                      {errors.office && <p className="text-sm text-destructive">{errors.office}</p>}
                    </div>

                    <Button 
                      type="submit" 
                      className="w-full gradient-sisu text-primary-foreground font-semibold"
                      disabled={isLoading}
                    >
                      {isLoading ? "Submitting..." : "Request Access"}
                    </Button>

                    <p className="text-xs text-center text-muted-foreground">
                      Your request will be reviewed by an administrator who will create your account and assign appropriate permissions.
                    </p>
                  </form>
                )}
              </TabsContent>
            </CardContent>
          </Tabs>
        </Card>

        <p className="text-center text-xs text-muted-foreground">
          Solar energy, simplified.
        </p>
      </div>
    </div>
  );
}