'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { httpsCallable } from 'firebase/functions';
import { functions } from '@/lib/firebase';
import { useUserStore } from '@/lib/store/userStore';
import { UserProfile } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import { toast } from 'sonner';
import { Loader2, Zap, Calendar } from 'lucide-react';

const SESSION_COST = 10;

interface BookSessionModalProps {
  mentor: UserProfile;
}

export function BookSessionModal({ mentor }: BookSessionModalProps) {
  const { userProfile, authUser, syncUserProfile } = useUserStore();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  
  const [topic, setTopic] = useState('');
  const [description, setDescription] = useState('');

  const handleBooking = async () => {
    if (!authUser || !userProfile) return;

    if (!topic || !description) {
      toast.error("Please provide a topic and description.");
      return;
    }

    if (userProfile.timeCoinBalance < SESSION_COST) {
      toast.error(`Insufficient TimeCoins! You need ${SESSION_COST}.`);
      return;
    }

    setLoading(true);

    try {
      const bookSessionFn = httpsCallable(functions, 'bookSession');
      
      await bookSessionFn({
        mentorId: mentor.uid,
        topic,
        description,
      });

      // Refresh Balance UI
      syncUserProfile(authUser.uid);

      toast.success(`Request sent to ${mentor.displayName}!`);
      setOpen(false);
      
      // ⚡ CHANGE: We do NOT redirect automatically anymore.
      // The parent page will detect the new session via snapshot listener and update the UI.

    } catch (error: any) {
      console.error("Booking failed:", error);
      toast.error(error.message || "Failed to book session.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="w-full gap-2 bg-primary/90 hover:bg-primary">
          <Calendar className="h-4 w-4" />
          Book Session
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Book a Session</DialogTitle>
          <DialogDescription>
            Schedule a 1-on-1 session with <strong>{mentor.displayName}</strong>.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 py-4">
          <div className="flex items-center gap-4 p-3 bg-muted/30 rounded-lg border">
            <Avatar className="h-12 w-12 border">
              <AvatarImage src={mentor.photoURL} />
              <AvatarFallback>{mentor.displayName[0]}</AvatarFallback>
            </Avatar>
            <div>
              <p className="font-semibold">{mentor.displayName}</p>
              <p className="text-xs text-muted-foreground">Rate: {SESSION_COST} TimeCoins / Session</p>
            </div>
            <div className="ml-auto flex flex-col items-end">
               <span className="text-xs text-muted-foreground">Your Balance</span>
               <span className={`font-bold ${userProfile?.timeCoinBalance! < SESSION_COST ? "text-red-500" : "text-green-600"}`}>
                 {userProfile?.timeCoinBalance} Coins
               </span>
            </div>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="topic">Topic</Label>
            <Input 
              id="topic" 
              placeholder="e.g. Advanced React Patterns" 
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="description">What do you need help with?</Label>
            <Textarea 
              id="description" 
              placeholder="I'm struggling with..." 
              className="min-h-[100px]"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          
          <div className="flex items-center gap-2 text-xs text-muted-foreground bg-yellow-50 dark:bg-yellow-900/10 p-3 rounded-md border border-yellow-100 dark:border-yellow-900/20">
            <Zap className="h-4 w-4 text-yellow-600" />
            <span>
              <strong>{SESSION_COST} TimeCoins</strong> will be held in escrow. 
              Refunded if the mentor declines or you cancel.
            </span>
          </div>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
          <Button onClick={handleBooking} disabled={loading} className="gap-2">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Confirm Booking"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}