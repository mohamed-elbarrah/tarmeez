"use client";

import { useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Building2, Check, LockKeyhole } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/common/PageHeader";
import { QueryError, QuerySkeleton } from "@/components/common/QueryState";
import { useGetMerchantProfileQuery, useUpdateMerchantNameMutation } from "@/services/merchantApi";
import { dateLocale, numericLocale } from "@/i18n/locale";
import { useLocalizedApiError } from "@/i18n/use-localized-api-error";

const MAX_NAME_LENGTH = 120;

export function SettingsPage() {
  const t = useTranslations("Settings");
  const locale = useLocale();
  const localizeError = useLocalizedApiError();
  const { data: profile, isLoading, isError, refetch } = useGetMerchantProfileQuery();
  const [updateName, mutation] = useUpdateMerchantNameMutation();
  const [name, setName] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const owner = profile?.role === "OWNER";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!profile) return;
    try { await updateName({ name: (name ?? profile.merchant.name).trim() }).unwrap(); setSaved(true); }
    catch { setSaved(false); }
  }

  if (isLoading || isError || !profile) return (
    <div className="space-y-6">
      <PageHeader title={t("title")} description={t("summary")} />
      {isLoading ? <QuerySkeleton rows={3} /> : <QueryError title={t("loadError")} onRetry={() => void refetch()} />}
    </div>
  );

  const workspaceName = name ?? profile.merchant.name;
  const active = profile.merchant.status === "ACTIVE";
  const memberSince = new Intl.DateTimeFormat(dateLocale(locale), { dateStyle: "long" }).format(new Date(profile.createdAt));

  return (
    <div className="space-y-8">
      <PageHeader eyebrow={t("eyebrow")} title={t("title")} description={t("description")} />
      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/8 text-primary"><Building2 aria-hidden="true" className="size-5" /></span>
            <div><CardTitle>{t("workspaceProfile")}</CardTitle><CardDescription>{t("workspaceProfileDescription")}</CardDescription></div>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="max-w-xl space-y-4">
            <div className="space-y-2">
              <label htmlFor="workspaceName" className="text-sm font-medium">{t("workspaceName")}</label>
              <Input id="workspaceName" dir="auto" aria-describedby="workspaceNameHint" value={workspaceName} onChange={(event) => { setName(event.target.value); setSaved(false); }} maxLength={MAX_NAME_LENGTH} required disabled={!owner} className="h-11 rounded-lg" />
              <p id="workspaceNameHint" className="text-xs text-muted-foreground">{t("nameHint", { limit: MAX_NAME_LENGTH.toLocaleString(numericLocale) })}</p>
            </div>
            {owner ? (
              <div className="flex flex-wrap items-center gap-3">
                <Button type="submit" className="h-10 rounded-lg" disabled={mutation.isLoading || !workspaceName.trim() || workspaceName.trim() === profile.merchant.name}>{t(mutation.isLoading ? "saving" : "save")}</Button>
                {saved && <p role="status" className="inline-flex items-center gap-1.5 text-sm text-emerald-700"><Check aria-hidden="true" className="size-4" />{t("nameUpdated")}</p>}
              </div>
            ) : (
              <p className="flex items-center gap-2 rounded-lg bg-muted/60 p-3 text-xs text-muted-foreground"><LockKeyhole aria-hidden="true" className="size-4 shrink-0" />{t("ownerOnly")}</p>
            )}
            {mutation.error && <p role="alert" className="text-sm text-destructive">{localizeError(mutation.error)}</p>}
          </form>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>{t("account")}</CardTitle><CardDescription>{t("accountDescription")}</CardDescription></CardHeader>
        <CardContent className="grid gap-5 sm:grid-cols-2">
          <Detail label={t("name")} value={profile.user.name} />
          <Detail label={t("email")} value={profile.user.email} dir="ltr" />
          <div><p className="text-xs text-muted-foreground">{t("role")}</p><Badge variant={owner ? "secondary" : "outline"} className="mt-2 rounded-full">{t(owner ? "owner" : "viewer")}</Badge></div>
          <div><p className="text-xs text-muted-foreground">{t("status")}</p><Badge variant={active ? "secondary" : "destructive"} className="mt-2 rounded-full">{t(active ? "active" : "suspended")}</Badge></div>
          <Detail label={t("memberSince")} value={memberSince} />
        </CardContent>
      </Card>
    </div>
  );
}

interface DetailProps { label: string; value: string; dir?: "auto" | "ltr" }

function Detail({ label, value, dir = "auto" }: DetailProps) {
  return <div className="min-w-0"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1.5 text-sm font-medium [overflow-wrap:anywhere]"><bdi dir={dir}>{value}</bdi></p></div>;
}
