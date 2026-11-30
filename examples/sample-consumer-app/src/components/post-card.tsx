import Link from "next/link";
import { Calendar, User as UserIcon } from "lucide-react";
import type { BlogPostFields, DeliveryEntry } from "@/lib/types";

/**
 * Props definition for PostCard component.
 */
interface PostCardProps {
  /** Published blog post entry from the Delivery API */
  post: DeliveryEntry<BlogPostFields>;
}

/**
 * Formats an ISO-8601 date string to human-readable month, day, and year.
 *
 * @param dateStr ISO date string
 * @returns Formatted date e.g. "Nov 14, 2026"
 */
function formatDate(dateStr: string): string {
  try {
    const date = new Date(dateStr);
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return dateStr;
  }
}

/**
 * PostCard Component
 *
 * Displays a summarized card for a blog post within archive listings, including
 * responsive cover image, tags, excerpt, and author reference.
 */
export function PostCard({ post }: PostCardProps) {
  const { fields, slug } = post;
  const author = fields.author?.fields;
  const cover = fields.cover_image;

  return (
    <article className="group flex flex-col bg-white rounded-xl border border-gray-200 shadow-xs hover:shadow-md hover:border-gray-300 transition-all overflow-hidden">
      {cover?.url && (
        <Link href={`/posts/${slug}`} className="relative aspect-16/9 overflow-hidden bg-gray-100">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={cover.url}
            alt={cover.alt || fields.title}
            className="w-full h-full object-cover group-hover:scale-102 transition-transform duration-300"
          />
        </Link>
      )}

      <div className="flex-1 p-6 flex flex-col justify-between">
        <div>
          {fields.tags && fields.tags.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-3">
              {fields.tags.map((tag) => (
                <span
                  key={tag}
                  className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700 capitalize border border-blue-100"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}

          <h2 className="text-xl font-bold text-gray-900 group-hover:text-blue-600 transition-colors line-clamp-2">
            <Link href={`/posts/${slug}`}>{fields.title}</Link>
          </h2>

          <p className="mt-2.5 text-gray-600 text-sm line-clamp-3 leading-relaxed">
            {fields.excerpt}
          </p>
        </div>

        <div className="mt-6 pt-4 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
          <div className="flex items-center gap-2.5">
            {author?.avatar?.url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={author.avatar.url}
                alt={author.name}
                className="w-7 h-7 rounded-full object-cover border border-gray-200"
              />
            ) : (
              <span className="w-7 h-7 rounded-full bg-gray-100 flex items-center justify-center text-gray-400">
                <UserIcon className="w-3.5 h-3.5" />
              </span>
            )}
            <span className="font-medium text-gray-800">{author?.name || "Editorial Team"}</span>
          </div>

          <div className="flex items-center gap-1.5 text-gray-400">
            <Calendar className="w-3.5 h-3.5" />
            <span>{formatDate(fields.published_date || post.publishedAt)}</span>
          </div>
        </div>
      </div>
    </article>
  );
}
