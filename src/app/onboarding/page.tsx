'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { httpsCallable } from 'firebase/functions';
import { functions } from '@/lib/firebase';
import { useUserStore } from '@/lib/store/userStore';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import { Loader2, Search } from 'lucide-react';
import { techMap } from '@/constants/techMap';
import TagCard from '@/components/tag-card';

export default function OnboardingPage() {
  const { authUser, userProfile, isLoading } = useUserStore();
  const router = useRouter();
  
  const [bio, setBio] = useState('');
  const [selectedSkills, setSelectedSkills] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Auto-Redirect
  useEffect(() => {
    if (!isLoading && userProfile?.isProfileComplete) {
      router.replace('/dashboard');
    }
  }, [userProfile, isLoading, router]);

  // Prefill data
  useEffect(() => {
    if (userProfile) {
      if (userProfile.bio) setBio(userProfile.bio);
      if (userProfile.skillTags) setSelectedSkills(userProfile.skillTags);
    }
  }, [userProfile]);

  const toggleSkill = (skill: string) => {
    if (selectedSkills.includes(skill)) {
      setSelectedSkills(selectedSkills.filter(s => s !== skill));
    } else {
      if (selectedSkills.length >= 5) {
        toast.error("You can select up to 5 skills.");
        return;
      }
      setSelectedSkills([...selectedSkills, skill]);
    }
  };

  const removeSkill = (skillToRemove: string) => {
    setSelectedSkills(selectedSkills.filter(s => s !== skillToRemove));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authUser) return;

    if (selectedSkills.length === 0) {
      toast.error("Please select at least one skill.");
      return;
    }

    if (bio.length < 10) {
      toast.error("Bio must be at least 10 characters.");
      return;
    }

    setIsSaving(true);

    try {
      const completeProfileFn = httpsCallable(functions, 'completeProfile');
      await completeProfileFn({ bio, skillTags: selectedSkills });
      await useUserStore.getState().refreshClaims(); 

      toast.success("Profile completed!");
      router.push('/dashboard');
    } catch (error: any) {
      console.error("Error saving profile:", error);
      toast.error(error.message || "Failed to save profile.");
      setIsSaving(false);
    }
  };

  // Filter skills based on search
  const filteredSkills = Object.keys(techMap).filter((skill) => 
    skill.toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (isLoading) {
    return (
      <div className="h-screen w-full flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-muted/30 py-12 px-4 flex items-center justify-center">
      <Card className="max-w-2xl w-full border-none shadow-xl bg-background">
        <CardHeader>
          <CardTitle className="text-2xl">Complete Your Profile</CardTitle>
          <CardDescription>
            {userProfile?.isMentor 
              ? "Select skills you are qualified to teach." 
              : "Select topics you are interested in learning."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-8">
            
            <div className="space-y-2">
              <Label htmlFor="bio">About You</Label>
              <Textarea 
                id="bio"
                placeholder="I am a CS Sophomore interested in AI..."
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="min-h-[100px]"
              />
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <Label>Skills ({selectedSkills.length}/5)</Label>
              </div>

              {/* ✨ 1. Selected Skills Area (Removable) */}
              <div className="min-h-[60px] p-3 border rounded-xl bg-muted/20 flex flex-wrap gap-2 items-center transition-all">
                {selectedSkills.length === 0 ? (
                  <span className="text-sm text-muted-foreground ml-1">
                    No skills selected. Pick from below.
                  </span>
                ) : (
                  selectedSkills.map((skill) => (
                    <TagCard 
                      key={skill} 
                      name={skill} 
                      remove={true} 
                      selected={true} 
                      compact={true}
                      onRemove={() => removeSkill(skill)} 
                      onClick={() => removeSkill(skill)} 
                    />
                  ))
                )}
              </div>

              {/* Search Bar */}
              <div className="relative">
                <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                  type="text"
                  placeholder="Search skills (e.g. React, Python)..."
                  className="pl-9 h-10 rounded-xl"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>

              {/* Available Skills Grid */}
              <div className="flex flex-wrap gap-2 max-h-[240px] overflow-y-auto p-1 custom-scrollbar">
                {filteredSkills.map((skill) => {
                  const isSelected = selectedSkills.includes(skill);
                  return (
                    <TagCard
                      key={skill}
                      name={skill}
                      selected={isSelected}
                      compact={false}
                      onClick={() => toggleSkill(skill)}
                    />
                  );
                })}
                
                {filteredSkills.length === 0 && (
                  <div className="w-full text-center py-6">
                    <p className="text-sm text-muted-foreground mb-2">Skill not found?</p>
                    <Button variant="outline" size="sm" type="button" onClick={() => toast("Custom skills coming soon!")}>
                      Request a Skill
                    </Button>
                  </div>
                )}
              </div>
            </div>

            <Button type="submit" size="lg" className="w-full h-11" disabled={isSaving}>
              {isSaving ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" /> 
                  Finalizing Profile...
                </>
              ) : (
                "Complete Profile & Go to Dashboard"
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}