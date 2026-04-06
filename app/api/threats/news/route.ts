import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import dbConnect from "@/lib/mongodb";
import ThreatNews from "@/models/ThreatNews";
import {
  fetchAndSaveThreatNews,
  dispatchThreatNewsNotifications,
} from "@/lib/services/threatNewsService";

export const dynamic = "force-dynamic";

// GET — returns latest threat news for the news feed page
export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await dbConnect();

    const { searchParams } = new URL(req.url);
    const limit = Math.min(Number(searchParams.get("limit") || 20), 50);
    const severity = searchParams.get("severity");

    const query: any = {};
    if (severity && severity !== "all") query.severity = severity;

    const news = await ThreatNews.find(query)
      .sort({ publishedAt: -1 })
      .limit(limit)
      .lean();

    return NextResponse.json({ success: true, news });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

// POST — trigger a fresh fetch + notify (called by the periodic digest)
export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { saved, skipped } = await fetchAndSaveThreatNews();
    const notified = await dispatchThreatNewsNotifications();

    return NextResponse.json({ success: true, saved, skipped, notified });
  } catch (error: any) {
    console.error("[ThreatNews API]", error.message);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
