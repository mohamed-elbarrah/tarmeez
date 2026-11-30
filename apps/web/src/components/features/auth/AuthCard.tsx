import { Suspense, type ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { Brand } from "@/components/common/Brand";
import { LanguageSwitcher } from "@/components/common/LanguageSwitcher";
import { Link } from "@/i18n/navigation";

interface AuthCardProps {
  title: string;
  description: string;
  children: ReactNode;
  footer: ReactNode;
}

export async function AuthCard({ title, description, children, footer }: AuthCardProps) {
  const t = await getTranslations("Auth");
  return (
    <main className="grid min-h-screen lg:grid-cols-[1fr_1fr]">
      <section className="flex flex-col px-6 py-6 sm:px-10 lg:px-14">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <Brand />
          <Suspense fallback={null}><LanguageSwitcher /></Suspense>
        </header>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-12">
          <div className="mb-8">
            <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{description}</p>
          </div>
          {children}
          <div className="mt-8 text-center text-sm text-muted-foreground">{footer}</div>
        </div>
        <p className="text-xs text-muted-foreground">{t("card.copyright", { year: String(new Date().getFullYear()) })}</p>
      </section>
      <aside className="relative hidden overflow-hidden bg-brand-surface p-12 text-brand-surface-foreground lg:flex lg:flex-col lg:justify-between">
        <div aria-hidden="true" className="absolute -end-28 -top-32 size-[34rem] rounded-full border border-brand-surface-foreground/10" />
        <div aria-hidden="true" className="absolute -end-8 -top-12 size-[24rem] rounded-full border border-brand-surface-foreground/10" />
        <div className="relative z-10 self-end text-xs font-medium ltr:tracking-[0.2em] text-brand-surface-foreground/75">{t("card.tagline")}</div>
        <div className="relative z-10 max-w-lg pb-10">
          <div className="mb-6 h-1 w-12 rounded-full bg-brand-surface-accent" />
          <p className="text-4xl font-medium leading-tight tracking-tight">{t("card.heading")}</p>
          <p className="mt-5 max-w-md text-base leading-7 text-brand-surface-foreground/75">{t("card.description")}</p>
        </div>
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 text-xs text-brand-surface-foreground/75"><span>{t("card.audience")}</span><Link dir="ltr" className="rounded-sm hover:text-brand-surface-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-surface-foreground" href="/">tarmeez.com</Link></div>
      </aside>
    </main>
  );
}
