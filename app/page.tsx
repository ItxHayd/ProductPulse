import { AppHeader } from "@/components/app-shell";
import { AppFooter } from "@/components/app-footer";
import { RotatingPhrase } from "@/components/rotating-phrase";
import { SearchForm } from "@/components/search-form";
import { ProductCard } from "@/components/product-card";
import { getDailyPicks } from "@/lib/data/daily-picks";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const picks = await getDailyPicks();

  return (
    <>
      <AppHeader />
      <main className="flex-1 w-full flex flex-col">
        {/* Hero Search Section */}
        <section
          aria-labelledby="hero-heading"
          className="hero-grid relative flex flex-col items-center text-center gap-gutter-md w-full min-h-[calc(100dvh-4rem)] border-b border-light-outline-variant/60"
        >
          {/* Floating Orbiting Product Chips (Desktop layout inspired by reference) */}
          <div className="hidden lg:block absolute inset-0 max-w-7xl mx-auto pointer-events-none select-none">
            {/* Top Left Floating Card */}
            <div className="absolute top-8 left-8 xl:left-12 flex items-center gap-3 p-2.5 pr-4 bg-light-surface-container-lowest/90 backdrop-blur-md border border-light-outline-variant/80 rounded-2xl shadow-lg transition-transform duration-500 hover:scale-105 animate-[float-drift-slow_6s_ease-in-out_infinite]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/home/product-1.jpg"
                alt=""
                className="w-12 h-12 rounded-xl object-cover border border-light-outline-variant/50"
              />
              <div className="text-left">
                <p className="font-title text-label-md text-light-on-surface font-semibold">Levitation Lamp</p>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="w-2 h-2 rounded-full bg-light-primary"></span>
                  <span className="font-mono text-label-sm text-light-primary font-medium">Opp 82/100</span>
                </div>
              </div>
            </div>

            {/* Bottom Left Floating Card */}
            <div className="absolute bottom-10 left-16 xl:left-24 flex items-center gap-3 p-2.5 pr-4 bg-light-surface-container-lowest/90 backdrop-blur-md border border-light-outline-variant/80 rounded-2xl shadow-lg transition-transform duration-500 hover:scale-105 animate-[float-drift-medium_5s_ease-in-out_infinite]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/home/product-2.jpg"
                alt=""
                className="w-12 h-12 rounded-xl object-cover border border-light-outline-variant/50"
              />
              <div className="text-left">
                <p className="font-title text-label-md text-light-on-surface font-semibold">Pet Roller Pro</p>
                <span className="font-mono text-label-sm text-light-on-surface-variant font-medium">$8.10 profit/unit</span>
              </div>
            </div>

            {/* Top Right Floating Card */}
            <div className="absolute top-10 right-8 xl:right-12 flex items-center gap-3 p-2.5 pr-4 bg-light-surface-container-lowest/90 backdrop-blur-md border border-light-outline-variant/80 rounded-2xl shadow-lg transition-transform duration-500 hover:scale-105 animate-[float-drift-fast_4s_ease-in-out_infinite]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/home/product-3.jpg"
                alt=""
                className="w-12 h-12 rounded-xl object-cover border border-light-outline-variant/50"
              />
              <div className="text-left">
                <p className="font-title text-label-md text-light-on-surface font-semibold">Laptop Stand — Carbon</p>
                <span className="font-mono text-label-sm text-jade-emerald font-semibold">↗ +64% Demand</span>
              </div>
            </div>

            {/* Bottom Right Floating Card */}
            <div className="absolute bottom-8 right-16 xl:right-24 flex items-center gap-3 p-2.5 pr-4 bg-light-surface-container-lowest/90 backdrop-blur-md border border-light-outline-variant/80 rounded-2xl shadow-lg transition-transform duration-500 hover:scale-105 animate-[float-drift-pulse_8s_ease-in-out_infinite]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/my-searches/product-1.jpg"
                alt=""
                className="w-12 h-12 rounded-xl object-cover border border-light-outline-variant/50"
              />
              <div className="text-left">
                <p className="font-title text-label-md text-light-on-surface font-semibold">4K Mini Projector</p>
                <span className="font-mono text-label-sm text-light-primary font-medium">48% Margin</span>
              </div>
            </div>
          </div>

          <div className="max-w-3xl w-full min-w-0 mx-auto px-gutter-lg flex flex-col items-center justify-center flex-1 gap-gutter-md z-10">
            <h1
              id="hero-heading"
              className="font-display text-display-lg-mobile md:text-display-lg text-light-on-surface text-balance tracking-tight"
            >
              AI finds products that <RotatingPhrase />.
            </h1>
            <p className="font-body text-body-lg text-light-on-surface-variant text-pretty max-w-xl">
              Real supplier pricing, real demand data, one score you can trust.
            </p>
            <SearchForm />
          </div>
        </section>

        {/* Today's Winning Products Grid */}
        <section aria-labelledby="daily-picks-heading" className="max-w-7xl w-full mx-auto px-gutter-lg py-section flex flex-col gap-gutter-lg">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-gutter-sm border-b border-light-outline-variant pb-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <h2
                id="daily-picks-heading"
                className="font-headline text-headline-md text-light-on-surface"
              >
                Today&rsquo;s Winning Products
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Generated daily from verified supplier feeds and 90-day demand velocity.
              </p>
            </div>
            <span className="font-label text-label-md text-light-on-surface-variant tabular-nums">
              Showing {picks.length} of 10 daily picks
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-gutter-lg items-start">
            {picks.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </section>
      </main>
      <AppFooter />
    </>
  );
}
