import { AppHeader } from "@/components/app-shell";
import { AppFooter } from "@/components/app-footer";

export const metadata = {
  title: "Privacy policy",
  description:
    "What ProductPulse collects, how your bring-your-own API key is handled, which third parties see your data, and your rights.",
};

interface PrivacySection {
  heading: string;
  paragraphs: string[];
}

const sections: PrivacySection[] = [
  {
    heading: "1. What we collect",
    paragraphs: [
      "Account: when you sign up, Supabase Auth stores your email address and account metadata (creation date, last sign-in).",
      "Your research: we store your 3 most recent AI search runs — the query, the results with supplier estimates, and the generated playbook — so My Searches can re-open them.",
      "Settings: your tier and daily-usage counters, and, if you connect one, your bring-your-own provider choice (OpenAI, Anthropic, or Gemini) and API key. The key is encrypted before it is stored.",
      "We do not collect payment details (there is no paid tier yet), precise location, device fingerprinting, or advertising identifiers.",
    ],
  },
  {
    heading: "2. How we use it",
    paragraphs: [
      "Your account powers the free daily allowance (3 AI searches/day, 10 with a bring-your-own key). Your stored runs power My Searches. Nothing you do on ProductPulse is used to build advertising profiles or sold to anyone.",
    ],
  },
  {
    heading: "3. Cookies and sessions",
    paragraphs: [
      "One cookie keeps you signed in: a Supabase session cookie set when you sign in (it has the form sb-…-auth-token). Clearing it or signing out ends the session on that device. No other tracking cookies are set.",
    ],
  },
  {
    heading: "4. Third parties",
    paragraphs: [
      "Supabase (hosting, authentication, and our database) and Vercel (deployment and the daily-picks scheduler) operate the infrastructure behind the product. Supplier listings and images are fetched from AliExpress and GeekBuying listings, server-side; the data we store from a listing is the fields needed to show a product, its price estimate, and its image.",
      "When you use a bring-your-own key, your search queries are sent to the provider you chose (OpenAI, Anthropic, or Gemini) to run the research, under that provider's own privacy policy. Without a bring-your-own key, searches run on our configured model instead. Either way, the key and queries are never shared with other ProductPulse users.",
    ],
  },
  {
    heading: "5. Data retention and security",
    paragraphs: [
      "Daily Picks are regenerated every day at 00:00 UTC; each day's picks replace the day before. Account data (your 3 most recent runs and settings) is kept for as long as the account exists. Data in transit is encrypted with TLS; at rest it is protected by Supabase's encryption, and bring-your-own API keys are additionally encrypted before storage.",
      "No self-serve account deletion flow exists yet: to request export or deletion of your account data, contact the operator of this service. Signing out ends your session immediately but does not delete stored data.",
    ],
  },
  {
    heading: "6. Children",
    paragraphs: [
      "ProductPulse is a business-research tool and is not directed to children under 16. We do not knowingly collect personal information from them.",
    ],
  },
  {
    heading: "7. Changes",
    paragraphs: [
      "This policy is revised when the product changes in ways that affect your data (new data sources, new tiers, new processors). The date below reflects the last revision.",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <div className="flex-1 w-full flex flex-col">
      <AppHeader />
      <main className="flex-1 w-full">
        <div className="max-w-3xl mx-auto px-gutter-lg py-section flex flex-col gap-gutter-xl">
          <header className="flex flex-col gap-gutter-xs">
            <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface">
              Privacy policy
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Last revised: December 28, 2026. What ProductPulse collects, who
              can see it, and how to get your data back.
            </p>
          </header>

          <article className="flex flex-col gap-gutter-xl">
            {sections.map((section) => (
              <section key={section.heading} aria-label={section.heading} className="flex flex-col gap-gutter-sm">
                <h2 className="font-title text-title-lg text-light-on-surface">{section.heading}</h2>
                {section.paragraphs.map((paragraph) => (
                  <p key={paragraph.slice(0, 40)} className="font-body text-body-md text-light-on-surface-variant">
                    {paragraph}
                  </p>
                ))}
              </section>
            ))}
          </article>
        </div>
      </main>
      <AppFooter />
    </div>
  );
}
