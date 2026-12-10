import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { getPayload } from "payload";
import config from "@payload-config";
import type { Member } from "../../../../../payload-types";
import { cleanIdentifier, memberIdentityWhere, normaliseEmail } from "@/lib/memberLookup";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

//When something sends a POST request to this Next.js route, run this function.
export async function POST(request: NextRequest) {
  const body = await request.text();
  let event: Stripe.Event;

  const signature = request.headers.get("stripe-signature");

  if (!signature) {
    return NextResponse.json({ error: "Missing stripe-signature header" }, { status: 400 });
  }

  try {
    event = stripe.webhooks.constructEvent(body, signature, process.env.STRIPE_WEBHOOK_SECRET!);
  } catch (err) {
    console.error("Webhook signature verification failed:", err);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  if (event.type === "payment_intent.succeeded") {
    const paymentIntent = event.data.object as Stripe.PaymentIntent;
    console.log("Payment confirmed:", {
      id: paymentIntent.id,
      amount: paymentIntent.amount,
      metadata: paymentIntent.metadata,
    });

    const payload = await getPayload({ config });

    const { upi, studentId } = paymentIntent.metadata;
    const email = normaliseEmail(paymentIntent.metadata.email);

    if (!email) {
      // Can't create a member without an email, and Stripe retrying won't change that
      console.error(
        `[webhook] Payment ${paymentIntent.id} has no email in metadata, skipping member creation.`,
      );
      return NextResponse.json({ received: true });
    }

    // A member who already has a record (e.g. renewing) is marked paid here - this
    // webhook is the only place hasPaid is set. Matched on email only, so a shared
    // UPI / student ID can't mark someone else as paid.
    const emailWhere = memberIdentityWhere({ email: paymentIntent.metadata.email });
    const sameEmail = emailWhere
      ? await payload.find({ collection: "member", where: emailWhere, limit: 1 })
      : null;
    const existing = sameEmail?.docs[0];

    // Non-UoA members have no UPI or student ID, so only match on identifiers that exist.
    const where = memberIdentityWhere({ email, upi, studentId });
    const isDuplicate = where
      ? (await payload.find({ collection: "member", where, limit: 1 })).docs.length > 0
      : false;

    if (existing) {
      try {
        await payload.update({
          collection: "member",
          id: existing.id,
          overrideAccess: true,
          data: { hasPaid: true, paymentDate: new Date().toISOString() },
        });
        console.log(`[webhook] Marked existing member ${email} as paid.`);
      } catch (error) {
        console.error("Failed to mark member as paid: ", error);
        return NextResponse.json({ error: "Failed to update member" }, { status: 500 });
      }
    } else if (isDuplicate) {
      console.log(`[webhook] Duplicate member detected for ${email} — skipping creation.`);
    } else {
      const [firstName, lastName] = (paymentIntent.metadata.name || "").split("|");
      try {
        await payload.create({
          collection: "member",
          overrideAccess: true, // Bypasses access control checks for server action
          draft: false,
          data: {
            firstName,
            lastName,
            upi: cleanIdentifier(upi),
            studentId: cleanIdentifier(studentId),
            degrees: paymentIntent.metadata.degrees,
            ethnicity: paymentIntent.metadata.ethnicity as Member["ethnicity"],
            gender: paymentIntent.metadata.gender as Member["gender"],
            universityYear: paymentIntent.metadata.universityYear as Member["universityYear"],
            majors: paymentIntent.metadata.majors,
            email,
            hasPaid: true,
            paymentDate: new Date().toISOString(),
            memberType: "newMember", //assume new member for now
          },
        });

        console.log("Member added successfully");
      } catch (error) {
        console.error("Failed to create member: ", error);
        return NextResponse.json({ error: "Failed to create member" }, { status: 500 });
      }
    }
  }

  return NextResponse.json({ received: true });
}
