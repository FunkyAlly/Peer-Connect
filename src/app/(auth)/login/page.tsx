'use client';

import { useState } from 'react';
import { GoogleAuthProvider, signInWithPopup, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from '@/lib/firebase';
import { useUserStore } from '@/lib/store/userStore';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { GraduationCap, Loader2, ArrowRight, Shield, Lock } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import Link from 'next/link';

export default function LoginPage() {
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();
  const { syncUserProfile } = useUserStore();

  // Admin Form State
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');

  // 1️⃣ Handle Google Login (Students/Mentors)
  const handleGoogleLogin = async () => {
    setIsLoading(true);
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      
      // A. Authenticate with Google
      const result = await signInWithPopup(auth, provider);
      const user = result.user;

      // B. 🛡️ SECURITY CHECK: Does this user exist in our DB?
      // If they haven't gone through /register flow, this doc won't exist.
      const userDocRef = doc(db, 'users', user.uid);
      const userDoc = await getDoc(userDocRef);

      if (!userDoc.exists()) {
        // 🚫 Block Login
        await signOut(auth);
        toast.error("Account not found. Please register first.");
        setIsLoading(false);
        return;
      }

      // C. Proceed if valid
      await handleAuthSuccess(user);

    } catch (error: any) {
      if (error.code === 'auth/popup-closed-by-user') return;
      console.error('Login error:', error);
      toast.error('Failed to sign in with Google.');
      setIsLoading(false);
    }
  };

  // 2️⃣ Handle Admin Login (Email/Pass)
  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminEmail || !adminPassword) {
      toast.error("Please enter email and password");
      return;
    }

    setIsLoading(true);
    try {
      const result = await signInWithEmailAndPassword(auth, adminEmail, adminPassword);
      await handleAuthSuccess(result.user);
    } catch (error: any) {
      console.error('Admin login error:', error);
      toast.error('Invalid admin credentials.');
      setIsLoading(false);
    }
  };

  // 3️⃣ Unified Success Handler
  const handleAuthSuccess = async (user: any) => {
    try {
      // Sync Store
      syncUserProfile(user.uid);

      // Check Claims for Redirection
      const tokenResult = await user.getIdTokenResult();
      const isAdmin = tokenResult.claims.role === 'admin';
      const isProfileComplete = !!tokenResult.claims.isProfileComplete;

      toast.success(`Welcome back, ${user.displayName || 'User'}!`);

      if (isAdmin) {
        router.push('/admin');
      } else if (isProfileComplete) {
        router.push('/dashboard');
      } else {
        router.push('/onboarding');
      }
    } catch (error) {
      console.error("Post-login error", error);
      toast.error("Error verifying account status.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/30 px-4 py-12">
      <Card className="w-full max-w-md shadow-xl border-none bg-background/80 backdrop-blur-sm overflow-hidden">
        <CardHeader className="text-center space-y-2 pb-2">
          <div className="mx-auto bg-primary/10 p-3 rounded-full w-fit mb-2">
            <GraduationCap className="h-8 w-8 text-primary" />
          </div>
          <CardTitle className="text-2xl font-bold">Welcome Back</CardTitle>
          <CardDescription>
            Sign in to your account to continue.
          </CardDescription>
        </CardHeader>
        
        <CardContent className="pt-4">
          <Tabs defaultValue="user" className="w-full">
            <TabsList className="grid w-full grid-cols-2 mb-6">
              <TabsTrigger value="user">Student / Mentor</TabsTrigger>
              <TabsTrigger value="admin">Admin</TabsTrigger>
            </TabsList>

            {/* 🎓 USER TAB */}
            <TabsContent value="user" className="space-y-6">
              <Button 
                size="lg"
                variant="outline" 
                className="w-full h-12 text-base font-medium relative gap-3 hover:bg-muted/50 transition-colors" 
                onClick={handleGoogleLogin}
                disabled={isLoading}
              >
                {isLoading ? (
                  <Loader2 className="h-5 w-5 animate-spin text-primary" />
                ) : (
                  <>
                    <img 
                      src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" 
                      alt="Google" 
                      className="h-5 w-5" 
                    />
                    Continue with Google
                  </>
                )}
              </Button>

              <div className="bg-muted/50 p-4 rounded-lg text-xs text-muted-foreground space-y-2 border text-center">
                <p>Students must use <span className="font-semibold text-primary">@thapar.edu</span> email.</p>
                <p>Mentors can use any verified Google account.</p>
              </div>
            </TabsContent>

            {/* 🛡️ ADMIN TAB */}
            <TabsContent value="admin">
              <form onSubmit={handleAdminLogin} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="email">Admin Email</Label>
                  <div className="relative">
                    <Shield className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    <Input 
                      id="email" 
                      type="email" 
                      placeholder="admin@peerconnect.com" 
                      className="pl-9"
                      value={adminEmail}
                      onChange={(e) => setAdminEmail(e.target.value)}
                      disabled={isLoading}
                    />
                  </div>
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="password">Password</Label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    <Input 
                      id="password" 
                      type="password" 
                      placeholder="••••••••" 
                      className="pl-9"
                      value={adminPassword}
                      onChange={(e) => setAdminPassword(e.target.value)}
                      disabled={isLoading}
                    />
                  </div>
                </div>

                <Button 
                  type="submit" 
                  size="lg"
                  className="w-full mt-2" 
                  disabled={isLoading}
                >
                  {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Access Dashboard"}
                </Button>
              </form>
            </TabsContent>
          </Tabs>

          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-background px-2 text-muted-foreground">
                Or
              </span>
            </div>
          </div>

          <div className="text-center">
            <Link href="/register">
              <Button variant="ghost" className="gap-2 w-full">
                Create new account <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}