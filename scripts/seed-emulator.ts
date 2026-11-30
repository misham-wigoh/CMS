/**
 * Seeds the local Firebase Firestore and Auth emulators with demo workspaces,
 * models, published entries, media assets, and a delivery API key.
 *
 * Usage:
 *   npx tsx scripts/seed-emulator.ts
 *
 * Requirements:
 *   Firebase emulators must be running (Firestore on 8081, Auth on 9099).
 */

// Set environment variables before any library imports
process.env.CMS_DATA_DRIVER = "firebase";
process.env.CMS_STORAGE_DRIVER = "local"; // Keeps demo image files local without needing storage emulator upload
process.env.FIRESTORE_EMULATOR_HOST = process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8081";
process.env.FIREBASE_AUTH_EMULATOR_HOST = process.env.FIREBASE_AUTH_EMULATOR_HOST || "127.0.0.1:9099";
// The Firebase project id stays `ledger-cms`: it is the live emulator/remote
// project, so renaming it would orphan existing Auth users and Firestore data.
process.env.FIREBASE_PROJECT_ID = process.env.FIREBASE_PROJECT_ID || "ledger-cms";
process.env.CMS_API_KEY_PEPPER = process.env.CMS_API_KEY_PEPPER || "dev-only-api-key-pepper-change-me-in-production-91bd7e";

import { promises as fs } from "node:fs";
import path from "node:path";
import { getDatabase, paths } from "@/lib/db";
import { getAdminAuth } from "@/lib/firebase/admin";
import { saveUser } from "@/repositories/user.repository";
import { saveAsset } from "@/repositories/asset.repository";
import { getEnvironment, getMember } from "@/repositories/workspace.repository";
import {
  createWorkspace,
  inviteMember,
} from "@/services/workspace.service";
import { createContentType } from "@/services/content-type.service";
import { createEntryForContext } from "@/services/entry.service";
import { publishEntry } from "@/services/publishing.service";
import { createApiKey } from "@/services/api-key.service";
import { uploadObject } from "@/lib/storage";
import { createCoverPng, type CoverPalette } from "./lib/png";
import { newId, nowIso } from "@/lib/utils";
import type {
  Asset,
  ContentField,
  FieldType,
  User,
} from "@/types";
import type { WorkspaceContext } from "@/lib/auth/guard";

function daysAgo(days: number, hours = 0): string {
  return new Date(Date.now() - days * 86_400_000 - hours * 3_600_000).toISOString();
}

function field(
  id: string,
  name: string,
  type: FieldType,
  extra: Partial<ContentField> = {},
): ContentField {
  return { id, name, type, required: false, unique: false, ...extra };
}

type RichNode = Record<string, unknown>;

const p = (text = "", marks?: RichNode[]): RichNode => ({
  type: "paragraph",
  content: text ? [{ type: "text", text, ...(marks ? { marks } : {}) }] : [],
});

const h2 = (text: string): RichNode => ({
  type: "heading",
  attrs: { level: 2 },
  content: [{ type: "text", text }],
});

const quote = (text: string): RichNode => ({
  type: "blockquote",
  content: [p(text)],
});

const bullets = (items: string[]): RichNode => ({
  type: "bulletList",
  content: items.map((text) => ({
    type: "listItem",
    content: [p(text)],
  })),
});

const richDoc = (...content: RichNode[]): RichNode => ({ type: "doc", content });

async function makeAsset(
  workspaceId: string,
  user: User,
  fileName: string,
  palette: CoverPalette,
  seed: number,
  width: number,
  height: number,
): Promise<Asset> {
  const buffer = createCoverPng(width, height, palette, seed);
  const assetId = newId("ast");
  const upload = await uploadObject({
    workspaceId,
    assetId,
    fileName,
    mimeType: "image/png",
    buffer,
  });
  const asset: Asset = {
    id: assetId,
    fileName,
    fileType: "image",
    mimeType: "image/png",
    fileSize: buffer.byteLength,
    storagePath: upload.storagePath,
    downloadURL: upload.downloadURL,
    altText: fileName.replace(/\.png$/, "").replace(/-/g, " "),
    width,
    height,
    uploadedBy: user.id,
    uploadedByName: user.name,
    createdAt: daysAgo(20),
    updatedAt: daysAgo(20),
  };
  await saveAsset(workspaceId, asset);
  return asset;
}

/**
 * Ensures a user account exists in both Firebase Auth and the users collection.
 */
async function ensureAuthUser(uid: string, email: string, name: string): Promise<User> {
  const auth = getAdminAuth();
  try {
    await auth.createUser({
      uid,
      email,
      password: "password123",
      displayName: name,
    });
  } catch (error: unknown) {
    const code = (error as { code?: string }).code;
    if (code !== "auth/uid-already-exists" && code !== "auth/email-already-exists") {
      console.warn(`Auth user creation notice: ${(error as Error).message}`);
    }
  }

  const userRecord = {
    id: uid,
    name,
    email,
    photoURL: null,
    createdAt: daysAgo(64),
    updatedAt: nowIso(),
  };
  await saveUser(userRecord);
  return userRecord;
}

async function main() {
  console.log("=== Seeding Firebase Firestore Emulator ===");
  console.log(`Firestore Emulator: ${process.env.FIRESTORE_EMULATOR_HOST}`);
  console.log(`Auth Emulator:      ${process.env.FIREBASE_AUTH_EMULATOR_HOST}`);

  const db = await getDatabase();

  // 1. Create or sync Users
  const demo = await ensureAuthUser("usr_demo_admin", "demo@wigoh.local", "Ada Lovelace");
  const jonas = await ensureAuthUser("usr_jonas_reed", "jonas@wigoh.local", "Jonas Reed");
  const mira = await ensureAuthUser("usr_mira_chen", "mira@wigoh.local", "Mira Chen");
  console.log("✓ Firebase Auth & user records verified");

  // 2. Workspace: Northwind Studio
  const northwind = await createWorkspace(
    { id: demo.id, name: demo.name, email: demo.email },
    { name: "Northwind Studio", slug: "northwind-studio" },
  );
  const ownerMember = (await getMember(northwind.id, demo.id))!;
  const master = (await getEnvironment(northwind.id, "master"))!;
  const ctx: WorkspaceContext = {
    actor: demo,
    workspace: northwind,
    member: ownerMember,
    role: "owner",
    environmentId: "master",
    environment: master,
  };

  await inviteMember(ctx, { email: jonas.email, role: "editor", environmentIds: [] });
  await inviteMember(ctx, { email: mira.email, role: "viewer", environmentIds: [] });
  console.log("✓ Workspace and memberships seeded in Firestore");

  // 3. Generate Media Assets
  const palettes: CoverPalette[] = [
    { base: "#1a2f28", wash: "#5b7a63", shape: "#d8c8a8", accent: "#d9471c" },
    { base: "#2b2a23", wash: "#8f7b58", shape: "#e5d8bd", accent: "#b23510" },
    { base: "#1c2436", wash: "#62758f", shape: "#d7cbb4", accent: "#c6a15a" },
    { base: "#33222a", wash: "#8a5c63", shape: "#e4cbb8", accent: "#d9471c" },
    { base: "#243026", wash: "#6f826c", shape: "#dfd2b4", accent: "#9a7118" },
    { base: "#2a271f", wash: "#9c8a63", shape: "#efe4cc", accent: "#2f4a3c" },
  ];

  const covers: Asset[] = [];
  for (let i = 0; i < 4; i++) {
    covers.push(await makeAsset(northwind.id, demo, `cover-${i + 1}.png`, palettes[i], 11 + i * 7, 1200, 760));
  }
  const avatars: Asset[] = [];
  for (let i = 0; i < 2; i++) {
    avatars.push(await makeAsset(northwind.id, demo, `portrait-${i + 1}.png`, palettes[i + 2], 40 + i * 3, 480, 480));
  }
  console.log("✓ Media assets seeded");

  // 4. Content Type: Author
  const authorType = await createContentType(ctx, {
    name: "Author",
    apiId: "author",
    description: "Contributing writers and editors.",
    fields: [
      field("name", "Name", "shortText", { required: true }),
      field("role", "Role", "shortText"),
      field("bio", "Biography", "longText"),
      field("avatar", "Avatar", "media", { media: { accept: "image" } }),
    ],
  });

  // 5. Content Type: Blog Post
  const blogType = await createContentType(ctx, {
    name: "Blog Post",
    apiId: "blog-post",
    description: "Long-form editorial articles with an author and cover.",
    fields: [
      field("title", "Title", "shortText", { required: true }),
      field("slug", "Slug", "slug", { required: true, unique: true }),
      field("excerpt", "Excerpt", "longText", { required: true }),
      field("body", "Body", "richText", { required: true }),
      field("cover_image", "Cover image", "media", { required: true, media: { accept: "image" } }),
      field("author", "Author", "reference", {
        required: true,
        reference: { contentTypeIds: [authorType.id], multiple: false },
      }),
      field("published_date", "Published date", "date", { required: true }),
      field("tags", "Tags", "multiSelect", {
        options: [
          { label: "Design", value: "design" },
          { label: "Engineering", value: "engineering" },
          { label: "Architecture", value: "architecture" },
        ],
      }),
      field("featured", "Featured", "boolean"),
    ],
  });
  console.log("✓ Content models created in Firestore");

  // 6. Authors
  const adaAuthor = await createEntryForContext(ctx, {
    contentTypeId: authorType.id,
    fields: {
      name: "Ada Lovelace",
      role: "Chief Architect",
      bio: "Mathematical thinker and pioneer in computing architectures.",
      avatar: avatars[0].id,
    },
  });
  await publishEntry(ctx, adaAuthor.id);

  const jonasAuthor = await createEntryForContext(ctx, {
    contentTypeId: authorType.id,
    fields: {
      name: "Jonas Reed",
      role: "Design Systems Lead",
      bio: "Exploring quiet interfaces, accessible typography, and calm software.",
      avatar: avatars[1].id,
    },
  });
  await publishEntry(ctx, jonasAuthor.id);

  // 7. Blog Posts
  const post1 = await createEntryForContext(ctx, {
    contentTypeId: blogType.id,
    fields: {
      title: "On Quiet Interfaces and Resilient Systems",
      slug: "on-quiet-interfaces",
      excerpt: "Why the next generation of software should favor calm typography and deterministic behavior.",
      published_date: "2026-11-20",
      tags: ["design", "architecture"],
      featured: true,
      cover_image: covers[0].id,
      author: jonasAuthor.id,
      body: richDoc(
        p("Software today demands relentless attention with loud badges and unpredictable interfaces."),
        h2("The Core Principle of Calm Design"),
        p("A calm interface respects human attention. It surfaces information only when relevant and performs mutations deterministically."),
        quote("Design is not just what it looks like. Design is how it behaves under load."),
        h2("Deterministic Architecture"),
        bullets([
          "Separate write models from read snapshots",
          "Ensure offline reproducibility without external vendor locking",
          "Protect boundaries with strict typing and runtime verification",
        ]),
        p("By treating content as an immutable record of revisions, editorial teams gain confidence and agility."),
      ),
    },
  });
  await publishEntry(ctx, post1.id);

  const post2 = await createEntryForContext(ctx, {
    contentTypeId: blogType.id,
    fields: {
      title: "Decoupling Presentation from Content Schemas",
      slug: "decoupling-presentation",
      excerpt: "How headless content modeling transforms modern multi-platform delivery.",
      published_date: "2026-11-25",
      tags: ["engineering", "architecture"],
      featured: true,
      cover_image: covers[1].id,
      author: adaAuthor.id,
      body: richDoc(
        p("Modern multi-tenant platforms require strict isolation between data storage and presentation rendering."),
        h2("The Power of the Delivery API"),
        p("When client frontends consume only sanitized, read-only delivery endpoints, credentials and drafts stay secure."),
        quote("Simplicity is a prerequisite for reliability."),
      ),
    },
  });
  await publishEntry(ctx, post2.id);
  console.log("✓ Published entries created in Firestore");

  // 8. Create Delivery API Key
  const { secret } = await createApiKey(ctx, {
    name: "Sample Consumer Site",
    environmentId: "master",
    permissions: ["delivery.read"],
  });

  // Save the key for consumer app and local fallback
  const dataDir = path.resolve(process.cwd(), ".data");
  await fs.mkdir(dataDir, { recursive: true });
  await fs.writeFile(path.join(dataDir, "demo-api-key.txt"), `${secret}\n`, "utf8");

  const consumerEnvPath = path.resolve(
    process.cwd(),
    "examples",
    "sample-consumer-app",
    ".env.local",
  );
  await fs.writeFile(
    consumerEnvPath,
    `WIGOH_CMS_BASE_URL=http://localhost:3000\nWIGOH_DELIVERY_API_KEY=${secret}\n`,
    "utf8",
  );

  console.log("");
  console.log("==================================================");
  console.log("✓ FIRESTORE EMULATOR SEED COMPLETE");
  console.log(`  Workspace:        Northwind Studio (${northwind.id})`);
  console.log(`  Delivery API Key: ${secret}`);
  console.log(`  Saved to:         ${consumerEnvPath}`);
  console.log("==================================================");
}

main().catch((error) => {
  console.error("Seeding error:", error);
  process.exitCode = 1;
});
