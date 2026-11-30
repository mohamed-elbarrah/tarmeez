"use client";

import { useState } from "react";
import { ExternalLink, LoaderCircle, Megaphone } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useStartMetaConnectionMutation } from "@/services/adsApi";
import { ConnectionApiError, ConnectionDialogClose } from "./ConnectionUi";

interface ConnectMetaDialogProps { open: boolean; onOpenChange: (open: boolean) => void }

export function ConnectMetaDialog({ open, onOpenChange }: ConnectMetaDialogProps) {
  const t = useTranslations("Connections");
  const [start, state] = useStartMetaConnectionMutation();
  const [popupBlocked, setPopupBlocked] = useState(false);

  async function connect() {
    const popup = window.open("about:blank", "meta-ads-connection");
    try {
      const result = await start().unwrap();
      if (popup && !popup.closed) popup.location.replace(result.authorizationUrl);
      else setPopupBlocked(true);
    } catch {
      popup?.close();
    }
  }

  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent showCloseButton={false} className="gap-5 sm:max-w-lg">
    <DialogHeader><div className="mb-1 grid size-10 place-items-center rounded-xl bg-primary/10 text-primary"><Megaphone className="size-5" /></div><DialogTitle>{t("metaDialog.title")}</DialogTitle><DialogDescription>{t("metaDialog.description")}</DialogDescription></DialogHeader>
    {state.error && <ConnectionApiError error={state.error} className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive" />}
    {popupBlocked && <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm">{t("metaDialog.blocked")}</p>}
    <DialogFooter><Button type="button" className="min-h-11 rounded-lg" disabled={state.isLoading} onClick={() => void connect()}>{state.isLoading ? <><LoaderCircle className="size-4 motion-safe:animate-spin" />{t("common.starting")}</> : <><ExternalLink className="size-4" />{t("metaDialog.continue")}</>}</Button><Button type="button" variant="ghost" className="min-h-11 rounded-lg" onClick={() => onOpenChange(false)}>{t("common.cancel")}</Button></DialogFooter>
    <ConnectionDialogClose />
  </DialogContent></Dialog>;
}
