import { NextResponse } from "next/server";

/** Legacy Supabase email-link callback — auth is now JWT username/password. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  url.pathname = "/login";
  url.search = "";
  return NextResponse.redirect(url);
}
