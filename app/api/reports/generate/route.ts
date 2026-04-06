import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import dbConnect from "@/lib/mongodb";
import RiskAnalysis from "@/models/RiskAnalysis";
import Report from "@/models/Report";
import { generateReport } from "@/lib/ai";

export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { analysisId, level } = await req.json();

    if (!analysisId || !level) {
      return NextResponse.json(
        { error: "Analysis ID and level are required" },
        { status: 400 }
      );
    }

    if (!["strategic", "tactical", "operational", "human"].includes(level)) {
      return NextResponse.json(
        { error: "Invalid report level" },
        { status: 400 }
      );
    }

    console.log(`[GenerateReport] Starting for analysisId: ${analysisId}, level: ${level}`);
    
    await dbConnect();
    console.log(`[GenerateReport] DB Connected`);

    const analysis = await RiskAnalysis.findById(analysisId);
    if (!analysis) {
       console.error(`[GenerateReport] Analysis not found: ${analysisId}`);
       return NextResponse.json({ error: "Analysis not found" }, { status: 404 });
    }
    console.log(`[GenerateReport] Analysis fetched for company: ${analysis.company}`);

    // Check if report already exists for this level
    const existingReport = await Report.findOne({
      analysisId: analysis._id,
      level,
    });

    if (existingReport) {
      console.log(`[GenerateReport] Returning existing report: ${existingReport._id}`);
      return NextResponse.json({
        success: true,
        report: existingReport,
        message: "Report already exists",
      });
    }

    // Check if OpenRouter API key is configured
    if (!process.env.OPENROUTER_API_KEY) {
      console.error("[GenerateReport] OpenRouter API key missing");
      return NextResponse.json(
        { error: "OpenRouter API key not configured" },
        { status: 500 }
      );
    }
    console.log("[GenerateReport] API key check passed");

    // Prepare analysis data for report generation
    const anyAnalysis = analysis as any;
    const tierData = anyAnalysis[level] || [];
    const summary = anyAnalysis.summary?.[level] || anyAnalysis.summary?.overall || {};

    console.log(`[GenerateReport] Preparing data. Tier data count: ${tierData.length}`);
    console.log(`[GenerateReport] Summary keys:`, Object.keys(summary));

    const analysisData = {
      company: analysis.company,
      vulnerabilities: tierData.map((an: any) => ({
        question: an.question,
        riskLevel: an.analysis?.riskLevel,
        mitigation: an.analysis?.mitigation,
        threat: an.analysis?.threat
      })),
      riskScore: summary.avgScore || 0,
      category: analysis.category,
      inherentRisk: summary.inherentRisk || 'N/A',
      residualRisk: summary.residualRisk || 'N/A',
      aiInsights: summary.insights || anyAnalysis.summary?.overall?.insights || null,
    };

    // Generate report using AI
    console.log(`[GenerateReport] Initiating AI Synthesis...`);
    const reportResult = await generateReport(level, analysisData);
    console.log(`[GenerateReport] AI Synthesis Complete. Content length: ${reportResult.content?.length}`);

    // Save report to MongoDB
    const report = new Report({
      analysisId: analysis._id,
      level,
      content: reportResult.content,
      riskMatrix: reportResult.riskMatrix,
      charts: {
        type: "pie",
        data: reportResult.charts
      },
      exportFormats: ["PDF", "DOCX"],
      generatedAt: new Date(),
    });

    console.log(`[GenerateReport] Saving report to DB...`);
    const savedReport = await report.save();
    console.log(`[GenerateReport] Report saved: ${savedReport._id}`);

    return NextResponse.json({
      success: true,
      report: savedReport,
    });
  } catch (error: any) { // eslint-disable-disable-line @typescript-eslint/no-explicit-any
    console.error(`[GenerateReport] FATAL ERROR:`, error);
    
    // Detailed Mongoose Validation Error logging
    if (error.name === 'ValidationError') {
      console.error('[GenerateReport] Validation Errors:', Object.keys(error.errors).map(key => ({
        field: key,
        message: error.errors[key].message,
        value: error.errors[key].value
      })));
    }

    return NextResponse.json(
      { 
        error: error.message || "Failed to generate report",
        details: error.name === 'ValidationError' ? error.errors : undefined
      },
      { status: 500 }
    );
  }
}

