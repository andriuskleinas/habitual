import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, LegalSection } from "@/components/legal-page";
import { POLICY_UPDATED, SUPPORT_HREF, SUPPORT_LABEL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "What Habitual stores, who can see it, and how to delete it.",
  alternates: { canonical: "/privacy" },
};

// Keep this in step with what the code does, and with the answers given in App
// Store Connect and Play Console (docs/app-stores.md).
export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy policy"
      intro={`What Habitual stores, who can see it, and how to get rid of it. It covers the website and the iOS and Android apps. Last updated ${POLICY_UPDATED}.`}
    >
      <LegalSection title="What we collect">
        <ul>
          <li><strong>Account:</strong> your email address, a name, and a surname or nickname if you add one. If you set a password, only a scrambled version of it is stored.</li>
          <li><strong>What you write:</strong> challenges, stakes, check-ins, notes, and the cheers and notes you send to buddies.</li>
          <li><strong>Notifications:</strong> if you turn them on in the app, a token that lets us reach your phone.</li>
          <li><strong>Technical logs:</strong> our hosting providers record requests, including IP addresses, to keep the service running and secure.</li>
        </ul>
        <p>We don&apos;t show ads, track you across other apps or sites, use analytics tools, or sell your data.</p>
      </LegalSection>

      <LegalSection title="Who can see it">
        <ul>
          <li>Anyone holding a challenge&apos;s invite link can see that challenge: its title, stake, check-ins and their notes, reactions, and the first names involved. They don&apos;t need an account, so share links with care.</li>
          <li>Your email address is never shown to other people on Habitual.</li>
          <li>If you report something, we see the report. The person you reported isn&apos;t told who sent it.</li>
        </ul>
      </LegalSection>

      <LegalSection title="Companies that process it for us">
        <ul>
          <li><strong>Supabase</strong> stores the database, runs sign-in and sends account emails.</li>
          <li><strong>Vercel</strong> hosts the website.</li>
          <li><strong>Slack</strong> gets your email address once, as an internal notice, when you confirm a new account.</li>
          <li><strong>Expo, Apple and Google</strong> deliver push notifications. These carry the challenge title and the name of whoever reacted, never the text of a note.</li>
        </ul>
        <p>These companies may process data outside your country.</p>
      </LegalSection>

      <LegalSection title="Why we use it">
        <p>To run the service you signed up for, to keep it secure, and to act on reports. Notifications are sent only with your permission, which you can withdraw in your phone&apos;s settings.</p>
      </LegalSection>

      <LegalSection title="On your device">
        <p>The website uses cookies only to keep you signed in, and remembers your theme. The app keeps your sign-in in the phone&apos;s secure storage, plus a copy of your challenges so it works offline. Daily reminders are scheduled on the phone itself.</p>
      </LegalSection>

      <LegalSection title="Keeping and deleting it">
        <p>We keep your data until you delete your account, which you can do any time in the app or on the website. That removes your profile, challenges, check-ins and reactions straight away. Copies may remain in our providers&apos; backups and logs until those expire. Reports are kept without the reporter&apos;s name. <Link href="/delete-account">How to delete your account</Link>.</p>
      </LegalSection>

      <LegalSection title="Your rights">
        <p>Depending on where you live, you can ask to see, correct, export or erase your data, or object to how it&apos;s used. You can also complain to your local data protection authority.</p>
      </LegalSection>

      <LegalSection title="Children">
        <p>Habitual isn&apos;t for children under 13, or under the age your country requires to agree to this yourself. If you think a child has signed up, tell us and we&apos;ll remove the account.</p>
      </LegalSection>

      <LegalSection title="Changes and contact">
        <p>If this policy changes, the date above changes with it. Questions: <a href={SUPPORT_HREF}>{SUPPORT_LABEL}</a>.</p>
      </LegalSection>
    </LegalPage>
  );
}
