import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, LegalSection } from "@/components/legal-page";
import { POLICY_UPDATED, SUPPORT_HREF, SUPPORT_LABEL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Terms of use",
  description: "The rules for using Habitual.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of use"
      intro={`The rules for using Habitual on the web, iOS and Android. By creating an account you agree to them. Last updated ${POLICY_UPDATED}.`}
    >
      <LegalSection title="Your account">
        <p>You need to be at least 13, or the age your country requires. Keep your sign-in to yourself: you&apos;re responsible for what happens under your account.</p>
      </LegalSection>

      <LegalSection title="How to treat people">
        <p>There is no tolerance for objectionable content or abusive behaviour. Don&apos;t use Habitual to:</p>
        <ul>
          <li>harass, threaten or bully anyone, or encourage self-harm</li>
          <li>post hateful, sexual or illegal content</li>
          <li>send spam or pretend to be somebody else</li>
          <li>break, overload or get around the security of the service</li>
        </ul>
        <p>You can report a challenge or reaction, and block the person behind it, from the menu beside it. We review reports within 24 hours, and remove content and accounts that break these rules.</p>
      </LegalSection>

      <LegalSection title="Stakes">
        <p>A stake is a promise between you and your buddy. Habitual doesn&apos;t handle money, hold bets or enforce stakes. Don&apos;t use it for gambling or for anything unsafe or illegal.</p>
      </LegalSection>

      <LegalSection title="Your health">
        <p>Habitual tracks habits. It isn&apos;t medical advice. Check with a professional before changing your diet, exercise or treatment.</p>
      </LegalSection>

      <LegalSection title="Your content">
        <p>What you write stays yours. You let us store it and show it to the people you share your links with, because that&apos;s how the service works.</p>
      </LegalSection>

      <LegalSection title="The service">
        <p>Habitual is free and provided as it is, without guarantees. It may change, go offline or close. To the extent the law allows, we aren&apos;t liable for indirect losses from using it. Nothing here limits rights you have as a consumer.</p>
      </LegalSection>

      <LegalSection title="Ending it">
        <p>You can <Link href="/delete-account">delete your account</Link> any time. We can suspend accounts that break these terms.</p>
      </LegalSection>

      <LegalSection title="Apps from the App Store">
        <p>If you got the app from Apple, these terms are between you and us, not Apple. Apple isn&apos;t responsible for the app, its support, or claims about it, and can enforce these terms as a third-party beneficiary.</p>
      </LegalSection>

      <LegalSection title="Contact">
        <p>Questions: <a href={SUPPORT_HREF}>{SUPPORT_LABEL}</a>. See also the <Link href="/privacy">privacy policy</Link>.</p>
      </LegalSection>
    </LegalPage>
  );
}
