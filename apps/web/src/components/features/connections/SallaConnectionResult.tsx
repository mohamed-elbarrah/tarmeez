"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { AlertCircle, CheckCircle2, Clock3, Store, XCircle } from "lucide-react";
import { connectionsApi, useGetSallaIntentStatusQuery } from "@/services/connectionsApi";
import { useAppDispatch } from "@/store/hooks";
import { Button } from "@/components/ui/button";
import { ConnectionQueryError, ConnectionSkeleton } from "./ConnectionUi";
import { safeUuidRouteSegment } from "@/lib/safe-route-segment";
import { publishSallaConnectionTerminal } from "@/lib/salla-connection-events";
import type { SallaIntentStatus } from "@/types/merchant.types";

const MAX_POLLING_MS = 30_000;
const MAX_RECHECKS = 3;

export function SallaConnectionResult() {
  const t = useTranslations("Connections");
  const router = useRouter();
  const searchParams = useSearchParams();
  const dispatch = useAppDispatch();
  const rawIntentId = searchParams.get("intentId") ?? "";
  const intentId = safeUuidRouteSegment(rawIntentId);
  const callbackStatus = searchParams.get("status")?.toUpperCase();
  const callbackReason = searchParams.get("reason");
  const callbackFailed = callbackStatus === "FAILED" || callbackStatus === "EXPIRED" || callbackStatus === "CANCELLED";
  const [pollingActive, setPollingActive] = useState(true);
  const [expiredAt, setExpiredAt] = useState(false);
  const [confirmationTimedOut, setConfirmationTimedOut] = useState(false);
  const [recheckCount, setRecheckCount] = useState(0);
  const invalidatedIntentId = useRef<string | null>(null);
  const intentQuery = useGetSallaIntentStatusQuery(intentId ?? "", {
    skip: !intentId || callbackFailed,
    refetchOnMountOrArgChange: true,
  });
  const refetchIntent = intentQuery.refetch;
  const intent = intentQuery.data;
  const intentStatus = intent?.status;
  const expired = intent?.status === "EXPIRED" || expiredAt;
  const terminal = intentStatus === "COMPLETED" || intentStatus === "FAILED" || intentStatus === "EXPIRED" || intentStatus === "CANCELLED" || expired;

  useEffect(() => {
    if (!intentId || !callbackFailed || !isTerminalStatus(callbackStatus)) return;
    publishSallaConnectionTerminal({ intentId, status: callbackStatus });
  }, [callbackFailed, callbackStatus, intentId]);

  useEffect(() => {
    if (!intentId || !isTerminalStatus(intentStatus) || callbackFailed) return;
    publishSallaConnectionTerminal({ intentId, status: intentStatus });
  }, [callbackFailed, intentId, intentStatus]);

  useEffect(() => {
    if (terminal) return;
    const timer = window.setTimeout(() => {
      setPollingActive(false);
      setConfirmationTimedOut(true);
    }, MAX_POLLING_MS);
    return () => window.clearTimeout(timer);
  }, [rawIntentId, terminal, recheckCount]);

  useEffect(() => {
    if (!intentId || !intent || terminal || !pollingActive) return;
    const timer = window.setTimeout(() => void refetchIntent(), 2000);
    return () => window.clearTimeout(timer);
  }, [intent, intentId, pollingActive, refetchIntent, terminal]);

  useEffect(() => {
    if (!intentId || intentStatus !== "COMPLETED" || invalidatedIntentId.current === intentId) return;
    invalidatedIntentId.current = intentId;
    dispatch(connectionsApi.util.invalidateTags(["Connection"]));
  }, [dispatch, intentId, intentStatus]);

  useEffect(() => {
    if (!intent || expiredAt) return;
    const remaining = new Date(intent.expiresAt).getTime() - Date.now();
    const timer = window.setTimeout(() => setExpiredAt(true), Math.max(0, remaining));
    return () => window.clearTimeout(timer);
  }, [expiredAt, intent]);

  function goBack() {
    router.replace("/connections");
  }

  function retryConfirmation() {
    if (recheckCount >= MAX_RECHECKS) return;
    setRecheckCount((count) => count + 1);
    setConfirmationTimedOut(false);
    setPollingActive(true);
    void refetchIntent();
  }

  const back = { onClick: goBack, label: t("common.back") };
  const retryLimitReached = recheckCount >= MAX_RECHECKS;
  if (callbackStatus === "CANCELLED") return <ResultState icon={<XCircle />} title={t("sallaResult.cancelled.title")} description={t("sallaResult.cancelled.description")} action={back} />;
  if (callbackStatus === "EXPIRED") return <ResultState icon={<Clock3 />} title={t("sallaResult.expired.title")} description={t("sallaResult.expired.description")} action={back} />;
  if (callbackStatus === "FAILED") return <ResultState icon={<AlertCircle />} title={t("sallaResult.failed.title")} description={t(callbackFailureKey(callbackReason))} action={back} />;
  if (!intentId) return <ResultState icon={<AlertCircle />} title={t("sallaResult.missing.title")} description={t("sallaResult.missing.description")} action={back} />;
  if (intentQuery.isError) return <main className="mx-auto max-w-xl px-6 py-16"><ConnectionQueryError title={t("sallaResult.verifyError")} onRetry={() => void refetchIntent()} /><Button variant="ghost" className="mt-4" onClick={goBack}>{back.label}</Button></main>;
  if (intentQuery.isLoading || !intent) return <main className="mx-auto max-w-xl px-6 py-16"><ConnectionSkeleton rows={2} /><p className="mt-3 text-center text-xs text-muted-foreground">{t("sallaResult.verifying")}</p></main>;
  if (intent.status === "COMPLETED") return <ResultState icon={<CheckCircle2 />} title={t("sallaDialog.states.completed.title")} description={t(callbackReason === "sync_failed" ? "sallaResult.syncFailed" : "sallaDialog.states.completed.description")} action={back} success />;
  if (intent.status === "FAILED") return <ResultState icon={<AlertCircle />} title={t("sallaResult.failed.title")} description={t("sallaResult.failed.description")} action={back} />;
  if (intent.status === "CANCELLED") return <ResultState icon={<XCircle />} title={t("sallaResult.cancelled.title")} description={t("sallaResult.cancelled.description")} action={back} />;
  if (expired) return <ResultState icon={<Clock3 />} title={t("sallaResult.expired.title")} description={t("sallaResult.expired.description")} action={back} />;
  if (confirmationTimedOut) return <ResultState icon={<Clock3 />} title={t("sallaResult.timedOut.title")} description={t("sallaResult.timedOut.description")} action={{ onClick: retryConfirmation, label: t(retryLimitReached ? "sallaResult.retryLimit" : "common.checkAgain"), disabled: retryLimitReached }} secondaryAction={back} />;
  return <ResultState icon={<Store />} title={t("sallaResult.waiting.title")} description={t("sallaResult.waiting.description")} />;
}

function callbackFailureKey(reason: string | null) {
  if (reason === "workspace_owner_required") return "sallaResult.failureReasons.workspaceOwner";
  if (reason === "state_invalid") return "sallaResult.failureReasons.invalidState";
  if (reason === "ownership_conflict") return "sallaResult.failureReasons.ownershipConflict";
  if (reason === "not_configured") return "sallaResult.failureReasons.notConfigured";
  return "sallaResult.failed.description";
}

function isTerminalStatus(status: string | undefined): status is Extract<SallaIntentStatus, "COMPLETED" | "FAILED" | "EXPIRED" | "CANCELLED"> {
  return status === "COMPLETED" || status === "FAILED" || status === "EXPIRED" || status === "CANCELLED";
}

interface ResultAction { label: string; onClick: () => void; disabled?: boolean }

function ResultState({ icon, title, description, action, secondaryAction, success = false }: { icon: React.ReactNode; title: string; description: string; action?: ResultAction; secondaryAction?: ResultAction; success?: boolean }) {
  return <main className="mx-auto flex min-h-[50vh] max-w-xl items-center justify-center px-6"><section className="w-full rounded-2xl border bg-card p-8 text-center shadow-sm"><span className={`mx-auto grid size-12 place-items-center rounded-full ${success ? "bg-emerald-500/10 text-emerald-600" : "bg-primary/10 text-primary"}`}>{icon}</span><h1 className="mt-5 text-lg font-semibold">{title}</h1><p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">{description}</p><div className="mt-6 flex flex-wrap justify-center gap-2">{action && <Button className="min-h-11 rounded-lg" onClick={action.onClick} disabled={action.disabled}>{action.label}</Button>}{secondaryAction && <Button variant="ghost" className="min-h-11 rounded-lg" onClick={secondaryAction.onClick}>{secondaryAction.label}</Button>}</div></section></main>;
}
