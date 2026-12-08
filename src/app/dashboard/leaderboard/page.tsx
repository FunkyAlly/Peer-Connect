'use client';

import { useEffect, useState } from 'react';
import { db } from '@/lib/firebase';
import { collection, query, where, orderBy, limit, getDocs } from 'firebase/firestore';
import { UserProfile } from '@/lib/types';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Trophy, Star, Medal, Zap, Loader2, Crown } from 'lucide-react';
import { cn } from '@/lib/utils';

export default function LeaderboardPage() {
  const [mentors, setMentors] = useState<UserProfile[]>([]);
  const [students, setStudents] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchLeaderboards = async () => {
      try {
        // 1. Fetch Top Mentors (by Rating & Earnings)
        // Note: Firestore requires a composite index for: isMentor == true + orderBy rating desc
        const mentorsQuery = query(
          collection(db, 'users'),
          where('isMentor', '==', true),
          orderBy('rating', 'desc'),
          orderBy('totalEarnings', 'desc'),
          limit(10)
        );
        
        // 2. Fetch Top Students (by Rating - implies good behavior/participation)
        const studentsQuery = query(
          collection(db, 'users'),
          where('isMentor', '==', false),
          orderBy('rating', 'desc'),
          limit(10)
        );

        const [mentorsSnap, studentsSnap] = await Promise.all([
          getDocs(mentorsQuery),
          getDocs(studentsQuery)
        ]);

        setMentors(mentorsSnap.docs.map(doc => doc.data() as UserProfile));
        setStudents(studentsSnap.docs.map(doc => doc.data() as UserProfile));
      } catch (error) {
        console.error("Error fetching leaderboards:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchLeaderboards();
  }, []);

  if (loading) {
    return (
      <div className="h-[50vh] w-full flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Leaderboard</h1>
        <p className="text-muted-foreground mt-1">
          Celebrating the top contributors in our community.
        </p>
      </div>

      <Tabs defaultValue="mentors" className="w-full">
        <TabsList className="grid w-full grid-cols-2 max-w-[400px]">
          <TabsTrigger value="mentors">Top Mentors</TabsTrigger>
          <TabsTrigger value="students">Top Learners</TabsTrigger>
        </TabsList>

        {/* 🏆 MENTORS TAB */}
        <TabsContent value="mentors" className="mt-6 space-y-6">
          <div className="grid gap-4 md:grid-cols-3">
            {/* Podium for Top 3 */}
            {mentors.slice(0, 3).map((mentor, index) => (
              <PodiumCard key={mentor.uid} user={mentor} rank={index + 1} type="mentor" />
            ))}
          </div>

          <Card>
            <CardHeader>
              <CardTitle>All Top Mentors</CardTitle>
              <CardDescription>Ranked by rating and total contribution.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {mentors.map((mentor, index) => (
                  <LeaderboardRow key={mentor.uid} user={mentor} rank={index + 1} type="mentor" />
                ))}
                {mentors.length === 0 && <EmptyState type="Mentors" />}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* 🎓 STUDENTS TAB */}
        <TabsContent value="students" className="mt-6 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Top Learners</CardTitle>
              <CardDescription>Students with the highest peer ratings.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {students.map((student, index) => (
                  <LeaderboardRow key={student.uid} user={student} rank={index + 1} type="student" />
                ))}
                {students.length === 0 && <EmptyState type="Students" />}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

// --- Sub-Components ---

function PodiumCard({ user, rank, type }: { user: UserProfile; rank: number; type: 'mentor' | 'student' }) {
  const colors = [
    "bg-yellow-100 border-yellow-200 text-yellow-700", // Gold
    "bg-gray-100 border-gray-200 text-gray-700",       // Silver
    "bg-orange-100 border-orange-200 text-orange-700"  // Bronze
  ];

  return (
    <Card className={cn("relative overflow-hidden border-2", colors[rank - 1] || "bg-background")}>
      <div className="absolute top-2 right-2 opacity-20">
        <Crown className="h-16 w-16 -rotate-12" />
      </div>
      <CardContent className="pt-6 flex flex-col items-center text-center">
        <div className="relative">
          <Avatar className="h-20 w-20 border-4 border-background shadow-xl">
            <AvatarImage src={user.photoURL} />
            <AvatarFallback>{user.displayName[0]}</AvatarFallback>
          </Avatar>
          <div className={cn("absolute -bottom-3 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full text-xs font-bold border bg-background shadow-sm flex items-center gap-1", colors[rank - 1])}>
            <Trophy className="h-3 w-3" />
            #{rank}
          </div>
        </div>
        
        <div className="mt-4 space-y-1">
          <h3 className="font-bold text-lg line-clamp-1">{user.displayName}</h3>
          <p className="text-sm opacity-80 font-medium">{user.skillTags?.[0] || "Generalist"}</p>
        </div>

        <div className="mt-4 flex items-center justify-center gap-4 w-full">
          <div className="flex flex-col items-center">
            <span className="text-xs uppercase tracking-wider opacity-70">Rating</span>
            <div className="flex items-center gap-1 font-bold text-lg">
              <Star className="h-4 w-4 fill-current text-yellow-500" />
              {user.rating.toFixed(1)}
            </div>
          </div>
          {type === 'mentor' && (
            <div className="flex flex-col items-center">
              <span className="text-xs uppercase tracking-wider opacity-70">Earned</span>
              <div className="flex items-center gap-1 font-bold text-lg text-primary">
                <Zap className="h-4 w-4 fill-current" />
                {user.totalEarnings || 0}
              </div>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function LeaderboardRow({ user, rank, type }: { user: UserProfile; rank: number; type: 'mentor' | 'student' }) {
  return (
    <div className="flex items-center gap-4 p-3 rounded-xl hover:bg-muted/50 transition-colors border border-transparent hover:border-border">
      {/* Rank Badge */}
      <div className={cn(
        "flex items-center justify-center w-8 h-8 rounded-full font-bold text-sm",
        rank <= 3 ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"
      )}>
        {rank}
      </div>

      <Avatar className="h-10 w-10 border">
        <AvatarImage src={user.photoURL} />
        <AvatarFallback>{user.displayName[0]}</AvatarFallback>
      </Avatar>

      <div className="flex-1 min-w-0">
        <p className="font-semibold truncate">{user.displayName}</p>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          {user.skillTags?.slice(0, 3).map(tag => (
            <span key={tag} className="bg-muted px-1.5 py-0.5 rounded">{tag}</span>
          ))}
        </div>
      </div>

      <div className="text-right">
        <div className="flex items-center justify-end gap-1 font-medium">
          <Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />
          {user.rating.toFixed(1)}
        </div>
        {type === 'mentor' && (
          <p className="text-xs text-muted-foreground">
            {user.totalEarnings || 0} Coins
          </p>
        )}
      </div>
    </div>
  );
}

function EmptyState({ type }: { type: string }) {
  return (
    <div className="text-center py-12 text-muted-foreground bg-muted/10 rounded-xl border border-dashed">
      <Medal className="h-10 w-10 mx-auto mb-2 opacity-20" />
      <p>No {type} ranked yet.</p>
    </div>
  );
}