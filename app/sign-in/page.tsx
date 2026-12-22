import { AppHeader } from "@/components/app-shell";
import { AppFooter } from "@/components/app-footer";
import { AuthCard, AuthPreview } from "@/components/auth-card";

/**
 * /sign-in — centered two-column auth screen. An app header is kept so the
 * page is not a dead-end on mobile (no back navigation out of it).
 * Left: pitch + Daily Picks preview card. Right: tabbed sign-in / signup card.
 */
export default function SignInPage() {
  return (
    <div className="flex-1 w-full flex flex-col">
      <AppHeader />
      <div className="flex-1 w-full flex items-center justify-center p-gutter-lg">
        <main className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-2 gap-gutter-xl items-center">
          {/* Left: short pitch + Daily Picks thumbnail preview */}
          <AuthPreview />

          {/* Right: Sign in / Create free account */}
          <AuthCard />
        </main>
      </div>
      <AppFooter />
    </div>
  );
}
