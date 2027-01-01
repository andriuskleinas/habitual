import { NextResponse } from "next/server";
import { IOS_BUNDLE_ID } from "@/lib/app-ids";

export const dynamic = "force-static";

/**
 * Lets iOS open invite links in the app. A route rather than a file in
 * `public/` because Apple needs it served as JSON without an extension, and it
 * carries the team id. 404s until `APPLE_TEAM_ID` is set.
 */
export function GET() {
  const team = process.env.APPLE_TEAM_ID;
  if (!team) return new NextResponse(null, { status: 404 });
  return NextResponse.json({
    applinks: {
      details: [
        { appIDs: [`${team}.${IOS_BUNDLE_ID}`], components: [{ "/": "/i/*" }] },
      ],
    },
    webcredentials: { apps: [`${team}.${IOS_BUNDLE_ID}`] },
  });
}
