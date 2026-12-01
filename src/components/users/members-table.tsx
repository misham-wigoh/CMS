"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Mail, MoreHorizontal, UserPlus, Users } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { RoleBadge, StatusBadge } from "@/components/ui/badge";
import { Avatar, EmptyState } from "@/components/ui/feedback";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { Field, Input, Select } from "@/components/ui/form";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { FieldLabel } from "@/components/ui/form";
import { Checkbox } from "@/components/ui/controls";
import { Spinner } from "@/components/ui/feedback";
import { useApi, useWorkspace } from "@/components/dashboard/workspace-provider";
import { ROLE_DESCRIPTIONS, canManageRole, hasPermission } from "@/lib/permissions";
import { formatDate, getErrorMessage } from "@/lib/utils";
import type { Role, WorkspaceMember } from "@/types";

export function MembersTable({
  members,
  environments,
  embedded = false,
}: {
  members: WorkspaceMember[];
  environments: Array<{ id: string; name: string }>;
  embedded?: boolean;
}) {
  const router = useRouter();
  const api = useApi();
  const { workspace, actor, role } = useWorkspace();
  const [inviteOpen, setInviteOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<Role>("editor");
  const [inviting, setInviting] = useState(false);
  const [inviteNote, setInviteNote] = useState<string | null>(null);
  const [inviteEnvironmentIds, setInviteEnvironmentIds] = useState<string[]>([]);
  const [removeTarget, setRemoveTarget] = useState<WorkspaceMember | null>(null);

  const canInvite = hasPermission(role, "members.invite");
  const canUpdate = hasPermission(role, "members.update");
  const canRemove = hasPermission(role, "members.remove");
  const active = members.filter((member) => member.status === "active");
  const invited = members.filter((member) => member.status === "invited");

  async function invite() {
    setInviting(true);
    setInviteNote(null);
    try {
      const response = await api<{ member: WorkspaceMember; isNewUser: boolean }>(
        "/api/v1/members",
        { method: "POST", json: { email, role: inviteRole, environmentIds: inviteEnvironmentIds } },
      );
      setInviteNote(
        response.data.isNewUser
          ? "Invitation created. It activates automatically when that email registers."
          : "Member added to the workspace.",
      );
      setEmail("");
      toast.success(response.data.isNewUser ? "Invitation created" : "Member added");
      router.refresh();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setInviting(false);
    }
  }

  async function changeRole(member: WorkspaceMember, nextRole: Role) {
    try {
      await api(`/api/v1/members/${member.id}`, {
        method: "PATCH",
        json: { role: nextRole },
      });
      toast.success(`${member.name}'s role updated`);
      router.refresh();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  async function remove() {
    if (!removeTarget) return;
    await api(`/api/v1/members/${removeTarget.id}`, { method: "DELETE" });
    toast.success("Member removed");
    setRemoveTarget(null);
    router.refresh();
  }

  return (
    <div className="enter space-y-6">
      {embedded ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border border-line bg-surface px-4 py-3">
          <div>
            <p className="eyebrow text-faint">Users &amp; permissions</p>
            <p className="mt-0.5 text-[11.5px] text-muted">
              {active.length} active · {invited.length} pending · roles are enforced server-side.
            </p>
          </div>
          {canInvite ? (
            <Button size="md" onClick={() => setInviteOpen(true)}>
              <UserPlus />
              Invite member
            </Button>
          ) : null}
        </div>
      ) : (
        <PageHeader
          eyebrow="Users & permissions"
          title="Members"
          description="Roles are enforced on the server for every operation. Environment access can be scoped per member."
          actions={
            canInvite ? (
              <Button size="md" onClick={() => setInviteOpen(true)}>
                <UserPlus />
                Invite member
              </Button>
            ) : null
          }
          meta={
            <>
              <span className="mono text-[9px] uppercase tracking-[0.12em] text-faint">
                {active.length} active
              </span>
              <span className="mono text-[9px] uppercase tracking-[0.12em] text-faint">
                {invited.length} pending
              </span>
              <span className="mono text-[9px] uppercase tracking-[0.12em] text-faint">
                workspace {workspace.slug}
              </span>
            </>
          }
        />
      )}

      {members.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No members yet"
          description="Invite editors and viewers to collaborate in this workspace."
          action={
            canInvite ? (
              <Button onClick={() => setInviteOpen(true)}>
                <UserPlus />
                Invite the first member
              </Button>
            ) : null
          }
        />
      ) : (
        <div className="border border-line bg-surface">
          <Table>
            <THead>
              <tr>
                <TH>Member</TH>
                <TH>Role</TH>
                <TH className="hidden md:table-cell">Environments</TH>
                <TH className="hidden sm:table-cell">Joined</TH>
                <TH className="hidden lg:table-cell">Status</TH>
                <TH className="w-10" />
              </tr>
            </THead>
            <TBody>
              {members.map((member) => {
                const isOwner = member.role === "owner";
                const isSelf = member.userId === actor.id || member.id === actor.id;
                const editable = canUpdate && !isOwner && !isSelf && canManageRole(role, member.role);
                const removable = canRemove && !isOwner && !isSelf && canManageRole(role, member.role);
                return (
                  <TR key={member.id}>
                    <TD>
                      <div className="flex items-center gap-2.5">
                        <Avatar name={member.name || member.email} size="sm" />
                        <div className="min-w-0">
                          <p className="flex items-center gap-1.5 truncate text-[12px] font-medium text-ink">
                            {member.name}
                            {isSelf ? (
                              <span className="mono text-[7.5px] uppercase tracking-[0.08em] text-faint">
                                you
                              </span>
                            ) : null}
                          </p>
                          <p className="truncate text-[10px] text-muted">{member.email}</p>
                        </div>
                      </div>
                    </TD>
                    <TD>
                      <RoleBadge role={member.role} />
                    </TD>
                    <TD className="mono hidden text-[10px] md:table-cell">
                      {member.environmentIds?.length ? member.environmentIds.join(", ") : "All environments"}
                    </TD>
                    <TD className="mono hidden text-[9.5px] text-faint sm:table-cell">
                      {formatDate(member.joinedAt)}
                    </TD>
                    <TD className="hidden lg:table-cell">
                      <StatusBadge status={member.status} />
                    </TD>
                    <TD className="text-right">
                      {editable || removable ? (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button
                              className="flex size-7 items-center justify-center rounded-[4px] text-muted hover:bg-paper-deep hover:text-ink"
                              aria-label={`Actions for ${member.name}`}
                            >
                              <MoreHorizontal className="size-4" />
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent>
                            <DropdownMenuLabel>Change role</DropdownMenuLabel>
                            {(["admin", "editor", "viewer"] as Role[])
                              .filter(
                                (candidate) =>
                                  canManageRole(role, candidate) &&
                                  (role === "owner" || candidate !== "admin" || member.role === "admin"),
                              )
                              .map((candidate) => (
                                <DropdownMenuItem
                                  key={candidate}
                                  disabled={candidate === member.role || !editable}
                                  onSelect={() => void changeRole(member, candidate)}
                                >
                                  <RoleBadge role={candidate} />
                                </DropdownMenuItem>
                              ))}
                            {removable ? (
                              <>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  className="text-danger data-[highlighted]:bg-danger/8 data-[highlighted]:text-danger"
                                  onSelect={() => setRemoveTarget(member)}
                                >
                                  Remove from workspace
                                </DropdownMenuItem>
                              </>
                            ) : null}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      ) : null}
                    </TD>
                  </TR>
                );
              })}
            </TBody>
          </Table>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {(["owner", "admin", "editor", "viewer"] as Role[]).map((item) => (
          <div key={item} className="border border-line bg-surface p-3.5">
            <RoleBadge role={item} />
            <p className="mt-2 text-[10.5px] leading-relaxed text-muted">{ROLE_DESCRIPTIONS[item]}</p>
          </div>
        ))}
      </div>

      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader
            eyebrow="Invite"
            title="Add someone to the workspace."
            description="Existing accounts join immediately. New emails become pending invitations that activate on registration."
          />
          <DialogBody className="space-y-4">
            {inviteNote ? (
              <div className="rounded-[5px] border border-moss/20 bg-moss-soft/40 px-3 py-2 text-[11px] leading-relaxed text-moss">
                {inviteNote}
              </div>
            ) : null}
            <Field label="Email address" htmlFor="invite-email" required>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-faint" />
                <Input
                  id="invite-email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="editor@studio.com"
                  className="pl-8"
                />
              </div>
            </Field>
            <Field label="Role" htmlFor="invite-role" description={ROLE_DESCRIPTIONS[inviteRole]}>
              <Select
                id="invite-role"
                value={inviteRole}
                onChange={(event) => setInviteRole(event.target.value as Role)}
                options={[
                  { value: "admin", label: "Admin" },
                  { value: "editor", label: "Editor" },
                  { value: "viewer", label: "Viewer" },
                ]}
              />
            </Field>
            <div className="space-y-1.5">
              <FieldLabel hint="optional">Environment access</FieldLabel>
              <div className="grid grid-cols-2 gap-1.5">
                {environments.map((environment) => {
                  const checked = inviteEnvironmentIds.includes(environment.id);
                  return (
                    <label
                      key={environment.id}
                      className="flex cursor-pointer items-center gap-2 rounded-[4px] border border-line bg-paper/40 px-2 py-1.5"
                    >
                      <Checkbox
                        checked={checked}
                        onCheckedChange={(value) =>
                          setInviteEnvironmentIds((current) =>
                            value
                              ? [...current, environment.id]
                              : current.filter((id) => id !== environment.id),
                          )
                        }
                      />
                      <span className="text-[10.5px] text-graphite">{environment.name}</span>
                    </label>
                  );
                })}
              </div>
              <p className="text-[9.5px] leading-relaxed text-faint">
                Leave all unchecked to grant every environment. Restricted members cannot switch
                into environments they cannot access.
              </p>
            </div>
            <p className="text-[10px] leading-relaxed text-faint">
              Owners are not assignable here. Ownership transfer will be available as a dedicated,
              audited action.
            </p>
          </DialogBody>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setInviteOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => void invite()} disabled={inviting || !email}>
              {inviting ? <Spinner /> : <UserPlus />}
              Send invitation
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(removeTarget)}
        onOpenChange={(open) => {
          if (!open) setRemoveTarget(null);
        }}
        title={`Remove ${removeTarget?.name ?? "this member"}?`}
        description="They immediately lose access to this workspace. Their past audit entries remain."
        confirmLabel="Remove member"
        destructive
        onConfirm={remove}
      />
    </div>
  );
}
