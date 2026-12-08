'use client';

import React, { useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useUserStore, selectIsProfileComplete } from '@/lib/store/userStore';
import { Loader2 } from 'lucide-react';

export default function AuthWrapper({ children }: { children: React.ReactNode }) {
  // Get basic auth state
  const { authUser, isLoading } = useUserStore();
  
  const isComplete = useUserStore(selectIsProfileComplete);
  
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    // Do nothing while Firebase is still checking credentials
    if (isLoading) return;

    // Not Logged In? -> Send to Login
    if (!authUser) {
      const isPublicPage = ['/login', '/register', '/'].includes(pathname || '');
      if (!isPublicPage) {
        router.push('/login');
      }
      return;
    }

    // Logged In Logic
    // Incomplete Profile -> Block Dashboard Access
    if (!isComplete) {
      router.replace('/onboarding');
    }
    
    // Complete Profile -> Block Onboarding/Login Access
    else if (isComplete && ['/onboarding', '/login', '/register'].includes(pathname || '')) {
      router.replace('/dashboard');
    }

  }, [authUser, isComplete, isLoading, pathname, router]);

  if (isLoading) {
    return (
      <div className="min-h-screen w-full flex flex-col items-center justify-center bg-background gap-4">
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
        <p className="text-muted-foreground animate-pulse">Syncing TimeCoins...</p>
      </div>
    );
  }

  return <>{children}</>;
}