import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { AuthCard } from "@/components/features/auth/AuthCard";
import { ForgotPasswordForm } from "@/components/features/auth/ForgotPasswordForm";
import { getRouteLocale } from "../_route-locale";

export async function generateMetadata({ params }: PageProps<"/[locale]/forgot-password">) {
  const locale = await getRouteLocale(params);
  const t = await getTranslations({ locale, namespace: "Auth" });
  return { title: t("metadata.forgotPassword") };
}

export default async function ForgotPasswordPage({ params }: PageProps<"/[locale]/forgot-password">) {
  setRequestLocale(await getRouteLocale(params));
  const t = await getTranslations("Auth");
  return <AuthCard title={t("forgotPassword.title")} description={t("forgotPassword.description")} footer={<Link className="font-medium text-primary hover:underline" href="/login">{t("backToSignIn")}</Link>}><ForgotPasswordForm /></AuthCard>;
}
