import { MailtrapClient } from "mailtrap";

const client = new MailtrapClient({ token: process.env.MAILTRAP_API_TOKEN! });
const sender = {
  email: process.env.MAILTRAP_SENDER_EMAIL!,
  name: process.env.MAILTRAP_SENDER_NAME ?? "DemoFlow",
};

export async function sendVideoReadyEmail(to: string, videoUrl: string, _jobId: string) {
  try {
    await client.send({
      from: sender,
      to: [{ email: to }],
      subject: "Your DemoFlow video is ready",
      html: `
        <h2>Your video is ready</h2>
        <p>Watch it: <a href="${videoUrl}">${videoUrl}</a></p>
        <p>Or open in <a href="https://demoflow.app/dashboard">your dashboard</a>.</p>
      `,
      text: `Your video is ready: ${videoUrl}`,
    });
  } catch (err) {
    console.error("Failed to send video ready email:", err);
  }
}

export async function sendSubscriptionEmail(to: string, tier: string) {
  try {
    await client.send({
      from: sender,
      to: [{ email: to }],
      subject: `Welcome to DemoFlow ${tier}`,
      html: `<p>Your ${tier} subscription is active. Generate videos at <a href="https://demoflow.app/dashboard">demoflow.app/dashboard</a>.</p>`,
      text: `Your ${tier} subscription is active.`,
    });
  } catch (err) {
    console.error("Failed to send subscription email:", err);
  }
}

export async function sendFailureEmail(to: string, reason: string) {
  try {
    await client.send({
      from: sender,
      to: [{ email: to }],
      subject: "Couldn't generate your video",
      html: `<p>We couldn't create your demo: ${reason}. Your usage was refunded — try again with a different URL or description.</p>`,
      text: `Couldn't generate: ${reason}`,
    });
  } catch (err) {
    console.error("Failed to send failure email:", err);
  }
}
