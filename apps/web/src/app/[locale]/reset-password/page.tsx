import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { AuthCard } from "@/components/features/auth/AuthCard";
import { ResetPasswordForm } from "@/components/features/auth/ResetPasswordForm";
import { getRouteLocale } from "../_route-locale";

export async function generateMetadata({ params }: PageProps<"/[locale]/reset-password">) {
  const locale = await getRouteLocale(params);
  const t = await getTranslations({ locale, namespace: "Auth" });
  return { title: t("metadata.resetPassword") };
}

interface ResetPasswordPageProps { searchParams: Promise<{ email?: string | string[] }> }

export default async function ResetPasswordPage({ searchParams }: ResetPasswordPageProps) {
  const [t, { email }] = await Promise.all([getTranslations("Auth"), searchParams]);
  const initialEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
  return <AuthCard title={t("resetPassword.title")} description={t("resetPassword.description")} footer={<Link className="font-medium text-primary hover:underline" href="/login">{t("backToSignIn")}</Link>}><ResetPasswordForm initialEmail={initialEmail} /></AuthCard>;
}
