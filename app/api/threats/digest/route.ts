import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import dbConnect from "@/lib/mongodb";
import ThreatIntelligence from "@/models/ThreatIntelligence";
import { createNotification } from "@/lib/services/notificationService";

export const dynamic = "force-dynamic";

/**
 * GET /api/threats/digest
 * Called periodically by the client.
 * Scans for threats created in the last interval that haven't been notified yet,
 * groups them by severity, and fires caution notifications.
 */
export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    await dbConnect();

    // Look at threats from the last 10 minutes that haven't been notified
    const since = new Date(Date.now() - 10 * 60 * 1000);

    const recentThreats = await ThreatIntelligence.find({
      fetchedAt: { $gte: since },
      notified: { $ne: true },
    })
      .sort({ fetchedAt: -1 })
      .lean();

    if (recentThreats.length === 0) {
      return NextResponse.json({ success: true, notified: 0 });
    }

    // Group by company + severity
    const groups: Record<string, {
      company: string;
      critical: number; high: number; medium: number; low: number;
      threats: typeof recentThreats;
    }> = {};

    for (const t of recentThreats) {
      const key = t.company;
      if (!groups[key]) {
        groups[key] = { company: t.company, critical: 0, high: 0, medium: 0, low: 0, threats: [] };
      }
      groups[key].threats.push(t);
      if (t.severity === "critical") groups[key].critical++;
      else if (t.severity === "high") groups[key].high++;
      else if (t.severity === "medium") groups[key].medium++;
      else groups[key].low++;
    }

    let totalNotified = 0;

    for (const group of Object.values(groups)) {
      const { company, critical, high, medium, low, threats } = group;
      const total = threats.length;

      // Determine overall severity
      const severity =
        critical > 0 ? "critical" :
        high > 0 ? "high" :
        medium > 0 ? "medium" : "low";

      // Build a concise caution message
      const parts: string[] = [];
      if (critical > 0) parts.push(`${critical} critical`);
      if (high > 0) parts.push(`${high} high`);
      if (medium > 0) parts.push(`${medium} medium`);
      if (low > 0) parts.push(`${low} low`);

      // Collect unique threat types for context
      const types = [...new Set(threats.map(t => t.threatType))].slice(0, 3).join(", ");
      const sources = [...new Set(threats.map(t => t.source))].join(", ").toUpperCase();

      const title =
        severity === "critical"
          ? `⚠️ Critical Threat Detected — ${company}`
          : severity === "high"
          ? `🔴 High Threat Alert — ${company}`
          : `🟡 Threat Intelligence Update — ${company}`;

      const message =
        `${total} new threat${total > 1 ? "s" : ""} detected (${parts.join(", ")}) ` +
        `via ${sources}. Types: ${types}. Immediate review recommended.`;

      await createNotification({
        type: "threat",
        severity,
        title,
        message,
        link: "/threats",
      });

      totalNotified++;
    }

    // Mark all as notified
    const ids = recentThreats.map(t => t._id);
    await ThreatIntelligence.updateMany(
      { _id: { $in: ids } },
      { $set: { notified: true } }
    );

    return NextResponse.json({ success: true, notified: totalNotified });
  } catch (error: any) {
    console.error("[ThreatDigest] Error:", error.message);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
