"use client";

import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useRegisterMutation } from "@/services/authApi";
import { authValidation, getAuthErrorKey } from "./auth-localization";

interface RegisterFormProps { invitationToken?: string }

export function RegisterForm({ invitationToken }: RegisterFormProps) {
  const t = useTranslations("Auth");
  const router = useRouter();
  const [register, { isLoading, error }] = useRegisterMutation();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      const result = await register({ name: name.trim(), email: email.trim().toLowerCase(), password, ...(invitationToken ? { invitationToken } : {}) }).unwrap();
      if (result.emailVerificationRequired) router.push({ pathname: "/verify-email", query: { email: email.trim().toLowerCase() } });
    } catch { /* Error is rendered from the mutation state. */ }
  }

  return (
    <form className="space-y-4" onSubmit={handleSubmit} {...authValidation(t)}>
      <div className="space-y-2"><label htmlFor="name" className="text-sm font-medium">{t("register.name")}</label><input id="name" name="name" type="text" dir="auto" autoComplete="name" maxLength={120} required value={name} onChange={(event) => setName(event.target.value)} placeholder={t("register.namePlaceholder")} className="h-11 w-full rounded-lg border bg-background px-3.5 text-sm outline-none transition placeholder:text-muted-foreground/70 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/20" /></div>
      <div className="space-y-2"><label htmlFor="email" className="text-sm font-medium">{t("register.workEmail")}</label><input id="email" name="email" type="email" dir="ltr" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@company.com" className="h-11 w-full rounded-lg border bg-background px-3.5 text-sm outline-none transition placeholder:text-muted-foreground/70 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/20" /></div>
      <div className="space-y-2"><label htmlFor="password" className="text-sm font-medium">{t("fields.password")}</label><input id="password" name="password" type="password" dir="ltr" autoComplete="new-password" minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} placeholder={t("fields.passwordPlaceholder")} aria-describedby="register-password-hint" className="h-11 w-full rounded-lg border bg-background px-3.5 text-sm outline-none transition placeholder:text-muted-foreground/70 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/20" /><p id="register-password-hint" className="text-xs text-muted-foreground">{t("validation.password")}</p></div>
      {error && <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-3.5 py-3 text-sm text-destructive">{t(getAuthErrorKey(error))}</p>}
      <Button type="submit" disabled={isLoading || !name.trim() || !email.trim() || password.length < 8} className="h-11 w-full rounded-lg text-sm">{t(isLoading ? "register.submitting" : "register.submit")}{!isLoading && <ArrowRight className="ms-2 size-4 rtl:rotate-180" aria-hidden="true" />}</Button>
      <p className="px-2 text-center text-xs leading-5 text-muted-foreground">{t("register.verifyHint")}</p>
    </form>
  );
}
