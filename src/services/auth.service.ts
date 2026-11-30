import { AppError } from "@/lib/errors";
import { getDataDriver } from "@/lib/firebase/config";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { findUserByEmail, findUserById, publicUser, saveUser } from "@/repositories/user.repository";
import { findPendingInvites, getMember, saveMember, deleteMember } from "@/repositories/workspace.repository";
import type { User, WorkspaceMember } from "@/types";
import { newId, nowIso } from "@/lib/utils";
import { getDatabase, paths } from "@/lib/db";

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
}

export async function registerLocalUser(input: RegisterInput): Promise<User> {
  if (getDataDriver() !== "local") {
    throw new AppError("BAD_REQUEST", "Registration is handled by Firebase Authentication");
  }
  const email = input.email.trim().toLowerCase();
  const existing = await findUserByEmail(email);
  if (existing) throw new AppError("CONFLICT", "An account with this email already exists");

  const timestamp = nowIso();
  const record = {
    id: newId("usr"),
    name: input.name.trim(),
    email,
    photoURL: null,
    createdAt: timestamp,
    updatedAt: timestamp,
    passwordHash: hashPassword(input.password),
  };
  await saveUser(record);
  const user = publicUser(record);
  await claimInvitesForUser(user);
  return user;
}

export async function authenticateLocalUser(email: string, password: string): Promise<User> {
  if (getDataDriver() !== "local") {
    throw new AppError("BAD_REQUEST", "Use Firebase Authentication in this environment");
  }
  const record = await findUserByEmail(email);
  if (!record || !verifyPassword(password, record.passwordHash)) {
    throw new AppError("UNAUTHENTICATED", "Email or password is incorrect");
  }
  return publicUser(record);
}

/**
 * Called after Firebase verifies an ID token. Keeps a profile document in
 * Firestore (the auth provider remains the source of truth for credentials).
 */
export async function upsertFirebaseUser(input: {
  uid: string;
  email: string;
  name?: string;
  photoURL?: string | null;
}): Promise<User> {
  const existing = await findUserById(input.uid);
  const timestamp = nowIso();
  if (existing) {
    const patch = {
      name: input.name?.trim() || existing.name,
      email: input.email.toLowerCase(),
      photoURL: input.photoURL ?? existing.photoURL ?? null,
      updatedAt: timestamp,
    };
    const db = await getDatabase();
    await db.update(paths.user(existing.id), patch);
    return publicUser({ ...existing, ...patch });
  }
  const record = {
    id: input.uid,
    name: input.name?.trim() || input.email.split("@")[0],
    email: input.email.toLowerCase(),
    photoURL: input.photoURL ?? null,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
  await saveUser(record);
  const user = publicUser(record);
  await claimInvitesForUser(user);
  return user;
}

/**
 * Pending invitations are keyed by email. When that person signs up, the
 * invitation is converted into an active membership without losing the role.
 */
export async function claimInvitesForUser(user: User): Promise<string[]> {
  const invites = await findPendingInvites(user.email);
  if (!invites.length) return [];
  const db = await getDatabase();
  const claimed: string[] = [];
  for (const invite of invites) {
    const existing = await getMember(invite.workspaceId, user.id);
    if (existing) {
      if (existing.status !== "active") {
        await saveMember(invite.workspaceId, {
          ...existing,
          status: "active",
          userId: user.id,
          joinedAt: nowIso(),
        });
      }
      await deleteMember(invite.workspaceId, invite.id);
      claimed.push(invite.workspaceId);
      continue;
    }
    const member: WorkspaceMember = {
      id: user.id,
      workspaceId: invite.workspaceId,
      userId: user.id,
      name: user.name,
      email: user.email,
      role: invite.role,
      status: "active",
      environmentIds: invite.environmentIds ?? [],
      invitedBy: invite.invitedBy,
      joinedAt: nowIso(),
    };
    await db.batch([
      { type: "set", path: paths.member(invite.workspaceId, user.id), data: member },
      { type: "delete", path: paths.member(invite.workspaceId, invite.id) },
    ]);
    claimed.push(invite.workspaceId);
  }
  return claimed;
}

export async function updateProfile(userId: string, input: { name: string }): Promise<User> {
  const existing = await findUserById(userId);
  if (!existing) throw new AppError("NOT_FOUND", "User not found");
  const db = await getDatabase();
  await db.update(paths.user(userId), { name: input.name.trim(), updatedAt: nowIso() });
  return publicUser({ ...existing, name: input.name.trim(), updatedAt: nowIso() });
}
