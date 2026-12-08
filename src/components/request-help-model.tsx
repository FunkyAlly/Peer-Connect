'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { httpsCallable } from 'firebase/functions';
import { functions } from '@/lib/firebase';
import { useUserStore } from '@/lib/store/userStore';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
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
import { Loader2, Plus, Zap, X } from 'lucide-react';
import { techMap } from '@/constants/techMap';
import TagCard from '@/components/tag-card';

const QUICK_HELP_COST = 2;

export function RequestHelpModal() {
  const { userProfile, syncUserProfile, authUser } = useUserStore();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  
  // Form State
  const [topic, setTopic] = useState('');
  const [description, setDescription] = useState('');
  const [selectedSkills, setSelectedSkills] = useState<string[]>([]);
  const [skillInput, setSkillInput] = useState('');

  // Helper to add skill from input
  const addSkill = (skill: string) => {
    if (selectedSkills.includes(skill)) return;
    if (selectedSkills.length >= 3) {
      toast.error("Max 3 skills allowed for quick requests.");
      return;
    }
    setSelectedSkills([...selectedSkills, skill]);
    setSkillInput('');
  };

  const handleSubmit = async () => {
    if (!userProfile || !authUser) return;

    // 1. Validation
    if (!topic || !description || selectedSkills.length === 0) {
      toast.error("Please fill in all fields.");
      return;
    }

    if (userProfile.timeCoinBalance < QUICK_HELP_COST) {
      toast.error(`Insufficient TimeCoins! You need ${QUICK_HELP_COST}.`);
      return;
    }

    setLoading(true);

    try {
      // 2. Call Cloud Function (Secure Transaction)
      const createRequestFn = httpsCallable(functions, 'createQuickHelpRequest');
      
      const result = await createRequestFn({
        topic,
        description,
        requiredSkills: selectedSkills,
      });

      const data = result.data as any;

      // 3. Refresh Balance UI Immediately
      syncUserProfile(authUser.uid);

      toast.success("Request posted successfully!");
      setOpen(false);
      
      // 4. Redirect to the Waiting Room (Chat Page)
      if (data.sessionId) {
        router.push(`/dashboard/chat/${data.sessionId}`);
      }

    } catch (error: any) {
      console.error("Request failed:", error);
      toast.error(error.message || "Failed to post request.");
    } finally {
      setLoading(false);
    }
  };

  // Filter skills for autocomplete
  const filteredSuggestions = Object.keys(techMap).filter(s => 
    s.toLowerCase().includes(skillInput.toLowerCase()) && !selectedSkills.includes(s)
  ).slice(0, 3);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="gap-2 shadow-md hover:shadow-primary/20 " variant="outline">
          <Plus className="h-4 w-4" /> 
          <span>Post Request</span>
          <span className="bg-white/20 px-2 py-0.5 rounded text-xs font-mono ml-1 text-white">
            -{QUICK_HELP_COST}
          </span>
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Ask for Quick Help</DialogTitle>
          <DialogDescription>
            Post your question to the Job Board. A mentor will review and accept it shortly.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 py-4">
          <div className="grid gap-2">
            <Label htmlFor="topic">Topic</Label>
            <Input 
              id="topic" 
              placeholder="e.g. Infinite loop in useEffect" 
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
            />
          </div>

          <div className="grid gap-2">
            <Label>Required Skills (Max 3)</Label>
            <div className="flex flex-wrap gap-2 mb-2 min-h-[40px] p-2 border rounded-md bg-muted/20">
              {selectedSkills.map(skill => (
                <TagCard 
                  key={skill} 
                  name={skill} 
                  compact 
                  remove 
                  selected 
                  onRemove={() => setSelectedSkills(s => s.filter(i => i !== skill))} 
                />
              ))}
              <Input 
                className="border-none shadow-none focus-visible:ring-0 h-8 min-w-[120px] flex-1 bg-transparent p-0"
                placeholder={selectedSkills.length === 0 ? "Type to search skills..." : ""}
                value={skillInput}
                onChange={(e) => setSkillInput(e.target.value)}
              />
            </div>
            {/* Autocomplete Suggestions */}
            {skillInput && (
              <div className="flex gap-2">
                {filteredSuggestions.map(skill => (
                  <Badge 
                    key={skill} 
                    variant="outline" 
                    className="cursor-pointer hover:bg-primary/10"
                    onClick={() => addSkill(skill)}
                  >
                    + {skill}
                  </Badge>
                ))}
              </div>
            )}
          </div>

          <div className="grid gap-2">
            <Label htmlFor="description">Description</Label>
            <Textarea 
              id="description" 
              placeholder="Describe your problem..." 
              className="min-h-[100px]"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          
          <div className="flex items-center gap-2 text-xs text-muted-foreground bg-orange-50 dark:bg-orange-900/10 p-3 rounded-md border border-orange-100 dark:border-orange-900/20">
            <Zap className="h-4 w-4 text-orange-500" />
            <span>
              <strong>{QUICK_HELP_COST} TimeCoins</strong> will be deducted immediately. 
              Refunded automatically if you cancel before a match is found.
            </span>
          </div>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={loading} className="gap-2">
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Post Request"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}