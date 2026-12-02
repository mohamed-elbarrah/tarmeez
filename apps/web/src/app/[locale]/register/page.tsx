import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { AuthCard } from "@/components/features/auth/AuthCard";
import { RegisterForm } from "@/components/features/auth/RegisterForm";
import { getRouteLocale } from "../_route-locale";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/register">) {
  const locale = await getRouteLocale(params);
  const t = await getTranslations({ locale, namespace: "Auth" });
  return { title: t("metadata.register") };
}

interface RegisterPageProps {
  searchParams: Promise<{ invitationToken?: string | string[] }>;
}

export default async function RegisterPage({
  searchParams,
}: RegisterPageProps) {
  const [t, query] = await Promise.all([getTranslations("Auth"), searchParams]);
  const invitationToken =
    typeof query.invitationToken === "string"
      ? query.invitationToken
      : undefined;
  return (
    <AuthCard
      title={t(invitationToken ? "register.invitedTitle" : "register.title")}
      description={t(
        invitationToken
          ? "register.invitedDescription"
          : "register.description",
      )}
      footer={t.rich("register.haveAccount", {
        link: (text) => (
          <Link
            className="font-medium text-primary hover:underline"
            href="/login"
          >
            {text}
          </Link>
        ),
      })}
    >
      <RegisterForm invitationToken={invitationToken} />
    </AuthCard>
  );
}
