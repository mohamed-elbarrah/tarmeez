import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { AuthCard } from "@/components/features/auth/AuthCard";
import { LoginForm } from "@/components/features/auth/LoginForm";
import { getRouteLocale } from "../_route-locale";

export async function generateMetadata({ params }: PageProps<"/[locale]/login">) {
  const locale = await getRouteLocale(params);
  const t = await getTranslations({ locale, namespace: "Auth" });
  return { title: t("metadata.login") };
}

export default async function LoginPage({ params }: PageProps<"/[locale]/login">) {
  setRequestLocale(await getRouteLocale(params));
  const t = await getTranslations("Auth");
  return <AuthCard title={t("login.title")} description={t("login.description")} footer={t.rich("newHere", {
    link: (text) => <Link className="font-medium text-primary hover:underline" href="/register">{text}</Link>,
  })}><LoginForm /></AuthCard>;
}
