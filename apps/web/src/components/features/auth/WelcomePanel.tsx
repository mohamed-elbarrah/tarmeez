"use client";

import { Suspense } from "react";
import { useTranslations } from "next-intl";
import { LogOut, ShieldCheck, Store } from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import { useGetMeQuery, useLogoutMutation } from "@/services/authApi";
import { Button } from "@/components/ui/button";
import { Brand } from "@/components/common/Brand";
import { LanguageSwitcher } from "@/components/common/LanguageSwitcher";
import { getAuthErrorKey } from "./auth-localization";

export function WelcomePanel() {
  const t = useTranslations("Auth");
  const router = useRouter();
  const { data: principal, isLoading, isError, error, refetch } = useGetMeQuery();
  const [logout, { isLoading: isLoggingOut }] = useLogoutMutation();

  async function handleLogout() {
    try { await logout().unwrap(); } catch { /* Client credentials are cleared even if the server is unavailable. */ }
    router.replace("/login");
  }

  return <main className="min-h-screen bg-muted/30">
    <header className="flex flex-wrap items-center justify-between gap-3 border-b bg-background px-6 py-5 sm:px-10">
      <Brand />
      <div className="flex flex-wrap items-center gap-3">
        <Suspense fallback={null}><LanguageSwitcher /></Suspense>
        <Button variant="outline" className="h-9 rounded-lg" onClick={handleLogout} disabled={isLoggingOut}>
          <LogOut className="me-2 size-4 rtl:rotate-180" aria-hidden="true" />{t(isLoggingOut ? "welcome.signingOut" : "welcome.signOut")}
        </Button>
      </div>
    </header>
    <section className="mx-auto max-w-3xl px-6 py-16 sm:px-10 sm:py-24">
      {isLoading && <div role="status" aria-label={t("welcome.loading")} className="animate-pulse space-y-4"><div className="h-8 w-64 max-w-full rounded bg-muted"/><div className="h-4 w-80 max-w-full rounded bg-muted"/><div className="mt-8 h-36 rounded-xl bg-muted"/></div>}
      {isError && <div className="rounded-xl border bg-background p-7">
        <h1 className="text-xl font-semibold">{t("welcome.loadFailed")}</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">{t("welcome.loadFailedDescription")}</p>
        <p role="alert" className="mt-3 text-sm text-destructive">{t(getAuthErrorKey(error))}</p>
        <div className="mt-6 flex flex-wrap gap-3"><Button onClick={() => void refetch()} variant="outline">{t("welcome.retry")}</Button><Button asChild><Link href="/login">{t("signIn")}</Link></Button></div>
      </div>}
      {principal && <>
        <div aria-hidden="true" className="mb-8 inline-flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">{principal.role === "ADMIN" ? <ShieldCheck className="size-6" /> : <Store className="size-6" />}</div>
        <p className="text-sm font-medium text-primary">{t("welcome.signedIn")}</p>
        <h1 className="mt-2 text-4xl font-semibold tracking-tight">{t("welcome.title")}</h1>
        <p className="mt-3 text-base text-muted-foreground">{t.rich("welcome.role", {
          role: t(principal.role === "ADMIN" ? "welcome.admin" : "welcome.merchant"),
          emphasis: (text) => <span className="font-medium text-foreground">{text}</span>,
        })}</p>
        <div className="mt-8 rounded-xl border bg-background p-6">
          <h2 className="font-semibold">{t("welcome.workspaceReady")}</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{t("welcome.workspaceDescription")}</p>
        </div>
      </>}
    </section>
  </main>;
}
