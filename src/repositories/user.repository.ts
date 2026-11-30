import { getDatabase, paths, type UserRecord } from "@/lib/db";
import type { User } from "@/types";

export async function findUserById(userId: string): Promise<UserRecord | null> {
  const db = await getDatabase();
  return db.get<UserRecord>(paths.user(userId));
}

export async function findUserByEmail(email: string): Promise<UserRecord | null> {
  const db = await getDatabase();
  const result = await db.list<UserRecord>(paths.users, {
    where: [{ field: "email", op: "==", value: email.trim().toLowerCase() }],
    limit: 1,
  });
  return result.items[0] ?? null;
}

export async function saveUser(user: UserRecord): Promise<void> {
  const db = await getDatabase();
  await db.set<UserRecord>(paths.user(user.id), user);
}

export async function updateUser(
  userId: string,
  patch: Partial<Omit<User, "id">> & { passwordHash?: string },
): Promise<void> {
  const db = await getDatabase();
  await db.update(paths.user(userId), patch);
}

/** Strip server-only fields before returning a user to the client. */
export function publicUser(record: UserRecord): User {
  return {
    id: record.id,
    name: record.name,
    email: record.email,
    photoURL: record.photoURL ?? null,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}
