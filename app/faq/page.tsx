import Link from "next/link";
import { AppHeader } from "@/components/app-shell";
import { AppFooter } from "@/components/app-footer";

export const metadata = {
  title: "FAQ",
  description:
    "Frequently asked questions about ProductPulse — daily picks, AI research searches, supplier pricing, limits, and your data.",
};

/**
 * /faq — static, accordion-style FAQ. Native <details>/<summary> keeps it a
 * server component: no client JS, accessible, and consistent with the
 * design system (jade/forest tokens from tailwind.config.ts).
 */
const faqs = [
  {
    q: "What is ProductPulse?",
    a: "ProductPulse is an AI product-research tool for dropshippers and online sellers. It scans live supplier listings, estimates what a product could sell for, how much margin that leaves you, and how crowded the niche is — then rolls it all into one opportunity score you can compare across products.",
  },
  {
    q: "What are the Daily Picks?",
    a: "10 products, refreshed every day at 00:00 UTC, no sign-in required. Each pick shows the supplier, estimated price and margin, a demand trend over the last 90 days, and a short market playbook (best market, target customer, marketing angles, seasonality and risks).",
  },
  {
    q: "How do the AI searches work?",
    a: "Describe a niche or product direction, and an agent pipeline researches it for you: it pulls live supplier listings, estimates the selling price (sourcing cost + shipping + ~3% payment fees), scores opportunity and competition from 0–100, and writes a market playbook. A completed run typically takes about a minute and a half.",
  },
  {
    q: "How many searches can I run?",
    a: "With a free account you get 3 AI searches per day. Add your own AI provider key (OpenAI, Anthropic, or Gemini) in Settings to raise that to 10 searches per day.",
  },
  {
    q: "Are the supplier prices real?",
    a: "Yes — prices are pulled live from AliExpress and GeekBuying listings, not invented. Suggested selling prices, margins, and scores are estimates with shipping and payment fees factored in. They are research inputs, not financial advice: always check the live listing before you commit to a product.",
  },
  {
    q: "What is the opportunity score?",
    a: "A 0–100 score that combines estimated margin, demand trend, and competition. Higher means a better opportunity. A companion competition score tells you how saturated the niche already is.",
  },
  {
    q: "What does My Searches keep?",
    a: "Your 3 most recent AI research runs, saved automatically with results, supplier estimates, and playbooks. Click any saved query to re-open its results — no new research is triggered.",
  },
  {
    q: "How is my bring-your-own API key handled?",
    a: "Encrypted and stored on your account, used only for your searches, and never shared with anyone else. You are billed by your provider for key usage. Remove the key in Settings at any time.",
  },
  {
    q: "Do I need a credit card?",
    a: "No. The free tier — 3 AI searches a day plus unlimited Daily Picks — is available with a free email account. No payment details are asked at any point.",
  },
  {
    q: "Where does the data come from?",
    a: "Supplier listings are sourced live from AliExpress and GeekBuying. Demand and trend signals come from our research pipeline. Every figure shown is an estimate for research purposes — the fine print in our footer applies to the whole product.",
  },
];

export default function FaqPage() {
  return (
    <div className="flex-1 w-full flex flex-col">
      <AppHeader />
      <main className="flex-1 w-full">
        <div className="max-w-3xl mx-auto px-gutter-lg py-section flex flex-col gap-gutter-xl">
          <header className="flex flex-col gap-gutter-xs">
            <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface">
              Frequently asked questions
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant">
              How ProductPulse works, what it costs, and how your data is
              handled. Everything below reflects the product as it ships
              today.
            </p>
          </header>

          <section aria-label="Frequently asked questions" className="flex flex-col gap-gutter-md">
            {faqs.map((item) => (
              <details
                key={item.q}
                className="group rounded-md bg-light-surface-container-lowest border border-light-outline-variant shadow-sm"
              >
                <summary className="flex items-center justify-between gap-gutter-md p-gutter-lg cursor-pointer list-none font-title text-title-md text-light-on-surface transition-colors duration-state-change group-open:border-b group-open:border-light-outline-variant/60 [&::-webkit-details-marker]:hidden">
                  <span>{item.q}</span>
                  <span
                    className="material-symbols-outlined text-title-md text-light-primary shrink-0 transition-transform duration-state-change group-open:rotate-180"
                    aria-hidden="true"
                  >
                    expand_more
                  </span>
                </summary>
                <p className="px-gutter-lg pb-gutter-lg pt-gutter-sm font-body text-body-md text-light-on-surface-variant">
                  {item.a}
                </p>
              </details>
            ))}
          </section>

          <footer className="rounded-md bg-light-surface-container-low border border-light-outline-variant p-gutter-lg flex flex-col gap-gutter-sm">
            <p className="font-title text-title-md text-light-on-surface">
              Something you are looking for is not here?
            </p>
            <p className="font-body text-body-md text-light-on-surface-variant">
              All prices, margins and scores are estimates — not financial
              advice. Read the{" "}
              <Link
                href="/terms"
                className="text-light-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary rounded"
              >
                Terms of service
              </Link>{" "}
              and the{" "}
              <Link
                href="/privacy"
                className="text-light-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary rounded"
              >
                Privacy policy
              </Link>
              .
            </p>
          </footer>
        </div>
      </main>
      <AppFooter />
    </div>
  );
}
