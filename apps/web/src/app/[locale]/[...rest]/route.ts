import { hasLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { direction } from "@/i18n/locale";
import { getPathname } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";

function escapeHtml(text: string) {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

export async function GET(_request: Request, { params }: RouteContext<"/[locale]/[...rest]">) {
  const { locale: requested } = await params;
  const locale = hasLocale(routing.locales, requested) ? requested : routing.defaultLocale;
  const t = await getTranslations({ locale, namespace: "Routes" });
  const home = getPathname({ href: "/", locale });

  // Send the status and localized HTML together, independently of App Router streaming.
  const html = `<!doctype html>
<html lang="${locale}" dir="${direction(locale)}">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex">
    <title>${escapeHtml(t("metadata.notFound"))}</title>
  </head>
  <body>
    <main>
      <p>404</p>
      <h1>${escapeHtml(t("notFound.title"))}</h1>
      <p>${escapeHtml(t("notFound.description"))}</p>
      <a href="${escapeHtml(home)}">${escapeHtml(t("notFound.backHome"))}</a>
    </main>
  </body>
</html>`;

  return new Response(html, {
    status: 404,
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}
