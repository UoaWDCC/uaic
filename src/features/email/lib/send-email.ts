import "dotenv/config";
import { Resend } from "resend";

const resendApiKey = process.env.RESEND_API_KEY;
const emailRecipient = process.env.EMAIL_RECIPIENT;

if (!resendApiKey) {
  throw new Error("Please define RESEND_API_KEY in .env");
}

const resend = new Resend(resendApiKey);

const defaultFromAddress = "onboarding@resend.dev";

interface SendEmailAttachment {
  filename: string;
  content: string;
}

interface SendEmailParams {
  recipient: string;
  message: string;
  subject?: string;
  html?: string;
  attachments?: SendEmailAttachment[];
}

export async function sendEmail({
  recipient = emailRecipient!,
  message,
  subject = "UAIC message",
  html,
  attachments,
}: SendEmailParams) {
  // PR previews share production's Resend key, so anyone signing up on a preview would
  // get real mail. On previews every email goes to the internal EMAIL_RECIPIENT inbox
  // instead - or isn't sent at all if that isn't set.
  if (process.env.VERCEL_ENV === "preview") {
    const previewInbox = process.env.EMAIL_RECIPIENT;
    if (!previewInbox) {
      console.warn(
        `[email] Preview deployment: not sending "${subject}" to ${recipient}. Set EMAIL_RECIPIENT on Vercel Preview to receive preview emails.`,
      );
      return null;
    }
    console.warn(
      `[email] Preview deployment: sending "${subject}" to ${previewInbox} instead of ${recipient}.`,
    );
    subject = `[Preview, for ${recipient}] ${subject}`;
    recipient = previewInbox;
  }

  console.log(`Sender: ${defaultFromAddress}, Recipient: ${recipient}`);
  const { data, error } = await resend.emails.send({
    from: defaultFromAddress,
    to: recipient,
    subject,
    text: message,
    html,
    attachments,
  });

  if (error) {
    throw new Error(error.message);
  }

  return data;
}
