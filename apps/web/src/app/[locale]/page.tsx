import { ArrowRight, BarChart3, Boxes, Layers3, ShoppingBag } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { LanguageSwitcher } from "@/components/common/LanguageSwitcher";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

const highlights = [
  { icon: ShoppingBag, key: "store" },
  { icon: BarChart3, key: "insights" },
  { icon: Boxes, key: "context" },
] as const;

const chartBars = [
  "h-[35%]", "h-[52%]", "h-[44%]", "h-[70%]", "h-[57%]", "h-[84%]",
  "h-[63%]", "h-[95%]", "h-[74%]", "h-full", "h-[78%]", "h-[88%]",
];

export default async function HomePage() {
  const t = await getTranslations("Landing");

  return (
    <main className="min-h-screen overflow-hidden bg-background">
      <header className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-x-3 gap-y-4 px-6 py-6 sm:px-10">
        <Link href="/" className="inline-flex items-center gap-2.5 font-semibold tracking-tight" aria-label={t("nav.home")}>
          <span className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground">
            <Layers3 className="size-5" aria-hidden="true" />
          </span>
          <span className="text-xl">tarmeez</span>
        </Link>
        <nav aria-label={t("nav.account")} className="flex flex-wrap items-center gap-2 sm:gap-3">
          <LanguageSwitcher />
          <Link href="/login" className="hidden text-sm font-medium text-muted-foreground transition-colors hover:text-foreground sm:inline-flex">
            {t("nav.signIn")}
          </Link>
          <Button asChild className="h-10 rounded-lg px-4">
            <Link href="/register">
              {t("nav.createAccount")}
              <ArrowRight className="ms-2 size-4 rtl:-scale-x-100" aria-hidden="true" />
            </Link>
          </Button>
        </nav>
      </header>
      <section className="relative mx-auto grid max-w-7xl items-center gap-14 px-6 pb-20 pt-12 sm:px-10 sm:pb-28 sm:pt-20 lg:grid-cols-[1.05fr_.95fr]">
        <div aria-hidden="true" className="pointer-events-none absolute -start-56 top-4 size-[30rem] rounded-full bg-primary/5 blur-3xl" />
        <div className="relative">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1.5 text-xs font-medium text-muted-foreground">
            <span className="size-2 shrink-0 rounded-full bg-primary" />
            {t("hero.eyebrow")}
          </div>
          <h1 className="max-w-2xl text-5xl font-semibold leading-[1.08] tracking-[-0.045em] rtl:leading-tight rtl:tracking-normal sm:text-6xl lg:text-7xl">
            {t.rich("hero.title", { accent: (chunks) => <span className="text-primary">{chunks}</span> })}
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-8 text-muted-foreground">{t("hero.description")}</p>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <Button asChild size="lg" className="h-12 rounded-lg px-6 text-sm">
              <Link href="/register">
                {t("hero.getStarted")}
                <ArrowRight className="ms-2 size-4 rtl:-scale-x-100" aria-hidden="true" />
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg" className="h-12 rounded-lg px-6 text-sm">
              <Link href="/login">{t("hero.signIn")}</Link>
            </Button>
          </div>
          <p className="mt-5 text-xs text-muted-foreground">{t("hero.note")}</p>
        </div>
        <div className="relative mx-auto w-full max-w-xl">
          <div className="absolute -inset-5 rounded-[2rem] bg-linear-to-br from-primary/10 via-transparent to-primary/20 blur-xl rtl:bg-linear-to-bl" />
          <div className="relative rounded-2xl border bg-card p-5 shadow-xl shadow-foreground/[0.06] sm:p-7">
            <div className="flex items-center justify-between gap-3 border-b pb-5">
              <div>
                <p className="text-sm font-semibold">{t("preview.title")}</p>
                <p className="mt-1 text-xs text-muted-foreground">{t("preview.description")}</p>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
                <span className="size-1.5 rounded-full bg-emerald-500" />
                {t("preview.connected")}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3 py-5">
              <div className="rounded-xl bg-muted/70 p-4">
                <p className="text-xs text-muted-foreground">{t("preview.orders.label")}</p>
                <p className="mt-2 text-2xl font-semibold tracking-tight rtl:tracking-normal">{t("preview.orders.value")}</p>
                <p className="mt-1 text-xs text-muted-foreground">{t("preview.orders.caption")}</p>
              </div>
              <div className="rounded-xl bg-muted/70 p-4">
                <p className="text-xs text-muted-foreground">{t("preview.products.label")}</p>
                <p className="mt-2 text-2xl font-semibold tracking-tight rtl:tracking-normal">{t("preview.products.value")}</p>
                <p className="mt-1 text-xs text-muted-foreground">{t("preview.products.caption")}</p>
              </div>
            </div>
            <div className="rounded-xl border p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium">{t("preview.chart.title")}</p>
                <span className="text-xs text-muted-foreground">{t("preview.chart.status")}</span>
              </div>
              {/* Keep the sample series and its captions in their original plotting order. */}
              <div dir="ltr">
                <div role="img" aria-label={t("preview.chart.label")} className="mt-5 flex h-24 items-end gap-2">
                  {chartBars.map((height) => (
                    <div key={height} className={`flex-1 rounded-t-sm bg-primary/20 ${height}`}>
                      <div className="h-2/3 rounded-t-sm bg-primary/70" />
                    </div>
                  ))}
                </div>
                <div className="mt-3 flex justify-between text-[10px] text-muted-foreground">
                  <span dir="auto">{t("preview.chart.products")}</span>
                  <span dir="auto">{t("preview.chart.orders")}</span>
                  <span dir="auto">{t("preview.chart.customers")}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
      <section className="border-t bg-muted/30">
        <div className="mx-auto grid max-w-7xl gap-8 px-6 py-14 sm:px-10 md:grid-cols-3 md:py-16">
          {highlights.map(({ icon: Icon, key }) => (
            <div key={key} className="flex gap-4">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl border bg-background text-primary">
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-sm font-semibold">{t(`highlights.${key}.title`)}</h2>
                <p className="mt-2 max-w-xs text-sm leading-6 text-muted-foreground">{t(`highlights.${key}.text`)}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
      <footer className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-6 py-6 text-xs text-muted-foreground sm:px-10">
        <bdi dir="ltr">{t("footer.copyright", { year: String(new Date().getFullYear()) })}</bdi>
        <span>{t("footer.tagline")}</span>
      </footer>
    </main>
  );
}
