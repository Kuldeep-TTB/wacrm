import { NextResponse } from "next/server";

import { User, WaProfile } from "@/db";
import { ensureDbReady } from "@/db/ready";
import { getSessionUser } from "@/lib/auth/session-user";
import { toErrorResponse } from "@/lib/auth/errors";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * PATCH /api/auth/profile
 * Update the signed-in TinyTyke user's display name / email and
 * matching wa_profiles row (avatar_url included).
 */
export async function PATCH(request: Request) {
  try {
    await ensureDbReady();
    const session = await getSessionUser();
    const body = (await request.json()) as {
      full_name?: string;
      email?: string;
      avatar_url?: string | null;
    };

    const fullName =
      typeof body.full_name === "string" ? body.full_name.trim() : undefined;
    const email =
      typeof body.email === "string" ? body.email.trim().toLowerCase() : undefined;
    const hasAvatar = "avatar_url" in body;
    const avatarUrl =
      body.avatar_url === null
        ? null
        : typeof body.avatar_url === "string"
          ? body.avatar_url
          : undefined;

    if (fullName !== undefined && !fullName) {
      return NextResponse.json(
        { error: "full_name is required" },
        { status: 400 },
      );
    }
    if (email !== undefined && !EMAIL_RE.test(email)) {
      return NextResponse.json(
        { error: "Invalid email address" },
        { status: 400 },
      );
    }

    const user = await User.findByPk(session.id);
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    if (email !== undefined && email !== (user.email ?? "").toLowerCase()) {
      const clash = await User.findOne({ where: { email } });
      if (clash && clash.id !== user.id) {
        return NextResponse.json(
          { error: "Email is already in use" },
          { status: 409 },
        );
      }
      await user.update({ email });
    }
    if (fullName !== undefined) {
      await user.update({ name: fullName });
    }

    const profile = await WaProfile.findOne({ where: { user_id: user.id } });
    if (profile) {
      const patch: Record<string, unknown> = {};
      if (fullName !== undefined) patch.full_name = fullName;
      if (email !== undefined) patch.email = email;
      if (hasAvatar) patch.avatar_url = avatarUrl ?? null;
      if (Object.keys(patch).length > 0) {
        await profile.update(patch);
      }
    }

    return NextResponse.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        username: user.username,
      },
      profile: profile
        ? {
            id: profile.id,
            full_name: profile.full_name,
            email: profile.email,
            avatar_url: profile.avatar_url,
          }
        : null,
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
