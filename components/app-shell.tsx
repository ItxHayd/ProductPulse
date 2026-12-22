"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

const navItems = [
  { label: "Daily Picks", href: "/" },
  { label: "My Searches", href: "/my-searches" },
  { label: "Settings", href: "/settings" },
];

function navLinkClass(active: boolean): string {
  return active
    ? "px-gutter-md py-gutter-xs rounded bg-light-secondary-container text-light-on-secondary-container font-label text-label-lg transition-colors duration-state-change"
    : "px-gutter-md py-gutter-xs rounded text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container-low font-label text-label-lg transition-colors duration-state-change";
}

/** Shared sticky app header, identical across every Stitch screen. */
export function AppHeader() {
  const pathname = usePathname();
  const [navOpen, setNavOpen] = useState(false);
  const [session, setSession] = useState<{ email?: string } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const supabase = createClient();
    const load = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      setSession(
        session?.user
          ? { email: session.user.email ?? undefined }
          : null
      );
      setLoading(false);
    };
    load();
    const { data: sub } = supabase.auth.onAuthStateChange(() => {
      void load();
    });
    return () => {
      sub?.subscription.unsubscribe?.();
    };
  }, []);

  const userInitials = session?.email
    ? session.email
        .split("@")[0]
        .slice(0, 2)
        .toUpperCase()
    : "PP";

  return (
    <header className="sticky top-0 z-30 bg-light-surface-container-lowest border-b border-light-outline-variant">
      <div className="relative max-w-7xl mx-auto px-gutter-lg h-16 flex items-center justify-between gap-gutter-lg">
        <div className="flex items-center gap-gutter-xl">
          <Link
            href="/"
            className="flex items-center gap-gutter-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary rounded"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/productpulse-mark.svg"
              alt=""
              width={32}
              height={32}
              className="w-8 h-8 rounded"
            />
            <span className="font-headline text-title-lg text-light-on-surface">ProductPulse</span>
          </Link>
          {/* Desktop nav — hidden below md where the hamburger takes over */}
          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-gutter-xs">
            {navItems.map((item) => {
              const active =
                item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={navLinkClass(active)}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>
        <div className="flex items-center gap-gutter-sm">
          {loading ? (
            <div
              aria-hidden="true"
              className="hidden sm:block h-9 w-[88px] rounded border border-light-outline-variant bg-light-surface-container-low animate-pulse"
            />
          ) : session === null ? (
            <Link
              href="/sign-in"
              className="hidden sm:inline-flex items-center justify-center px-gutter-md py-gutter-xs rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-lg transition-colors duration-state-change ease-state-change hover:bg-light-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
            >
              Sign in
            </Link>
          ) : (
            <button
              type="button"
              aria-label="Open account menu"
              onClick={() => window.location.assign("/settings")}
              className="hidden sm:inline-flex items-center justify-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-lg transition-colors duration-state-change ease-state-change hover:bg-light-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
            >
              <span className="w-6 h-6 rounded-full bg-light-primary text-light-on-primary font-body text-body-sm flex items-center justify-center">
                {userInitials}
              </span>
              <span className="hidden sm:inline max-w-[140px] truncate">
                {session.email?.split("@")[0] ?? "Account"}
              </span>
              <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                keyboard_arrow_down
              </span>
            </button>
          )}
          {/* Mobile hamburger — shown below md */}
          <button
            type="button"
            aria-label={navOpen ? "Close navigation" : "Open navigation"}
            aria-expanded={navOpen}
            aria-controls="mobile-nav"
            onClick={() => setNavOpen((v) => !v)}
            className="md:hidden p-gutter-sm rounded bg-light-surface-container-low border border-light-outline-variant text-light-on-surface flex items-center justify-center transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              {navOpen ? "close" : "menu"}
            </span>
          </button>
        </div>
        {/* Mobile nav drawer — below md, toggled by the hamburger */}
        {navOpen && (
          <nav
            id="mobile-nav"
            aria-label="Primary navigation"
            className="md:hidden absolute top-16 right-0 left-0 z-30 bg-light-surface-container-lowest border-b border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-sm shadow-sm"
          >
            {navItems.map((item) => {
              const active =
                item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  onClick={() => setNavOpen(false)}
                  className={navLinkClass(active)}
                >
                  {item.label}
                </Link>
              );
            })}
            {/* Account / sign-in lives in the drawer on mobile so the
                top bar never collides with the brand. */}
            {loading ? null : session === null ? (
              <Link
                href="/sign-in"
                onClick={() => setNavOpen(false)}
                className="flex items-center gap-gutter-sm px-gutter-md py-gutter-sm rounded text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container-low font-label text-label-lg"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  login
                </span>
                Sign in
              </Link>
            ) : (
              <button
                type="button"
                aria-label="Open account settings"
                onClick={() => {
                  setNavOpen(false);
                  window.location.assign("/settings");
                }}
                className="flex items-center gap-gutter-sm px-gutter-md py-gutter-sm rounded text-light-on-surface hover:bg-light-surface-container-low font-label text-label-lg"
              >
                <span className="w-7 h-7 rounded-full bg-light-primary text-light-on-primary font-body text-body-sm flex items-center justify-center shrink-0">
                  {userInitials}
                </span>
                <span className="max-w-[180px] truncate text-left">
                  {session.email?.split("@")[0] ?? "Account"}
                </span>
                <span className="material-symbols-outlined text-title-md text-light-on-surface-variant" aria-hidden="true">
                  chevron_right
                </span>
              </button>
            )}
          </nav>
        )}
      </div>
    </header>
  );
}
