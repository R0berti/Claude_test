// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from "vitest";
import { jwtVerify, SignJWT } from "jose";

// Must mock server-only before importing auth.ts
vi.mock("server-only", () => ({}));

const JWT_SECRET_BYTES = new TextEncoder().encode("development-secret-key");

const mockCookieSet = vi.fn();
const mockCookieGet = vi.fn();
const mockCookieStore = { set: mockCookieSet, get: mockCookieGet };

vi.mock("next/headers", () => ({
  cookies: vi.fn().mockResolvedValue(mockCookieStore),
}));

async function signToken(
  payload: object,
  expiresIn: string = "7d"
): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setExpirationTime(expiresIn)
    .setIssuedAt()
    .sign(JWT_SECRET_BYTES);
}

describe("createSession", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("signs a JWT with the correct userId and email payload", async () => {
    const { createSession } = await import("@/lib/auth");

    await createSession("user-123", "test@example.com");

    expect(mockCookieSet).toHaveBeenCalledOnce();
    const [, token] = mockCookieSet.mock.calls[0];

    const { payload } = await jwtVerify(token, JWT_SECRET_BYTES);
    expect(payload.userId).toBe("user-123");
    expect(payload.email).toBe("test@example.com");
  });

  it("sets the cookie with the correct name and options", async () => {
    const { createSession } = await import("@/lib/auth");

    await createSession("user-456", "other@example.com");

    expect(mockCookieSet).toHaveBeenCalledOnce();
    const [name, , options] = mockCookieSet.mock.calls[0];

    expect(name).toBe("auth-token");
    expect(options.httpOnly).toBe(true);
    expect(options.sameSite).toBe("lax");
    expect(options.path).toBe("/");
    expect(options.secure).toBe(false); // NODE_ENV is "test", not "production"
  });

  it("sets a cookie expiry approximately 7 days from now", async () => {
    const { createSession } = await import("@/lib/auth");

    const before = Date.now();
    await createSession("user-789", "expires@example.com");
    const after = Date.now();

    const [, , options] = mockCookieSet.mock.calls[0];
    const expiresAt: Date = options.expires;

    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
    expect(expiresAt.getTime()).toBeGreaterThanOrEqual(before + sevenDaysMs - 100);
    expect(expiresAt.getTime()).toBeLessThanOrEqual(after + sevenDaysMs + 100);
  });

  it("sets secure:true when NODE_ENV is production", async () => {
    const original = process.env.NODE_ENV;
    // @ts-expect-error NODE_ENV is readonly
    process.env.NODE_ENV = "production";

    vi.resetModules();
    vi.mock("server-only", () => ({}));
    vi.mock("next/headers", () => ({
      cookies: vi.fn().mockResolvedValue(mockCookieStore),
    }));

    const { createSession } = await import("@/lib/auth");
    await createSession("user-prod", "prod@example.com");

    const [, , options] = mockCookieSet.mock.calls[0];
    expect(options.secure).toBe(true);

    // @ts-expect-error NODE_ENV is readonly
    process.env.NODE_ENV = original;
  });
});

describe("getSession", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns null when no auth-token cookie is present", async () => {
    const { getSession } = await import("@/lib/auth");
    mockCookieGet.mockReturnValue(undefined);

    const session = await getSession();

    expect(session).toBeNull();
  });

  it("returns the session payload for a valid token", async () => {
    const { getSession } = await import("@/lib/auth");
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const token = await signToken({
      userId: "user-123",
      email: "test@example.com",
      expiresAt,
    });
    mockCookieGet.mockReturnValue({ value: token });

    const session = await getSession();

    expect(session).not.toBeNull();
    expect(session?.userId).toBe("user-123");
    expect(session?.email).toBe("test@example.com");
  });

  it("returns null for a malformed token", async () => {
    const { getSession } = await import("@/lib/auth");
    mockCookieGet.mockReturnValue({ value: "not.a.valid.jwt" });

    const session = await getSession();

    expect(session).toBeNull();
  });

  it("returns null for an expired token", async () => {
    const { getSession } = await import("@/lib/auth");
    // setExpirationTime accepts a numeric epoch seconds value
    const expiredAt = Math.floor(Date.now() / 1000) - 60; // 1 minute in the past
    const token = await new SignJWT({ userId: "user-old", email: "old@example.com" })
      .setProtectedHeader({ alg: "HS256" })
      .setExpirationTime(expiredAt)
      .setIssuedAt()
      .sign(JWT_SECRET_BYTES);
    mockCookieGet.mockReturnValue({ value: token });

    const session = await getSession();

    expect(session).toBeNull();
  });

  it("returns null for a token signed with a different secret", async () => {
    const { getSession } = await import("@/lib/auth");
    const wrongSecret = new TextEncoder().encode("wrong-secret");
    const token = await new SignJWT({ userId: "x", email: "x@x.com" })
      .setProtectedHeader({ alg: "HS256" })
      .setExpirationTime("7d")
      .setIssuedAt()
      .sign(wrongSecret);
    mockCookieGet.mockReturnValue({ value: token });

    const session = await getSession();

    expect(session).toBeNull();
  });
});
