import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { MongoClient } from "mongodb";

const uri = process.env.DATABASE_URI as string;
export const client = new MongoClient(uri);
const db = client.db();

// One account row per sign-in identity (#410). Better Auth doesn't create indexes on
// MongoDB, and without this nothing stops duplicate rows, which lock the user out with
// "Multiple accounts match the same accountId". Safe to run on every start - it's a
// no-op once the index exists. If it fails, the database already has duplicates to
// clean up first (see #411).
db.collection("account")
  .createIndex({ providerId: 1, accountId: 1 }, { unique: true })
  .catch((error) => {
    console.error("[auth] Couldn't create the unique account index:", error.message);
  });

export const auth = betterAuth({
  database: mongodbAdapter(db),
  advanced: {
    database: {
      generateId: false,
    },
  },
  user: {
    modelName: "members",
  },
  emailAndPassword: {
    enabled: true,
    // Reset links last one hour. Better Auth deletes the token when it's used,
    // so each link only works once.
    resetPasswordTokenExpiresIn: 60 * 60,
    sendResetPassword: async ({ user, url }) => {
      // Imported lazily: send-email throws at import time without RESEND_API_KEY,
      // which would otherwise take down login and signup along with resets.
      const { sendEmail } = await import("@/features/email/lib/send-email");

      // Never log `url` - it contains the reset token.
      await sendEmail({
        recipient: user.email,
        subject: "Reset your UAIC password",
        message: `Use this link to reset your UAIC password. It expires in one hour.\n\n${url}\n\nIf you didn't ask to reset your password, you can ignore this email.`,
      });
    },
  },
  socialProviders: {
    google: {
      prompt: "select_account",
      clientId: process.env.GOOGLE_CLIENT_ID as string,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET as string,
      disableImplicitSignUp: true,
    },
  },
});
