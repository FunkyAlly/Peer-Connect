'use client';

import { useState } from 'react';
import { httpsCallable } from 'firebase/functions';
import { functions } from '@/lib/firebase';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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
import { Loader2, PlusCircle, Coins } from 'lucide-react';

interface AddCoinsDialogProps {
  userId: string;
  userName: string;
  currentBalance: number;
  onSuccess: () => void;
}

export function AddCoinsDialog({ userId, userName, currentBalance, onSuccess }: AddCoinsDialogProps) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('Manual Adjustment');

  const handleAddCoins = async () => {
    const numAmount = parseInt(amount);
    if (!numAmount || numAmount === 0) {
      toast.error("Please enter a valid amount.");
      return;
    }

    setLoading(true);
    try {
      const addCoinsFn = httpsCallable(functions, 'adminAddCoins');
      await addCoinsFn({ targetUserId: userId, amount: numAmount });
      
      toast.success(`Successfully added ${numAmount} coins to ${userName}`);
      setOpen(false);
      setAmount('');
      onSuccess(); // Refresh the parent table
    } catch (error: any) {
      console.error("Admin action failed:", error);
      toast.error(error.message || "Failed to add coins.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2">
          <PlusCircle className="h-3 w-3" /> Adjust Balance
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[400px]">
        <DialogHeader>
          <DialogTitle>Adjust Balance for {userName}</DialogTitle>
          <DialogDescription>
            Manually credit or debit TimeCoins. Use negative numbers to debit.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 py-4">
          <div className="flex items-center gap-4 p-3 bg-muted/50 rounded-lg border">
            <div className="p-2 bg-primary/10 rounded-full">
              <Coins className="h-5 w-5 text-primary" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Current Balance</p>
              <p className="font-bold text-lg">{currentBalance} Coins</p>
            </div>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="amount">Amount to Add/Remove</Label>
            <Input 
              id="amount" 
              type="number" 
              placeholder="e.g. 50 or -10" 
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </div>
          
          <div className="grid gap-2">
            <Label htmlFor="reason">Reason (Audit Log)</Label>
            <Input 
              id="reason" 
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
          <Button onClick={handleAddCoins} disabled={loading}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Confirm Adjustment"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}