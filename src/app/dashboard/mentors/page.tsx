'use client';

import { useEffect, useState, useRef } from 'react';
import Link from 'next/link';
import { db } from '@/lib/firebase';
import { useUserStore } from '@/lib/store/userStore';
import { collection, query, where, orderBy, limit, getDocs, onSnapshot } from 'firebase/firestore';
import { UserProfile } from '@/lib/types';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2, Search, Star, GraduationCap, Filter, X, ChevronDown, Check, SlidersHorizontal, Clock, MessageSquare } from 'lucide-react';
import TagCard from '@/components/tag-card';
import { BookSessionModal } from '@/components/book-session-modal';
import { techMap } from '@/constants/techMap';
import { cn } from '@/lib/utils';

export default function FindMentorsPage() {
  const { authUser } = useUserStore();
  const [mentors, setMentors] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  
  // 🆕 State: Track active sessions [MentorID -> { sessionId, status }]
  // We store status now so we can differentiate between "Pending" and "Ongoing"
  const [activeSessions, setActiveSessions] = useState<Record<string, { sessionId: string, status: string }>>({});

  // Filters
  const [searchName, setSearchName] = useState('');
  const [selectedSkill, setSelectedSkill] = useState('All');
  const [sortBy, setSortBy] = useState('rating'); // 'rating' | 'reviews'

  // UI States for Custom Dropdown
  const [isSkillDropdownOpen, setIsSkillDropdownOpen] = useState(false);
  const [skillSearchTerm, setSkillSearchTerm] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);

  // 1. Close dropdown logic
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsSkillDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // 2. 📡 Fetch Mentors
  const fetchMentors = async (skillFilter?: string) => {
    setLoading(true);
    try {
      let q;
      const usersRef = collection(db, 'users');
      const filterSkill = skillFilter !== 'All' ? skillFilter : undefined;

      if (filterSkill) {
        q = query(
          usersRef,
          where('isMentor', '==', true),
          where('skillTags', 'array-contains', filterSkill),
          orderBy('rating', 'desc'),
          limit(20)
        );
      } else {
        q = query(
          usersRef,
          where('isMentor', '==', true),
          orderBy('rating', 'desc'),
          limit(20)
        );
      }

      const snapshot = await getDocs(q);
      const data = snapshot.docs.map(doc => doc.data() as UserProfile);
      setMentors(data);
    } catch (error) {
      console.error("Error fetching mentors:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMentors(selectedSkill);
  }, [selectedSkill]);

  // 3. 📡 Listen for My Active Sessions (Pending OR Accepted)
  useEffect(() => {
    if (!authUser) return;

    const q = query(
      collection(db, 'sessions'),
      where('studentId', '==', authUser.uid),
      // ⚡ Critical Fix: Listen for BOTH pending and accepted status
      where('status', 'in', ['pending', 'accepted'])
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const sessionMap: Record<string, { sessionId: string, status: string }> = {};
      snapshot.forEach(doc => {
        const data = doc.data();
        if (data.mentorId) {
           // Map Mentor UID -> Session Data
           sessionMap[data.mentorId] = { 
             sessionId: doc.id, 
             status: data.status 
           };
        }
      });
      setActiveSessions(sessionMap);
    });

    return () => unsubscribe();
  }, [authUser]);

  const handleSkillSelect = (skill: string) => {
    setSelectedSkill(skill);
    setIsSkillDropdownOpen(false);
    setSkillSearchTerm('');
  };

  const processedMentors = mentors
    .filter(m => 
      m.displayName.toLowerCase().includes(searchName.toLowerCase()) ||
      (m.bio && m.bio.toLowerCase().includes(searchName.toLowerCase()))
    )
    .sort((a, b) => {
      if (sortBy === 'reviews') return b.reviewCount - a.reviewCount;
      return b.rating - a.rating; 
    });

  const filteredSkillOptions = Object.keys(techMap).filter(s => 
    s.toLowerCase().includes(skillSearchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Find a Mentor</h1>
          <p className="text-muted-foreground">Connect with experts for 1-on-1 sessions.</p>
        </div>
      </div>

      {/* Toolbar */}
      <div className="bg-background border rounded-xl shadow-sm p-2 flex flex-col md:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
          <Input 
            placeholder="Search mentors by name..." 
            className="pl-9 border-none shadow-none bg-muted/30 focus-visible:ring-0 h-10 rounded-lg"
            value={searchName}
            onChange={(e) => setSearchName(e.target.value)}
          />
        </div>
        <div className="h-8 w-px bg-border hidden md:block self-center" />
        <div className="relative w-full md:w-64" ref={dropdownRef}>
          <Button 
            variant="ghost" 
            role="combobox"
            aria-expanded={isSkillDropdownOpen}
            onClick={() => setIsSkillDropdownOpen(!isSkillDropdownOpen)}
            className={cn(
              "w-full justify-between bg-muted/30 hover:bg-muted/50 border-none h-10 font-normal",
              selectedSkill !== 'All' && "text-primary bg-primary/5 font-medium"
            )}
          >
            <span className="flex items-center gap-2 truncate">
              <Filter className="h-4 w-4 opacity-50" />
              {selectedSkill === 'All' ? "Filter by Skill" : selectedSkill}
            </span>
            <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
          </Button>
          {isSkillDropdownOpen && (
            <div className="absolute top-full mt-2 left-0 w-full md:w-[300px] z-50 rounded-xl border bg-popover text-popover-foreground shadow-lg animate-in fade-in-0 zoom-in-95">
              <div className="p-2 border-b">
                <Input
                  placeholder="Type to search skills..."
                  className="h-8 text-xs border-none focus-visible:ring-0 bg-muted/30"
                  value={skillSearchTerm}
                  onChange={(e) => setSkillSearchTerm(e.target.value)}
                  autoFocus
                />
              </div>
              <div className="max-h-[240px] overflow-y-auto p-1">
                <div 
                  className="relative flex cursor-pointer select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none hover:bg-accent hover:text-accent-foreground"
                  onClick={() => handleSkillSelect('All')}
                >
                  <Check className={cn("mr-2 h-4 w-4", selectedSkill === 'All' ? "opacity-100" : "opacity-0")} />
                  All Skills
                </div>
                {filteredSkillOptions.map((skill) => (
                  <div 
                    key={skill}
                    className="relative flex cursor-pointer select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none hover:bg-accent hover:text-accent-foreground"
                    onClick={() => handleSkillSelect(skill)}
                  >
                    <Check className={cn("mr-2 h-4 w-4", selectedSkill === skill ? "opacity-100" : "opacity-0")} />
                    {skill}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
        <div className="h-8 w-px bg-border hidden md:block self-center" />
        <div className="w-full md:w-48">
           <Select value={sortBy} onValueChange={setSortBy}>
            <SelectTrigger className="border-none bg-muted/30 hover:bg-muted/50 h-10 shadow-none focus:ring-0">
               <div className="flex items-center gap-2 text-muted-foreground">
                 <SlidersHorizontal className="h-4 w-4" />
                 <span className="text-foreground font-normal">
                   {sortBy === 'rating' ? "Highest Rated" : "Most Experienced"}
                 </span>
               </div>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="rating">Highest Rated</SelectItem>
              <SelectItem value="reviews">Most Sessions</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {(selectedSkill !== 'All' || searchName) && (
          <Button 
            variant="ghost" size="icon" onClick={() => {setSelectedSkill('All'); setSearchName('');}}
            className="h-10 w-10 text-muted-foreground hover:text-destructive shrink-0"
          >
            <X className="h-4 w-4" />
          </Button>
        )}
      </div>

      {/* Grid */}
      {loading ? (
        <div className="h-64 grid place-items-center"><Loader2 className="animate-spin text-primary" /></div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {processedMentors.length === 0 ? (
            <div className="col-span-full text-center py-16 bg-muted/10 rounded-xl border border-dashed">
              <p className="text-muted-foreground mb-4">No mentors found matching your criteria.</p>
              <Button variant="outline" onClick={() => {setSelectedSkill('All'); setSearchName(''); fetchMentors('All');}}>
                Reset All Filters
              </Button>
            </div>
          ) : (
            processedMentors.map((mentor) => {
              const activeSession = activeSessions[mentor.uid];
              
              return (
                <Card key={mentor.uid} className="flex flex-col hover:shadow-md transition-shadow overflow-hidden group">
                  <CardHeader className="pb-3 pt-6">
                    <div className="flex items-start gap-4">
                      <Avatar className="h-16 w-16 border-2 border-background shadow-sm group-hover:border-primary/20 transition-colors">
                        <AvatarImage src={mentor.photoURL} />
                        <AvatarFallback className="text-lg">{mentor.displayName[0]}</AvatarFallback>
                      </Avatar>
                      <div className="space-y-1 flex-1 min-w-0">
                        <div className="flex justify-between items-start">
                          <h3 className="font-bold text-lg truncate pr-2 text-foreground/90">{mentor.displayName}</h3>
                          <div className="flex items-center gap-1 bg-yellow-50 text-yellow-700 px-2 py-0.5 rounded text-sm font-bold shadow-sm">
                            <Star className="h-3.5 w-3.5 fill-current" />
                            {mentor.rating.toFixed(1)}
                          </div>
                        </div>
                        <div className="flex items-center text-xs text-muted-foreground">
                          <GraduationCap className="h-3 w-3 mr-1" />
                          {mentor.reviewCount} sessions completed
                        </div>
                      </div>
                    </div>
                  </CardHeader>

                  <CardContent className="flex-1 space-y-4">
                    <div className="min-h-12">
                       <p className="text-sm text-muted-foreground line-clamp-3">
                        {mentor.bio || "No bio available."}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {mentor.skillTags?.slice(0, 4).map(skill => (
                        <TagCard key={skill} name={skill} compact />
                      ))}
                      {(mentor.skillTags?.length || 0) > 4 && (
                        <span className="text-xs text-muted-foreground self-center bg-muted/50 px-2 py-1 rounded-md">
                          +{mentor.skillTags.length - 4} more
                        </span>
                      )}
                    </div>
                  </CardContent>

                  <CardFooter className="pt-4 border-t bg-muted/5">
                     {/* ⚡ LOGIC: Swap Button based on state */}
                     {activeSession ? (
                        <Link href={`/dashboard/chat/${activeSession.sessionId}`} className="w-full">
                          <Button 
                            variant="secondary" 
                            className={cn(
                              "w-full gap-2 border transition-all",
                              activeSession.status === 'accepted' 
                                ? "bg-green-100 text-green-800 hover:bg-green-200 border-green-200" 
                                : "bg-yellow-100 text-yellow-800 hover:bg-yellow-200 border-yellow-200"
                            )}
                          >
                             {activeSession.status === 'accepted' ? (
                               <>
                                 <MessageSquare className="h-4 w-4" /> Session Ongoing
                               </>
                             ) : (
                               <>
                                 <Clock className="h-4 w-4 animate-pulse" /> Request Pending
                               </>
                             )}
                          </Button>
                        </Link>
                     ) : (
                        <BookSessionModal mentor={mentor} />
                     )}
                  </CardFooter>
                </Card>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}