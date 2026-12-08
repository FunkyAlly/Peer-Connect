'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useUserStore, selectIsAdmin } from '@/lib/store/userStore';
import { Loader2 } from 'lucide-react';

export default function AdminAuthWrapper({ children }: { children: React.ReactNode }) {
  const { authUser, isLoading } = useUserStore();
  const isAdmin = useUserStore(selectIsAdmin);
  const router = useRouter();

  useEffect(() => {
    if (isLoading) return;

    if (!authUser) {
      router.push('/login');
      return;
    }

    //  Must have 'admin' claim
    if (!isAdmin) {
      router.push('/dashboard'); 
    }
  }, [authUser, isAdmin, isLoading, router]);

  if (isLoading || !isAdmin) {
    return (
      <div className="min-h-screen w-full flex flex-col items-center justify-center bg-zinc-950 text-white gap-4">
        <Loader2 className="h-10 w-10 animate-spin text-red-500" />
        <p className="text-zinc-400 font-mono text-sm">Verifying clearance...</p>
      </div>
    );
  }

  return <>{children}</>;
}