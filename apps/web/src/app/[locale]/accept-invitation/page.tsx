import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { AuthCard } from "@/components/features/auth/AuthCard";
import { AcceptInvitationForm } from "@/components/features/auth/AcceptInvitationForm";
import { getRouteLocale } from "../_route-locale";

export async function generateMetadata({ params }: PageProps<"/[locale]/accept-invitation">) {
  const locale = await getRouteLocale(params);
  const t = await getTranslations({ locale, namespace: "Auth" });
  return { title: t("metadata.acceptInvitation") };
}

interface AcceptInvitationPageProps {
  searchParams: Promise<{ invitationToken?: string | string[]; token?: string | string[] }>;
}

export default async function AcceptInvitationPage({ searchParams }: AcceptInvitationPageProps) {
  const [t, query] = await Promise.all([getTranslations("Auth"), searchParams]);
  // Emailed links use `token`; registration and the API use `invitationToken`.
  const token = query.invitationToken ?? query.token;
  const invitationToken = typeof token === "string" ? token : undefined;
  const registerHref = invitationToken ? { pathname: "/register" as const, query: { invitationToken } } : "/register";
  return <AuthCard title={t("acceptInvitation.title")} description={t("acceptInvitation.description")} footer={t.rich("newHere", {
    link: (text) => <Link className="font-medium text-primary hover:underline" href={registerHref}>{text}</Link>,
  })}>
    {invitationToken ? <AcceptInvitationForm invitationToken={invitationToken} /> : <p role="alert" className="text-sm text-destructive">{t("acceptInvitation.missingToken")}</p>}
  </AuthCard>;
}
