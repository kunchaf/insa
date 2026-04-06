import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import dbConnect from "@/lib/mongodb";
import RiskAnalysis from "@/models/RiskAnalysis";
import { generateReport, ReportType } from "@/lib/services/reportGeneratorService";

export const dynamic = "force-dynamic";

const ROLE_ACCESS: Record<ReportType, string[]> = {
  strategic:   ["Director", "Division Head"],
  tactical:    ["Director", "Division Head", "Risk Analyst"],
  operational: ["Director", "Division Head", "Risk Analyst", "Staff"],
};

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const userRole = (session.user as any).role || "";
    const { assessmentId, type } = await req.json() as { assessmentId: string; type: ReportType };

    if (!ROLE_ACCESS[type]?.includes(userRole)) {
      return NextResponse.json({ error: "Access denied for this report type" }, { status: 403 });
    }

    const apiKey = process.env.OPENROUTER_API_KEY;
    if (!apiKey) return NextResponse.json({ error: "AI not configured" }, { status: 500 });

    await dbConnect();
    const analysis = await RiskAnalysis.findById(assessmentId).lean() as any;
    if (!analysis) return NextResponse.json({ error: "Assessment not found" }, { status: 404 });

    // Flatten all analyses
    const allAnalyses = [
      ...(analysis.operational || []),
      ...(analysis.tactical || []),
      ...(analysis.strategic || []),
    ].map((a: any) => ({
      question: a.question,
      answer: a.answer,
      level: a.level,
      likelihood: a.analysis?.likelihood || 0,
      impact: a.analysis?.impact || 0,
      riskScore: a.analysis?.riskScore || 0,
      riskLevel: a.analysis?.riskLevel || "LOW",
      gap: a.analysis?.gap || "",
      threat: a.analysis?.threat || "",
      mitigation: a.analysis?.mitigation || "",
      impactLabel: a.analysis?.impactLabel || "",
      impactDescription: a.analysis?.impactDescription || "",
    }));

    const report = await generateReport({
      type,
      company: analysis.company,
      category: analysis.category,
      date: analysis.createdAt?.toISOString() || new Date().toISOString(),
      analyses: allAnalyses,
      apiKey,
    });

    return NextResponse.json({ success: true, report });
  } catch (error: any) {
    console.error("[ReportGenerate]", error.message);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
