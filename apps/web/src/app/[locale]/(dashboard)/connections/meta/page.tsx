import { redirect } from "@/i18n/navigation";
import { getRouteLocale } from "../../../_route-locale";
import { routeMetadata } from "../../../_route-metadata";

export function generateMetadata({ params }: PageProps<"/[locale]/connections/meta">) {
  return routeMetadata(params, "metaConnection");
}

export default async function MetaConnectionPage({ params, searchParams }: PageProps<"/[locale]/connections/meta">) {
  const [locale, query] = await Promise.all([getRouteLocale(params), searchParams]);
  return redirect({ href: { pathname: "/connections", query }, locale });
}
