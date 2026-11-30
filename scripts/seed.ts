/**
 * Seeds a realistic local demo. Destructive: wipes the local .data store.
 *
 *   npm run seed
 *
 * Demo login: demo@ledger.local / demo1234
 * The generated delivery API key is written to .data/demo-api-key.txt.
 */
import { promises as fs } from "node:fs";
import path from "node:path";
import { loadEnvFile } from "node:process";

try {
  loadEnvFile(".env.local");
} catch {
  // Optional.
}

import { getDatabase, paths } from "@/lib/db";
import { hashPassword } from "@/lib/auth/password";
import { saveUser, publicUser } from "@/repositories/user.repository";
import { saveAsset } from "@/repositories/asset.repository";
import { getEnvironment, getMember } from "@/repositories/workspace.repository";
import { saveContentType } from "@/repositories/content-type.repository";
import { getPublishedEntry, listEntries } from "@/repositories/entry.repository";
import {
  createWorkspace,
  inviteMember,
} from "@/services/workspace.service";
import { createContentType } from "@/services/content-type.service";
import { createEntryForContext, updateEntryForContext } from "@/services/entry.service";
import { publishEntry } from "@/services/publishing.service";
import { createApiKey } from "@/services/api-key.service";
import { uploadObject } from "@/lib/storage";
import { createCoverPng, type CoverPalette } from "./lib/png";
import { newId, nowIso, slugify } from "@/lib/utils";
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

async function main() {
  if ((process.env.CMS_DATA_DRIVER ?? "local") !== "local") {
    throw new Error("Seed is only available with CMS_DATA_DRIVER=local");
  }
  const dataDir = path.resolve(process.env.CMS_LOCAL_DATA_DIR ?? ".data");
  await fs.rm(dataDir, { recursive: true, force: true });
  await fs.mkdir(dataDir, { recursive: true });
  console.log("· Local data reset");

  const timestamp = nowIso();
  const demoRecord = {
    id: newId("usr"),
    name: "Ada Lovelace",
    email: "demo@ledger.local",
    photoURL: null,
    createdAt: daysAgo(64),
    updatedAt: timestamp,
    passwordHash: hashPassword("demo1234"),
  };
  const jonasRecord = {
    id: newId("usr"),
    name: "Jonas Reed",
    email: "jonas@ledger.local",
    photoURL: null,
    createdAt: daysAgo(58),
    updatedAt: timestamp,
    passwordHash: hashPassword("demo1234"),
  };
  const miraRecord = {
    id: newId("usr"),
    name: "Mira Chen",
    email: "mira@ledger.local",
    photoURL: null,
    createdAt: daysAgo(42),
    updatedAt: timestamp,
    passwordHash: hashPassword("demo1234"),
  };

  await saveUser(demoRecord);
  await saveUser(jonasRecord);
  await saveUser(miraRecord);
  const demo = publicUser(demoRecord);
  const jonas = publicUser(jonasRecord);
  const mira = publicUser(miraRecord);
  console.log("· Users created");

  const northwind = await createWorkspace(
    { id: demo.id, name: demo.name, email: demo.email },
    { name: "Northwind Studio", slug: "northwind" },
  );
  await getDatabase().then((db) =>
    db.update(paths.workspace(northwind.id), {
      createdAt: daysAgo(90),
      updatedAt: daysAgo(2),
    }),
  );

  const db = await getDatabase();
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
  await db.update(paths.member(northwind.id, jonas.id), { joinedAt: daysAgo(51) });
  await db.update(paths.member(northwind.id, mira.id), { joinedAt: daysAgo(34) });

  /* ── Assets ─────────────────────────────────────────────────────────────── */

  const palettes: CoverPalette[] = [
    { base: "#1a2f28", wash: "#5b7a63", shape: "#d8c8a8", accent: "#d9471c" },
    { base: "#2b2a23", wash: "#8f7b58", shape: "#e5d8bd", accent: "#b23510" },
    { base: "#1c2436", wash: "#62758f", shape: "#d7cbb4", accent: "#c6a15a" },
    { base: "#33222a", wash: "#8a5c63", shape: "#e4cbb8", accent: "#d9471c" },
    { base: "#243026", wash: "#6f826c", shape: "#dfd2b4", accent: "#9a7118" },
    { base: "#2a271f", wash: "#9c8a63", shape: "#efe4cc", accent: "#2f4a3c" },
  ];

  const covers: Asset[] = [];
  for (let index = 0; index < 6; index += 1) {
    covers.push(
      await makeAsset(
        northwind.id,
        demo,
        `cover-${index + 1}.png`,
        palettes[index],
        11 + index * 7,
        1200,
        760,
      ),
    );
  }

  const avatars: Asset[] = [];
  for (let index = 0; index < 3; index += 1) {
    avatars.push(
      await makeAsset(
        northwind.id,
        demo,
        `portrait-${index + 1}.png`,
        palettes[(index + 3) % palettes.length],
        40 + index * 3,
        480,
        480,
      ),
    );
  }

  const productImages: Asset[] = [];
  for (let index = 0; index < 3; index += 1) {
    productImages.push(
      await makeAsset(
        northwind.id,
        demo,
        `product-${index + 1}.png`,
        palettes[(index + 1) % palettes.length],
        80 + index * 4,
        900,
        900,
      ),
    );
  }
  console.log("· Assets generated");

  /* ── Content models ─────────────────────────────────────────────────────── */

  const authorType = await createContentType(ctx, {
    name: "Author",
    apiId: "author",
    description: "People who write for the studio.",
    fields: [
      field("name", "Full name", "shortText", { required: true }),
      field("slug", "Slug", "slug", { required: true, unique: true }),
      field("role", "Role", "shortText", { description: "Editorial, design, engineering…" }),
      field("bio", "Biography", "longText", { required: true }),
      field("avatar", "Portrait", "media", { media: { accept: "image" } }),
    ],
  });

  const blogType = await createContentType(ctx, {
    name: "Blog Post",
    apiId: "blog-post",
    description: "Long-form editorial articles with an author and cover.",
    fields: [
      field("title", "Title", "shortText", {
        required: true,
        validations: { minLength: 3, maxLength: 120 },
      }),
      field("slug", "Slug", "slug", { required: true, unique: true }),
      field("excerpt", "Excerpt", "longText", {
        required: true,
        validations: { maxLength: 220 },
        description: "Used in listings and social cards.",
      }),
      field("body", "Body", "richText", { required: true }),
      field("cover_image", "Cover image", "media", {
        required: true,
        media: { accept: "image" },
      }),
      field("author", "Author", "reference", {
        required: true,
        reference: { contentTypeIds: [authorType.id], multiple: false },
      }),
      field("published_date", "Published date", "date", { required: true }),
      field("tags", "Tags", "multiSelect", {
        options: [
          { label: "Design", value: "design" },
          { label: "Engineering", value: "engineering" },
          { label: "Process", value: "process" },
          { label: "Strategy", value: "strategy" },
          { label: "Culture", value: "culture" },
        ],
        validations: { maxItems: 3 },
      }),
      field("featured", "Featured", "boolean"),
      field("seo", "SEO metadata", "json", { description: "Title, description and social image." }),
    ],
  });

  const productType = await createContentType(ctx, {
    name: "Product",
    apiId: "product",
    description: "Studio goods and digital products.",
    fields: [
      field("name", "Name", "shortText", { required: true, unique: true }),
      field("slug", "Slug", "slug", { required: true, unique: true }),
      field("price", "Price (USD)", "number", {
        required: true,
        validations: { min: 0, max: 10_000 },
      }),
      field("description", "Description", "richText", { required: true }),
      field("image", "Image", "media", { required: true, media: { accept: "image" } }),
      field("availability", "Availability", "singleSelect", {
        required: true,
        options: [
          { label: "In stock", value: "in-stock" },
          { label: "Pre-order", value: "pre-order" },
          { label: "Sold out", value: "sold-out" },
        ],
      }),
      field("featured", "Featured", "boolean"),
      field("released_at", "Released", "date"),
    ],
  });

  const pageType = await createContentType(ctx, {
    name: "Landing Page",
    apiId: "landing-page",
    description: "Standalone marketing pages.",
    fields: [
      field("title", "Title", "shortText", { required: true }),
      field("slug", "Slug", "slug", { required: true, unique: true }),
      field("body", "Body", "richText", { required: true }),
      field("seo", "SEO metadata", "json"),
    ],
  });

  // Backdate model creation for a believable history.
  const typeDates = [daysAgo(52), daysAgo(44), daysAgo(31), daysAgo(18)];
  for (const [index, type] of [authorType, blogType, productType, pageType].entries()) {
    await db.update(paths.contentType(northwind.id, "master", type.id), {
      createdAt: typeDates[index],
      updatedAt: typeDates[index],
    });
  }
  console.log("· Content models created");

  /* ── Authors ────────────────────────────────────────────────────────────── */

  const authorSeed = [
    {
      name: "Ada Lovelace",
      role: "Editorial director",
      avatar: avatars[0],
      bio: "Ada writes about systems, restraint and the craft of putting words in order. She founded Northwind Studio in 2021.",
    },
    {
      name: "Jonas Reed",
      role: "Design engineer",
      avatar: avatars[1],
      bio: "Jonas builds interfaces that stay quiet. He keeps a notebook of grids, type specimens and unresolved questions.",
    },
    {
      name: "Mira Chen",
      role: "Contributing editor",
      avatar: avatars[2],
      bio: "Mira reports on product teams, process debt and the small decisions that compound into a brand.",
    },
  ];

  const authorIds: string[] = [];
  for (const [index, author] of authorSeed.entries()) {
    const created = await createEntryForContext(ctx, {
      contentTypeId: authorType.id,
      fields: {
        name: author.name,
        slug: slugify(author.name),
        role: author.role,
        bio: author.bio,
        avatar: author.avatar.id,
      },
    });
    await publishEntry(ctx, created.id);
    authorIds.push(created.id);
    await db.update(paths.entry(northwind.id, "master", created.id), {
      createdAt: daysAgo(40 - index * 3),
      updatedAt: daysAgo(40 - index * 3),
      publishedAt: daysAgo(40 - index * 3),
    });
    const live = await getPublishedEntry(northwind.id, "master", created.id);
    if (live) {
      await db.update(paths.publishedEntry(northwind.id, "master", created.id), {
        publishedAt: daysAgo(40 - index * 3),
        updatedAt: daysAgo(40 - index * 3),
      });
    }
  }
  console.log("· Authors published");

  /* ── Blog posts ─────────────────────────────────────────────────────────── */

  const posts = [
    {
      title: "On quiet interfaces",
      slug: "on-quiet-interfaces",
      excerpt:
        "Restraint is not the absence of design. It is the evidence of it — every element earning the space it occupies.",
      cover: covers[0],
      author: authorIds[0],
      tags: ["design", "process"],
      featured: true,
      date: "2026-05-18",
      days: 12,
      publish: true,
      draftAhead: true,
      body: richDoc(
        p("There is a particular kind of interface that asks nothing of you. It does not announce itself, does not decorate the act of reading, and does not confuse motion with meaning. It is, in a word, quiet."),
        h2("Quiet is a decision"),
        p("Most products become loud by accident. A notification here, a gradient there, a modal that interrupts the one thing the user came to do. Each addition is defensible in isolation. Together they produce a room where nobody can hear themselves think."),
        quote("The goal is not to remove everything. The goal is to keep only what carries weight."),
        p("At Northwind, we use a simple test before adding a surface: what decision does this help someone make? If the answer is vague, the element waits. Most ideas are better as notes than as interfaces."),
        bullets([
          "One primary action per view.",
          "Borders before shadows; space before borders.",
          "If a label needs a tooltip to be understood, rewrite the label.",
          "Motion should explain a change, never perform one.",
        ]),
        p("Quiet interfaces are not minimal for the sake of a screenshot. They are minimal because attention is the scarce material, and every pixel spends some of it."),
      ),
    },
    {
      title: "The grid is a promise",
      slug: "the-grid-is-a-promise",
      excerpt:
        "A grid is not a visual style. It is a contract with the reader about where things will be when they return.",
      cover: covers[1],
      author: authorIds[1],
      tags: ["design", "engineering"],
      featured: false,
      date: "2026-04-29",
      days: 27,
      publish: true,
      body: richDoc(
        p("The first grid I ever understood was a newspaper. The columns did not make it beautiful; they made it predictable. You could find the sports section without reading a single headline."),
        h2("Predictability is a feature"),
        p("Product teams often treat layout as expression. It is, but only after it has done its quieter job: placing information where a returning reader expects it. Novelty is expensive when it is applied to navigation."),
        p("A content model is a grid for meaning. Fields define the columns; validation defines the gutters. When those rules are stable, editors can spend their attention on the sentence rather than the structure."),
        quote("Design the second visit, not the first. The first visit is seduced by novelty; the second is served by memory."),
        p("This is why we version content models instead of rewriting them in place. The grid may evolve, but the archive keeps its promises."),
      ),
    },
    {
      title: "Notes on editorial pacing",
      slug: "notes-on-editorial-pacing",
      excerpt:
        "A good article breathes. It alternates density and air, argument and evidence, claim and pause.",
      cover: covers[2],
      author: authorIds[2],
      tags: ["process", "culture"],
      featured: false,
      date: "2026-04-02",
      days: 45,
      publish: true,
      body: richDoc(
        p("Writers talk about rhythm, but editors talk about pacing. Rhythm is local — the length of a sentence. Pacing is structural: how long a reader is asked to hold an idea before the piece gives them something to stand on."),
        h2("Structure is a form of hospitality"),
        p("A wall of text is not difficult because the ideas are complex. It is difficult because the reader has no place to rest. Subheads, pull quotes, lists and images are not decoration; they are landings on a staircase."),
        bullets([
          "Open with a concrete scene, not a thesis.",
          "Place the first subhead before the reader needs it.",
          "Use lists when the reader is scanning, prose when they are thinking.",
          "End sections with a sentence that turns the page.",
        ]),
        p("The best editorial systems make these choices visible without making them rigid. A content model can offer an excerpt, a dek, a hero and a pull quote without demanding all four every time."),
      ),
    },
    {
      title: "Designing for the second read",
      slug: "designing-for-the-second-read",
      excerpt:
        "The first read is discovery. The second read is where trust is built — and where most interfaces never bother to go.",
      cover: covers[3],
      author: authorIds[0],
      tags: ["design", "strategy"],
      featured: false,
      date: "2026-06-02",
      days: 3,
      publish: false,
      body: richDoc(
        p("Most design effort is spent on the first encounter. The empty state, the onboarding flow, the hero. But a content product lives or dies on the second visit, when the reader returns with a purpose and expects the thing they remember."),
        h2("Memory is an interface"),
        p("If an editor cannot predict where the publish button lives, every entry costs a small tax. If a reader cannot find the author's archive, the relationship resets. Consistency is not boring; it is cumulative."),
        quote("The second read is a test of whether the first read told the truth."),
      ),
    },
    {
      title: "A case for fewer components",
      slug: "a-case-for-fewer-components",
      excerpt:
        "Every component is a promise to maintain a permutation. Most teams make that promise far too often.",
      cover: covers[4],
      author: authorIds[1],
      tags: ["engineering", "process"],
      featured: false,
      date: "2026-06-11",
      days: 1,
      publish: false,
      body: richDoc(
        p("A design system is often measured by the number of components it contains. This is like measuring a library by the number of shelves. The useful question is how many distinct ideas the system can express with the fewest moving parts."),
        h2("Variants multiply"),
        p("One card with four optional slots, three sizes and two themes is not one component. It is a small combinatorial product, and every consumer sees a different subset of its surface. Restraint at the component level is leverage at the product level."),
        bullets([
          "Prefer composition over configuration.",
          "Make the default path the shortest path.",
          "Delete variants with no real usage.",
        ]),
      ),
    },
    {
      title: "Shipping a content model",
      slug: "shipping-a-content-model",
      excerpt:
        "A model is not finished when the fields are named. It is finished when a stranger can publish without asking a question.",
      cover: covers[5],
      author: authorIds[2],
      tags: ["strategy", "engineering"],
      featured: true,
      date: "2026-03-18",
      days: 61,
      publish: true,
      body: richDoc(
        p("Content modelling looks like a schema exercise and behaves like an editorial one. The hard part is not deciding between short text and rich text. It is predicting which decisions an editor will need to make at 4pm on a Friday."),
        h2("Name for the editor, not the database"),
        p("A field called body_html tells the implementer what it is. A field called Body tells the writer what to do. API IDs can be precise; labels should be human. The distance between those two audiences is where most models fail."),
        p("We run a simple test before shipping a model: give it to someone who has never seen the site and ask them to publish a complete entry. Every question they ask is a missing description, a bad default or a field that should not exist."),
        quote("A content model is a user interface for future decisions."),
        p("Version the model. Archive fields instead of deleting them. Keep the published snapshot immutable. Then the model can evolve without taking the archive hostage."),
      ),
    },
  ];

  const postIds: string[] = [];
  for (const post of posts) {
    let entry = await createEntryForContext(ctx, {
      contentTypeId: blogType.id,
      fields: {
        title: post.title,
        slug: post.slug,
        excerpt: post.excerpt,
        body: post.body,
        cover_image: post.cover.id,
        author: post.author,
        published_date: post.date,
        tags: post.tags,
        featured: post.featured,
        seo: {
          title: `${post.title} — Northwind Journal`,
          description: post.excerpt,
          ogImage: post.cover.downloadURL,
        },
      },
    });

    entry = await updateEntryForContext(ctx, entry.id, {
      fields: {
        ...entry.fields,
        excerpt:
          post.slug === "on-quiet-interfaces"
            ? `${post.excerpt} A field note on attention, surfaces and the discipline of leaving things out.`
            : post.excerpt,
      },
    });

    if (post.publish) {
      await publishEntry(ctx, entry.id);
    }
    if (post.draftAhead) {
      entry = await updateEntryForContext(ctx, entry.id, {
        fields: {
          ...entry.fields,
          excerpt:
            "Restraint is not the absence of design. It is the evidence of it. This draft revision tightens the opening and adds a note on motion.",
        },
      });
    }

    postIds.push(entry.id);
    await db.update(paths.entry(northwind.id, "master", entry.id), {
      createdAt: daysAgo(post.days + 8),
      updatedAt: daysAgo(post.days),
      ...(post.publish ? { publishedAt: daysAgo(post.days) } : {}),
    });
    if (post.publish) {
      const live = await getPublishedEntry(northwind.id, "master", entry.id);
      if (live) {
        await db.update(paths.publishedEntry(northwind.id, "master", entry.id), {
          publishedAt: daysAgo(post.days),
          updatedAt: daysAgo(post.days),
        });
      }
    }
  }
  console.log("· Blog entries created");

  /* ── Products ───────────────────────────────────────────────────────────── */

  const products = [
    {
      name: "Field Notes No. 1",
      slug: "field-notes-no-1",
      price: 24,
      image: productImages[0],
      availability: "in-stock",
      featured: true,
      released: "2026-02-10",
      published: true,
      description: richDoc(
        p("A 96-page notebook for the kind of thinking that happens before the screen. Sewn binding, warm paper, a grid faint enough to ignore."),
        h2("Details"),
        bullets(["96 pages", "120gsm uncoated paper", "Sewn lay-flat binding", "Made in Portugal"]),
      ),
    },
    {
      name: "The Ledger Poster",
      slug: "the-ledger-poster",
      price: 42,
      image: productImages[1],
      availability: "pre-order",
      featured: false,
      released: "2026-06-20",
      published: true,
      description: richDoc(
        p("An A2 risograph print of our content model, in two inks. For the wall above the desk where the decisions happen."),
      ),
    },
    {
      name: "Studio Tote",
      slug: "studio-tote",
      price: 38,
      image: productImages[2],
      availability: "sold-out",
      featured: false,
      released: "2026-01-05",
      published: false,
      description: richDoc(
        p("Heavy canvas, long handles, one small mark. Currently between editions."),
      ),
    },
  ];

  for (const [index, product] of products.entries()) {
    let entry = await createEntryForContext(ctx, {
      contentTypeId: productType.id,
      fields: {
        name: product.name,
        slug: product.slug,
        price: product.price,
        description: product.description,
        image: product.image.id,
        availability: product.availability,
        featured: product.featured,
        released_at: product.released,
      },
    });
    if (product.published) {
      entry = (await publishEntry(ctx, entry.id)).entry;
      const live = await getPublishedEntry(northwind.id, "master", entry.id);
      if (live) {
        await db.update(paths.publishedEntry(northwind.id, "master", entry.id), {
          publishedAt: daysAgo(16 - index * 2),
          updatedAt: daysAgo(16 - index * 2),
        });
      }
    }
    await db.update(paths.entry(northwind.id, "master", entry.id), {
      createdAt: daysAgo(30 - index),
      updatedAt: daysAgo(16 - index * 2),
      ...(product.published ? { publishedAt: daysAgo(16 - index * 2) } : {}),
    });
  }
  console.log("· Products created");

  /* ── Landing page ───────────────────────────────────────────────────────── */

  const about = await createEntryForContext(ctx, {
    contentTypeId: pageType.id,
    fields: {
      title: "About Northwind",
      slug: "about",
      body: richDoc(
        p("Northwind is a small editorial studio working across brand, product and the systems that hold them together."),
        h2("What we do"),
        p("We build content systems for teams who care about the difference between publishing and shipping. Strategy, modelling, interface, implementation."),
        quote("Good systems are quiet. They make the work visible and themselves disappear."),
      ),
      seo: { title: "About — Northwind Studio", description: "An editorial studio for content systems." },
    },
  });
  await publishEntry(ctx, about.id);

  /* ── Development environment ────────────────────────────────────────────── */

  const dev = (await getEnvironment(northwind.id, "development"))!;
  const devMember = ownerMember;
  const ctxDev: WorkspaceContext = {
    actor: demo,
    workspace: northwind,
    member: devMember,
    role: "owner",
    environmentId: "development",
    environment: dev,
  };
  for (const type of [authorType, blogType, productType, pageType]) {
    await saveContentType(northwind.id, "development", {
      ...type,
      createdAt: daysAgo(30),
      updatedAt: daysAgo(30),
    });
  }
  await createEntryForContext(ctxDev, {
    contentTypeId: blogType.id,
    fields: {
      title: "A development draft",
      slug: "a-development-draft",
      excerpt: "This entry exists only in the development environment to demonstrate isolation.",
      body: richDoc(
        p("Environment-scoped content. It will never appear in master or through a master delivery key."),
      ),
      cover_image: covers[4].id,
      author: authorIds[0],
      published_date: "2026-06-24",
      tags: ["process"],
      featured: false,
      seo: { title: "Dev draft" },
    },
  });
  console.log("· Development environment seeded");

  /* ── Second workspace (same owner) ──────────────────────────────────────── */

  const hearth = await createWorkspace(
    { id: demo.id, name: demo.name, email: demo.email },
    { name: "Hearth & Field", slug: "hearth-and-field" },
  );
  const hearthMember = (await getMember(hearth.id, demo.id))!;
  const hearthEnv = (await getEnvironment(hearth.id, "master"))!;
  const hearthCtx: WorkspaceContext = {
    actor: demo,
    workspace: hearth,
    member: hearthMember,
    role: "owner",
    environmentId: "master",
    environment: hearthEnv,
  };
  const journal = await createContentType(hearthCtx, {
    name: "Journal Entry",
    apiId: "journal-entry",
    description: "Short notes from the field.",
    fields: [
      field("title", "Title", "shortText", { required: true }),
      field("slug", "Slug", "slug", { required: true, unique: true }),
      field("note", "Note", "longText", { required: true }),
      field("mood", "Mood", "singleSelect", {
        options: [
          { label: "Calm", value: "calm" },
          { label: "Curious", value: "curious" },
          { label: "Busy", value: "busy" },
        ],
      }),
    ],
  });
  const note = await createEntryForContext(hearthCtx, {
    contentTypeId: journal.id,
    fields: {
      title: "First frost",
      slug: "first-frost",
      note: "The garden turned this morning. A good day for sorting the archive.",
      mood: "calm",
    },
  });
  await publishEntry(hearthCtx, note.id);
  await createEntryForContext(hearthCtx, {
    contentTypeId: journal.id,
    fields: {
      title: "A note on beginnings",
      slug: "a-note-on-beginnings",
      note: "Every workspace starts as an empty shelf. The first model is the first decision.",
      mood: "curious",
    },
  });
  console.log("· Second workspace seeded");

  /* ── Third workspace (isolated tenant) ──────────────────────────────────── */

  const meridian = await createWorkspace(
    { id: mira.id, name: mira.name, email: mira.email },
    { name: "Meridian Group", slug: "meridian-group" },
  );
  const miraMember = (await getMember(meridian.id, mira.id))!;
  const meridianCtx: WorkspaceContext = {
    actor: mira,
    workspace: meridian,
    member: miraMember,
    role: "owner",
    environmentId: "master",
    environment: (await getEnvironment(meridian.id, "master"))!,
  };
  await createContentType(meridianCtx, {
    name: "Quarterly Report",
    apiId: "quarterly-report",
    description: "Private investor reporting.",
    fields: [
      field("title", "Title", "shortText", { required: true }),
      field("summary", "Summary", "longText", { required: true }),
    ],
  });
  console.log("· Isolated tenant seeded");

  /* ── API key ────────────────────────────────────────────────────────────── */

  const { secret } = await createApiKey(ctx, {
    name: "Northwind marketing site",
    environmentId: "master",
    permissions: ["delivery.read"],
  });
  await fs.writeFile(path.join(dataDir, "demo-api-key.txt"), `${secret}\n`, "utf8");

  // Spread the audit trail across recent weeks so the activity view reads naturally.
  const auditPage = await db.list<{ id: string; timestamp: string }>(
    paths.auditLogs(northwind.id),
    { orderBy: [{ field: "timestamp", direction: "desc" }], limit: 120 },
  );
  let auditCursor = Date.now() - 4 * 60_000;
  for (const [index, log] of auditPage.items.entries()) {
    await db.update(`${paths.auditLogs(northwind.id)}/${log.id}`, {
      timestamp: new Date(auditCursor).toISOString(),
    });
    auditCursor -= (2 + ((index * 13) % 26)) * 3_600_000;
  }

  const entries = await listEntries(northwind.id, "master", { limit: 100 });
  console.log("");
  console.log("  Ledger demo ready");
  console.log("  ─────────────────────────────────────────────");
  console.log("  URL        http://localhost:3000");
  console.log("  Email      demo@ledger.local");
  console.log("  Password   demo1234");
  console.log("  Workspaces Northwind Studio, Hearth & Field");
  console.log("  Entries    " + entries.items.length + " in Northwind / master");
  console.log("  API key    " + path.join(dataDir, "demo-api-key.txt"));
  console.log("  ─────────────────────────────────────────────");
  console.log("");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
