import type { Metadata } from "next";
import "./globals.css";

/**
 * Google fonts used by every Stitch screen (Material-You jade/forest palette).
 * Plain <link> tags keep the stack 1:1 with the design system.
 */
const fontLinks = [
  { href: "https://fonts.googleapis.com/css2?family=Mulish:wght@600;700&display=swap", rel: "stylesheet" },
  { href: "https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;500;600&display=swap", rel: "stylesheet" },
  { href: "https://fonts.googleapis.com/css2?family=Fraunces:ital,wght@0,400;1,400&display=swap", rel: "stylesheet" },
  { href: "https://fonts.googleapis.com/css2?family=Source+Code+Pro:wght@500&display=swap", rel: "stylesheet" },
  {
    href: "https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=swap",
    rel: "stylesheet",
  },
];

export const metadata: Metadata = {
  title: {
    default: "ProductPulse — AI product research for dropshippers",
    template: "%s — ProductPulse",
  },
  description:
    "AI finds the products that print money. Real supplier pricing, real demand data, one score you can trust.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        {fontLinks.map((link) => (
          <link key={link.href} href={link.href} rel={link.rel as "stylesheet" | "preload"} />
        ))}
      </head>
      <body className="bg-light-surface text-light-on-surface font-body min-h-screen flex flex-col">
        {children}
      </body>
    </html>
  );
}
