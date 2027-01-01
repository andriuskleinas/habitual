import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, LegalSection } from "@/components/legal-page";
import { SUPPORT_HREF, SUPPORT_LABEL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Support",
  description: "Get help with Habitual.",
  alternates: { canonical: "/support" },
};

export default function SupportPage() {
  return (
    <LegalPage title="Support" intro="Help with Habitual on the web, iOS and Android.">
      <LegalSection title="Get in touch">
        <p>Contact us through <a href={SUPPORT_HREF}>{SUPPORT_LABEL}</a>. Say which phone or browser you&apos;re using and what you expected to happen.</p>
      </LegalSection>
      <LegalSection title="I can't sign in">
        <p>Use <Link href="/forgot-password">Reset your password</Link>, or ask for a magic link on the sign-in screen. Open the link on the same device you asked from, and check your spam folder.</p>
      </LegalSection>
      <LegalSection title="When does a day end?">
        <p>Habitual&apos;s days run on UTC everywhere, so you and your buddy always see the same day. The app shows when the day ends in your time.</p>
      </LegalSection>
      <LegalSection title="Someone is bothering me">
        <p>Open the menu beside their reaction, or at the bottom of their challenge, to report it or block them. Blocked people can&apos;t see your challenges or react to them. If you don&apos;t have an account, contact us with the link.</p>
      </LegalSection>
      <LegalSection title="I want to leave">
        <p><Link href="/delete-account">Delete your account</Link> and everything in it.</p>
      </LegalSection>
    </LegalPage>
  );
}
