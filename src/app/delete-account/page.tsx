import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, LegalSection } from "@/components/legal-page";
import { Button } from "@/components/ui/button";
import { SUPPORT_HREF, SUPPORT_LABEL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Delete your account",
  description: "How to delete your Habitual account and the data in it.",
  alternates: { canonical: "/delete-account" },
};

/**
 * Google Play asks for a public URL that explains deletion to someone who has
 * already uninstalled the app. The deletion itself happens on /account.
 */
export default function DeleteAccountPage() {
  return (
    <LegalPage
      title="Delete your account"
      intro="You can delete your Habitual account and its data yourself, from the app or from here. It takes effect straight away."
    >
      <LegalSection title="On the web">
        <p>Sign in, then confirm at the bottom of your profile.</p>
        <Button size="xl" className="self-start no-underline!" asChild>
          <Link href="/account#delete" className="text-background! no-underline!">Go to my account</Link>
        </Button>
      </LegalSection>
      <LegalSection title="In the app">
        <p>Open Account, then Delete account.</p>
      </LegalSection>
      <LegalSection title="What gets deleted">
        <ul>
          <li>Your sign-in, email address and names</li>
          <li>Your challenges, with their check-ins, notes and the reactions on them</li>
          <li>Cheers, nudges and notes you sent to other people</li>
          <li>Your block list and notification tokens</li>
        </ul>
      </LegalSection>
      <LegalSection title="What stays">
        <p>Reports you made, without your name. If someone reported you, the reported text. Copies in our providers&apos; backups and logs until those expire.</p>
      </LegalSection>
      <LegalSection title="Can't sign in?">
        <p>Contact us through <a href={SUPPORT_HREF}>{SUPPORT_LABEL}</a> and we&apos;ll help you delete it.</p>
      </LegalSection>
    </LegalPage>
  );
}
