import Link from "next/link";

const footerNav = [
  { label: "Daily Picks", href: "/" },
  { label: "My Searches", href: "/my-searches" },
  { label: "Settings", href: "/settings" },
  { label: "Sign in", href: "/sign-in" },
];

const footerLegalNav = [
  { label: "FAQ", href: "/faq" },
  { label: "Terms of service", href: "/terms" },
  { label: "Privacy", href: "/privacy" },
];

/**
 * Shared quiet footer, rendered at the bottom of every screen
 * (counterpart of AppHeader in app-shell.tsx). Server component —
 * all content is static, so no client interactivity is needed.
 */
export function AppFooter() {
  const year = new Date().getFullYear();
  return (
    <footer className="border-t border-light-outline-variant bg-light-surface-container-lowest">
      <div className="max-w-7xl mx-auto px-gutter-lg py-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-gutter-lg">
          {/* Brand block */}
          <div className="flex flex-col gap-gutter-xs">
            <Link
              href="/"
              className="flex items-center gap-gutter-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary rounded"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/productpulse-mark.svg"
                alt=""
                width={28}
                height={28}
                className="w-7 h-7 rounded"
              />
              <span className="font-headline text-title-md text-light-on-surface">ProductPulse</span>
            </Link>
            <p className="font-body text-body-md text-light-on-surface-variant">
              AI finds the products that print money — real supplier pricing, real demand data, one
              score you can trust.
            </p>
          </div>

          {/* Footer navigation */}
          <nav aria-label="Footer" className="flex flex-wrap items-center gap-gutter-md">
            {footerNav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="font-label text-label-md text-light-on-surface-variant hover:text-light-on-surface transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary rounded"
              >
                {item.label}
              </Link>
            ))}
            <span className="w-px h-4 bg-light-outline-variant hidden md:block" aria-hidden="true" />
            {footerLegalNav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="font-label text-label-md text-light-on-surface-variant/80 hover:text-light-on-surface transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary rounded"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>

        {/* Fine print */}
        <div className="pt-gutter-md border-t border-light-outline-variant/60 flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-xs">
          <p className="font-label text-label-sm text-light-on-surface-variant">
            © {year} ProductPulse. All prices, margins and scores are estimates — not financial
            advice.
          </p>
          <p className="font-label text-label-sm text-light-on-surface-variant">
            Sourced live from AliExpress &amp; GeekBuying listings.
          </p>
        </div>
      </div>
    </footer>
  );
}
