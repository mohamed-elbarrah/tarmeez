import { getTranslations } from "next-intl/server";
import { WelcomePanel } from "@/components/features/auth/WelcomePanel";
import { getRouteLocale } from "../_route-locale";

export async function generateMetadata({ params }: PageProps<"/[locale]/welcome">) {
  const locale = await getRouteLocale(params);
  const t = await getTranslations({ locale, namespace: "Auth" });
  return { title: t("metadata.welcome") };
}

export default function WelcomePage() {
  return <WelcomePanel />;
}
