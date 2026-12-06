// Next.js 16 "proxy" (formerly middleware): session refresh + route protection.
import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  // Skip static files and API routes (APIs do their own auth: secrets, signatures or session checks).
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|csv)$).*)"],
};
