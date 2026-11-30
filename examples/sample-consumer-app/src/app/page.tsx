import { fetchBlogPosts, getDeliveryApiKey, getCmsBaseUrl } from "@/lib/cms-client";
import { PostCard } from "@/components/post-card";
import { AlertCircle, Key, RefreshCw } from "lucide-react";

/**
 * Configure page revalidation interval (Incremental Static Regeneration).
 */
export const revalidate = 60;

/**
 * Blog Index Page (RSC)
 *
 * Fetches published blog entries from the Ledger CMS Delivery API, handles error states
 * with setup guidance, and renders responsive article cards.
 */
export default async function HomePage() {
  const apiKey = getDeliveryApiKey();
  const cmsUrl = getCmsBaseUrl();

  // If API key is missing, render an actionable setup helper
  if (!apiKey) {
    return (
      <div className="py-12">
        <div className="max-w-xl mx-auto p-8 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 shadow-xs">
          <div className="flex items-center gap-3 mb-4 text-amber-700">
            <Key className="w-6 h-6" />
            <h2 className="text-xl font-bold">Delivery API Key Required</h2>
          </div>
          <p className="text-sm leading-relaxed mb-6">
            The consumer application could not find a valid API key in{" "}
            <code className="bg-amber-100/80 px-1.5 py-0.5 rounded font-mono text-xs">
              .env.local
            </code>{" "}
            or in the local demo database.
          </p>
          <div className="space-y-3 text-xs bg-white/80 p-4 rounded-xl border border-amber-200/60 font-mono">
            <p className="font-semibold text-amber-800">Option 1 — Automatic Local Demo:</p>
            <p className="text-gray-700">Run the seed command in the CMS root directory:</p>
            <div className="p-2 rounded bg-gray-900 text-emerald-400">npm run seed</div>
            <p className="font-semibold text-amber-800 mt-3">Option 2 — Manual API Key:</p>
            <p className="text-gray-700">
              Create an API key in the CMS Dashboard under <strong>Settings &gt; API Keys</strong> and
              paste it into{" "}
              <code className="bg-gray-100 px-1 py-0.5 rounded">.env.local</code>:
            </p>
            <div className="p-2 rounded bg-gray-900 text-gray-200">
              LEDGER_DELIVERY_API_KEY=your_key_here
            </div>
          </div>
        </div>
      </div>
    );
  }

  let posts = [];
  let fetchError: string | null = null;

  try {
    const response = await fetchBlogPosts({ limit: 12, include: 1 });
    posts = response.data;
  } catch (error) {
    fetchError = error instanceof Error ? error.message : "Failed to load content";
  }

  return (
    <div className="space-y-10">
      {/* Hero Header */}
      <section className="text-center py-8 sm:py-12 border-b border-gray-200/80">
        <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-gray-900">
          The Ledger Journal
        </h1>
        <p className="mt-4 text-lg text-gray-600 max-w-2xl mx-auto">
          Insights on product design, engineering, and architecture delivered directly from
          Ledger Headless CMS.
        </p>
      </section>

      {/* Error state */}
      {fetchError && (
        <div className="p-6 rounded-xl bg-red-50 border border-red-200 text-red-800 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-red-600" />
          <div className="text-sm">
            <h3 className="font-semibold">Unable to fetch from Delivery API</h3>
            <p className="mt-1 text-red-700">{fetchError}</p>
            <p className="mt-2 text-xs text-red-600">
              Target endpoint: <code className="font-mono">{cmsUrl}/api/v1/delivery/blog-post</code>
            </p>
          </div>
        </div>
      )}

      {/* Empty State */}
      {!fetchError && posts.length === 0 && (
        <div className="text-center py-16 bg-white rounded-2xl border border-dashed border-gray-300 p-8">
          <RefreshCw className="w-8 h-8 mx-auto text-gray-400 animate-spin" />
          <h3 className="mt-4 text-lg font-semibold text-gray-900">No published posts found</h3>
          <p className="mt-2 text-sm text-gray-500 max-w-md mx-auto">
            Ensure you have published at least one blog post in the Ledger CMS dashboard, or run{" "}
            <code className="bg-gray-100 px-1 py-0.5 rounded font-mono text-xs">npm run seed</code>{" "}
            in the CMS repository root.
          </p>
        </div>
      )}

      {/* Post Grid */}
      {posts.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {posts.map((post) => (
            <PostCard key={post.id} post={post} />
          ))}
        </div>
      )}
    </div>
  );
}
