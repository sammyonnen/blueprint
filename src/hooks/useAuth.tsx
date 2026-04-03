import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

export type AppRole = 
  | 'admin' 
  | 'sales_rep' 
  | 'sales_admin' 
  | 'customer_service' 
  | 'permitting' 
  | 'field_ops' 
  | 'funding' 
  | 'subcontractor'
  | 'accounting'
  | 'customer'
  | 'sales_rep_manager'
  | 'setter';

interface Profile {
  id: string;
  email: string;
  first_name: string | null;
  last_name: string | null;
  office: string | null;
  phone: string | null;
  is_active: boolean;
  subcontractor_company_id: string | null;
  must_reset_password: boolean;
}

interface ImpersonationState {
  profile: Profile;
  roles: AppRole[];
}

interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  roles: AppRole[];
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  hasRole: (role: AppRole) => boolean;
  hasAnyRole: (roles: AppRole[]) => boolean;
  isAdmin: () => boolean;
  // Impersonation
  impersonating: ImpersonationState | null;
  startImpersonation: (userId: string) => Promise<void>;
  stopImpersonation: () => void;
  isImpersonating: boolean;
  realIsAdmin: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [roles, setRoles] = useState<AppRole[]>([]);
  const [loading, setLoading] = useState(true);
  const [impersonating, setImpersonating] = useState<ImpersonationState | null>(null);
  const { toast } = useToast();

  const fetchUserData = async (userId: string) => {
    try {
      const [profileRes, rolesRes] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
        supabase.from('user_roles').select('role').eq('user_id', userId)
      ]);

      if (profileRes.error) {
        console.error('Error fetching profile:', profileRes.error);
      } else if (profileRes.data) {
        setProfile(profileRes.data);
      }

      if (rolesRes.error) {
        console.error('Error fetching roles:', rolesRes.error);
      } else if (rolesRes.data) {
        setRoles(rolesRes.data.map(r => r.role as AppRole));
      }
    } catch (error) {
      console.error('Error fetching user data:', error);
    }
  };

  useEffect(() => {
    let isMounted = true;

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        if (!isMounted) return;
        setSession(session);
        setUser(session?.user ?? null);

        if (session?.user) {
          fetchUserData(session.user.id);
        } else {
          setProfile(null);
          setRoles([]);
        }
      }
    );

    const initializeAuth = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!isMounted) return;

        setSession(session);
        setUser(session?.user ?? null);

        if (session?.user) {
          await fetchUserData(session.user.id);
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    initializeAuth();

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password
    });

    if (error) {
      toast({
        title: "Sign in failed",
        description: error.message,
        variant: "destructive"
      });
      throw error;
    }

    toast({
      title: "Welcome back!",
      description: "You've signed in successfully."
    });
  };

  const signOut = async () => {
    window.location.href = '/auth';
    await supabase.auth.signOut({ scope: 'local' });
  };

  // Real (non-impersonated) admin check
  const realIsAdmin = roles.includes('admin');

  // When impersonating, use the impersonated user's profile/roles
  const effectiveProfile = impersonating ? impersonating.profile : profile;
  const effectiveRoles = impersonating ? impersonating.roles : roles;

  const hasRole = (role: AppRole): boolean => {
    return effectiveRoles.includes(role);
  };

  const hasAnyRole = (checkRoles: AppRole[]): boolean => {
    return checkRoles.some(role => effectiveRoles.includes(role));
  };

  const isAdmin = (): boolean => {
    return effectiveRoles.includes('admin');
  };

  const startImpersonation = async (userId: string) => {
    if (!realIsAdmin) return;
    
    try {
      const [profileRes, rolesRes] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
        supabase.from('user_roles').select('role').eq('user_id', userId)
      ]);

      if (profileRes.error || !profileRes.data) {
        toast({ title: "Error", description: "Could not load user profile.", variant: "destructive" });
        return;
      }

      const impRoles = (rolesRes.data || []).map(r => r.role as AppRole);

      setImpersonating({
        profile: profileRes.data,
        roles: impRoles,
      });

      toast({
        title: "Impersonating user",
        description: `Now viewing as ${profileRes.data.first_name} ${profileRes.data.last_name}`,
      });
    } catch (error) {
      console.error('Impersonation error:', error);
    }
  };

  const stopImpersonation = () => {
    setImpersonating(null);
    toast({
      title: "Impersonation ended",
      description: "Returned to your admin view.",
    });
  };

  return (
    <AuthContext.Provider value={{
      user,
      session,
      profile: effectiveProfile,
      roles: effectiveRoles,
      loading,
      signIn,
      signOut,
      hasRole,
      hasAnyRole,
      isAdmin,
      impersonating,
      startImpersonation,
      stopImpersonation,
      isImpersonating: !!impersonating,
      realIsAdmin,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
