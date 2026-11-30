"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Activity,
  Blocks,
  ChevronDown,
  CircleUser,
  FileText,
  FolderOpen,
  KeyRound,
  LayoutDashboard,
  Layers,
  LogOut,
  Menu,
  Plus,
  Search,
  Settings,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Wordmark, LedgerMark } from "@/components/brand/wordmark";
import { Button } from "@/components/ui/button";
import { Avatar, Kbd } from "@/components/ui/feedback";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { CommandMenu } from "@/components/dashboard/command-menu";
import { useWorkspace } from "@/components/dashboard/workspace-provider";
import { cn, initials } from "@/lib/utils";
import { hasPermission, type Permission } from "@/lib/permissions";

interface NavItem {
  label: string;
  href: string;
  icon: typeof LayoutDashboard;
  index: string;
  permission?: Permission;
}

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const { workspace, environment, environments, workspaces, actor, role } = useWorkspace();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [switching, setSwitching] = useState<string | null>(null);

  const base = `/w/${workspace.slug}`;
  const nav: NavItem[] = [
    { label: "Overview", href: `${base}/overview`, icon: LayoutDashboard, index: "01" },
    { label: "Content Types", href: `${base}/content-types`, icon: Blocks, index: "02" },
    { label: "Entries", href: `${base}/entries`, icon: FileText, index: "03" },
    { label: "Media Library", href: `${base}/assets`, icon: FolderOpen, index: "04" },
    { label: "Users & Permissions", href: `${base}/users`, icon: CircleUser, index: "05", permission: "members.read" },
    { label: "API Keys", href: `${base}/api-keys`, icon: KeyRound, index: "06", permission: "apiKeys.read" },
    { label: "Environments", href: `${base}/environments`, icon: Layers, index: "07", permission: "environments.read" },
    { label: "Activity Logs", href: `${base}/activity`, icon: Activity, index: "08", permission: "audit.read" },
    { label: "Settings", href: `${base}/settings`, icon: Settings, index: "09" },
  ];

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandOpen((value) => !value);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  async function switchWorkspace(target: { id: string; slug: string }) {
    if (target.id === workspace.id) return;
    try {
      const response = await fetch("/api/v1/session/context", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workspaceId: target.id, environmentId: "master" }),
      });
      if (!response.ok) throw new Error("Could not switch workspace");
      router.push(`/w/${target.slug}/overview`);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not switch workspace");
    }
  }

  async function switchEnvironment(environmentId: string) {
    if (environmentId === environment.id) return;
    setSwitching(environmentId);
    try {
      const response = await fetch("/api/v1/session/context", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workspaceId: workspace.id, environmentId }),
      });
      if (!response.ok) throw new Error("Could not switch environment");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not switch environment");
    } finally {
      setSwitching(null);
    }
  }

  async function signOut() {
    await fetch("/api/auth/session", { method: "DELETE" });
    router.push("/login");
    router.refresh();
  }

  const visibleNav = nav.filter(
    (item) => !item.permission || hasPermission(role, item.permission),
  );

  const sidebar = (
    <div className="flex h-full flex-col bg-sidebar text-cream">
      <div className="flex h-[58px] items-center justify-between border-b border-cream/10 px-4">
        <Wordmark tone="cream" href={`${base}/overview`} compact />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              className="flex size-7 items-center justify-center rounded-[4px] text-cream/50 transition-colors hover:bg-cream/10 hover:text-cream"
              aria-label="Workspace menu"
            >
              <ChevronDown className="size-3.5" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-[250px] border-cream/15 bg-ink-2 text-cream">
            <DropdownMenuLabel className="text-cream/35">Workspaces</DropdownMenuLabel>
            {workspaces.map((item) => (
              <DropdownMenuItem
                key={item.id}
                className="text-cream/75 data-[highlighted]:bg-cream/10 data-[highlighted]:text-cream"
                onSelect={() => void switchWorkspace(item)}
              >
                <LedgerMark tone="cream" className="size-3.5" />
                <span className="flex-1 truncate">{item.name}</span>
                {item.id === workspace.id ? (
                  <span className="mono text-[8px] uppercase tracking-[0.1em] text-accent">Current</span>
                ) : null}
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator className="bg-cream/10" />
            <DropdownMenuItem
              className="text-cream/75 data-[highlighted]:bg-cream/10 data-[highlighted]:text-cream"
              onSelect={() => router.push("/onboarding")}
            >
              <Plus />
              New workspace
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className="border-b border-cream/10 px-4 py-3.5">
        <p className="mono text-[10px] uppercase tracking-[0.14em] text-cream/40">Workspace</p>
        <p className="mt-1 truncate text-[14px] font-medium text-cream/90">{workspace.name}</p>
        <div className="mt-2 flex items-center gap-2">
          <span className="size-1.5 rounded-full bg-moss" />
          <span className="mono text-[10.5px] uppercase tracking-[0.1em] text-cream/45">{role}</span>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-2.5 py-3.5">
        {visibleNav.map((item) => {
          const active =
            pathname === item.href ||
            (item.href !== `${base}/overview` && pathname.startsWith(`${item.href}/`));
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={cn(
                "group relative mb-0.5 flex items-center gap-3 rounded-[5px] px-3 py-2.5 text-[13.5px] transition-colors",
                active
                  ? "bg-cream/[0.1] text-cream font-medium"
                  : "text-cream/65 hover:bg-cream/[0.05] hover:text-cream/90",
              )}
            >
              {active ? (
                <span className="absolute left-0 top-1/2 h-4 w-[2px] -translate-y-1/2 rounded-r bg-accent" />
              ) : null}
              <Icon className={cn("size-[16px]", active ? "text-cream" : "text-cream/45")} />
              <span className="flex-1">{item.label}</span>
              <span
                className={cn(
                  "mono text-[10px] tracking-[0.06em]",
                  active ? "text-cream/40" : "text-cream/25 group-hover:text-cream/40",
                )}
              >
                {item.index}
              </span>
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-cream/10 p-3.5">
        <div className="mb-2 flex items-center justify-between">
          <span className="mono text-[10px] uppercase tracking-[0.12em] text-cream/40">
            Environment
          </span>
          <span className="mono text-[10px] uppercase tracking-[0.08em] text-cream/30">
            {environments.length} total
          </span>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="flex w-full items-center gap-2 rounded-[5px] border border-cream/12 bg-cream/[0.04] px-3 py-2.5 text-left transition-colors hover:border-cream/20">
              <span className="size-1.5 rounded-full bg-accent" />
              <span className="flex-1 mono text-[11.5px] uppercase tracking-[0.08em] text-cream/80">
                {environment.name}
              </span>
              <ChevronDown className="size-3.5 text-cream/40" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-[240px] border-cream/15 bg-ink-2 text-cream">
            <DropdownMenuLabel className="text-cream/35">Environments</DropdownMenuLabel>
            {environments.map((item) => (
              <DropdownMenuItem
                key={item.id}
                disabled={switching === item.id}
                className="text-cream/75 data-[highlighted]:bg-cream/10 data-[highlighted]:text-cream"
                onSelect={() => void switchEnvironment(item.id)}
              >
                <Layers className="size-3.5" />
                <span className="flex-1">{item.name}</span>
                <span className="mono text-[8px] uppercase tracking-[0.08em] text-cream/25">
                  {item.id}
                </span>
                {item.id === environment.id ? (
                  <span className="size-1.5 rounded-full bg-moss" />
                ) : null}
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator className="bg-cream/10" />
            <DropdownMenuItem
              className="text-cream/75 data-[highlighted]:bg-cream/10 data-[highlighted]:text-cream"
              onSelect={() => router.push(`${base}/environments`)}
            >
              <SlidersHorizontal />
              Manage environments
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="mt-3 flex w-full items-center gap-2 rounded-[4px] px-1 py-1 text-left transition-colors hover:bg-cream/[0.05]">
              <Avatar name={actor.name} src={actor.photoURL} size="sm" className="border-cream/20 bg-cream/10 text-cream/80" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[11.5px] text-cream/80">{actor.name}</span>
                <span className="block truncate mono text-[8.5px] text-cream/30">{actor.email}</span>
              </span>
              <ChevronDown className="size-3 text-cream/30" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" side="top" className="w-[220px]">
            <DropdownMenuLabel>{actor.email}</DropdownMenuLabel>
            <DropdownMenuItem onSelect={() => router.push(`${base}/settings`)}>
              <Settings />
              Account & workspace
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => void signOut()}>
              <LogOut />
              Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );

  const sectionLabel =
    visibleNav.find(
      (item) =>
        pathname === item.href ||
        (item.href !== `${base}/overview` && pathname.startsWith(`${item.href}/`)),
    )?.label ?? "Workspace";

  return (
    <div className="flex min-h-screen bg-paper">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[236px] lg:block">{sidebar}</aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            className="absolute inset-0 bg-ink/40 backdrop-blur-[2px]"
            aria-label="Close navigation"
            onClick={() => setMobileOpen(false)}
          />
          <div className="absolute inset-y-0 left-0 w-[270px] shadow-2xl">
            <button
              className="absolute right-2 top-2 z-10 flex size-8 items-center justify-center rounded-[4px] text-cream/50 hover:bg-cream/10"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation"
            >
              <X className="size-4" />
            </button>
            {sidebar}
          </div>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col lg:pl-[236px]">
        <header className="sticky top-0 z-20 flex h-[58px] items-center justify-between gap-4 border-b border-line bg-paper/90 px-4 backdrop-blur-md sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              className="flex size-8 items-center justify-center rounded-[4px] border border-line bg-surface text-graphite lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
            >
              <Menu className="size-4" />
            </button>
            <div className="flex min-w-0 items-center gap-2">
              <span className="mono hidden text-[9px] uppercase tracking-[0.14em] text-faint sm:inline">
                {workspace.name}
              </span>
              <span className="hidden text-faint/50 sm:inline">/</span>
              <span className="truncate text-[12px] font-medium text-ink">{sectionLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setCommandOpen(true)}
              className="hidden h-8 items-center gap-2 rounded-[5px] border border-line bg-surface px-2.5 text-[11.5px] text-muted transition-colors hover:border-line-strong hover:text-ink sm:flex"
            >
              <Search className="size-3.5" />
              <span className="pr-4">Search</span>
              <Kbd>⌘K</Kbd>
            </button>
            <button
              onClick={() => setCommandOpen(true)}
              className="flex size-8 items-center justify-center rounded-[4px] border border-line bg-surface text-graphite sm:hidden"
              aria-label="Search"
            >
              <Search className="size-4" />
            </button>

            <span className="hidden h-5 w-px bg-line md:block" />

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="sm" className="h-8">
                  <Plus />
                  Create
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-[210px]">
                <DropdownMenuLabel>New</DropdownMenuLabel>
                <DropdownMenuItem onSelect={() => router.push(`${base}/content-types/new`)}>
                  <Blocks />
                  Content type
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => router.push(`${base}/entries`)}>
                  <FileText />
                  Content entry
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => router.push(`${base}/assets`)}>
                  <FolderOpen />
                  Media asset
                </DropdownMenuItem>
                {hasPermission(role, "apiKeys.create") ? (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onSelect={() => router.push(`${base}/api-keys?create=1`)}>
                      <KeyRound />
                      API key
                    </DropdownMenuItem>
                  </>
                ) : null}
              </DropdownMenuContent>
            </DropdownMenu>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="ml-0.5 rounded-full" aria-label="Account menu">
                  <Avatar name={actor.name} src={actor.photoURL} size="sm" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-[210px]">
                <DropdownMenuLabel>{initials(actor.name)} · {role}</DropdownMenuLabel>
                <DropdownMenuItem onSelect={() => router.push(`${base}/settings`)}>
                  <CircleUser />
                  Profile & settings
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => router.push(`${base}/activity`)}>
                  <Activity />
                  Activity log
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => void signOut()}>
                  <LogOut />
                  Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <div className="min-w-0 flex-1 px-4 py-7 sm:px-6 lg:px-9 lg:py-9">
          <div className="mx-auto w-full max-w-[1220px]">{children}</div>
        </div>

        <footer className="border-t border-line px-6 py-4">
          <div className="mx-auto flex max-w-[1220px] items-center justify-between">
            <span className="mono text-[8.5px] uppercase tracking-[0.14em] text-faint">
              WIGOH / {environment.name} · {workspace.slug}
            </span>
            <span className="mono text-[8.5px] uppercase tracking-[0.14em] text-faint">
              Drafts never reach the delivery API
            </span>
          </div>
        </footer>
      </div>

      <CommandMenu
        open={commandOpen}
        onOpenChange={setCommandOpen}
        items={visibleNav.map((item) => ({
          label: item.label,
          href: item.href,
          icon: item.icon,
          group: "Navigate",
        }))}
        onAction={(action) => {
          if (action === "new-content-type") router.push(`${base}/content-types/new`);
          if (action === "new-entry") router.push(`${base}/entries`);
          if (action === "upload") router.push(`${base}/assets`);
        }}
      />
    </div>
  );
}
