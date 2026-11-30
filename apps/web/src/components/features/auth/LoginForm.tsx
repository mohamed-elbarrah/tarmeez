"use client";

import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { ArrowRight, LockKeyhole } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLoginMutation } from "@/services/authApi";
import { authValidation, getAuthErrorKey } from "./auth-localization";

export function LoginForm() {
  const t = useTranslations("Auth");
  const router = useRouter();
  const [login, { isLoading, error }] = useLoginMutation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      const session = await login({ email: email.trim().toLowerCase(), password }).unwrap();
      router.replace(session.user.role === "MERCHANT" ? "/dashboard" : "/welcome");
    } catch { /* Error is rendered from the mutation state. */ }
  }

  return (
    <form className="space-y-5" onSubmit={handleSubmit} {...authValidation(t)}>
      <div className="space-y-2"><label htmlFor="email" className="text-sm font-medium">{t("fields.email")}</label><input id="email" name="email" type="email" dir="ltr" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@company.com" className="h-11 w-full rounded-lg border bg-background px-3.5 text-sm outline-none transition placeholder:text-muted-foreground/70 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/20" /></div>
      <div className="space-y-2"><div className="flex flex-wrap items-center justify-between gap-2"><label htmlFor="password" className="text-sm font-medium">{t("fields.password")}</label><Link href="/forgot-password" className="text-xs font-medium text-primary hover:underline">{t("forgotPassword.title")}</Link></div><input id="password" name="password" type="password" dir="ltr" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} className="h-11 w-full rounded-lg border bg-background px-3.5 text-sm outline-none transition focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/20" /></div>
      {error && <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-3.5 py-3 text-sm text-destructive">{t(getAuthErrorKey(error))}</p>}
      <Button type="submit" disabled={isLoading || !email.trim() || !password} className="h-11 w-full rounded-lg text-sm">{t(isLoading ? "login.submitting" : "signIn")}{!isLoading && <ArrowRight className="ms-2 size-4 rtl:rotate-180" aria-hidden="true" />}</Button>
      <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground"><LockKeyhole className="size-3.5 shrink-0" aria-hidden="true" />{t("login.secure")}</p>
    </form>
  );
}
