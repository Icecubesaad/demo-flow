import { LegalPage, LegalSection } from "@/components/legal-page";

export const metadata = {
  title: "Privacy Policy — DemoFlow AI",
  description: "Privacy Policy for DemoFlow AI.",
};

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy" updated="Last updated April 2026">
      <LegalSection title="1. What we collect">
        <p>
          We collect the email address you sign up with, the URL and prompt you submit for each
          render, billing details (handled by Stripe — we never see your card number), and
          anonymous usage analytics (page views, feature toggles).
        </p>
      </LegalSection>

      <LegalSection title="2. Authentication payloads">
        <p>
          If you optionally provide cookies or a Playwright <code>storageState</code> to render an
          authenticated page, that payload is encrypted at rest, used once during the render, and
          discarded immediately afterwards. We never log credentials or session tokens.
        </p>
      </LegalSection>

      <LegalSection title="3. How we use data">
        <p>
          We use your data to provide the service: render videos, send delivery emails, bill you,
          and improve product quality. We do not sell your data, and we do not train AI models on
          your prompts or videos.
        </p>
      </LegalSection>

      <LegalSection title="4. Storage & retention">
        <p>
          Generated videos are stored on AWS S3 (us-east-1) for 90 days, then automatically deleted.
          Account metadata is retained while your account is active and deleted within 30 days of
          account closure.
        </p>
      </LegalSection>

      <LegalSection title="5. Subprocessors">
        <p>We rely on a small set of vetted subprocessors:</p>
        <ul className="list-disc pl-5 space-y-1">
          <li>Supabase — authentication and database</li>
          <li>Stripe — payments and subscriptions</li>
          <li>AWS — compute, render, and storage</li>
          <li>Resend — transactional email</li>
          <li>OpenAI — script generation (prompts only, no PII)</li>
        </ul>
      </LegalSection>

      <LegalSection title="6. Your rights">
        <p>
          You can request export, correction, or deletion of your data at any time by emailing{" "}
          <a className="text-[var(--link)] underline" href="mailto:privacy@demoflow.app">privacy@demoflow.app</a>.
          We respond within 30 days.
        </p>
      </LegalSection>

      <LegalSection title="7. Cookies">
        <p>
          We use a single first-party session cookie for authentication and a privacy-respecting
          analytics cookie. We don&apos;t use advertising trackers.
        </p>
      </LegalSection>

      <LegalSection title="8. Contact">
        <p>
          Questions? Reach us at{" "}
          <a className="text-[var(--link)] underline" href="mailto:privacy@demoflow.app">privacy@demoflow.app</a>.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
