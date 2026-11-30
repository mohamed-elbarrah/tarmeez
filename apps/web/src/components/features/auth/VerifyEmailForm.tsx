"use client";

import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useVerifyEmailMutation } from "@/services/authApi";
import { authValidation, getAuthErrorKey, normalizeOtp } from "./auth-localization";

interface VerifyEmailFormProps { email: string }

export function VerifyEmailForm({ email }: VerifyEmailFormProps) {
  const t = useTranslations("Auth");
  const router = useRouter();
  const [verify, { isLoading, error }] = useVerifyEmailMutation();
  const [code, setCode] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try { const session = await verify({ email, code }).unwrap(); router.replace(session.user.role === "MERCHANT" ? "/dashboard" : "/welcome"); }
    catch { /* Error is rendered from the mutation state. */ }
  }

  return <form onSubmit={handleSubmit} className="space-y-5" {...authValidation(t)}>
    <div className="space-y-2"><label htmlFor="code" className="text-sm font-medium">{t("verifyEmail.code")}</label><input id="code" name="code" type="text" dir="ltr" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" required value={code} onChange={(event) => setCode(normalizeOtp(event.target.value))} placeholder={t("fields.codePlaceholder")} aria-describedby="verify-email-hint" className="h-12 w-full rounded-lg border bg-background px-3.5 text-center font-mono text-lg tracking-[0.4em] outline-none transition placeholder:font-sans placeholder:text-sm placeholder:tracking-normal placeholder:text-muted-foreground/70 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/20" /></div>
    <p id="verify-email-hint" className="text-sm leading-6 text-muted-foreground">{t.rich("verifyEmail.sent", {
      email,
      address: (text) => <bdi dir="ltr" className="wrap-anywhere font-medium text-foreground">{text}</bdi>,
    })}</p>
    {error && <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-3.5 py-3 text-sm text-destructive">{t(getAuthErrorKey(error))}</p>}
    <Button type="submit" disabled={isLoading || code.length !== 6} className="h-11 w-full rounded-lg text-sm">{t(isLoading ? "verifyEmail.submitting" : "verifyEmail.submit")}{!isLoading && <ArrowRight className="ms-2 size-4 rtl:rotate-180" aria-hidden="true" />}</Button>
  </form>;
}
