'use client';

import { useEffect, useState } from 'react';
import { db } from '@/lib/firebase';
import { collection, getCountFromServer, query, where } from 'firebase/firestore';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Users, MessageSquare, CreditCard, Activity } from 'lucide-react';

export default function AdminDashboard() {
  const [stats, setStats] = useState({
    totalUsers: 0,
    totalMentors: 0,
    activeSessions: 0,
    completedSessions: 0
  });

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const usersColl = collection(db, 'users');
        const sessionsColl = collection(db, 'sessions');

        // Parallel count queries (Fast & Cheap)
        const [allUsers, mentors, activeSess, completedSess] = await Promise.all([
          getCountFromServer(usersColl),
          getCountFromServer(query(usersColl, where('isMentor', '==', true))),
          getCountFromServer(query(sessionsColl, where('status', 'in', ['accepted', 'pending']))),
          getCountFromServer(query(sessionsColl, where('status', '==', 'completed')))
        ]);

        setStats({
          totalUsers: allUsers.data().count,
          totalMentors: mentors.data().count,
          activeSessions: activeSess.data().count,
          completedSessions: completedSess.data().count
        });
      } catch (e) {
        console.error("Stats error:", e);
      }
    };
    fetchStats();
  }, []);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">Overview</h1>
        <p className="text-zinc-500">Platform health and real-time metrics.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Total Users" value={stats.totalUsers} icon={Users} />
        <StatCard title="Mentors" value={stats.totalMentors} icon={Activity} />
        <StatCard title="Active Sessions" value={stats.activeSessions} icon={MessageSquare} />
        <StatCard title="Total Completed" value={stats.completedSessions} icon={CreditCard} />
      </div>
    </div>
  );
}

function StatCard({ title, value, icon: Icon }: any) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        <Icon className="h-4 w-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value}</div>
      </CardContent>
    </Card>
  );
}