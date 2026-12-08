'use client';

import { useEffect, useState, useRef, use } from 'react';
import { useRouter } from 'next/navigation';
import { useUserStore } from '@/lib/store/userStore';
import { db, functions } from '@/lib/firebase';
import { httpsCallable } from 'firebase/functions';
import { 
  doc, 
  onSnapshot, 
  collection, 
  query, 
  orderBy, 
  addDoc, 
  serverTimestamp,
  getDoc
} from 'firebase/firestore';
import { Session, ChatMessage } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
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
import { Loader2, Send, XCircle, CheckCircle2, ChevronLeft, AlertCircle, Ban,User } from 'lucide-react';
import Link from 'next/link';
import { ReviewModal } from '@/components/review_modal';

export default function ChatPage({ params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = use(params);
  const { authUser, userProfile, syncUserProfile } = useUserStore();
  
  const [session, setSession] = useState<Session | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [newMessage, setNewMessage] = useState('');
  
  const [sending, setSending] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [processingId, setProcessingId] = useState(false); // For accept/reject actions
  const [notFound, setNotFound] = useState(false);
  
  // Review States
  const [hasReviewed, setHasReviewed] = useState(false); 
  const [checkingReview, setCheckingReview] = useState(true);
  
  const bottomRef = useRef<HTMLDivElement>(null);
  const isInitialLoad = useRef(true); 
  const router = useRouter();

  // 1. Listen to Session Details
  useEffect(() => {
    const unsub = onSnapshot(doc(db, 'sessions', sessionId), (docSnap) => {
      if (docSnap.exists()) {
        setSession({ id: docSnap.id, ...docSnap.data() } as Session);
        setNotFound(false);
      } else {
        setNotFound(true);
        toast.error("Session not found");
        setTimeout(() => router.push('/dashboard'), 2000);
      }
    }, (error) => {
      console.error("Session listener error:", error);
      setNotFound(true);
    });
    return () => unsub();
  }, [sessionId, router]);

  // 2. Listen to Chat Messages
  useEffect(() => {
    if (notFound) return;

    const q = query(
      collection(db, 'sessions', sessionId, 'messages'),
      orderBy('timestamp', 'asc')
    );
    const unsub = onSnapshot(q, (snapshot) => {
      const msgs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as ChatMessage));
      setMessages(msgs);
      
      // Sound Logic
      if (!isInitialLoad.current && msgs.length > 0) {
        const lastMsg = msgs[msgs.length - 1];
        if (lastMsg.senderId !== authUser?.uid) {
          const audio = new Audio("/message.mp3"); 
          audio.play().catch((err) => console.warn("Audio blocked:", err));
          
          const partnerName = session?.mentorId === authUser?.uid ? session?.studentName : session?.mentorName;
          toast.message(`New message from ${partnerName || 'User'}`);
        }
      }
      
      isInitialLoad.current = false;
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
    });
    return () => unsub();
  }, [sessionId, notFound, authUser, session]); 

  // 3. Check Review Status
  useEffect(() => {
    if (!authUser || !session) return;

    if (session.status === 'completed') {
      setCheckingReview(true);
      const checkReview = async () => {
        try {
          const reviewId = `${sessionId}_${authUser.uid}`;
          const docSnap = await getDoc(doc(db, 'reviews', reviewId));
          if (docSnap.exists()) {
            setHasReviewed(true);
          }
        } catch (e) {
          console.error("Error checking review:", e);
        } finally {
          setCheckingReview(false);
        }
      };
      checkReview();
    } else {
      setCheckingReview(false);
    }
  }, [session?.status, sessionId, authUser]);

  // --- HANDLERS ---

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || !authUser) return;

    setSending(true);
    try {
      await addDoc(collection(db, 'sessions', sessionId, 'messages'), {
        text: newMessage,
        senderId: authUser.uid,
        senderName: userProfile?.displayName,
        timestamp: serverTimestamp(),
        type: 'text'
      });
      setNewMessage('');
    } catch (error) {
      console.error("Msg failed", error);
      toast.error("Failed to send message");
    } finally {
      setSending(false);
    }
  };

  const executeCancel = async () => {
    if(!confirm("Are you sure? You will be refunded.")) return;
    try {
      const cancelFn = httpsCallable(functions, 'cancelRequest');
      await cancelFn({ sessionId: sessionId });
      toast.success("Cancelled & Refunded");
      router.push('/dashboard/sessions');
    } catch (error: any) {
      toast.error(error.message || "Cancellation failed");
    }
  };

  // Mentor Logic: Accept Direct Booking from Chat Page
  const executeAccept = async () => {
    setProcessingId(true);
    try {
      const acceptFn = httpsCallable(functions, 'acceptRequest');
      await acceptFn({ sessionId });
      toast.success("Session accepted!");
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setProcessingId(false);
    }
  };

  // Mentor Logic: Reject Direct Booking
  const executeReject = async () => {
    if(!confirm("Decline this request? The student will be refunded.")) return;
    setProcessingId(true);
    try {
      const rejectFn = httpsCallable(functions, 'rejectSession');
      await rejectFn({ sessionId });
      toast.success("Session declined.");
      router.push('/dashboard/requests');
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setProcessingId(false);
    }
  };

  const executeComplete = async () => {
    setCompleting(true);
    try {
      const completeFn = httpsCallable(functions, 'completeSession');
      await completeFn({ sessionId: sessionId });
      
      if (authUser) syncUserProfile(authUser.uid);
      
      toast.success(`Session completed! ${session?.cost} Coins transferred.`);
    } catch (error: any) {
      toast.error(error.message || "Failed to complete session");
    } finally {
      setCompleting(false);
    }
  };

  if (notFound) {
    return (
      <div className="h-screen flex flex-col items-center justify-center gap-4">
        <AlertCircle className="h-12 w-12 text-destructive" />
        <h2 className="text-xl font-semibold">Session Not Found</h2>
        <Button onClick={() => router.push('/dashboard')} variant="outline">Go Back</Button>
      </div>
    );
  }

  if (!session) return <div className="h-screen grid place-items-center"><Loader2 className="animate-spin" /></div>;

  // 🚫 CANCELLED / REJECTED STATE
  // Prevents interaction if the session is dead
  if (session.status === 'cancelled' || session.status === 'rejected') {
    return (
      <div className="h-[calc(100vh-100px)] flex flex-col items-center justify-center text-center space-y-4 max-w-md mx-auto p-4">
        <div className="bg-muted p-6 rounded-full">
          <Ban className="h-12 w-12 text-muted-foreground" />
        </div>
        <div>
          <h2 className="text-xl font-bold">Session {session.status === 'cancelled' ? 'Cancelled' : 'Declined'}</h2>
          <p className="text-muted-foreground mt-1">
            This request is no longer active. {session.status === 'cancelled' ? 'The coins have been refunded.' : 'The mentor declined the request.'}
          </p>
        </div>
        <Button variant="outline" onClick={() => router.push('/dashboard')}>
          Return to Dashboard
        </Button>
      </div>
    );
  }

  // 🟡 PENDING STATE: Smart logic for Student vs Mentor
  if (session.status === 'pending') {
    const isMyRequest = authUser?.uid === session.studentId;
    const isAssignedToMe = authUser?.uid === session.mentorId;
    const isDirectBooking = !!session.mentorId;

    return (
      <div className="h-[calc(100vh-100px)] flex flex-col items-center justify-center text-center space-y-6 max-w-md mx-auto p-4">
        
        {/* 🎓 Student View */}
        {isMyRequest && (
          <>
            <div className="relative">
              <div className="absolute inset-0 bg-primary/20 blur-xl rounded-full animate-pulse" />
              {isDirectBooking ? (
                <Avatar className="h-24 w-24 border-4 border-background relative z-10">
                  <AvatarImage src={session.mentorAvatar} />
                  <AvatarFallback><User /></AvatarFallback>
                </Avatar>
              ) : (
                <Loader2 className="h-16 w-16 text-primary animate-spin relative z-10" />
              )}
            </div>
            
            <div className="space-y-2">
              <h2 className="text-2xl font-bold">
                {isDirectBooking ? `Waiting for ${session.mentorName}...` : "Finding a Mentor..."}
              </h2>
              <p className="text-muted-foreground">
                {isDirectBooking 
                  ? "We've notified them of your booking. They should respond shortly."
                  : `Broadcasting your request for "${session.topic}".`
                }
              </p>
            </div>

            <Button variant="outline" onClick={executeCancel} className="gap-2 w-full border-red-200 hover:text-red-600 text-red-600">
              <XCircle className="h-4 w-4" /> Cancel Request
            </Button>
          </>
        )}

        {/* 💼 Mentor View (Direct Booking Acceptance Screen) */}
        {isAssignedToMe && (
           <div className="w-full space-y-6 bg-card border p-6 rounded-xl shadow-sm">
              <div className="flex flex-col items-center gap-3">
                <Avatar className="h-20 w-20 border-2">
                  <AvatarImage src={session.studentAvatar} />
                  <AvatarFallback>S</AvatarFallback>
                </Avatar>
                <div>
                  <h3 className="text-xl font-bold">{session.studentName}</h3>
                  <Badge variant="secondary" className="mt-1">Student</Badge>
                </div>
              </div>

              <div className="space-y-1 text-left bg-muted/30 p-4 rounded-lg">
                <p className="text-xs font-bold uppercase text-muted-foreground">Topic</p>
                <p className="font-medium">{session.topic}</p>
                <p className="text-xs font-bold uppercase text-muted-foreground mt-3">Description</p>
                <p className="text-sm text-muted-foreground">{session.description}</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <Button variant="outline" onClick={executeReject} disabled={processingId} className="text-red-600 hover:text-red-600">
                  Decline
                </Button>
                <Button onClick={executeAccept} disabled={processingId} className="bg-green-600 hover:bg-green-700 gap-2">
                  {processingId ? <Loader2 className="animate-spin h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
                  Accept
                </Button>
              </div>
           </div>
        )}

        <Link href="/dashboard">
          <Button variant="ghost" className="mt-4">Go back to Dashboard</Button>
        </Link>
      </div>
    );
  }

  // 🟢 ACTIVE CHAT STATE
  const isStudent = authUser?.uid === session.studentId;
  const isMentor = authUser?.uid === session.mentorId;
  const isCompleted = session.status === 'completed';

  return (
    <div className="flex flex-col h-[calc(100vh-120px)] max-w-4xl mx-auto border rounded-xl overflow-hidden bg-background shadow-sm">
      
      {/* Header */}
      <div className="p-4 border-b bg-muted/30 flex justify-between items-center">
        <div className="flex items-center gap-3">
          <Link href="/dashboard/sessions">
            <Button variant="ghost" size="icon" className="md:hidden">
              <ChevronLeft className="h-5 w-5" />
            </Button>
          </Link>
          <Avatar>
            <AvatarImage src={isStudent ? session.mentorAvatar : session.studentAvatar} />
            <AvatarFallback>U</AvatarFallback>
          </Avatar>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-semibold">
                {isStudent ? session.mentorName : session.studentName}
              </h3>
              {isCompleted && <Badge variant="secondary" className="bg-green-100 text-green-700">Resolved</Badge>}
            </div>
            <p className="text-xs text-muted-foreground line-clamp-1">{session.topic}</p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex gap-2 items-center">
           {/* REVIEW BUTTON */}
           {isCompleted && !checkingReview && !hasReviewed && (
             <ReviewModal 
               sessionId={sessionId} 
               onReviewSubmitted={() => setHasReviewed(true)}
               targetName={isStudent ? session.mentorName! : session.studentName}
               targetRole={isStudent ? "Mentor" : "Student"}
             />
           )}

           {/* Review Status */}
           {isCompleted && hasReviewed && (
             <Badge variant="outline" className="gap-1 border-primary/20 text-muted-foreground">
               <CheckCircle2 className="h-3 w-3" /> Reviewed
             </Badge>
           )}

           {/* ✅ MENTOR ACTION: Mark Solved (Dynamic Cost) */}
           {isMentor && !isCompleted && (
             <AlertDialog>
               <AlertDialogTrigger asChild>
                 <Button 
                   size="sm" 
                   className="bg-green-600 hover:bg-green-700 gap-2 text-white"
                   disabled={completing}
                 >
                   {completing ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                   <span className="hidden sm:inline">Mark Solved</span>
                 </Button>
               </AlertDialogTrigger>
               <AlertDialogContent>
                 <AlertDialogHeader>
                   <AlertDialogTitle>Mark as Solved?</AlertDialogTitle>
                   <AlertDialogDescription>
                     This will complete the session. 
                     <strong> +{session.cost} TimeCoins</strong> will be transferred to your wallet.
                   </AlertDialogDescription>
                 </AlertDialogHeader>
                 <AlertDialogFooter>
                   <AlertDialogCancel>Cancel</AlertDialogCancel>
                   <AlertDialogAction onClick={executeComplete} className="bg-green-600 hover:bg-green-700">
                     Confirm & Collect {session.cost} Coins
                   </AlertDialogAction>
                 </AlertDialogFooter>
               </AlertDialogContent>
             </AlertDialog>
           )}
           
           {/* Student Status View */}
           {isStudent && !isCompleted && (
             <Button size="sm" variant="ghost" disabled className="text-muted-foreground opacity-70">
               In Progress...
             </Button>
           )}
        </div>
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-muted/10">
        {messages.map((msg) => {
          const isMe = msg.senderId === authUser?.uid;
          return (
            <div key={msg.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[75%] p-3 rounded-xl text-sm shadow-sm ${
                isMe ? 'bg-primary text-primary-foreground rounded-br-none' : 'bg-background border rounded-bl-none'
              }`}>
                {msg.text}
              </div>
            </div>
          );
        })}
        {messages.length === 0 && (
          <div className="text-center text-muted-foreground py-10 text-sm">
            Session started. Say hello! 👋
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input Area */}
      {isCompleted ? (
        <div className="p-4 border-t bg-muted/30 text-center text-sm text-muted-foreground">
          This session has been marked as resolved.
        </div>
      ) : (
        <form onSubmit={sendMessage} className="p-4 border-t bg-background flex gap-2">
          <Input 
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            placeholder="Type your message..."
            className="flex-1"
            disabled={sending}
          />
          <Button type="submit" disabled={sending || !newMessage.trim()}>
            <Send className="h-4 w-4" />
          </Button>
        </form>
      )}
    </div>
  );
}