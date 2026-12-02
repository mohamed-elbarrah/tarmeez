"use client";

import { BadgeCheck, ChevronsUpDown, LogOut } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from "@/components/ui/sidebar";
import { Link } from "@/i18n/navigation";

interface NavUserProps {
  name?: string;
  email?: string;
  isLoggingOut: boolean;
  onLogout: () => Promise<void>;
}

export function NavUser({ name, email, isLoggingOut, onLogout }: NavUserProps) {
  const t = useTranslations("DashboardShell");
  const dir = useLocale() === "ar" ? "rtl" : "ltr";
  const { isMobile, setOpenMobile } = useSidebar();
  const displayName = name?.trim() || email || t("user.merchant");
  const initials = displayName.split(/\s+/).slice(0, 2).map((part) => Array.from(part)[0]).join("").toUpperCase();

  const identity = (
    <>
      <Avatar aria-hidden="true" className="rounded-lg after:rounded-lg">
        <AvatarFallback className="rounded-lg bg-primary/10 font-medium text-primary">{initials}</AvatarFallback>
      </Avatar>
      <span className="grid min-w-0 flex-1 text-start text-sm leading-tight group-data-[collapsible=icon]:hidden">
        <span className="truncate font-medium"><bdi>{displayName}</bdi></span>
        {email && email !== displayName && <span className="truncate text-xs text-muted-foreground"><bdi>{email}</bdi></span>}
      </span>
    </>
  );

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu dir={dir}>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              size="lg"
              disabled={isLoggingOut}
              aria-label={isLoggingOut ? t("user.signingOut") : t("user.profileMenu", { name: displayName })}
              className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
            >
              {identity}
              <ChevronsUpDown aria-hidden="true" className="ms-auto size-4 group-data-[collapsible=icon]:hidden" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="min-w-56" side={isMobile ? "top" : dir === "rtl" ? "left" : "right"} align="end" sideOffset={4}>
            <DropdownMenuLabel className="p-0 font-normal">
              <div className="flex items-center gap-2 px-1 py-1.5 text-foreground">{identity}</div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem asChild className="max-lg:min-h-11" onSelect={() => { if (isMobile) setOpenMobile(false); }}>
                <Link href="/settings"><BadgeCheck aria-hidden="true" />{t("user.account")}</Link>
              </DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="max-lg:min-h-11" disabled={isLoggingOut} onSelect={() => void onLogout()}>
              <LogOut aria-hidden="true" className="rtl:-scale-x-100" />{t("user.logOut")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
