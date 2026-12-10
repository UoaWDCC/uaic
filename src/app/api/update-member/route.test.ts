// Unit tier: auth and Payload are mocked - covers who can update which member and
// which fields get through.
import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const getSession = vi.fn();
const find = vi.fn();
const update = vi.fn();
vi.mock("@/lib/auth", () => ({ auth: { api: { getSession } } }));
vi.mock("@payload-config", () => ({ default: {} }));
vi.mock("payload", () => ({ getPayload: async () => ({ find, update }) }));

const { PATCH } = await import("./route");

const request = (body: unknown) =>
  new NextRequest("http://localhost/api/update-member", {
    method: "PATCH",
    body: JSON.stringify(body),
  });

beforeEach(() => {
  vi.clearAllMocks();
  find.mockResolvedValue({ docs: [{ id: "member-1" }] });
  update.mockResolvedValue({ id: "member-1" });
});

describe("PATCH /api/update-member", () => {
  it("rejects requests without a session", async () => {
    getSession.mockResolvedValue(null);
    const res = await PATCH(request({ email: "someone@gmail.com", hasPaid: true }));
    expect(res.status).toBe(401);
    expect(update).not.toHaveBeenCalled();
  });

  it("updates the session's member, not the email in the body", async () => {
    getSession.mockResolvedValue({ user: { email: "me@gmail.com" } });
    await PATCH(request({ email: "someone-else@gmail.com", firstName: "Me" }));
    expect(find).toHaveBeenCalledWith(
      expect.objectContaining({ where: { or: [{ email: { equals: "me@gmail.com" } }] } }),
    );
  });

  it("ignores payment fields and the email from the body", async () => {
    getSession.mockResolvedValue({ user: { email: "me@gmail.com" } });
    await PATCH(
      request({
        firstName: "Me",
        email: "someone-else@gmail.com",
        hasPaid: true,
        paymentDate: "2026-01-01",
        memberType: "returningMember",
      }),
    );
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({ id: "member-1", data: { firstName: "Me" } }),
    );
  });
});
