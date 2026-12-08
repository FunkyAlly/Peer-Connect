'use client';

import { useEffect } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from "@/lib/firebase";
import { useUserStore } from "@/lib/store/userStore";

export function AuthInitializer() {
  const { setAuthUser, syncUserProfile, setLoading } = useUserStore();

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      // 1. Set User & Fetch Claims
      await setAuthUser(firebaseUser);

      if (firebaseUser) {
        // 2. Start Syncing Firestore Data
        syncUserProfile(firebaseUser.uid);
      } else {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, [setAuthUser, syncUserProfile, setLoading]);

  return null;
}