"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession, signOut } from "next-auth/react";
import { useRouter } from "next/navigation";
import {
  LogOut,
  ClipboardList,
  Settings,
  SlidersHorizontal,
  User,
  BookOpen,
  Briefcase,
  Home,
  Mail,
  Shield,
  Sparkles,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  NavigationMenu,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  navigationMenuTriggerStyle,
} from "@/components/ui/navigation-menu";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuGroup,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";

interface NavbarProps {
  showFilterButton?: boolean;
  onFilterClick?: () => void;
  activeFilterCount?: number;
}

export default function Navbar({
  showFilterButton = false,
  onFilterClick,
  activeFilterCount = 0,
}: NavbarProps) {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [mounted, setMounted] = React.useState(false);
  const pathname = usePathname();

  React.useEffect(() => {
    setMounted(true);
  }, []);

  const handleSignOut = async () => {
    await signOut({ redirect: false });
    router.push("/");
    router.refresh();
  };

  if (!mounted) return <div className="h-20 bg-transparent" />;
  const userName = session?.user?.name ?? "Account";
  const userEmail = session?.user?.email ?? "";
  const userInitial = userName.trim().charAt(0).toUpperCase() || "U";

  const accountLinks = [
    { href: "/profile", label: "Profile", description: "Account and password", icon: User },
    { href: "/applications", label: "Applications", description: "Tracker and saved jobs", icon: ClipboardList },
    { href: "/profile", label: "Settings", description: "Preferences", icon: Settings },
  ];
  return (
    <>
      <nav className="fixed bg-background top-0 left-0 w-full z-50 backdrop-blur-md shadow-sm py-4 px-6">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 group">
            <span className="font-bold text-foreground text-xl tracking-tight">
              JobLens
            </span>
          </Link>
          <div className="hidden lg:block">
            <NavigationMenu>
              <NavigationMenuList className="gap-2">
                <NavigationMenuItem>
                  <NavigationMenuLink asChild>
                    <Link
                      href="/"
                      className={cn(
                        navigationMenuTriggerStyle(),
                        "bg-transparent text-foreground hover:bg-popover/10 hover:text-foreground focus:bg-popover/10 focus:text-foreground"
                      )}
                    >
                      Home
                    </Link>
                  </NavigationMenuLink>
                </NavigationMenuItem>
                <NavigationMenuItem>
                  <NavigationMenuLink>
                    <Link href="/stats"
                      className={cn(
                        navigationMenuTriggerStyle(),
                        "bg-transparent text-foreground hover:bg-popover/10 hover:text-foreground focus:bg-popover/10 focus:text-foreground"
                      )}
                    >
                      Stats
                    </Link>
                  </NavigationMenuLink>
                </NavigationMenuItem>
                <NavigationMenuItem>
                  <NavigationMenuLink asChild>
                    <Link
                      href="/applications"
                      className={cn(
                        navigationMenuTriggerStyle(),
                        "bg-transparent text-foreground hover:bg-popover/10 hover:text-foreground focus:bg-popover/10 focus:text-foreground"
                      )}
                    >
                      Applications
                    </Link>
                  </NavigationMenuLink>
                </NavigationMenuItem>
                <NavigationMenuItem>
                  <NavigationMenuLink asChild>
                    <a
                      href="https://github.com/Ayesha-Islam/JobLens/tree/main/docs"
                      target="_blank"
                      rel="noopener noreferrer"
                      className={cn(
                        navigationMenuTriggerStyle(),
                        "bg-transparent text-foreground hover:bg-popover/10 hover:text-foreground focus:bg-popover/10 focus:text-foreground"
                      )}
                    >
                      Documentation
                    </a>
                  </NavigationMenuLink>
                </NavigationMenuItem>
              </NavigationMenuList>
            </NavigationMenu>
          </div>
          <div className="flex items-center gap-4">
            {showFilterButton && onFilterClick && (
              <Button
                variant="outline"
                size="icon"
                onClick={onFilterClick}
                className="relative border-border text-foreground bg-transparent hover:bg-popover/10 hover:text-foreground"
              >
                <SlidersHorizontal className="h-4 w-4" />
                {activeFilterCount > 0 && (
                  <Badge className="absolute -top-2 -right-2 h-5 w-5 rounded-full p-0 flex items-center justify-center text-foreground">
                    {activeFilterCount}
                  </Badge>
                )}
              </Button>
            )}
            {status === "loading" ? (
              <div className="w-10 h-10 rounded-full bg-popover/10 animate-pulse" />
            ) : session ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    className="rounded-full border border-border bg-card p-1 transition-colors hover:border-primary/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    aria-label="Open account menu"
                  >
                    <Avatar className="h-8 w-8">
                      <AvatarImage src={session.user?.image || ""} />
                      <AvatarFallback className="bg-primary/15 text-sm font-bold text-primary">
                        {userInitial}
                      </AvatarFallback>
                    </Avatar>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  sideOffset={12}
                  className="w-72 p-0 overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
                >
                  <div className="border-b border-border bg-gradient-to-br from-primary/10 via-transparent to-transparent px-4 py-4">
                    <div className="flex items-center gap-3">
                      <Avatar className="h-11 w-11 shrink-0 ring-2 ring-primary/20">
                        <AvatarImage src={session.user?.image || ""} />
                        <AvatarFallback className="bg-primary/15 text-base font-bold text-primary">
                          {userInitial}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-foreground">
                          {userName}
                        </p>
                        {userEmail && (
                          <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-muted-foreground">
                            <Mail className="h-3 w-3 shrink-0" />
                            {userEmail}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="mt-3 flex items-center gap-1.5 rounded-lg border border-border/60 bg-background/40 px-2.5 py-1.5 text-[11px] text-muted-foreground">
                      <Shield className="h-3 w-3 text-primary" />
                      Signed in with email
                    </div>
                  </div>

                  <div className="px-2 py-2">
                    <p className="px-2 pb-1 pt-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Workspace
                    </p>
                    <DropdownMenuGroup>
                      {accountLinks.map(({ href, label, description, icon: Icon }) => (
                        <DropdownMenuItem key={label} asChild>
                          <Link
                            href={href}
                            className="flex cursor-pointer items-center gap-3 rounded-xl px-2 py-2 transition-colors focus:bg-accent focus:text-foreground data-[highlighted]:bg-accent"
                          >
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                              <Icon className="h-4 w-4" />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block text-sm font-medium text-foreground">
                                {label}
                              </span>
                              <span className="block truncate text-xs text-muted-foreground">
                                {description}
                              </span>
                            </span>
                          </Link>
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuGroup>
                  </div>

                  <div className="px-2 pb-2">
                    <DropdownMenuItem asChild>
                      <a
                        href="https://github.com/Ayesha-Islam/JobLens/tree/main/docs"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex cursor-pointer items-center gap-3 rounded-xl px-2 py-2 transition-colors focus:bg-accent focus:text-foreground data-[highlighted]:bg-accent"
                      >
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                          <Sparkles className="h-4 w-4" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-medium text-foreground">
                            Documentation
                          </span>
                          <span className="block text-xs text-muted-foreground">
                            How JobLens works
                          </span>
                        </span>
                        <BookOpen className="h-4 w-4 shrink-0 text-muted-foreground" />
                      </a>
                    </DropdownMenuItem>
                  </div>

                  <div className="border-t border-border p-2">
                    <DropdownMenuItem
                      onSelect={handleSignOut}
                      className="flex cursor-pointer items-center gap-3 rounded-xl px-2 py-2 text-destructive transition-colors focus:bg-destructive/10 focus:text-destructive data-[highlighted]:bg-destructive/10"
                    >
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-destructive/10">
                        <LogOut className="h-4 w-4" />
                      </span>
                      <span className="text-sm font-medium">Sign out</span>
                    </DropdownMenuItem>
                  </div>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <div className="flex items-center gap-3">
                <Link href="/login">
                  <Button
                    variant="ghost"
                    className="px-5 py-1.5 text-foreground rounded-full text-sm border border-border hover:bg-accent hover:text-foreground"
                  >
                    Login
                  </Button>
                </Link>
                <Link href="/register">
                  <Button className="px-5 py-1.5 rounded-full text-sm font-medium bg-primary text-background border-0 hover:bg-primary/90">
                    Register
                  </Button>
                </Link>
              </div>
            )}
          </div>
        </div>
      </nav >
      {}
      <div className="lg:hidden fixed inset-x-0 bottom-0 z-[60] border-t border-border bg-background/95 backdrop-blur-lg pb-[env(safe-area-inset-bottom)]">
        <div className="grid grid-cols-4 h-16 max-w-lg mx-auto">
          <Link
            href="/"
            aria-current={pathname === "/" ? "page" : undefined}
            className={cn(
              "flex flex-col items-center justify-center gap-1 text-[11px] transition-colors",
              pathname === "/"
                ? "text-primary font-semibold"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Home className="h-5 w-5" />
            <span>Home</span>
          </Link>
          <Link
            href="/jobs"
            aria-current={pathname.startsWith("/jobs") ? "page" : undefined}
            className={cn(
              "flex flex-col items-center justify-center gap-1 text-[11px] transition-colors",
              pathname.startsWith("/jobs")
                ? "text-primary font-semibold"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Briefcase className="h-5 w-5" />
            <span>Jobs</span>
          </Link>
          <Link
            href="/applications"
            aria-current={pathname.startsWith("/applications") ? "page" : undefined}
            className={cn(
              "flex flex-col items-center justify-center gap-1 text-[11px] transition-colors",
              pathname.startsWith("/applications")
                ? "text-primary font-semibold"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <ClipboardList className="h-5 w-5" />
            <span>Tracker</span>
          </Link>
          <Link
            href={session ? "/profile" : "/login"}
            aria-current={pathname.startsWith("/profile") ? "page" : undefined}
            className={cn(
              "flex flex-col items-center justify-center gap-1 text-[11px] transition-colors",
              pathname.startsWith("/profile")
                ? "text-primary font-semibold"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <User className="h-5 w-5" />
            <span>{session ? "Account" : "Sign in"}</span>
          </Link>
        </div>
      </div>
    </>
  );
}

const ListItem = React.forwardRef<
  React.ElementRef<"a">,
  React.ComponentPropsWithoutRef<"a"> & { title: string }
>(({ className, title, children, href, ...props }, ref) => (
  <li>
    <NavigationMenuLink asChild>
      <Link
        href={href!}
        ref={ref as React.Ref<HTMLAnchorElement>}
        className={cn(
          "block select-none space-y-1 rounded-md p-3 leading-none no-underline outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground",
          className
        )}
        {...props}
      >
        <div className="text-sm font-medium leading-none">{title}</div>
        <p className="line-clamp-2 text-sm leading-snug text-muted-foreground">
          {children}
        </p>
      </Link>
    </NavigationMenuLink>
  </li>
));
ListItem.displayName = "ListItem";