import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const jwtVerify = vi.fn();

vi.mock("jose", () => ({
  jwtVerify: (...args: unknown[]) => jwtVerify(...args),
}));

describe("middleware", () => {
  beforeEach(() => {
    vi.resetModules();
    jwtVerify.mockReset();
    process.env.JWT_SECRET = "test-secret";
  });

  async function run(url: string, cookieToken?: string) {
    const { middleware } = await import("./middleware");
    const headers = new Headers();
    if (cookieToken) {
      headers.set("cookie", `wacrm_token=${cookieToken}`);
    }
    const request = new NextRequest(new URL(url, "http://localhost:3000"), {
      headers,
    });
    return middleware(request);
  }

  it("redirects unauthenticated users from /dashboard to /login", async () => {
    jwtVerify.mockRejectedValue(new Error("bad"));
    const res = await run("http://localhost:3000/dashboard");
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toContain("/login");
  });

  it("allows authenticated users into /dashboard", async () => {
    jwtVerify.mockResolvedValue({
      payload: { id: 1, token_hash: "abc" },
    });
    const res = await run("http://localhost:3000/dashboard", "good.token");
    expect(res.status).toBe(200);
  });

  it("redirects authenticated users away from /login", async () => {
    jwtVerify.mockResolvedValue({
      payload: { id: 1, token_hash: "abc" },
    });
    const res = await run("http://localhost:3000/login", "good.token");
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toContain("/dashboard");
  });

  it("returns 401 for protected whatsapp API without auth", async () => {
    jwtVerify.mockRejectedValue(new Error("bad"));
    const res = await run("http://localhost:3000/api/whatsapp/send");
    expect(res.status).toBe(401);
  });

  it("allows webhook without auth", async () => {
    jwtVerify.mockRejectedValue(new Error("bad"));
    const res = await run("http://localhost:3000/api/whatsapp/webhook");
    expect(res.status).toBe(200);
  });
});
