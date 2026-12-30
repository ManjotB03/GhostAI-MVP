import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { supabaseServer } from "@/lib/supabaseServer";
import { hasActivity } from "@/lib/users";
import { isOwnerEmail } from "@/lib/limits";
import { allow, clientIp } from "@/lib/rateLimit";

export const runtime = "nodejs";

export async function POST(req: Request) {
  if (!allow(`signup:${clientIp(req)}`, 60, 60 * 60_000)) {
    return NextResponse.json({ error: "Too many sign-ups from this network. Please try again later." }, { status: 429 });
  }

  try {
    const body = await req.json().catch(() => null);

    const email = String(body?.email || "").trim().toLowerCase();
    const password = String(body?.password || "").trim();

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email and password are required." },
        { status: 400 }
      );
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
      return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
    }

    if (password.length < 8) {
      return NextResponse.json(
        { error: "Password must be at least 8 characters long." },
        { status: 400 }
      );
    }

    // Check if user already exists
    const { data: existingUser, error: existingErr } = await supabaseServer
      .from("app_users")
      .select("id,email")
      .eq("email", email)
      .maybeSingle();

    if (existingErr) {
      console.error("SIGNUP existing user check error:", existingErr);
      return NextResponse.json(
        {
          error: "We couldn't create your account right now. Please try again.",
        },
        { status: 500 }
      );
    }

    // Some Google accounts were in use before they had a user record.
    // Founder accounts can see leads, and sign-up doesn't prove who owns an address,
    // so those can only ever use Google.
    if (existingUser || isOwnerEmail(email) || (await hasActivity(email))) {
      return NextResponse.json(
        { error: "An account with this email already exists. Log in, or use Continue with Google." },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const insertPayload = {
      email,
      password_hash: passwordHash,
      subscription_tier: "free",
    };

    const { data: createdUser, error: createErr } = await supabaseServer
      .from("app_users")
      .insert(insertPayload)
      .select("id,email,subscription_tier")
      .single();

    if (createErr) {
      console.error("SIGNUP create error:", createErr);
      return NextResponse.json(
        {
          error: "We couldn't create your account right now. Please try again.",
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      message: "Account created successfully.",
      user: createdUser,
    });
  } catch (err: any) {
    console.error("SIGNUP server error:", err);
    return NextResponse.json(
      {
        error: "We couldn't create your account right now. Please try again.",
      },
      { status: 500 }
    );
  }
}