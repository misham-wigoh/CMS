import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Calendar, User as UserIcon } from "lucide-react";
import { fetchBlogPostBySlug, fetchBlogPosts } from "@/lib/cms-client";
import { RichTextView } from "@/components/rich-text-view";

interface PostPageProps {
  params: Promise<{ slug: string }>;
}

/**
 * Configure page revalidation interval.
 */
export const revalidate = 60;

/**
 * Pre-renders static parameters for published blog posts at build time.
 */
export async function generateStaticParams() {
  try {
    const response = await fetchBlogPosts({ limit: 50 });
    return response.data
      .filter((post) => typeof post.slug === "string" && post.slug.length > 0)
      .map((post) => ({
        slug: post.slug as string,
      }));
  } catch {
    // Fall back to runtime generation if CMS is offline during build
    return [];
  }
}

/**
 * Generates dynamic SEO metadata based on CMS post contents.
 */
export async function generateMetadata({ params }: PostPageProps): Promise<Metadata> {
  const { slug } = await params;
  const post = await fetchBlogPostBySlug(slug);

  if (!post) {
    return {
      title: "Post Not Found",
    };
  }

  return {
    title: `${post.fields.title} | Wigoh Journal`,
    description: post.fields.excerpt,
    openGraph: {
      title: post.fields.title,
      description: post.fields.excerpt,
      images: post.fields.cover_image?.url ? [post.fields.cover_image.url] : [],
    },
  };
}

/**
 * Formats ISO date string.
 */
function formatDate(dateStr: string): string {
  try {
    return new Date(dateStr).toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return dateStr;
  }
}

/**
 * Dynamic Article Detail Page (RSC)
 *
 * Renders the full article with metadata, resolved author reference,
 * cover media, and ProseMirror rich-text content.
 */
export default async function BlogPostPage({ params }: PostPageProps) {
  const { slug } = await params;
  const post = await fetchBlogPostBySlug(slug, 1);

  if (!post) {
    notFound();
  }

  const { fields } = post;
  const author = fields.author?.fields;
  const cover = fields.cover_image;

  return (
    <article className="max-w-3xl mx-auto py-6">
      {/* Back navigation */}
      <div className="mb-8">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm font-medium text-gray-500 hover:text-gray-900 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to all articles
        </Link>
      </div>

      {/* Header */}
      <header className="space-y-4 pb-8 border-b border-gray-200">
        {fields.tags && fields.tags.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {fields.tags.map((tag) => (
              <span
                key={tag}
                className="px-3 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 capitalize border border-blue-100"
              >
                {tag}
              </span>
            ))}
          </div>
        )}

        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-gray-900 leading-tight">
          {fields.title}
        </h1>

        <p className="text-xl text-gray-600 leading-relaxed font-normal">
          {fields.excerpt}
        </p>

        {/* Author & Date metadata bar */}
        <div className="flex items-center justify-between pt-4 text-sm text-gray-500">
          <div className="flex items-center gap-3">
            {author?.avatar?.url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={author.avatar.url}
                alt={author.name}
                className="w-10 h-10 rounded-full object-cover border border-gray-200"
              />
            ) : (
              <span className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center text-gray-400">
                <UserIcon className="w-5 h-5" />
              </span>
            )}
            <div>
              <div className="font-semibold text-gray-900">{author?.name || "Staff Writer"}</div>
              {author?.role && <div className="text-xs text-gray-500">{author.role}</div>}
            </div>
          </div>

          <div className="flex items-center gap-1.5 text-gray-500">
            <Calendar className="w-4 h-4" />
            <time dateTime={fields.published_date || post.publishedAt}>
              {formatDate(fields.published_date || post.publishedAt)}
            </time>
          </div>
        </div>
      </header>

      {/* Hero Cover Image */}
      {cover?.url && (
        <div className="my-8 rounded-2xl overflow-hidden border border-gray-200 shadow-xs bg-gray-100">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={cover.url}
            alt={cover.alt || fields.title}
            className="w-full h-auto max-h-[500px] object-cover"
          />
          {cover.alt && (
            <p className="px-4 py-2 text-xs text-gray-500 text-center bg-gray-50 border-t border-gray-100">
              {cover.alt}
            </p>
          )}
        </div>
      )}

      {/* Main Rich-Text Content Body */}
      <div className="mt-8 prose prose-lg max-w-none">
        <RichTextView doc={fields.body} />
      </div>

      {/* Author Bio Footer */}
      {author && (
        <section className="mt-16 pt-8 border-t border-gray-200 bg-gray-50 p-6 rounded-2xl flex items-start gap-4">
          {author.avatar?.url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={author.avatar.url}
              alt={author.name}
              className="w-12 h-12 rounded-full object-cover shrink-0 border border-gray-200"
            />
          )}
          <div>
            <h3 className="font-bold text-gray-900 text-base">Written by {author.name}</h3>
            {author.role && <p className="text-xs text-blue-600 font-medium mb-1">{author.role}</p>}
            {author.bio && <p className="text-sm text-gray-600 leading-relaxed">{author.bio}</p>}
          </div>
        </section>
      )}
    </article>
  );
}
