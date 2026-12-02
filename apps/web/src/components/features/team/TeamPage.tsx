"use client";

import { useId, useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { MailPlus, MoreHorizontal, RefreshCw, ShieldCheck, UserMinus, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState, QueryError, QuerySkeleton } from "@/components/common/QueryState";
import { useGetMerchantProfileQuery, useGetTeamQuery, useGetInvitationsQuery, useInviteTeamMemberMutation, useResendInvitationMutation, useRemoveTeamMemberMutation, useRevokeInvitationMutation } from "@/services/merchantApi";
import { dateLocale, numericLocale } from "@/i18n/locale";
import { useLocalizedApiError } from "@/i18n/use-localized-api-error";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

interface RemovalTarget { kind: "member" | "invitation"; id: string; label: string }

export function TeamPage() {
  const t = useTranslations("Team");
  const locale = useLocale();
  const localizeError = useLocalizedApiError();
  const dateFormatter = new Intl.DateTimeFormat(dateLocale(locale), { dateStyle: "medium" });
  const profile = useGetMerchantProfileQuery();
  const team = useGetTeamQuery();
  const isOwner = profile.data?.role === "OWNER";
  const invitations = useGetInvitationsQuery(undefined, { skip: !isOwner });
  const [selected, setSelected] = useState<RemovalTarget | null>(null);
  const [removeMember, memberState] = useRemoveTeamMemberMutation();
  const [revokeInvitation, invitationState] = useRevokeInvitationMutation();
  const working = memberState.isLoading || invitationState.isLoading;
  const removalError = selected?.kind === "member" ? memberState.error : invitationState.error;

  function selectRemoval(target: RemovalTarget) {
    memberState.reset();
    invitationState.reset();
    setSelected(target);
  }

  async function confirmRemove() {
    if (!selected) return;
    try {
      if (selected.kind === "member") await removeMember(selected.id).unwrap();
      else await revokeInvitation(selected.id).unwrap();
      setSelected(null);
    } catch { /* Error is shown in the confirmation dialog. */ }
  }

  return (
    <div className="space-y-8">
      <PageHeader eyebrow={t("eyebrow")} title={t("title")} description={t("description")} action={isOwner ? <InviteDialog /> : undefined} />
      {profile.isError && <QueryError title={t("permissionsError")} onRetry={() => void profile.refetch()} />}
      {team.isLoading ? <QuerySkeleton rows={4} /> : team.isError ? (
        <QueryError title={t("teamError")} onRetry={() => void team.refetch()} />
      ) : team.data?.length ? (
        <section className="space-y-4" aria-labelledby="team-members-heading">
          <div>
            <h2 id="team-members-heading" className="text-sm font-semibold">{t.rich("members", {
              count: team.data.length.toLocaleString(numericLocale),
              number: (chunks) => <bdi dir="ltr" className="ms-1 text-muted-foreground">{chunks}</bdi>,
            })}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{t("membersDescription")}</p>
          </div>
          <div className="overflow-hidden rounded-xl border bg-card">
            <Table aria-labelledby="team-members-heading">
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead scope="col" className="ps-4 text-start">{t("member")}</TableHead>
                  <TableHead scope="col" className="text-start">{t("role")}</TableHead>
                  <TableHead scope="col" className="text-start">{t("added")}</TableHead>
                  <TableHead scope="col" className="pe-4 text-end">{t("actions")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {team.data.map((member) => (
                  <TableRow key={member.id}>
                    <TableCell className="ps-4">
                      <div className="flex items-center gap-3">
                        <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/10 text-xs font-semibold text-primary"><bdi>{Array.from(member.user.name)[0]?.toUpperCase()}</bdi></span>
                        <div className="max-w-64 whitespace-normal [overflow-wrap:anywhere]">
                          <p className="font-medium"><bdi>{member.user.name}</bdi>{member.user.id === profile.data?.user.id && <span className="ms-2 text-xs text-muted-foreground">{t("you")}</span>}</p>
                          <p className="mt-0.5 text-xs text-muted-foreground"><bdi dir="ltr">{member.user.email}</bdi></p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell><Badge variant={member.role === "OWNER" ? "secondary" : "outline"} className="rounded-full">
                      {member.role === "OWNER" && <ShieldCheck aria-hidden="true" className="size-3" />}{t(member.role === "OWNER" ? "owner" : "viewer")}
                    </Badge></TableCell>
                    <TableCell className="text-muted-foreground"><bdi>{dateFormatter.format(new Date(member.createdAt))}</bdi></TableCell>
                    <TableCell className="pe-4 text-end">
                      {isOwner && member.role === "VIEWER" && <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-destructive" aria-label={t("removeLabel", { name: `\u2068${member.user.name}\u2069` })} onClick={() => selectRemoval({ kind: "member", id: member.id, label: member.user.name })}>
                        <UserMinus aria-hidden="true" className="size-3.5" />{t("remove")}
                      </Button>}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </section>
      ) : <EmptyState title={t("noMembers")} description={t("noMembersDescription")} />}

      {isOwner && (
        <section className="space-y-4" aria-labelledby="team-invitations-heading">
          <div>
            <h2 id="team-invitations-heading" className="text-sm font-semibold">{t("invitations")}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{t("invitationsDescription")}</p>
          </div>
          {invitations.isLoading ? <QuerySkeleton rows={2} /> : invitations.isError ? (
            <QueryError title={t("invitationsError")} onRetry={() => void invitations.refetch()} />
          ) : invitations.data?.length ? (
            <div className="overflow-hidden rounded-xl border bg-card">
              <Table aria-labelledby="team-invitations-heading">
                <TableHeader>
                  <TableRow className="bg-muted/40 hover:bg-muted/40">
                    <TableHead scope="col" className="ps-4 text-start">{t("email")}</TableHead>
                    <TableHead scope="col" className="text-start">{t("access")}</TableHead>
                    <TableHead scope="col" className="text-start">{t("status")}</TableHead>
                    <TableHead scope="col" className="text-start">{t("expires")}</TableHead>
                    <TableHead scope="col" className="pe-4 text-end">{t("actions")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {invitations.data.map((invite) => {
                    const expiry = new Date(invite.expiresAt);
                    const expired = expiry <= new Date();
                    return (
                      <TableRow key={invite.id}>
                        <TableCell className="max-w-64 ps-4 font-medium whitespace-normal [overflow-wrap:anywhere]"><bdi dir="ltr">{invite.email}</bdi></TableCell>
                        <TableCell><Badge variant="outline" className="rounded-full">{t("viewer")}</Badge></TableCell>
                        <TableCell><Badge variant={expired ? "outline" : "secondary"} className="rounded-full">{t(expired ? "expired" : "pending")}</Badge></TableCell>
                        <TableCell className="text-muted-foreground"><bdi>{dateFormatter.format(expiry)}</bdi></TableCell>
                        <TableCell className="pe-4 text-end"><InvitationActions invitationId={invite.id} email={invite.email} expired={expired} onRevoke={() => selectRemoval({ kind: "invitation", id: invite.id, label: invite.email })} /></TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          ) : <EmptyState title={t("noInvitations")} description={t("noInvitationsDescription")} action={<InviteDialog compact />} />}
        </section>
      )}

      {profile.data?.role === "VIEWER" && <div className="rounded-xl border bg-muted/30 p-4 text-sm leading-6 text-muted-foreground">{t("viewerNotice")}</div>}
      <AlertDialog open={!!selected} onOpenChange={(open) => !open && setSelected(null)}>
        <AlertDialogContent>
          <AlertDialogHeader className="sm:group-data-[size=default]/alert-dialog-content:text-start">
            <AlertDialogTitle>{t(selected?.kind === "member" ? "removeTitle" : "revokeTitle")}</AlertDialogTitle>
            <AlertDialogDescription className="[overflow-wrap:anywhere]">
              {selected?.kind === "member" ? t.rich("removeDescription", { name: selected.label, nameTag: (chunks) => <bdi>{chunks}</bdi> })
                : t.rich("revokeDescription", { email: selected?.label ?? "", emailTag: (chunks) => <bdi dir="ltr">{chunks}</bdi> })}
            </AlertDialogDescription>
            {removalError && <p role="alert" className="text-sm text-destructive">{localizeError(removalError)}</p>}
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={working}>{t("cancel")}</AlertDialogCancel>
            <AlertDialogAction asChild><Button variant="destructive" disabled={working} onClick={(event) => { event.preventDefault(); void confirmRemove(); }}>
              {t(working ? "working" : selected?.kind === "member" ? "removeMember" : "revokeInvitation")}
            </Button></AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function InviteDialog({ compact = false }: { compact?: boolean }) {
  const t = useTranslations("Team");
  const localizeError = useLocalizedApiError();
  const formId = useId();
  const emailId = useId();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [invite, { isLoading, error }] = useInviteTeamMemberMutation();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try { await invite({ email: email.trim().toLowerCase() }).unwrap(); setEmail(""); setOpen(false); }
    catch { /* Error is shown in the form. */ }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button className="h-10 rounded-lg" variant={compact ? "outline" : "default"}><MailPlus aria-hidden="true" className="size-4" />{t("invite")}</Button></DialogTrigger>
      <DialogContent showCloseButton={false}>
        <DialogHeader className="pe-8"><DialogTitle>{t("inviteTitle")}</DialogTitle><DialogDescription>{t("inviteDescription")}</DialogDescription></DialogHeader>
        <form id={formId} onSubmit={submit} className="space-y-2">
          <label htmlFor={emailId} className="text-sm font-medium">{t("emailAddress")}</label>
          <Input id={emailId} type="email" dir="ltr" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="teammate@company.com" className="h-11 rounded-lg text-start" />
          {error && <p role="alert" className="pt-1 text-sm text-destructive">{localizeError(error)}</p>}
        </form>
        <DialogFooter>
          <Button type="button" variant="outline" className="rounded-lg" onClick={() => setOpen(false)}>{t("cancel")}</Button>
          <Button type="submit" form={formId} className="rounded-lg" disabled={isLoading || !email.trim()}>{t(isLoading ? "sending" : "send")}</Button>
        </DialogFooter>
        <DialogClose asChild><Button type="button" variant="ghost" size="icon-sm" className="absolute end-2 top-2" aria-label={t("close")}><X aria-hidden="true" /></Button></DialogClose>
      </DialogContent>
    </Dialog>
  );
}

interface InvitationActionsProps { invitationId: string; email: string; expired: boolean; onRevoke: () => void }

function InvitationActions({ invitationId, email, expired, onRevoke }: InvitationActionsProps) {
  const t = useTranslations("Team");
  const localizeError = useLocalizedApiError();
  const [resend, state] = useResendInvitationMutation();
  const emailLabel = `\u2066${email}\u2069`;
  const resendLabel = t(expired ? "resendInvite" : "resend");
  async function resendInvite() { try { await resend(invitationId).unwrap(); } catch { /* Error is shown inline. */ } }

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex items-center justify-end gap-1">
        <Button size="sm" variant="ghost" className="h-8 rounded-lg" aria-label={t("resendLabel", { action: resendLabel, email: emailLabel })} onClick={() => void resendInvite()} disabled={state.isLoading}>
          <RefreshCw aria-hidden="true" className={`size-3.5 ${state.isLoading ? "motion-safe:animate-spin" : ""}`} />{resendLabel}
        </Button>
        <Button size="icon" variant="ghost" className="size-8 text-muted-foreground" aria-label={t("revokeLabel", { email: emailLabel })} onClick={onRevoke}><MoreHorizontal aria-hidden="true" className="size-4" /></Button>
      </div>
      {state.error && <span role="alert" className="max-w-48 whitespace-normal text-end text-[11px] text-destructive">{localizeError(state.error)}</span>}
    </div>
  );
}
