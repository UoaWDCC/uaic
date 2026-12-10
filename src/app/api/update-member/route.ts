import config from "@payload-config";
import { NextRequest, NextResponse } from "next/server";
import { getPayload } from "payload";
import { auth } from "@/lib/auth";
import { cleanIdentifier, memberIdentityWhere } from "@/lib/memberLookup";

// The details the membership form collects. Anything else in the body is ignored -
// in particular hasPaid / paymentDate / memberType, which only the Stripe webhook sets.
const EDITABLE_FIELDS = [
  "firstName",
  "lastName",
  "degrees",
  "majors",
  "ethnicity",
  "gender",
  "universityYear",
] as const;

export async function PATCH(request: NextRequest) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session?.user?.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const data = await request.json();

    const payload = await getPayload({ config });

    // Always the signed-in member's own record - the email in the body (if any) is ignored.
    // Matched in both casings so rows saved before emails were lowercased still match.
    const where = memberIdentityWhere({ email: session.user.email });
    const existingMember = where
      ? await payload.find({ collection: "member", where, limit: 1 })
      : null;

    if (!existingMember || existingMember.docs.length === 0) {
      return NextResponse.json(
        { error: "Failed to update, such member don't exist" },
        { status: 409 },
      );
    }

    const details: Record<string, unknown> = {};
    for (const field of EDITABLE_FIELDS) {
      if (data?.[field] !== undefined) details[field] = data[field];
    }

    // Leave out a blank UPI / student ID so a non-UoA update can't overwrite stored values with "".
    const upi = cleanIdentifier(data?.upi);
    const studentId = cleanIdentifier(data?.studentId);
    if (upi) details.upi = upi;
    if (studentId) details.studentId = studentId;

    const updatedMember = await payload.update({
      collection: "member",
      id: existingMember.docs[0].id,
      data: details,
    });

    return NextResponse.json(updatedMember, { status: 200 });
  } catch (error) {
    console.error("Failed to update member data:", error);
    return NextResponse.json(
      { error: "Something went wrong, unable to update member data" },
      { status: 500 },
    );
  }
}
