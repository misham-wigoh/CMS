import { Wordmark } from "@/components/brand/wordmark";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.08fr_0.92fr]">
      <aside className="relative hidden overflow-hidden bg-sidebar lg:flex">
        <div
          className="absolute inset-0 opacity-[0.12]"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(248,250,252,0.14) 1px, transparent 1px), linear-gradient(to bottom, rgba(248,250,252,0.14) 1px, transparent 1px)",
            backgroundSize: "32px 32px",
          }}
        />
        <div className="relative z-10 flex h-full w-full flex-col justify-between p-10 xl:p-14">
          <Wordmark tone="cream" href="/" />

          <div className="max-w-[480px]">
            <h1 className="display text-[48px] leading-[1.02] text-cream xl:text-[58px]">
              Content, kept in{" "}
              <span className="text-[#60a5fa]">order</span>.
            </h1>
            <p className="mt-5 max-w-[380px] text-[14px] leading-relaxed text-cream/65">
              Model your own content, publish immutable snapshots, and ship it anywhere
              through a delivery API. One platform, many workspaces, zero leakage.
            </p>

            <div className="mt-10 max-w-[420px] rounded-[8px] border border-cream/12 bg-cream/[0.04] p-5">
              <div className="flex items-center justify-between border-b border-cream/10 pb-3">
                <span className="mono text-[10px] font-medium uppercase tracking-[0.12em] text-cream/55">
                  Content model
                </span>
                <span className="mono text-[10px] text-[#60a5fa]">blog-post</span>
              </div>
              <div className="mt-3 space-y-2.5">
                {[
                  ["title", "Short text"],
                  ["slug", "Slug"],
                  ["body", "Rich text"],
                  ["author", "Reference → author"],
                ].map(([id, type]) => (
                  <div key={id} className="flex items-center justify-between font-mono text-[11px]">
                    <span className="text-cream/85">{id}</span>
                    <span className="text-cream/45">{type}</span>
                  </div>
                ))}
              </div>
              <div className="mt-3.5 flex items-center gap-2 border-t border-cream/10 pt-3">
                <span className="size-1.5 rounded-full bg-[#22c55e]" />
                <span className="mono text-[10px] uppercase tracking-[0.12em] text-cream/50">
                  Published · v4
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-cream/10 pt-5">
            <span className="mono text-[10px] uppercase tracking-[0.12em] text-cream/40">
              WIGOH Systems
            </span>
            <span className="mono text-[10px] uppercase tracking-[0.12em] text-cream/40">
              v1.0
            </span>
          </div>
        </div>
      </aside>

      <main className="flex min-h-screen flex-col">
        <div className="flex items-center justify-between border-b border-line px-6 py-5 lg:hidden">
          <Wordmark />
          <span className="mono text-[9px] uppercase tracking-[0.14em] text-faint">V 1.0</span>
        </div>
        <div className="flex flex-1 items-center justify-center px-6 py-12 sm:px-10">
          <div className="w-full max-w-[392px]">{children}</div>
        </div>
        <footer className="px-6 pb-7">
          <p className="mono text-center text-[9px] uppercase tracking-[0.14em] text-faint">
            Firebase Auth · HttpOnly sessions · Workspace isolation
          </p>
        </footer>
      </main>
    </div>
  );
}
