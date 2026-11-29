"use client";

import { useEffect, useRef, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Activity, Boxes, LayoutDashboard, LogOut, Megaphone, Settings2, ShoppingBag, Users } from "lucide-react";
import { Brand } from "@/components/common/Brand";
import { Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider, SidebarTrigger, useSidebar } from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useGetMeQuery, useLogoutMutation } from "@/services/authApi";
import { useGetMerchantProfileQuery } from "@/services/merchantApi";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { setSidebarOpen } from "@/store/slices/uiSlice";

interface DashboardShellProps { children: ReactNode }

const navigation = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/connections", label: "Connections", icon: Activity },
  { href: "/ads", label: "Ads", icon: Megaphone },
  { href: "/products", label: "Products", icon: Boxes },
  { href: "/orders", label: "Orders", icon: ShoppingBag },
  { href: "/customers", label: "Customers", icon: Users },
  { href: "/team", label: "Team", icon: Users },
  { href: "/settings", label: "Settings", icon: Settings2 },
];

export function DashboardShell({ children }: DashboardShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { data: principal, isLoading, isError } = useGetMeQuery();
  const { data: profile } = useGetMerchantProfileQuery(undefined, { skip: principal?.role !== "MERCHANT" });
  const [logout, { isLoading: isLoggingOut }] = useLogoutMutation();
  const sidebarOpen = useAppSelector((state) => state.ui.sidebarOpen);
  const dispatch = useAppDispatch();

  useEffect(() => {
    if (principal?.role === "ADMIN") router.replace("/welcome");
  }, [principal, router]);

  useEffect(() => {
    if (isError) router.replace("/login");
  }, [isError, router]);

  async function signOut() {
    try { await logout().unwrap(); } catch { /* Local credentials clear even when the API is unreachable. */ }
    router.replace("/login");
  }

  if (isLoading || !principal || principal.role !== "MERCHANT") {
    return <div className="grid min-h-screen place-items-center bg-muted/30"><div role="status" className="w-full max-w-sm space-y-3 px-6"><div className="h-8 w-32 animate-pulse rounded bg-muted"/><div className="h-4 w-full animate-pulse rounded bg-muted"/><p className="sr-only">Loading your workspace</p></div></div>;
  }

  return (
    <TooltipProvider>
      <SidebarProvider open={sidebarOpen} onOpenChange={(open) => dispatch(setSidebarOpen(open))} className="bg-muted/30 max-lg:[&>[data-slot=sidebar]]:hidden">
        <DashboardNavigation pathname={pathname} workspace={profile?.merchant.name ?? "Your workspace"} email={profile?.user.email} userName={profile?.user.name} signOut={signOut} isLoggingOut={isLoggingOut}>
          {children}
        </DashboardNavigation>
      </SidebarProvider>
    </TooltipProvider>
  );
}

function DashboardNavigation({ pathname, workspace, email, userName, signOut, isLoggingOut, children }: {
  pathname: string;
  workspace: string;
  email?: string;
  userName?: string;
  signOut: () => Promise<void>;
  isLoggingOut: boolean;
  children: ReactNode;
}) {
  const { isMobile, open, openMobile, setOpenMobile } = useSidebar();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const wasOpenMobile = useRef(false);
  const activeHref = navigation.find(({ href }) => href === pathname || (href !== "/dashboard" && pathname.startsWith(`${href}/`)))?.href;
  const pageTitle = navigation.find(({ href }) => href === activeHref)?.label ?? "Workspace";

  useEffect(() => {
    const closed = wasOpenMobile.current && !openMobile;
    wasOpenMobile.current = openMobile;
    if (closed && isMobile) {
      const frame = requestAnimationFrame(() => triggerRef.current?.focus());
      return () => cancelAnimationFrame(frame);
    }
  }, [isMobile, openMobile]);

  return <>
    <Sidebar collapsible="icon" className="z-30" aria-label="Workspace sidebar">
      <SidebarHeader className="pt-4">
        <div className="flex items-center justify-between px-2 group-data-[collapsible=icon]:px-0 group-data-[collapsible=icon]:[&_a>span:first-child]:size-8 group-data-[collapsible=icon]:[&_a>span:last-child]:hidden">
          <Brand />
          {isMobile && <SidebarTrigger aria-label="Close navigation" />}
        </div>
        <div className="mx-2 mt-3 rounded-lg border border-sidebar-border px-3 py-2 group-data-[collapsible=icon]:hidden">
          <p className="truncate text-sm font-semibold" title={workspace}>{workspace}</p>
          <p className="text-xs text-muted-foreground">Merchant workspace</p>
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Workspace</SidebarGroupLabel>
          <SidebarGroupContent>
            <nav aria-label="Main navigation">
              <SidebarMenu>
                {navigation.map(({ href, label, icon: Icon }) => (
                  <SidebarMenuItem key={href}>
                    <SidebarMenuButton asChild isActive={href === activeHref} tooltip={label} className="h-10">
                      <Link href={href} aria-label={label} aria-current={href === activeHref ? "page" : undefined} onClick={() => { if (isMobile) setOpenMobile(false); }}>
                        <Icon aria-hidden="true" /><span>{label}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </nav>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      {!isMobile && <SidebarFooter className="border-t border-sidebar-border">
        {email && <p className="truncate px-2 text-xs text-muted-foreground group-data-[collapsible=icon]:hidden" title={email}>{email}</p>}
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton type="button" onClick={signOut} disabled={isLoggingOut} tooltip="Sign out" aria-label={isLoggingOut ? "Signing out" : "Sign out"}>
              <LogOut aria-hidden="true" /><span>{isLoggingOut ? "Signing out…" : "Sign out"}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>}
    </Sidebar>
    <div className="min-w-0 flex-1">
      <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b bg-background/95 px-4 backdrop-blur sm:px-7">
        <div className="flex min-w-0 items-center gap-3">
          <SidebarTrigger ref={triggerRef} aria-expanded={isMobile ? openMobile : open} aria-label={isMobile ? "Open navigation" : open ? "Collapse sidebar" : "Expand sidebar"} />
          <span className="truncate text-sm font-semibold">{pageTitle}</span>
        </div>
        <div className="flex items-center gap-3"><span className="hidden text-sm text-muted-foreground sm:block">{userName}</span><span className="grid size-8 place-items-center rounded-full bg-primary/10 text-xs font-semibold text-primary" aria-label={`${userName ?? "Merchant"} account`}>{userName?.slice(0, 1).toUpperCase() ?? "M"}</span></div>
      </header>
      <main className="mx-auto w-full max-w-[1440px] px-4 py-7 sm:px-7 sm:py-9">{children}</main>
    </div>
  </>;
}
