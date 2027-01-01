import { NextResponse } from "next/server";
import { ANDROID_PACKAGE } from "@/lib/app-ids";

export const dynamic = "force-static";

/**
 * Lets Android open invite links in the app. `ANDROID_CERT_SHA256` is the
 * app-signing fingerprint from Play Console (comma-separated for more than
 * one). 404s until it's set.
 */
export function GET() {
  const prints = (process.env.ANDROID_CERT_SHA256 ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (prints.length === 0) return new NextResponse(null, { status: 404 });
  return NextResponse.json([
    {
      relation: ["delegate_permission/common.handle_all_urls"],
      target: {
        namespace: "android_app",
        package_name: ANDROID_PACKAGE,
        sha256_cert_fingerprints: prints,
      },
    },
  ]);
}
