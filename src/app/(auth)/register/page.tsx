'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import { httpsCallable } from 'firebase/functions';
import { auth, functions } from '@/lib/firebase';
import { useUserStore } from '@/lib/store/userStore';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { GraduationCap, Briefcase, Loader2, ArrowRight } from 'lucide-react';
import { toast } from 'sonner';
import Link from 'next/link';

export default function RegisterPage() {
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();
  const { syncUserProfile } = useUserStore();

  const handleRegister = async (role: 'student' | 'mentor') => {
    setIsLoading(true);
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });

    try {
      // 1. Google Sign-In Popup
      const result = await signInWithPopup(auth, provider);
      const user = result.user;

      // 2. Trigger Backend Registration Logic
      // This Cloud Function handles the @thapar.edu validation and initial coin grant
      const registerFn = httpsCallable(functions, 'registerUser');
      
      try {
        await registerFn({ role });
        
        // 3. Success: Force token refresh to get new roles/claims
        const tokenResult = await user.getIdTokenResult(true);
        const isProfileComplete = !!tokenResult.claims.isProfileComplete;
        
        // 4. Start Syncing State
        syncUserProfile(user.uid);
        
        toast.success("Account created successfully!");
        
        // 5. Intelligent Redirect
        // Check Custom Claims to route correctly and avoid "flashing" the wrong page
        if (isProfileComplete) {
          router.push('/dashboard');
        } else {
          router.push('/onboarding');
        }
        
      } catch (fnError: any) {
        // If the Cloud Function rejects it (e.g., wrong domain), log them out immediately
        console.error("Registration Blocked:", fnError);
        await signOut(auth); 
        toast.error(fnError.message || "Registration failed.");
      }

    } catch (error: any) {
      // Ignore "popup closed by user" errors
      if (error.code !== 'auth/popup-closed-by-user') {
        console.error('Auth Error:', error);
        toast.error('Failed to connect with Google.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/30 px-4 py-12">
      <Card className="w-full max-w-md shadow-xl border-none bg-background/80 backdrop-blur-sm">
        <CardHeader className="text-center space-y-2">
          <div className="mx-auto bg-primary/10 p-3 rounded-full w-fit mb-2 animate-in zoom-in duration-500">
            <GraduationCap className="h-8 w-8 text-primary" />
          </div>
          <CardTitle className="text-2xl font-bold">Join Peer Connect</CardTitle>
          <CardDescription>
            Select your role to create your academic identity.
          </CardDescription>
        </CardHeader>
        
        <CardContent>
          <Tabs defaultValue="student" className="w-full">
            <TabsList className="grid w-full grid-cols-2 mb-6">
              <TabsTrigger value="student">I am a Student</TabsTrigger>
              <TabsTrigger value="mentor">I am a Mentor</TabsTrigger>
            </TabsList>

            {/* 🎓 STUDENT REGISTRATION */}
            <TabsContent value="student" className="space-y-4 animate-in slide-in-from-right-4 duration-300">
              <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-100 dark:border-blue-900 p-4 rounded-lg text-sm text-blue-700 dark:text-blue-300">
                <p className="font-semibold flex items-center gap-2 mb-1">
                  <GraduationCap className="h-4 w-4" /> Student Requirement
                </p>
                You must sign up with your <span className="font-mono bg-blue-200 dark:bg-blue-800 px-1 rounded">@thapar.edu</span> email address to verify your enrollment.
              </div>
              
              <Button 
                size="lg"
                className="w-full text-base font-medium relative gap-3" 
                onClick={() => handleRegister('student')}
                disabled={isLoading}
              >
                {isLoading ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <>
                    <img 
                      src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" 
                      alt="Google" 
                      className="h-5 w-5" 
                    />
                    Sign up as Student
                  </>
                )}
              </Button>
            </TabsContent>

            {/* 💼 MENTOR REGISTRATION */}
            <TabsContent value="mentor" className="space-y-4 animate-in slide-in-from-right-4 duration-300">
              <div className="bg-purple-50 dark:bg-purple-900/20 border border-purple-100 dark:border-purple-900 p-4 rounded-lg text-sm text-purple-700 dark:text-purple-300">
                <p className="font-semibold flex items-center gap-2 mb-1">
                  <Briefcase className="h-4 w-4" /> Mentor Access
                </p>
                Mentors can use any verified Google account. You will need to complete a skill portfolio to start teaching.
              </div>

              <Button 
                size="lg"
                className="w-full text-base font-medium relative gap-3 bg-purple-600 hover:bg-purple-700 text-white" 
                onClick={() => handleRegister('mentor')}
                disabled={isLoading}
              >
                {isLoading ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <>
                    <img 
                      src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" 
                      alt="Google" 
                      className="h-5 w-5 brightness-0 invert" 
                    />
                    Sign up as Mentor
                  </>
                )}
              </Button>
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

          <div className="text-center text-sm">
            <p className="text-muted-foreground">
              Already have an account?{' '}
              <Link href="/login" className="font-semibold text-primary hover:underline inline-flex items-center">
                Log in <ArrowRight className="h-3 w-3 ml-1" />
              </Link>
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}