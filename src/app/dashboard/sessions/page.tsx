'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useUserStore } from '@/lib/store/userStore';
import { db } from '@/lib/firebase';
import { collection, query, where, onSnapshot, orderBy, or, limit } from 'firebase/firestore';
import { Session } from '@/lib/types';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Loader2, MessageSquare, Clock, CheckCircle2, XCircle } from 'lucide-react';
import { toast } from 'sonner';

export default function MySessionsPage() {
  const { authUser } = useUserStore();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [limitCount, setLimitCount] = useState(20);

  useEffect(() => {
    if (!authUser) return;

    setLoading(true);

    const q = query(
      collection(db, 'sessions'),
      or(
        where('studentId', '==', authUser.uid),
        where('mentorId', '==', authUser.uid)
      ),
      orderBy('createdAt', 'desc'),
      limit(limitCount)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Session[];
      setSessions(data);
      setLoading(false);
    }, (error) => {
      console.error("Sessions listener error:", error);
      toast.error("Could not load sessions. Check console for index link.");
      setLoading(false);
    });

    return () => unsubscribe();
  }, [authUser, limitCount]);

  // Client-Side Filtering
  const filteredSessions = sessions.filter(session => {
    if (filter === 'all') return true;
    if (filter === 'active') return ['pending', 'accepted', 'scheduled'].includes(session.status);
    if (filter === 'completed') return session.status === 'completed';
    if (filter === 'cancelled') return session.status === 'cancelled';
    return true;
  });

  const handleLoadMore = () => {
    setLimitCount(prev => prev + 20);
  };

  if (loading && sessions.length === 0) {
    return <div className="h-64 grid place-items-center"><Loader2 className="animate-spin text-primary" /></div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold tracking-tight">My Sessions</h1>
        <p className="text-muted-foreground">Manage your active chats and history.</p>
      </div>

      <Tabs defaultValue="all" className="w-full" onValueChange={setFilter}>
        <TabsList className="grid w-full grid-cols-4 sm:w-[400px]">
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="active">Active</TabsTrigger>
          <TabsTrigger value="completed">Done</TabsTrigger>
          <TabsTrigger value="cancelled">Void</TabsTrigger>
        </TabsList>

        <div className="mt-6 grid gap-4">
          {filteredSessions.length === 0 ? (
            <div className="text-center py-16 border rounded-xl bg-muted/5 border-dashed">
              <p className="text-muted-foreground">No {filter !== 'all' ? filter : ''} sessions found.</p>
            </div>
          ) : (
            filteredSessions.map((session) => {
              const isCancelled = session.status === 'cancelled';
              const isStudent = authUser?.uid === session.studentId;
              
              // Define the card content separately to reuse it
              const CardContent = (
                <Card className={`transition-all duration-200 ${!isCancelled ? "hover:border-primary/50 hover:shadow-sm cursor-pointer" : "cursor-default bg-muted/20 border-border/50"}`}>
                  <CardHeader className="flex flex-row items-center justify-between py-5">
                    <div className="flex items-center gap-5">
                      <StatusBadge status={session.status} />
                      
                      <div className="space-y-1.5">
                        <CardTitle className="text-base font-semibold flex items-center gap-2 group-hover:text-primary transition-colors">
                          {session.topic}
                          {isCancelled && <span className="text-xs font-normal text-red-500 bg-red-50 px-2 py-0.5 rounded-full">Refunded</span>}
                        </CardTitle>
                        <p className="text-sm text-muted-foreground line-clamp-1">
                          {session.description}
                        </p>
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-3 text-sm text-right pl-4 border-l border-border/50 min-w-[140px] justify-end">
                      <div className="hidden md:block">
                        <p className="font-medium">
                          {isStudent
                            ? (session.mentorName || "Waiting...") 
                            : session.studentName}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {isStudent ? (session.mentorName ? "Mentor" : "Finding...") : "Student"}
                        </p>
                      </div>
                      <Avatar className="h-9 w-9 border-2 border-background shadow-sm">
                        <AvatarImage src={isStudent ? session.mentorAvatar : session.studentAvatar} />
                        <AvatarFallback>?</AvatarFallback>
                      </Avatar>
                    </div>
                  </CardHeader>
                </Card>
              );

              // Explicit conditional rendering to satisfy TypeScript
              if (isCancelled) {
                return (
                  <div key={session.id} className="block opacity-75 grayscale-[0.5]">
                    {CardContent}
                  </div>
                );
              }

              return (
                <Link key={session.id} href={`/dashboard/chat/${session.id}`} className="block group">
                  {CardContent}
                </Link>
              );
            })
          )}
        </div>
      </Tabs>

      {sessions.length >= limitCount && (
        <div className="flex justify-center pt-6">
          <Button variant="outline" onClick={handleLoadMore} disabled={loading} className="min-w-[150px]">
            {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : "Load Older Sessions"}
          </Button>
        </div>
      )}
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const styles = {
    pending: "bg-amber-100 text-amber-700 hover:bg-amber-100 border-amber-200",
    accepted: "bg-blue-100 text-blue-700 hover:bg-blue-100 border-blue-200",
    completed: "bg-green-100 text-green-700 hover:bg-green-100 border-green-200",
    cancelled: "bg-red-100 text-red-700 hover:bg-red-100 border-red-200",
  };

  const icons = {
    pending: Clock,
    accepted: MessageSquare,
    completed: CheckCircle2,
    cancelled: XCircle,
  };

  const Icon = icons[status as keyof typeof icons] || Clock;

  return (
    <Badge variant="secondary" className={`gap-1.5 py-1 px-2.5 border ${styles[status as keyof typeof styles] || ""}`}>
      <Icon className="h-3.5 w-3.5" />
      <span className="capitalize">{status}</span>
    </Badge>
  );
}