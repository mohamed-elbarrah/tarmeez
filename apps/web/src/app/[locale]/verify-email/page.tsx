import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { AuthCard } from "@/components/features/auth/AuthCard";
import { VerifyEmailForm } from "@/components/features/auth/VerifyEmailForm";
import { getRouteLocale } from "../_route-locale";

export async function generateMetadata({ params }: PageProps<"/[locale]/verify-email">) {
  const locale = await getRouteLocale(params);
  const t = await getTranslations({ locale, namespace: "Auth" });
  return { title: t("metadata.verifyEmail") };
}

interface VerifyEmailPageProps { searchParams: Promise<{ email?: string | string[] }> }

export default async function VerifyEmailPage({ searchParams }: VerifyEmailPageProps) {
  const [t, { email }] = await Promise.all([getTranslations("Auth"), searchParams]);
  const safeEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
  return <AuthCard title={t("verifyEmail.title")} description={t("verifyEmail.description")} footer={t.rich("verifyEmail.wrongEmail", {
    link: (text) => <Link className="font-medium text-primary hover:underline" href="/register">{text}</Link>,
  })}>
    {safeEmail ? <VerifyEmailForm email={safeEmail} /> : <div className="space-y-4"><p className="text-sm leading-6 text-muted-foreground">{t("verifyEmail.missingEmail")}</p><Link href="/register" className="text-sm font-medium text-primary hover:underline">{t("verifyEmail.backToRegister")}</Link></div>}
  </AuthCard>;
}
