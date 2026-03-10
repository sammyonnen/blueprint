import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Lock } from "lucide-react";

export default function ResetPassword() {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [verifying, setVerifying] = useState(true);
  const [ready, setReady] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isForceReset, setIsForceReset] = useState(false);
  const { toast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  useEffect(() => {
    const init = async () => {
      const force = searchParams.get("force") === "true";

      if (force) {
        // User logged in with temp password — verify they're authenticated
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) {
          setErrorMsg("You must be logged in to change your password.");
          setVerifying(false);
          return;
        }
        setIsForceReset(true);
        setReady(true);
        setVerifying(false);
        return;
      }

      // Legacy token-based flow
      const tokenHash = searchParams.get("token_hash");
      const type = searchParams.get("type") || "recovery";

      if (!tokenHash) {
        setErrorMsg("Invalid or missing reset link.");
        setVerifying(false);
        return;
      }

      const { error } = await supabase.auth.verifyOtp({
        token_hash: tokenHash,
        type: type as "recovery",
      });

      if (error) {
        setErrorMsg("This link is invalid or has expired. Please request a new one.");
        setVerifying(false);
        return;
      }

      setReady(true);
      setVerifying(false);
    };

    init();
  }, [searchParams]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (password.length < 6) {
      toast({ title: "Password must be at least 6 characters", variant: "destructive" });
      return;
    }

    if (password !== confirmPassword) {
      toast({ title: "Passwords do not match", variant: "destructive" });
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;

      // Clear the must_reset_password flag
      if (isForceReset) {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          await supabase
            .from('profiles')
            .update({ must_reset_password: false })
            .eq('id', user.id);
        }
      }

      toast({ title: "Password updated successfully", description: "Redirecting you now..." });
      
      if (isForceReset) {
        // Redirect to home — they're already authenticated
        navigate("/");
      } else {
        await supabase.auth.signOut();
        navigate("/auth");
      }
    } catch (error: any) {
      toast({ title: error.message || "Error updating password", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="dark min-h-screen bg-background flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-3 w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
            <Lock className="w-6 h-6 text-primary" />
          </div>
          <CardTitle>{isForceReset ? "Create Your Password" : "Set Your Password"}</CardTitle>
          <CardDescription>
            {verifying
              ? "Verifying… please wait."
              : errorMsg
                ? errorMsg
                : isForceReset
                  ? "You're using a temporary password. Please create your own password to continue."
                  : "Enter your new password below."}
          </CardDescription>
        </CardHeader>
        {ready && (
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label>New Password</Label>
                <Input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min 6 characters"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label>Confirm Password</Label>
                <Input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repeat password"
                  required
                />
              </div>
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? "Updating…" : "Set Password"}
              </Button>
            </form>
          </CardContent>
        )}
        {!verifying && errorMsg && (
          <CardContent>
            <Button variant="outline" className="w-full" onClick={() => navigate("/auth")}>
              Go to Login
            </Button>
          </CardContent>
        )}
      </Card>
    </div>
  );
}
