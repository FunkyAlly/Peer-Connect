'use client';

import React from 'react';
import AuthWrapper from '@/components/auth_wrapper';
import { DashboardNav } from '@/components/dashboard_nav';
import { useUserStore } from '@/lib/store/userStore';
import { ModeToggle } from '@/components/mode-toggle';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Menu, GraduationCap, Zap } from 'lucide-react';
import { NotificationManager } from '@/components/notification-manage';
import Link from 'next/link';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { userProfile } = useUserStore();
  const isMentor = userProfile?.isMentor;

  return (
    <AuthWrapper>
      <NotificationManager/>
      <div className="min-h-screen flex flex-col md:flex-row bg-muted/20">
        
        {/* Mobile Header */}
        <div className="md:hidden flex items-center justify-between p-4 border-b bg-background sticky top-0 z-50">
          <div className="flex items-center gap-2 font-bold text-lg ">
            <GraduationCap className="text-primary h-6 w-6" />
            Peer Connect
          </div>
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon">
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-64 p-0 pt-10">
              <div className="px-6">
                <DashboardNav />
              </div>
            </SheetContent>
          </Sheet>
        </div>

        {/* Desktop Sidebar */}
        <aside className="hidden md:flex w-64 flex-col border-r bg-background h-screen sticky top-0">
          <Link href="/dashboard" className='hover:cursor-pointer'>
          <div className="h-16 flex items-center gap-2 border-b px-6 font-bold text-xl tracking-tight bg-background/50 backdrop-blur-xl">
            <GraduationCap className="text-primary h-6 w-6" />
            Peer Connect
          </div>
          </Link>
          <div className="flex-1 px-4 py-6">
            <DashboardNav />
          </div>
        </aside>

        {/* Main Content Area */}
        <main className="flex-1 flex flex-col min-h-0 overflow-y-auto">
          {/* Top Bar (Wallet & Profile) */}
          <header className="h-16 border-b bg-background/80 backdrop-blur-md sticky top-0 z-40 flex items-center justify-between px-4 md:px-8">
            <div className="flex items-center gap-3">
              <div className="text-sm text-muted-foreground hidden sm:block">
                Welcome, <span className="font-medium text-foreground">{userProfile?.displayName?.split(' ')[0]}</span>
              </div>
              {/* Role Badge */}
              {userProfile && (
                <Badge variant="default" className="text-xs">
                  {isMentor ? "Mentor" : "Student"}
                </Badge>
              )}
            </div>

            <div className="flex items-center gap-3 md:gap-4">
              {/* TimeCoin Wallet Display */}
              <div className="flex items-center gap-2 bg-primary/10 text-primary px-3 py-1.5 rounded-full border border-primary/20 shadow-sm transition-all hover:bg-primary/15 cursor-default">
                <div className="bg-primary text-primary-foreground rounded-full p-1">
                  <Zap className="h-3 w-3 fill-current" />
                </div>
                <span className="font-bold font-mono">{userProfile?.timeCoinBalance || 0}</span>
                <span className="text-xs font-medium opacity-80 hidden sm:inline">Coins</span>
              </div>

              <ModeToggle />
              
              <Avatar className="h-9 w-9 border cursor-pointer hover:ring-2 hover:ring-primary/20 transition-all">
                <AvatarImage src={userProfile?.photoURL || undefined} alt="User" />
                <AvatarFallback className="bg-primary/10 text-primary">
                  {userProfile?.displayName?.substring(0,2).toUpperCase() || 'U'}
                </AvatarFallback>
              </Avatar>
            </div>
          </header>

          {/* Page Content */}
          <div className="flex-1 p-4 md:p-8 max-w-7xl mx-auto w-full">
            {children}
          </div>
        </main>
      </div>
    </AuthWrapper>
  );
}