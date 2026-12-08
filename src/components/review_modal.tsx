'use client';

import { useState } from 'react';
import { httpsCallable } from 'firebase/functions';
import { functions } from '@/lib/firebase';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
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
import { Loader2, Star } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ReviewModalProps {
  sessionId: string;
  onReviewSubmitted: () => void;
  targetName: string;
  targetRole: "Student" | "Mentor"; // Who are we reviewing?
}

export function ReviewModal({ sessionId, onReviewSubmitted, targetName, targetRole }: ReviewModalProps) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');

  const handleSubmit = async () => {
    if (rating === 0) {
      toast.error("Please select a star rating.");
      return;
    }
    if (comment.length < 5) {
      toast.error("Please write a short comment.");
      return;
    }

    setLoading(true);
    try {
      const submitReviewFn = httpsCallable(functions, 'submitReview');
      await submitReviewFn({ sessionId, rating, comment });
      
      toast.success("Review submitted!");
      setOpen(false);
      onReviewSubmitted();
    } catch (error: any) {
      console.error("Review failed:", error);
      toast.error(error.message || "Failed to submit review.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="gap-2 bg-yellow-500 hover:bg-yellow-600 text-white shadow-sm">
          <Star className="h-4 w-4 fill-current" />
          Review {targetRole}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Rate {targetName}</DialogTitle>
          <DialogDescription>
            How was your session? Your feedback helps improve the {targetRole === 'Mentor' ? 'teaching' : 'community'} quality.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-6 py-4">
          {/* Star Rating Input */}
          <div className="flex flex-col items-center gap-2">
            <div className="flex justify-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  className="focus:outline-none transition-transform hover:scale-110 active:scale-95"
                >
                  <Star 
                    className={cn(
                      "h-8 w-8 transition-colors",
                      star <= rating ? "fill-yellow-400 text-yellow-400" : "text-muted-foreground/30"
                    )} 
                  />
                </button>
              ))}
            </div>
            <span className="text-sm font-medium text-muted-foreground">
              {rating === 0 ? "Select a rating" : rating === 5 ? "Excellent!" : rating === 4 ? "Very Good" : rating === 3 ? "Good" : rating === 2 ? "Fair" : "Poor"}
            </span>
          </div>

          <Textarea 
            placeholder={targetRole === 'Mentor' 
              ? "Did they explain the concept clearly?" 
              : "Was the student clear about their questions?"
            }
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            className="min-h-[100px]"
          />
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={loading}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Submit Review"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}