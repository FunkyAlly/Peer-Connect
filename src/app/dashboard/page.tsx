'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useUserStore } from '@/lib/store/userStore';
import { db } from '@/lib/firebase';
import { collection, query, or, where, orderBy, limit, onSnapshot } from 'firebase/firestore';
import { Session } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import TagCard from '@/components/tag-card';
import { RequestHelpModal } from '@/components/request-help-model';
import { 
  Search, 
  Clock, 
  Star, 
  Calendar,
  Loader2,
  ArrowRight,
  Briefcase,
  MessageSquare,
  CheckCircle2,
  User,
  ExternalLink,
  TrendingUp
} from 'lucide-react';

export default function DashboardPage() {
  const { userProfile, authUser, isLoading: isUserLoading } = useUserStore();
  const [recentSession, setRecentSession] = useState<Session | null>(null);
  const [isSessionLoading, setIsSessionLoading] = useState(true);
  
  const isMentor = userProfile?.isMentor;

  // 📡 Listen for the SINGLE most recent session (Active or otherwise)
  useEffect(() => {
    if (!authUser) return;

    const q = query(
      collection(db, 'sessions'),
      or(
        where('studentId', '==', authUser.uid),
        where('mentorId', '==', authUser.uid)
      ),
      orderBy('createdAt', 'desc'),
      limit(1)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      if (!snapshot.empty) {
        setRecentSession({ id: snapshot.docs[0].id, ...snapshot.docs[0].data() } as Session);
      } else {
        setRecentSession(null);
      }
      setIsSessionLoading(false);
    }, (error) => {
      console.error("Recent session error:", error);
      setIsSessionLoading(false);
    });

    return () => unsubscribe();
  }, [authUser]);

  if (isUserLoading || isSessionLoading) {
    return (
      <div className="h-[50vh] w-full flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  // Helper to determine what text/icon to show for the recent session
  const getSessionStatusInfo = (session: Session) => {
    if (session.status === 'pending') return { label: 'Finding Mentor...', color: 'bg-yellow-100 text-yellow-700', icon: Loader2 };
    if (session.status === 'accepted') return { label: 'Active Session', color: 'bg-green-100 text-green-700', icon: MessageSquare };
    if (session.status === 'completed') return { label: 'Completed', color: 'bg-blue-100 text-blue-700', icon: CheckCircle2 };
    return { label: session.status, color: 'bg-gray-100 text-gray-700', icon: Clock };
  };

  return (
    <div className="space-y-8">
      {/* DevIcons CSS */}
      <link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/devicon.min.css" />

      {/* 🔹 Hero Section */}
      <div className="flex flex-col md:flex-row gap-4 justify-between items-start md:items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Overview</h1>
          <p className="text-muted-foreground mt-1">
            Track your sessions, earnings, and learning progress.
          </p>
        </div>
        
        <div className="flex gap-3 w-full md:w-auto">
          {isMentor ? (
            <Link href="/dashboard/requests" className="flex-1 md:flex-none">
              <Button className="w-full gap-2 shadow-md bg-purple-600 hover:bg-purple-700 text-white">
                <Briefcase className="h-4 w-4" /> View Job Board
              </Button>
            </Link>
          ) : (
            <>
              <Link href="/dashboard/mentors" className="flex-1 md:flex-none">
                <Button className="w-full gap-2 shadow-md">
                  <Search className="h-4 w-4" /> Find a Mentor
                </Button>
              </Link>
              <RequestHelpModal />
            </>
          )}
        </div>
      </div>

      {/* 🔹 Stats Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card className="shadow-sm hover:shadow-md transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Balance</CardTitle>
            <div className="h-4 w-4 text-muted-foreground">💰</div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{userProfile?.timeCoinBalance || 0}</div>
            <p className="text-xs text-muted-foreground mt-1">Available to spend</p>
          </CardContent>
        </Card>

        <Card className="shadow-sm hover:shadow-md transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              {isMentor ? "Sessions Given" : "Sessions Attended"}
            </CardTitle>
            <Calendar className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{userProfile?.reviewCount || 0}</div>
            <p className="text-xs text-muted-foreground mt-1">Lifetime sessions</p>
          </CardContent>
        </Card>

        {isMentor && (
          <Card className="shadow-sm hover:shadow-md transition-shadow bg-primary/5 border-primary/20">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-primary">Mentor Rating</CardTitle>
              <Star className="h-4 w-4 text-primary fill-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-primary">{userProfile?.rating?.toFixed(1) || "New"}</div>
              <p className="text-xs text-primary/80 mt-1">Based on student reviews</p>
            </CardContent>
          </Card>
        )}

        <Card className="shadow-sm hover:shadow-md transition-shadow">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Next Session</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-muted-foreground/50">--</div>
            <p className="text-xs text-muted-foreground mt-1">No upcoming scheduled sessions</p>
          </CardContent>
        </Card>
      </div>

      {/* 🔹 Activity & Suggestions Split */}
      <div className="grid gap-8 md:grid-cols-7">
        
        {/* Main Content: Recent Activity */}
        <div className="md:col-span-4 lg:col-span-5 space-y-6">
          <h2 className="text-lg font-semibold tracking-tight">Recent Activity</h2>
          
          {recentSession ? (
            // ✅ Active/Recent Session Card
            <Link href={`/dashboard/chat/${recentSession.id}`}>
              <Card className="hover:border-primary/50 transition-all cursor-pointer group shadow-sm border-l-4 border-l-primary">
                <CardHeader className="pb-2">
                  <div className="flex justify-between items-start">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <Badge variant="secondary" className={getSessionStatusInfo(recentSession).color}>
                          {getSessionStatusInfo(recentSession).label}
                        </Badge>
                        <span className="text-xs text-muted-foreground">
                          • {new Date(recentSession.createdAt.seconds * 1000).toLocaleDateString()}
                        </span>
                      </div>
                      <CardTitle className="text-lg group-hover:text-primary transition-colors">
                        {recentSession.topic}
                      </CardTitle>
                    </div>
                    {isMentor ? (
                      <Avatar className="h-10 w-10 border">
                        <AvatarImage src={recentSession.studentAvatar} />
                        <AvatarFallback><User className="h-5 w-5" /></AvatarFallback>
                      </Avatar>
                    ) : (
                      <Avatar className="h-10 w-10 border">
                        <AvatarImage src={recentSession.mentorAvatar} />
                        <AvatarFallback><User className="h-5 w-5" /></AvatarFallback>
                      </Avatar>
                    )}
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground line-clamp-2">
                    {recentSession.description}
                  </p>
                </CardContent>
                <CardFooter className="pt-0 pb-4">
                  <Button size="sm" variant="ghost" className="gap-2 px-0 hover:bg-transparent hover:text-primary">
                    Open Chat <ExternalLink className="h-3 w-3" />
                  </Button>
                </CardFooter>
              </Card>
            </Link>
          ) : (
            // 🚫 No Activity Placeholder
            <Card className="shadow-sm border-none bg-background/50">
              <CardContent className="pt-6">
                <div className="flex flex-col items-center justify-center py-10 text-center space-y-4 bg-muted/10 rounded-lg border border-dashed">
                  <div className="p-4 bg-muted rounded-full">
                    <Clock className="h-8 w-8 text-muted-foreground" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="font-semibold text-lg">No sessions yet</h3>
                    <p className="text-muted-foreground max-w-sm">
                      {isMentor 
                        ? "Check the Job Board to find students who need help."
                        : "Get started by requesting help or looking for peers who need mentoring."}
                    </p>
                  </div>
                  <Link href={isMentor ? "/dashboard/requests" : "/dashboard/mentors"}>
                    <Button variant="outline" className="mt-2">
                      {isMentor ? "View Open Requests" : "Browse Mentors"}
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Sidebar (Skills & Tips) */}
        <div className="md:col-span-3 lg:col-span-2 space-y-6">
          <Card className="shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Your Skills</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {userProfile?.skillTags?.map((tag) => (
                  <TagCard key={tag} name={tag} compact />
                ))}
                {(!userProfile?.skillTags || userProfile.skillTags.length === 0) && (
                  <span className="text-sm text-muted-foreground italic">No skills listed</span>
                )}
              </div>
              <Link href="/dashboard/settings" className="block">
                <Button variant="ghost" size="sm" className="w-full text-xs h-8">
                  Edit Skills <ArrowRight className="h-3 w-3 ml-1" />
                </Button>
              </Link>
            </CardContent>
          </Card>

          <Card className="bg-linear-to-br from-blue-50 to-indigo-50 dark:from-blue-950/20 dark:to-indigo-950/20 border-blue-100 dark:border-blue-900">
            <CardHeader className="pb-2">
              <div className="flex items-center gap-2 text-blue-700 dark:text-blue-300">
                <TrendingUp className="h-4 w-4" />
                <CardTitle className="text-sm font-bold">Pro Tip</CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-blue-900/80 dark:text-blue-200/80 leading-relaxed">
                {isMentor 
                  ? "Responding to 'Quick Requests' is the fastest way to earn your first 50 TimeCoins."
                  : "Mentors are 3x more likely to accept requests that have a detailed description."}
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}