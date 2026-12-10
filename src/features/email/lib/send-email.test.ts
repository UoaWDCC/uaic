// Unit tier: Resend is mocked - covers the preview-deployment guard (#437).
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const send = vi.fn().mockResolvedValue({ data: { id: "email-1" }, error: null });
vi.mock("resend", () => ({
  Resend: class {
    emails = { send };
  },
}));
vi.stubEnv("RESEND_API_KEY", "re_test");

const { sendEmail } = await import("./send-email");

const email = { recipient: "member@gmail.com", message: "Hi", subject: "Welcome" };

beforeEach(() => send.mockClear());
afterEach(() => vi.unstubAllEnvs());

describe("sendEmail", () => {
  it("sends to the real recipient outside previews", async () => {
    vi.stubEnv("VERCEL_ENV", "production");
    await sendEmail(email);
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({ to: "member@gmail.com", subject: "Welcome" }),
    );
  });

  it("redirects preview emails to EMAIL_RECIPIENT", async () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("EMAIL_RECIPIENT", "team@uaic.test");
    await sendEmail(email);
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "team@uaic.test",
        subject: "[Preview, for member@gmail.com] Welcome",
      }),
    );
  });

  it("doesn't send on previews without EMAIL_RECIPIENT", async () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("EMAIL_RECIPIENT", "");
    const result = await sendEmail(email);
    expect(result).toBeNull();
    expect(send).not.toHaveBeenCalled();
  });
});
