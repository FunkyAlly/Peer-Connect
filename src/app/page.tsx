'use client';

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ModeToggle } from "@/components/mode-toggle";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { 
  ArrowRight, 
  Clock, 
  GraduationCap, 
  ShieldCheck, 
  Users, 
  Zap, 
  Code2 ,
  Loader2
} from "lucide-react";
import { useUserStore, selectIsProfileComplete } from "@/lib/store/userStore";

export default function Home() {
  const router = useRouter();
  const { authUser, isLoading } = useUserStore();
  const isProfileComplete = useUserStore(selectIsProfileComplete);

  // Redirection Logic
  useEffect(() => {
    if (!isLoading && authUser) {
      if (isProfileComplete) {
        router.push('/dashboard');
      } else {
        router.push('/onboarding');
      }
    }
  }, [authUser, isLoading, isProfileComplete, router]);

  if (isLoading || authUser) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }
  return (
    <div className="min-h-screen flex flex-col bg-background selection:bg-primary/10">
      {/* 🔹 Navigation Header */}
      <header className="sticky top-0 z-50 w-full border-b bg-background/80 backdrop-blur-md supports-backdrop-filter:bg-background/60">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-primary/10 rounded-lg">
              <GraduationCap className="h-6 w-6 text-primary" />
            </div>
            <span className="font-bold text-xl tracking-tight">Peer Connect</span>
          </div>

          <div className="flex items-center gap-4">
            <ModeToggle />
            <div className="hidden sm:flex gap-3">
              <Link href="/login">
                <Button variant="ghost" className="text-muted-foreground hover:text-primary">
                  Sign In
                </Button>
              </Link>
              <Link href="/register">
                <Button className="font-medium shadow-lg shadow-primary/20">
                  Get Started
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* 🔹 Hero Section */}
        <section className="relative pt-20 pb-32 overflow-hidden">
          {/* Background Gradients */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full h-full -z-10 opacity-40 dark:opacity-20 pointer-events-none">
            <div className="absolute top-20 left-10 w-72 h-72 bg-purple-500 rounded-full mix-blend-multiply filter blur-[128px]" />
            <div className="absolute top-20 right-10 w-72 h-72 bg-blue-500 rounded-full mix-blend-multiply filter blur-[128px]" />
          </div>

          <div className="container mx-auto px-4 text-center max-w-5xl">
            <h1 className="text-5xl md:text-7xl font-extrabold tracking-tight mb-8 leading-[1.1]">
              Turn Your Knowledge Into <br className="hidden md:block" />
              <span className="text-transparent bg-clip-text bg-linear-to-r from-blue-600 via-purple-600 to-primary">
                Real Currency.
              </span>
            </h1>
            
            <p className="text-xl text-muted-foreground max-w-2xl mx-auto mb-10 leading-relaxed">
              The first P2P tutoring marketplace where you pay with <strong>TimeCoins</strong>. 
              Debug code for +5 coins, teach a concept for +10, or spend your earnings to master new skills.
            </p>

            <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
              <Link href="/register">
                <Button size="lg" className="h-12 px-8 text-lg rounded-full gap-2 shadow-xl shadow-primary/20 hover:shadow-primary/40 transition-all">
                  Start Earning Coins <ArrowRight className="h-5 w-5" />
                </Button>
              </Link>
            </div>

            {/* Dashboard Preview / Hero Image */}
            <div className="mt-20 relative mx-auto max-w-5xl rounded-xl border bg-background/50 backdrop-blur-sm shadow-2xl overflow-hidden">
              <div className="absolute inset-0 bg-linear-to-t from-background via-transparent to-transparent z-10" />
              {/* Replace with actual screenshot of your dashboard later */}
              <div className="aspect-video bg-muted/50 grid place-items-center relative group cursor-default">
                 <img 
                   src="https://images.unsplash.com/photo-1531403009284-440f080d1e12?q=80&w=2070&auto=format&fit=crop" 
                   alt="Students collaborating" 
                   className="object-cover w-full h-full opacity-90 group-hover:scale-105 transition-transform duration-700"
                 />
                 <div className="absolute bottom-8 left-8 right-8 z-20 flex gap-4 overflow-x-auto pb-4 mask-fade">
                    {/* Mock Cards appearing on the image */}
                    <div className="bg-background/95 backdrop-blur rounded-lg p-4 shadow-lg border w-64 shrink-0 animate-in slide-in-from-bottom-8 duration-700 delay-100">
                      <div className="flex items-center gap-3 mb-2">
                        <div className="h-10 w-10 rounded-full bg-green-100 flex items-center justify-center text-green-600 font-bold">+10</div>
                        <div>
                          <p className="font-bold text-sm">Session Complete</p>
                          <p className="text-xs text-muted-foreground">Mentored React Hooks</p>
                        </div>
                      </div>
                    </div>
                    <div className="bg-background/95 backdrop-blur rounded-lg p-4 shadow-lg border w-64 shrink-0 animate-in slide-in-from-bottom-8 duration-700 delay-300">
                      <div className="flex items-center gap-3 mb-2">
                        <div className="h-10 w-10 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 font-bold">New</div>
                        <div>
                          <p className="font-bold text-sm">Match Found</p>
                          <p className="text-xs text-muted-foreground">Expert in Python DSA</p>
                        </div>
                      </div>
                    </div>
                 </div>
              </div>
            </div>
          </div>
        </section>

        {/*  How It Works Section */}
        <section className="py-24 bg-muted/30 relative">
          <div className="container mx-auto px-4">
            <div className="text-center mb-16 space-y-4">
              <h2 className="text-3xl md:text-4xl font-bold">The TimeCoin Economy</h2>
              <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
                No real money needed. Just trade your time and skills.
              </p>
            </div>

            <div className="grid md:grid-cols-3 gap-8 max-w-6xl mx-auto">
              {/* Step 1 */}
              <Card className="relative overflow-hidden border-none shadow-lg bg-background/60 backdrop-blur hover:bg-background/80 transition-colors">
                <div className="absolute top-0 right-0 p-4 opacity-10">
                  <Clock className="w-24 h-24" />
                </div>
                <CardHeader>
                  <div className="w-12 h-12 rounded-2xl bg-orange-100 dark:bg-orange-900/20 flex items-center justify-center mb-4">
                    <Zap className="w-6 h-6 text-orange-600 dark:text-orange-400" />
                  </div>
                  <CardTitle className="text-xl">1. Earn Coins</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-muted-foreground mb-4">
                    Help a peer debug code (+5 coins) or conduct a full 1-hour tutoring session (+10 coins).
                  </p>
                </CardContent>
                <CardFooter>
                   <Badge variant="secondary" className="text-orange-600 bg-orange-100 dark:bg-orange-900/30">
                    +10 TimeCoins / hr
                  </Badge>
                </CardFooter>
              </Card>

              {/* Step 2 */}
              <Card className="relative overflow-hidden border-none shadow-lg bg-background/60 backdrop-blur hover:bg-background/80 transition-colors">
                <div className="absolute top-0 right-0 p-4 opacity-10">
                  <Users className="w-24 h-24" />
                </div>
                <CardHeader>
                  <div className="w-12 h-12 rounded-2xl bg-blue-100 dark:bg-blue-900/20 flex items-center justify-center mb-4">
                    <Users className="w-6 h-6 text-blue-600 dark:text-blue-400" />
                  </div>
                  <CardTitle className="text-xl">2. Get Matched</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-muted-foreground mb-4">
                    Post a request like "Need help with React State". Our engine finds the best-rated mentor instantly.
                  </p>
                </CardContent>
                <CardFooter>
                   <Badge variant="secondary" className="text-blue-600 bg-blue-100 dark:bg-blue-900/30">
                    Smart Matching
                  </Badge>
                </CardFooter>
              </Card>

              {/* Step 3 */}
              <Card className="relative overflow-hidden border-none shadow-lg bg-background/60 backdrop-blur hover:bg-background/80 transition-colors">
                <div className="absolute top-0 right-0 p-4 opacity-10">
                  <GraduationCap className="w-24 h-24" />
                </div>
                <CardHeader>
                  <div className="w-12 h-12 rounded-2xl bg-purple-100 dark:bg-purple-900/20 flex items-center justify-center mb-4">
                    <GraduationCap className="w-6 h-6 text-purple-600 dark:text-purple-400" />
                  </div>
                  <CardTitle className="text-xl">3. Spend to Learn</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-muted-foreground mb-4">
                    Use your earned coins to book sessions with experts in subjects you find difficult.
                  </p>
                </CardContent>
                <CardFooter>
                   <Badge variant="secondary" className="md:absolute bottom-6 left-5 text-purple-600 bg-purple-100 dark:bg-purple-900/30">
                    -10 TimeCoins / hr
                  </Badge>
                </CardFooter>
              </Card>
            </div>
          </div>
        </section>

        {/* 🔹 Features Grid */}
        <section className="py-24">
          <div className="container mx-auto px-4">
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
              <div className="col-span-full md:col-span-1 lg:col-span-1 space-y-6">
                <h2 className="text-3xl font-bold">Why Students Trust Us</h2>
                <p className="text-muted-foreground text-lg">
                  Built for the campus ecosystem. Verified, safe, and tailored to your curriculum.
                </p>
                <Link href="/register">
                  <Button className="gap-2">
                    Join the Community <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              </div>
              
              <FeatureCard 
                icon={<ShieldCheck className="h-6 w-6 text-green-500" />}
                title="Verified Profiles"
                description="Strict @thapar.edu email verification ensures you only connect with real students."
              />
              <FeatureCard 
                icon={<Code2 className="h-6 w-6 text-indigo-500" />}
                title="Skill Portfolio"
                description="Showcase your expertise with skill tags (e.g., 'Python - Expert') and earn badges."
              />
              <FeatureCard 
                icon={<Clock className="h-6 w-6 text-pink-500" />}
                title="Instant Help"
                description="Post a 'Quick Help' request (-2 Coins) for urgent debugging assistance."
              />
              <FeatureCard 
                icon={<Users className="h-6 w-6 text-cyan-500" />}
                title="Peer Networking"
                description="Meet seniors and batchmates who share your academic interests."
              />
            </div>
          </div>
        </section>
      </main>

      {/* 🔹 Footer */}
      <footer className="py-12 border-t bg-muted/20">
        <div className="container mx-auto px-4">
          <div className="flex flex-col md:flex-row justify-between items-center gap-6 text-muted-foreground text-sm">
            <div className="flex items-center gap-2">
              <GraduationCap className="h-5 w-5" />
              <span className="font-semibold">Peer Connect</span>
            </div>
            <p>&copy; {new Date().getFullYear()} Built with ❤️ by students.</p>
            <div className="flex gap-6">
              <Link href="#" className="hover:text-primary transition-colors">Privacy</Link>
              <Link href="#" className="hover:text-primary transition-colors">Terms</Link>
              <Link href="#" className="hover:text-primary transition-colors">Contact</Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}

// 🔹 Reusable Feature Card Component
function FeatureCard({ icon, title, description }: { icon: React.ReactNode, title: string, description: string }) {
  return (
    <Card className="border shadow-sm hover:shadow-md transition-all hover:border-primary/50">
      <CardHeader>
        <div className="mb-2 p-2 bg-muted rounded-lg w-fit">{icon}</div>
        <CardTitle className="text-lg">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-muted-foreground leading-relaxed">{description}</p>
      </CardContent>
    </Card>
  );
}