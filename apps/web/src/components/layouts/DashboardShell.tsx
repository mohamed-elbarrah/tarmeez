"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Activity, Boxes, Layers3, LayoutDashboard, Megaphone, Settings2, ShoppingBag, Users } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Direction } from "radix-ui";
import { LanguageSwitcher } from "@/components/common/LanguageSwitcher";
import { NavUser } from "@/components/common/NavUser";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider, SidebarTrigger, useSidebar } from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { useGetMeQuery, useLogoutMutation } from "@/services/authApi";
import { useGetMerchantProfileQuery } from "@/services/merchantApi";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { setSidebarOpen } from "@/store/slices/uiSlice";

interface DashboardShellProps { children: ReactNode }

const navigation = [
  { href: "/dashboard", label: "overview", icon: LayoutDashboard },
  { href: "/connections", label: "connections", icon: Activity },
  { href: "/ads", label: "ads", icon: Megaphone },
  { href: "/products", label: "products", icon: Boxes },
  { href: "/orders", label: "orders", icon: ShoppingBag },
  { href: "/customers", label: "customers", icon: Users },
  { href: "/team", label: "team", icon: Users },
  { href: "/settings", label: "settings", icon: Settings2 },
] as const;

export function DashboardShell({ children }: DashboardShellProps) {
  const t = useTranslations("DashboardShell");
  const dir = useLocale() === "ar" ? "rtl" : "ltr";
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
    return <div dir={dir} className="grid min-h-screen place-items-center bg-muted/30"><div role="status" className="w-full max-w-sm space-y-3 px-6"><div className="h-8 w-32 animate-pulse rounded bg-muted"/><div className="h-4 w-full animate-pulse rounded bg-muted"/><p className="sr-only">{t("loading")}</p></div></div>;
  }

  return (
    <TooltipProvider>
      <SidebarProvider dir={dir} open={sidebarOpen} onOpenChange={(open) => dispatch(setSidebarOpen(open))} className="bg-muted/30 max-lg:[&>[data-slot=sidebar]]:hidden">
        <DashboardNavigation dir={dir} pathname={pathname} email={profile?.user.email} userName={profile?.user.name} signOut={signOut} isLoggingOut={isLoggingOut}>
          {children}
        </DashboardNavigation>
      </SidebarProvider>
    </TooltipProvider>
  );
}

function DashboardNavigation({ dir, pathname, email, userName, signOut, isLoggingOut, children }: {
  dir: "ltr" | "rtl";
  pathname: string;
  email?: string;
  userName?: string;
  signOut: () => Promise<void>;
  isLoggingOut: boolean;
  children: ReactNode;
}) {
  const t = useTranslations("DashboardShell");
  const { isMobile, open, openMobile, setOpenMobile } = useSidebar();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const wasOpenMobile = useRef(false);
  const activeItem = navigation.find(({ href }) => href === pathname || (href !== "/dashboard" && pathname.startsWith(`${href}/`)));
  const pageTitle = activeItem ? t(`navigation.${activeItem.label}`) : t("workspace");
  const side = dir === "rtl" ? "right" : "left";

  useEffect(() => {
    const closed = wasOpenMobile.current && !openMobile;
    wasOpenMobile.current = openMobile;
    if (closed && isMobile) {
      const frame = requestAnimationFrame(() => triggerRef.current?.focus());
      return () => cancelAnimationFrame(frame);
    }
  }, [isMobile, openMobile]);

  const sidebarContent = (
    <>
      <SidebarHeader className="pt-4">
        <div className="flex items-center justify-between px-2 group-data-[collapsible=icon]:px-0 group-data-[collapsible=icon]:[&_a>span:first-child]:size-8 group-data-[collapsible=icon]:[&_a>span:last-child]:hidden">
          <Link href="/" className="inline-flex items-center gap-2.5 font-semibold tracking-tight" aria-label={t("brandHome")}>
            <span className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground"><Layers3 className="size-5" aria-hidden="true" /></span>
            <span className="text-xl">tarmeez</span>
          </Link>
          {isMobile && <SidebarTrigger className="rtl:[&>svg]:-scale-x-100" aria-label={t("closeNavigation")} />}
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>{t("workspace")}</SidebarGroupLabel>
          <SidebarGroupContent>
            <nav aria-label={t("mainNavigation")}>
              <SidebarMenu className="gap-1.5">
                {navigation.map(({ href, label, icon: Icon }) => {
                  const title = t(`navigation.${label}`);
                  const isActive = href === activeItem?.href;
                  return (
                    <SidebarMenuItem key={href}>
                      <SidebarMenuButton asChild isActive={isActive} tooltip={{ children: title, dir, side: side === "right" ? "left" : "right" }} className="h-11 gap-2.5 text-start text-base font-bold data-active:font-bold group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0! [&_svg]:size-5">
                        <Link href={href} aria-label={title} aria-current={isActive ? "page" : undefined} onClick={() => { if (isMobile) setOpenMobile(false); }}>
                          <Icon aria-hidden="true" /><span className="group-data-[collapsible=icon]:hidden">{title}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </nav>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="border-t border-sidebar-border">
        <NavUser name={userName} email={email} isLoggingOut={isLoggingOut} onLogout={signOut} />
      </SidebarFooter>
    </>
  );

  return <>
    {/* The generated mobile Sidebar does not expose its dialog title or description. */}
    {isMobile ? (
      <Sheet open={openMobile} onOpenChange={setOpenMobile}>
        <SheetContent dir={dir} side={side} showCloseButton={false} className="w-72 gap-0 bg-sidebar p-0 text-sidebar-foreground">
          <SheetHeader className="sr-only">
            <SheetTitle>{t("sidebar")}</SheetTitle>
            <SheetDescription>{t("sidebarDescription")}</SheetDescription>
          </SheetHeader>
          {sidebarContent}
        </SheetContent>
      </Sheet>
    ) : (
      <Sidebar dir={dir} side={side} collapsible="icon" className="z-30" role="complementary" aria-label={t("sidebar")}>
        {sidebarContent}
      </Sidebar>
    )}
    <div className="min-w-0 flex-1">
      <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b bg-background/95 px-4 backdrop-blur sm:px-7">
        <div className="flex min-w-0 items-center gap-3">
          <SidebarTrigger ref={triggerRef} className="rtl:[&>svg]:-scale-x-100" aria-expanded={isMobile ? openMobile : open} aria-label={t(isMobile ? "openNavigation" : open ? "collapseSidebar" : "expandSidebar")} />
          <span className="truncate text-sm font-semibold">{pageTitle}</span>
        </div>
        <Direction.Provider dir={dir}>
          <LanguageSwitcher />
        </Direction.Provider>
      </header>
      <main className="mx-auto w-full max-w-[1440px] px-4 py-7 sm:px-7 sm:py-9">{children}</main>
    </div>
  </>;
}
