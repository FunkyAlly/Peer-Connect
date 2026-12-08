'use client';

import { useEffect, useRef } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useUserStore } from '@/lib/store/userStore';
import { db } from '@/lib/firebase';
import { collection, query, where, onSnapshot, or, and } from 'firebase/firestore';
import { toast } from 'sonner';

export function NotificationManager() {
  const { authUser } = useUserStore();
  const pathname = usePathname();
  const router = useRouter();
  
  // Track last known message time to prevent spam on initial load
  const lastKnownTimestamps = useRef<Record<string, number>>({});
  const isInitialLoad = useRef(true);

  useEffect(() => {
    if (!authUser) return;

    // Listen to ALL active sessions for this user
    // We use 'and()' to group the filters, which resolves the TypeScript overload error
    const q = query(
      collection(db, 'sessions'),
      and(
        or(
          where('studentId', '==', authUser.uid),
          where('mentorId', '==', authUser.uid)
        ),
        where('status', '==', 'accepted') // Only listen to active chats
      )
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      // Skip the very first snapshot load
      if (isInitialLoad.current) {
        snapshot.docs.forEach(doc => {
          const data = doc.data();
          if (data.lastMessageAt) {
            lastKnownTimestamps.current[doc.id] = data.lastMessageAt.toMillis();
          }
        });
        isInitialLoad.current = false;
        return;
      }

      snapshot.docChanges().forEach((change) => {
        if (change.type === 'modified') {
          const session = change.doc.data();
          const sessionId = change.doc.id;
          
          // Check if message is new
          const newTime = session.lastMessageAt?.toMillis() || 0;
          const lastTime = lastKnownTimestamps.current[sessionId] || 0;

          if (newTime > lastTime) {
            lastKnownTimestamps.current[sessionId] = newTime;

            // 🚫 CHECK: Is user currently looking at this chat?
            if (pathname === `/dashboard/chat/${sessionId}`) {
              return; // Do nothing, they see it
            }

            // 🚫 CHECK: Did *I* send this message?
            if (session.lastMessageSenderId === authUser.uid) {
              return; // Don't notify me of my own message
            }

            // ✅ PLAY NOTIFICATION
            try {
              const audio = new Audio("/message.mp3");
              audio.play().catch(e => console.log("Audio blocked:", e));
            } catch (e) { /* ignore */ }

            // ✅ SHOW TOAST
            toast(`New message from ${session.mentorId === authUser.uid ? session.studentName : session.mentorName}`, {
              description: session.lastMessagePreview || "Sent a message",
              action: {
                label: "Reply",
                onClick: () => router.push(`/dashboard/chat/${sessionId}`)
              }
            });
          }
        }
      });
    });

    return () => unsubscribe();
  }, [authUser, pathname, router]);

  return null; // Invisible component
}