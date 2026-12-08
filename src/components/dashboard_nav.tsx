'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { 
  LayoutDashboard, 
  Users, 
  MessageSquare, 
  Wallet, 
  Settings, 
  LogOut,
  Briefcase,
  Trophy 
} from 'lucide-react';
import { useUserStore } from '@/lib/store/userStore';

export function DashboardNav({ className }: { className?: string }) {
  const pathname = usePathname();
  const { logout, userProfile } = useUserStore();
  const isMentor = userProfile?.isMentor;

  // Dynamic Navigation Items based on Role
  const navItems = [
    { 
      name: 'Overview', 
      href: '/dashboard', 
      icon: LayoutDashboard 
    },
    // Role-Specific Link
    isMentor 
      ? { name: 'Job Board', href: '/dashboard/requests', icon: Briefcase }
      : { name: 'Find Mentors', href: '/dashboard/mentors', icon: Users },
    
    { name: 'My Sessions', href: '/dashboard/sessions', icon: MessageSquare },
    { name: 'Leaderboard', href: '/dashboard/leaderboard', icon: Trophy }, // 🏆 Added Leaderboard
    { name: 'Settings', href: '/dashboard/settings', icon: Settings },
  ];

  return (
    <nav className={cn("flex flex-col h-full", className)}>
      <div className="space-y-1 py-4">
        {navItems.map((item) => (
          <Link key={item.href} href={item.href}>
            <Button
              variant={pathname === item.href ? "secondary" : "ghost"}
              className={cn(
                "w-full justify-start gap-2 mb-1 font-normal",
                pathname === item.href && "font-semibold text-primary bg-primary/10"
              )}
            >
              <item.icon className="h-4 w-4" />
              {item.name}
            </Button>
          </Link>
        ))}
      </div>
      
      <div className="mt-auto py-4 border-t">
        <Button 
          variant="ghost" 
          className="w-full justify-start gap-2 text-destructive hover:text-destructive hover:bg-destructive/10"
          onClick={() => logout()}
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </Button>
      </div>
    </nav>
  );
}