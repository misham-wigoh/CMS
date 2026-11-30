import Link from "next/link";
import { BookOpen } from "lucide-react";

/**
 * Top navigation bar for the sample consumer application.
 *
 * Provides persistent header links, brand identification, and a status badge
 * indicating connection to the Ledger CMS Delivery API.
 */
export function Navbar() {
  return (
    <header className="border-b border-gray-200 bg-white/80 backdrop-blur-md sticky top-0 z-30">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2.5 font-semibold text-gray-900 hover:text-blue-600 transition-colors">
          <span className="p-1.5 rounded-lg bg-blue-50 text-blue-600 border border-blue-100">
            <BookOpen className="w-5 h-5" />
          </span>
          <span className="tracking-tight text-lg">Ledger Reader</span>
        </Link>
        <div className="flex items-center gap-4 text-sm text-gray-600">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            Delivery API
          </span>
          <a
            href="http://localhost:3000"
            target="_blank"
            rel="noreferrer"
            className="hover:text-gray-900 transition-colors font-medium text-xs text-gray-500 hover:underline"
          >
            Open CMS Dashboard &rarr;
          </a>
        </div>
      </div>
    </header>
  );
}
