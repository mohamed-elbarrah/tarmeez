"use client";

import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { useResetPasswordMutation } from "@/services/authApi";
import { authValidation, getAuthErrorKey, normalizeOtp } from "./auth-localization";
import { Button } from "@/components/ui/button";

interface ResetPasswordFormProps { initialEmail: string }

export function ResetPasswordForm({ initialEmail }: ResetPasswordFormProps) {
  const t = useTranslations("Auth");
  const router = useRouter();
  const [resetPassword, { isLoading, error }] = useResetPasswordMutation();
  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [done, setDone] = useState(false);
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try { await resetPassword({ email: email.trim().toLowerCase(), code, newPassword }).unwrap(); setDone(true); }
    catch { /* Error is rendered from the mutation state. */ }
  }
  if (done) return <div role="status" className="space-y-4"><p className="rounded-lg border border-primary/20 bg-primary/5 p-4 text-sm leading-6">{t("resetPassword.done")}</p><Button type="button" className="h-11 w-full rounded-lg" onClick={() => router.replace("/login")}>{t("resetPassword.continue")}</Button></div>;
  return <form onSubmit={handleSubmit} className="space-y-4" {...authValidation(t)}>
    <div className="space-y-2"><label htmlFor="email" className="text-sm font-medium">{t("fields.email")}</label><input id="email" type="email" dir="ltr" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} className="h-11 w-full rounded-lg border bg-background px-3.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/20" /></div>
    <div className="space-y-2"><label htmlFor="code" className="text-sm font-medium">{t("resetPassword.code")}</label><input id="code" type="text" dir="ltr" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" required value={code} onChange={(event) => setCode(normalizeOtp(event.target.value))} placeholder={t("fields.codePlaceholder")} className="h-11 w-full rounded-lg border bg-background px-3.5 text-sm outline-none placeholder:text-muted-foreground/70 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/20" /></div>
    <div className="space-y-2"><label htmlFor="newPassword" className="text-sm font-medium">{t("resetPassword.newPassword")}</label><input id="newPassword" type="password" dir="ltr" autoComplete="new-password" minLength={8} required value={newPassword} onChange={(event) => setNewPassword(event.target.value)} placeholder={t("fields.passwordPlaceholder")} aria-describedby="reset-password-hint" className="h-11 w-full rounded-lg border bg-background px-3.5 text-sm outline-none placeholder:text-muted-foreground/70 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/20" /><p id="reset-password-hint" className="text-xs text-muted-foreground">{t("resetPassword.passwordHint")}</p></div>
    {error && <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-3.5 py-3 text-sm text-destructive">{t(getAuthErrorKey(error))}</p>}
    <Button type="submit" disabled={isLoading || !email.trim() || code.length !== 6 || newPassword.length < 8} className="h-11 w-full rounded-lg">{t(isLoading ? "resetPassword.submitting" : "resetPassword.submit")}</Button>
    <div className="text-center"><Link href="/forgot-password" className="text-xs font-medium text-primary hover:underline">{t("resetPassword.anotherCode")}</Link></div>
  </form>;
}
