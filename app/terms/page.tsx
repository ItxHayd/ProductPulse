import { AppHeader } from "@/components/app-shell";
import { AppFooter } from "@/components/app-footer";

export const metadata = {
  title: "Terms of service",
  description:
    "Terms of service for ProductPulse — how the estimates work, account rules, bring-your-own-key responsibilities, and our disclaimers.",
};

interface TermsSection {
  heading: string;
  paragraphs: string[];
}

const sections: TermsSection[] = [
  {
    heading: "1. The service",
    paragraphs: [
      "ProductPulse is a product-research tool for people who sell online. It researches products by pulling live supplier listings (currently sourced from AliExpress and GeekBuying), estimating selling prices, margins, and demand, and presenting each product with an opportunity score and a market playbook.",
      "Every price, margin, score, and playbook shown on ProductPulse is an estimate generated for research purposes. Estimates are not financial, investment, tax, or legal advice, and they are not a guarantee of any business outcome. You are solely responsible for your own due diligence — verifying live listings, suppliers, shipping, duties, and compliance — before you sell anything.",
    ],
  },
  {
    heading: "2. Accounts and daily limits",
    paragraphs: [
      "AI research searches require a free account created by signing in with an email address (authenticity is handled by Supabase). One account per person. The free tier includes 3 AI searches per day; accounts that bring their own AI provider key are allowed 10 AI searches per day.",
      "You are responsible for keeping your credentials safe and for all activity under your account. Daily Picks are available to everyone, with or without an account.",
    ],
  },
  {
    heading: "3. Bring-your-own API key",
    paragraphs: [
      "You may connect your own OpenAI, Anthropic, or Gemini API key to run searches at the higher limit. Your key is encrypted at rest on your account and is used only to run your searches — it is never shared with other users or used for anything else.",
      "You remain directly responsible for your own key: the charges your provider bills you for using it, and your compliance with your provider's terms of service and acceptable-use policies. You may remove your key at any time from Settings.",
    ],
  },
  {
    heading: "4. Your content",
    paragraphs: [
      "Your search queries and the results we store for you belong to you. You may use them for your own business research.",
      "You may not scrape, resell, or republish ProductPulse's output (estimates, scores, playbooks) as a competing product or service, and you may not use our name, branding, or the ProductPulse mark without permission. All interface, text, and design assets on the site are the property of ProductPulse unless marked otherwise.",
    ],
  },
  {
    heading: "5. Third-party data and trademarks",
    paragraphs: [
      "Product listings, prices, and images are sourced from third-party marketplaces. AliExpress and GeekBuying are trademarks of their respective owners; ProductPulse is not affiliated with, endorsed by, or sponsored by them. Third-party data can change at any time — a listing or price we show today may be gone or different tomorrow.",
      "Links to supplier or comparable listings open third-party sites that have their own terms and policies, which you accept when you use them.",
    ],
  },
  {
    heading: "6. No warranty",
    paragraphs: [
      "ProductPulse and its estimates are provided \"as is\" and \"as available\", without warranties of any kind, whether express or implied, including merchantability, fitness for a particular purpose, accuracy, or non-infringement. We do not guarantee that any product, margin, or score reflects what you will actually earn or encounter.",
    ],
  },
  {
    heading: "7. Limitation of liability",
    paragraphs: [
      "To the maximum extent permitted by law, ProductPulse and its operators are not liable for any damages — including lost profits, lost revenue, or business decisions made from our estimates — arising from your use of, or inability to use, the service, or from reliance on any estimate shown on it. Our total liability for any claim is limited to the amount you paid us in the 30 days before the claim (which, on the free tier, is zero).",
    ],
  },
  {
    heading: "8. Changes to the service",
    paragraphs: [
      "We may change search limits, data sources, scoring, or features at any time, and we may suspend or discontinue parts of the service (including Daily Picks) with notice on this site. These terms may be updated from time to time; the date below reflects the last revision, and continued use of ProductPulse after a revision means you accept the updated terms.",
    ],
  },
];

export default function TermsPage() {
  return (
    <div className="flex-1 w-full flex flex-col">
      <AppHeader />
      <main className="flex-1 w-full">
        <div className="max-w-3xl mx-auto px-gutter-lg py-section flex flex-col gap-gutter-xl">
          <header className="flex flex-col gap-gutter-xs">
            <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface">
              Terms of service
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Last revised: December 28, 2026. These terms govern your use of
              ProductPulse — the AI product-research tool that finds products,
              estimates margins, and scores opportunities.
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
