"use client";

import { hasLocale, useLocale, useTranslations } from "next-intl";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { locales } from "@/i18n/locale";
import { usePathname, useRouter } from "@/i18n/navigation";

const tabStyle = "h-full min-w-11 cursor-pointer rounded-md border-0 px-3 text-xs font-semibold text-primary focus-visible:z-10 focus-visible:ring-inset data-active:bg-primary data-active:text-primary-foreground dark:data-active:bg-primary dark:data-active:text-primary-foreground";

export function LanguageSwitcher() {
  const locale = useLocale();
  const t = useTranslations("LocaleSwitcher");
  const pathname = usePathname();
  const router = useRouter();
  return (
    <Tabs value={locale} dir="ltr" activationMode="manual"
      onValueChange={(nextLocale) => {
        if (!hasLocale(locales, nextLocale) || nextLocale === locale) return;
        const { search, hash } = window.location;
        router.replace(`${pathname}${search}${hash}`, { locale: nextLocale, scroll: false });
      }}>
      <TabsList aria-label={t("label")} className="group-data-horizontal/tabs:h-9 rounded-lg border border-primary bg-background p-0.5">
        <TabsTrigger value="en" lang="en" aria-label="English" aria-controls={undefined} className={tabStyle}>EN</TabsTrigger>
        <TabsTrigger value="ar" lang="ar" aria-controls={undefined} className={tabStyle}>العربية</TabsTrigger>
      </TabsList>
    </Tabs>
  );
}
