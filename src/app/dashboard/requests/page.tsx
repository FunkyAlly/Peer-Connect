'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useUserStore } from '@/lib/store/userStore';
import { db, functions } from '@/lib/firebase';
import { collection, query, where, onSnapshot, orderBy, or, and } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { Session } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { 
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { toast } from 'sonner';
import { Loader2, User, Briefcase, XCircle } from 'lucide-react';
import TagCard from '@/components/tag-card';

export default function RequestsPage() {
  const { userProfile, authUser } = useUserStore();
  const [requests, setRequests] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const router = useRouter();

  // Auth Guard: Only Mentors
  useEffect(() => {
    if (userProfile && !userProfile.isMentor) {
      router.push('/dashboard');
      toast.error("Access restricted to Mentors.");
    }
  }, [userProfile, router]);

  // Real-time Listener
  useEffect(() => {
    if (!authUser) return;

    const q = query(
      collection(db, 'sessions'),
      and(
        where('status', '==', 'pending'),
        or(
            where('mentorId', '==', null),
            where('mentorId', '==', authUser.uid)
        )
      ),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Session[];
      setRequests(data);
      setLoading(false);
    }, (error) => {
      console.error("Job board error:", error);
      toast.error("Error loading requests.");
      setLoading(false);
    });

    return () => unsubscribe();
  }, [authUser]);

  // Accept Logic
  const handleAccept = async (session: Session) => {
    if (!authUser) return;
    setProcessingId(session.id);

    try {
      const acceptFn = httpsCallable(functions, 'acceptRequest');
      await acceptFn({ sessionId: session.id });

      toast.success("Session accepted!");
      router.push(`/dashboard/chat/${session.id}`);

    } catch (error: any) {
      console.error("Accept failed:", error);
      toast.error(error.message || "Failed to accept request.");
    } finally {
      setProcessingId(null);
    }
  };

  // Reject Logic (New)
  const handleReject = async (session: Session) => {
    if (!authUser) return;
    setProcessingId(session.id);

    try {
      const rejectFn = httpsCallable(functions, 'rejectSession');
      await rejectFn({ sessionId: session.id });

      toast.success("Session declined and student refunded.");
      // No redirect needed, item will disappear from list via listener
    } catch (error: any) {
      console.error("Reject failed:", error);
      toast.error(error.message || "Failed to reject request.");
    } finally {
      setProcessingId(null);
    }
  };

  const getSkills = (req: Session): string[] => {
    if (Array.isArray(req.requiredSkills) && req.requiredSkills.length > 0) {
      return req.requiredSkills;
    }
    return [];
  };

  if (loading) return <div className="h-64 grid place-items-center"><Loader2 className="animate-spin text-primary" /></div>;

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Job Board</h1>
          <p className="text-muted-foreground">Open requests & direct bookings matching your skills.</p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {requests.length === 0 ? (
          <div className="col-span-full py-12 text-center bg-muted/10 rounded-lg border border-dashed">
            <p className="text-muted-foreground">No open requests. Check back later!</p>
          </div>
        ) : (
          requests.map((req) => {
            const skills = getSkills(req);
            const isDirectBooking = req.mentorId === authUser?.uid;
            
            return (
              <Card 
                key={req.id} 
                className={`flex flex-col transition-all duration-200 ${
                  isDirectBooking 
                    ? "border-purple-500/50 bg-purple-50/50 dark:bg-purple-900/10 shadow-md" 
                    : "hover:border-primary/50"
                }`}
              >
                <CardHeader className="pb-3">
                  {/* 🏷️ Direct Booking Badge */}
                  {isDirectBooking && (
                    <div className="mb-2 flex items-center gap-2 text-xs font-bold text-purple-600 bg-purple-100 w-fit px-2 py-0.5 rounded-full">
                      <Briefcase className="h-3 w-3" /> Reserved for You
                    </div>
                  )}

                  <div className="flex justify-between items-start">
                    <div className="flex items-center gap-3">
                      <Avatar className="h-9 w-9 border">
                        <AvatarImage src={req.studentAvatar} />
                        <AvatarFallback><User className="h-4 w-4" /></AvatarFallback>
                      </Avatar>
                      <div>
                        <CardTitle className="text-base line-clamp-1">{req.topic}</CardTitle>
                        <p className="text-xs text-muted-foreground">{req.studentName}</p>
                      </div>
                    </div>
                    
                    <Badge variant="secondary" className={`whitespace-nowrap ${isDirectBooking ? 'bg-purple-100 text-purple-700' : 'bg-green-100 text-green-700'}`}>
                      +{req.cost} Coins
                    </Badge>
                  </div>
                </CardHeader>
                
                <CardContent className="flex-1 space-y-4">
                  <p className="text-sm text-muted-foreground line-clamp-3 bg-background/50 p-3 rounded-md border min-h-12">
                    "{req.description}"
                  </p>
                  
                  <div className="flex flex-wrap gap-2">
                    {skills.map((skill, i) => (
                      <div key={`${req.id}-${skill}-${i}`}>
                        <TagCard name={skill} compact />
                      </div>
                    ))}
                  </div>
                </CardContent>

                <CardFooter className="pt-2 border-t bg-muted/10 flex gap-2">
                  {isDirectBooking && (
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button variant="outline" className="flex-1 text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200" disabled={!!processingId}>
                          Decline
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Decline Request?</AlertDialogTitle>
                          <AlertDialogDescription>
                            This will cancel the session and automatically refund {req.cost} TimeCoins to the student.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction onClick={() => handleReject(req)} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                            Yes, Decline
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  )}

                  <Button 
                    className={`flex-1 gap-2 ${isDirectBooking ? "bg-purple-600 hover:bg-purple-700" : ""}`}
                    onClick={() => handleAccept(req)} 
                    disabled={!!processingId}
                  >
                    {processingId === req.id ? <Loader2 className="h-4 w-4 animate-spin" /> : "Accept Request"}
                  </Button>
                </CardFooter>
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
}