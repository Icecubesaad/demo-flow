import { LegalPage, LegalSection } from "@/components/legal-page";

export const metadata = {
  title: "Terms of Service — DemoFlow AI",
  description: "Terms of Service for DemoFlow AI.",
};

export default function TosPage() {
  return (
    <LegalPage title="Terms of Service" updated="Last updated April 2026">
      <LegalSection title="1. Acceptable use">
        <p>
          You may not use DemoFlow to automate illegal activities, scrape data in violation of a
          site&apos;s Terms of Service, target sites with malware, or log into accounts that don&apos;t
          belong to you without explicit permission.
        </p>
        <p>
          You are responsible for what you submit. Do not submit URLs or descriptions that instruct
          our system to perform harmful, deceptive, or illegal actions.
        </p>
      </LegalSection>

      <LegalSection title="2. Account responsibility">
        <p>
          You are responsible for maintaining the security of your account credentials and for all
          activity that occurs under your account.
        </p>
      </LegalSection>

      <LegalSection title="3. Refund policy">
        <p>
          We don&apos;t offer refunds for partially-used billing periods. You may cancel your subscription
          at any time and retain access until the end of your current billing period.
        </p>
      </LegalSection>

      <LegalSection title="4. Service availability">
        <p>
          DemoFlow is provided on a best-effort basis. We do not guarantee an SLA on the free tier.
          Paid tiers include priority processing, but we don&apos;t guarantee 100% uptime.
        </p>
      </LegalSection>

      <LegalSection title="5. Intellectual property">
        <p>
          You own the videos you generate. DemoFlow does not claim any rights to your generated
          content. We may use anonymized usage statistics to improve the service.
        </p>
      </LegalSection>

      <LegalSection title="6. Liability disclaimer">
        <p>
          DemoFlow is provided &quot;as is&quot; without warranties of any kind. In no event shall DemoFlow be
          liable for any indirect, incidental, or consequential damages arising from your use of the
          service.
        </p>
      </LegalSection>

      <LegalSection title="7. Governing law">
        <p>
          These Terms shall be governed by and construed in accordance with the laws of Pakistan.
          Any disputes shall be resolved in the courts of Pakistan.
        </p>
      </LegalSection>

      <LegalSection title="8. Changes to terms">
        <p>
          We may update these Terms from time to time. Continued use of the service after changes
          constitutes acceptance of the new Terms.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
