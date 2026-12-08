'use client';

import AdminAuthWrapper from '@/components/admin-auth-wrapper';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { LayoutDashboard, Users, Receipt, Shield, LogOut } from 'lucide-react';
import { useUserStore } from '@/lib/store/userStore';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { logout } = useUserStore();

  const navItems = [
    { name: 'Overview', href: '/admin', icon: LayoutDashboard },
    { name: 'User Management', href: '/admin/users', icon: Users },
    { name: 'Ledger', href: '/admin/transactions', icon: Receipt },
  ];

  return (
    <AdminAuthWrapper>
      <div className="min-h-screen flex flex-col md:flex-row bg-zinc-50 dark:bg-zinc-950">
        
        {/* 🛡️ Admin Sidebar */}
        <aside className="w-64 bg-zinc-900 text-zinc-100 shrink-0 flex flex-col h-screen sticky top-0 border-r border-zinc-800">
          <div className="h-16 flex items-center gap-2 px-6 border-b border-zinc-800 font-bold text-xl tracking-tight">
            <Shield className="text-red-500 h-6 w-6" />
            <span>Admin Console</span>
          </div>
          
          <div className="flex-1 px-4 py-6 space-y-1">
            {navItems.map((item) => (
              <Link key={item.href} href={item.href}>
                <Button
                  variant="ghost"
                  className={cn(
                    "w-full justify-start gap-3 mb-1 font-medium hover:bg-zinc-800 hover:text-white",
                    pathname === item.href ? "bg-zinc-800 text-white" : "text-zinc-400"
                  )}
                >
                  <item.icon className="h-4 w-4" />
                  {item.name}
                </Button>
              </Link>
            ))}
          </div>
          
          <div className="p-4 border-t border-zinc-800">
            <Button 
              variant="ghost" 
              className="w-full justify-start gap-2 text-zinc-400 hover:text-red-400 hover:bg-zinc-800"
              onClick={() => logout()}
            >
              <LogOut className="h-4 w-4" />
              Log Out
            </Button>
          </div>
        </aside>

        {/* Content Area */}
        <main className="flex-1 flex flex-col min-h-0 overflow-y-auto p-8">
           {children}
        </main>
      </div>
    </AdminAuthWrapper>
  );
}