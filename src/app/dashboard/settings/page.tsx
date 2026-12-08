'use client';

import { useState, useEffect } from 'react';
import { useUserStore } from '@/lib/store/userStore';
import { db } from '@/lib/firebase';
import { doc, updateDoc } from 'firebase/firestore';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { toast } from 'sonner';
import { Loader2, Save, User, Search, Mail, ShieldCheck, Briefcase, GraduationCap } from 'lucide-react';
import TagCard from '@/components/tag-card';
import { techMap } from '@/constants/techMap';

export default function SettingsPage() {
  const { userProfile, authUser, syncUserProfile } = useUserStore();
  const [loading, setLoading] = useState(false);

  // Form State
  const [bio, setBio] = useState('');
  const [selectedSkills, setSelectedSkills] = useState<string[]>([]);
  const [skillSearch, setSkillSearch] = useState('');

  // Initial Load
  useEffect(() => {
    if (userProfile) {
      setBio(userProfile.bio || '');
      setSelectedSkills(userProfile.skillTags || []);
    }
  }, [userProfile]);

  const handleSave = async () => {
    if (!authUser) return;
    setLoading(true);

    try {
      const userRef = doc(db, 'users', authUser.uid);
      
      // Update basic fields
      await updateDoc(userRef, {
        bio,
        skillTags: selectedSkills,
      });

      // Refresh local store to reflect changes immediately
      syncUserProfile(authUser.uid);
      
      toast.success("Profile updated successfully!");
    } catch (error) {
      console.error("Update failed", error);
      toast.error("Failed to update profile.");
    } finally {
      setLoading(false);
    }
  };

  // Skill Logic
  const toggleSkill = (skill: string) => {
    if (selectedSkills.includes(skill)) {
      setSelectedSkills(prev => prev.filter(s => s !== skill));
    } else {
      if (selectedSkills.length >= 8) {
        toast.error("You can select up to 8 skills.");
        return;
      }
      setSelectedSkills(prev => [...prev, skill]);
    }
  };

  const filteredSkills = Object.keys(techMap).filter(s => 
    s.toLowerCase().includes(skillSearch.toLowerCase())
  );

  const isMentor = userProfile?.isMentor;

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted-foreground">
          Manage your account profile and skill preferences.
        </p>
      </div>

      <div className="grid gap-6">
        {/* 1. Identity Card (Read Only) */}
        <Card>
          <CardHeader>
            <CardTitle>Identity</CardTitle>
            <CardDescription>Your credentials on Peer Connect.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-4">
              <Avatar className="h-16 w-16 border-2 border-primary/10">
                <AvatarImage src={userProfile?.photoURL} />
                <AvatarFallback className="text-lg">
                  {userProfile?.displayName?.substring(0, 2).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div>
                <h3 className="font-semibold text-lg">{userProfile?.displayName}</h3>
                <div className="flex items-center gap-2 mt-1">
                  <Badge variant={isMentor ? "default" : "outline"} className="gap-1">
                    {isMentor ? <Briefcase className="h-3 w-3" /> : <GraduationCap className="h-3 w-3" />}
                    {isMentor ? "Mentor Account" : "Student Account"}
                  </Badge>
                  {/* Verified Badge removed as per requirements */}
                </div>
              </div>
            </div>

            <Separator />

            <div className="grid gap-1">
              <Label className="text-xs text-muted-foreground uppercase tracking-wider">Email Address</Label>
              <div className="flex items-center gap-2 text-sm font-medium">
                <Mail className="h-4 w-4 text-muted-foreground" />
                {userProfile?.email}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 2. Public Profile Form */}
        <Card>
          <CardHeader>
            <CardTitle>Public Profile</CardTitle>
            <CardDescription>This information is visible to other users.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            
            {/* Bio */}
            <div className="space-y-2">
              <Label htmlFor="bio">Bio</Label>
              <Textarea
                id="bio"
                placeholder="Tell us about your academic interests..."
                className="min-h-[100px] resize-none"
                value={bio}
                onChange={(e) => setBio(e.target.value)}
              />
              <p className="text-xs text-muted-foreground text-right">
                {bio.length}/500 characters
              </p>
            </div>

            {/* Skills Manager */}
            <div className="space-y-3">
              <Label>
                {isMentor ? "Skills you teach" : "Interests & Goals"} ({selectedSkills.length}/8)
              </Label>
              
              {/* Selected Skills Area */}
              <div className="flex flex-wrap gap-2 min-h-[50px] p-3 border rounded-xl bg-muted/20">
                {selectedSkills.length === 0 ? (
                  <span className="text-sm text-muted-foreground self-center">No skills selected. Add some below.</span>
                ) : (
                  selectedSkills.map(skill => (
                    <TagCard 
                      key={skill} 
                      name={skill} 
                      selected 
                      remove 
                      compact 
                      onClick={() => toggleSkill(skill)}
                      onRemove={() => toggleSkill(skill)} 
                    />
                  ))
                )}
              </div>

              {/* Skill Search & Add */}
              <div className="space-y-2 pt-2">
                <div className="relative">
                  <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  <Input 
                    placeholder="Search for skills..." 
                    className="pl-9"
                    value={skillSearch}
                    onChange={(e) => setSkillSearch(e.target.value)}
                  />
                </div>
                
                <div className="flex flex-wrap gap-2 max-h-[180px] overflow-y-auto p-1 border rounded-md">
                  {filteredSkills.map(skill => {
                    const isSelected = selectedSkills.includes(skill);
                    return (
                      <TagCard 
                        key={skill} 
                        name={skill} 
                        selected={isSelected} 
                        compact 
                        onClick={() => toggleSkill(skill)} 
                      />
                    );
                  })}
                  {filteredSkills.length === 0 && (
                    <div className="w-full text-center py-4 text-xs text-muted-foreground">
                      No matching skills found.
                    </div>
                  )}
                </div>
              </div>
            </div>

          </CardContent>
          <CardFooter className="flex justify-end border-t pt-6 bg-muted/10">
            <Button onClick={handleSave} disabled={loading} className="w-full sm:w-auto gap-2">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Save Changes
            </Button>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}