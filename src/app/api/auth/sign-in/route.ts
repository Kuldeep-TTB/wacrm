import { NextResponse } from "next/server";

import { User } from "@/db";
import { ensureDbReady } from "@/db/ready";
import { verifyPassword } from "@/lib/auth/password";
import { ensureWaProfile } from "@/lib/auth/ensure-profile";
import {
  createRandomTokenHash,
  signAuthToken,
} from "@/lib/auth/token";

export async function POST(request: Request) {
  try {
    await ensureDbReady();
    const body = (await request.json()) as {
      username?: string;
      password?: string;
    };
    const username = body.username?.trim();
    const password = body.password;
    if (!username || !password) {
      return NextResponse.json(
        { error: "Username and password are required" },
        { status: 400 },
      );
    }

    const user = await User.findOne({
      where: { username },
      attributes: [
        "id",
        "username",
        "email",
        "name",
        "password",
        "token_hash",
      ],
    });
    if (!user) {
      return NextResponse.json(
        { error: "Invalid Credentials" },
        { status: 401 },
      );
    }

    const ok = await verifyPassword(password, user.password);
    if (!ok) {
      return NextResponse.json(
        { error: "Invalid Credentials" },
        { status: 401 },
      );
    }

    let tokenHash = user.token_hash;
    if (!tokenHash) {
      tokenHash = createRandomTokenHash();
      await user.update({ token_hash: tokenHash });
    }

    const token = signAuthToken({ id: user.id, token_hash: tokenHash });
    await ensureWaProfile({
      id: user.id,
      name: user.name,
      email: user.email,
      username: user.username,
    });

    const response = NextResponse.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        username: user.username,
      },
    });
    response.cookies.set("wacrm_token", token, {
      httpOnly: false,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 12,
    });
    return response;
  } catch (err) {
    console.error("[auth/sign-in]", err);
    const message =
      process.env.NODE_ENV !== "production" && err instanceof Error
        ? err.message
        : "Internal error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
