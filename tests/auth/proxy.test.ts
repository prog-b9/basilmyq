import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Session } from "@/lib/auth/admin-session";

const getRequestSession =
  vi.fn<(headers: Headers) => Promise<Session | null>>();

vi.mock("@/lib/auth/request-session", () => ({ getRequestSession }));

const { default: proxy } = await import("@/proxy");

const SIGNED_IN: Session = {
  email: "admin@example.com",
  expiresAt: new Date(Date.now() + 60_000),
};

function request(path: string): NextRequest {
  return new NextRequest(new URL(path, "http://localhost:3000"));
}

function redirectTarget(response: Response): string | null {
  const location = response.headers.get("location");
  return location ? new URL(location).pathname : null;
}

beforeEach(() => {
  getRequestSession.mockReset();
});

describe("dashboard protection", () => {
  it.each([
    ["/ar/dashboard", "/ar/login"],
    ["/en/dashboard", "/en/login"],
    ["/ar/dashboard/projects", "/ar/login"],
    ["/en/dashboard/settings", "/en/login"],
  ])("sends a signed-out visitor from %s to %s", async (path, target) => {
    getRequestSession.mockResolvedValue(null);

    const response = await proxy(request(path));

    expect(response.status).toBe(307);
    expect(redirectTarget(response)).toBe(target);
  });

  it("drops the query string on the way to the login page", async () => {
    getRequestSession.mockResolvedValue(null);

    const response = await proxy(request("/en/dashboard?tab=x"));

    expect(response.headers.get("location")).toBe(
      "http://localhost:3000/en/login",
    );
  });

  it("lets a signed-in admin through to the dashboard", async () => {
    getRequestSession.mockResolvedValue(SIGNED_IN);

    const response = await proxy(request("/ar/dashboard"));

    expect(redirectTarget(response)).not.toBe("/ar/login");
  });

  it.each([
    ["/ar/login", "/ar/dashboard"],
    ["/en/login", "/en/dashboard"],
  ])("sends a signed-in admin from %s to %s", async (path, target) => {
    getRequestSession.mockResolvedValue(SIGNED_IN);

    const response = await proxy(request(path));

    expect(response.status).toBe(307);
    expect(redirectTarget(response)).toBe(target);
  });

  it("does not look up a session for public pages", async () => {
    await proxy(request("/ar/projects"));

    expect(getRequestSession).not.toHaveBeenCalled();
  });
});
