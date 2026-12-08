import { create } from 'zustand';
import { doc, onSnapshot, Unsubscribe } from 'firebase/firestore';
import { User as FirebaseUser, signOut, IdTokenResult } from 'firebase/auth';
import { auth, db } from '../firebase';
import { UserProfile } from '../types';

interface UserState {
  authUser: FirebaseUser | null;
  customClaims: { [key: string]: any } | null;
  userProfile: UserProfile | null;
  isLoading: boolean;
  error: string | null;
  profileUnsubscribe: Unsubscribe | null; 

  setAuthUser: (user: FirebaseUser | null) => Promise<void>;
  setLoading: (loading: boolean) => void;
  syncUserProfile: (uid: string) => void;
  logout: () => Promise<void>;
  refreshClaims: () => Promise<void>;
}

export const useUserStore = create<UserState>((set, get) => ({
  authUser: null,
  customClaims: null,
  userProfile: null,
  isLoading: true,
  error: null,
  profileUnsubscribe: null,

  setAuthUser: async (user) => {
    if (user) {
      try {
        const tokenResult: IdTokenResult = await user.getIdTokenResult();
        set({ 
          authUser: user, 
          customClaims: tokenResult.claims 
        });
      } catch (e) {
        console.error("Failed to fetch claims", e);
        set({ authUser: user, customClaims: null });
      }
    } else {
      // Logged out
      set({ 
        authUser: null, 
        customClaims: null,
        userProfile: null, 
        isLoading: false 
      });
    }
  },

  setLoading: (loading) => set({ isLoading: loading }),

  refreshClaims: async () => {
    const user = auth.currentUser;
    if (user) {
      const tokenResult = await user.getIdTokenResult(true); 
      set({ customClaims: tokenResult.claims });
    }
  },

  syncUserProfile: (uid: string) => {
    const oldUnsub = get().profileUnsubscribe;
    if (oldUnsub) oldUnsub();

    set({ isLoading: true });

    const userRef = doc(db, 'users', uid);
    const unsubscribe = onSnapshot(
      userRef,
      (docSnap) => {
        if (docSnap.exists()) {
          const data = docSnap.data() as UserProfile;
          set({ userProfile: data, isLoading: false, error: null });
        } else {
          set({ userProfile: null, isLoading: false }); 
        }
      },
      (err) => {
        console.error("🔥 Error syncing profile:", err);
        set({ error: err.message, isLoading: false });
      }
    );

    set({ profileUnsubscribe: unsubscribe });
  },

  logout: async () => {
    try {
      const unsub = get().profileUnsubscribe;
      if (unsub) unsub();
      await signOut(auth);
      set({ 
        authUser: null, 
        customClaims: null,
        userProfile: null, 
        profileUnsubscribe: null, 
        isLoading: false, 
        error: null 
      });
    } catch (error) {
      console.error("Logout failed:", error);
    }
  },
}));

// checks the Custom Claim first
export const selectIsProfileComplete = (state: UserState): boolean => {
  // Check Custom Claim 
  if (state.customClaims?.isProfileComplete === true) {
    return true;
  }
  
  // Fallback to Firestore Data (if claim hasn't refreshed yet)
  if (state.userProfile?.isProfileComplete === true) {
    return true;
  }

  return false;
};

export const selectIsAdmin = (state: UserState): boolean => {
  return state.customClaims?.role === 'admin';
};