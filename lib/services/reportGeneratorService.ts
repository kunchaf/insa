/**
 * AI Report Generator Service
 * Generates structured, paragraph-based reports for Strategic, Tactical, and Operational levels.
 * Each report type has different sections, language, and visual data.
 */

export type ReportType = "strategic" | "tactical" | "operational";

export interface ReportSection {
  title: string;
  content: string; // AI-generated paragraph(s)
  type: "paragraph" | "table" | "chart" | "list";
  data?: any; // structured data for tables/charts
}

export interface GeneratedReport {
  type: ReportType;
  company: string;
  category: string;
  date: string;
  generatedAt: string;
  executiveSummary: string;
  sections: ReportSection[];
  chartData: {
    riskDistribution: { name: string; value: number; color: string }[];
    riskByLevel?: { level: string; critical: number; high: number; medium: number; low: number }[];
    scoreDistribution?: { range: string; count: number }[];
  };
}

type Analysis = {
  question: string; answer: string; level: string;
  likelihood: number; impact: number; riskScore: number; riskLevel: string;
  gap: string; threat: string; mitigation: string;
  impactLabel: string; impactDescription: string;
};

const RISK_COLORS: Record<string, string> = {
  CRITICAL: "#ef4444", HIGH: "#f97316", MEDIUM: "#eab308", LOW: "#22c55e",
};

function buildChartData(analyses: Analysis[]) {
  const dist = [
    { name: "Critical", value: analyses.filter(a => a.riskLevel === "CRITICAL").length, color: "#ef4444" },
    { name: "High",     value: analyses.filter(a => a.riskLevel === "HIGH").length,     color: "#f97316" },
    { name: "Medium",   value: analyses.filter(a => a.riskLevel === "MEDIUM").length,   color: "#eab308" },
    { name: "Low",      value: analyses.filter(a => a.riskLevel === "LOW").length,       color: "#22c55e" },
  ].filter(d => d.value > 0);

  const byLevel = ["operational", "tactical", "strategic"].map(lvl => {
    const items = analyses.filter(a => (a.level || "").toLowerCase() === lvl);
    return {
      level: lvl.charAt(0).toUpperCase() + lvl.slice(1),
      critical: items.filter(a => a.riskLevel === "CRITICAL").length,
      high:     items.filter(a => a.riskLevel === "HIGH").length,
      medium:   items.filter(a => a.riskLevel === "MEDIUM").length,
      low:      items.filter(a => a.riskLevel === "LOW").length,
    };
  }).filter(d => d.critical + d.high + d.medium + d.low > 0);

  const scoreRanges = [
    { range: "1-5",   count: analyses.filter(a => a.riskScore >= 1  && a.riskScore <= 5).length },
    { range: "6-10",  count: analyses.filter(a => a.riskScore >= 6  && a.riskScore <= 10).length },
    { range: "11-15", count: analyses.filter(a => a.riskScore >= 11 && a.riskScore <= 15).length },
    { range: "16-20", count: analyses.filter(a => a.riskScore >= 16 && a.riskScore <= 20).length },
    { range: "21-25", count: analyses.filter(a => a.riskScore >= 21 && a.riskScore <= 25).length },
  ].filter(d => d.count > 0);

  return { riskDistribution: dist, riskByLevel: byLevel, scoreDistribution: scoreRanges };
}

async function callAI(prompt: string, apiKey: string): Promise<string> {
  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "openai/gpt-4o-mini",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.4,
      max_tokens: 800,
    }),
  });
  if (!res.ok) throw new Error(`AI call failed: ${res.status}`);
  const data = await res.json();
  return data.choices?.[0]?.message?.content?.trim() || "";
}

// ── Strategic Report Generator ────────────────────────────────────────────────
async function generateStrategic(
  company: string, category: string, analyses: Analysis[], apiKey: string
): Promise<ReportSection[]> {
  const c = {
    critical: analyses.filter(a => a.riskLevel === "CRITICAL").length,
    high:     analyses.filter(a => a.riskLevel === "HIGH").length,
    medium:   analyses.filter(a => a.riskLevel === "MEDIUM").length,
    low:      analyses.filter(a => a.riskLevel === "LOW").length,
    total:    analyses.length,
  };
  const avg = (analyses.reduce((s, a) => s + a.riskScore, 0) / analyses.length).toFixed(1);
  const topRisks = analyses.filter(a => a.riskLevel === "CRITICAL" || a.riskLevel === "HIGH")
    .slice(0, 5).map(a => `- ${a.question} (Score: ${a.riskScore}, Impact: ${a.impactDescription || a.impactLabel})`).join("\n");

  const [posture, appetite, recommendation] = await Promise.all([
    callAI(`You are a senior cybersecurity executive advisor writing a formal strategic risk report for ${company} (${category} sector).
Write 2-3 professional paragraphs describing the organization's overall cybersecurity risk posture based on:
- Total risks: ${c.total} | Critical: ${c.critical} | High: ${c.high} | Medium: ${c.medium} | Low: ${c.low}
- Average risk score: ${avg}/25
- Top risks: ${topRisks}
Use formal executive language. Focus on business impact, not technical details. No bullet points — paragraphs only.`, apiKey),

    callAI(`Write 1-2 paragraphs for a strategic cybersecurity report for ${company}.
Topic: Risk Appetite Alignment and Trend Analysis.
Data: ${c.critical} critical risks, ${c.high} high risks out of ${c.total} total. Average score ${avg}/25.
Assess whether the organization is within acceptable risk tolerance. Mention resource allocation priorities.
Formal executive language, paragraphs only.`, apiKey),

    callAI(`Write 1-2 paragraphs of executive recommendations for ${company}'s cybersecurity strategy.
Based on: ${c.critical} critical, ${c.high} high risks. Category: ${category}.
Cover: risk treatment strategy (avoid/transfer/mitigate/accept), investment priorities, and governance actions.
Formal language, paragraphs only.`, apiKey),
  ]);

  return [
    {
      title: "Overall Risk Posture",
      content: posture,
      type: "paragraph",
    },
    {
      title: "Risk Distribution",
      content: `The following chart illustrates the distribution of ${c.total} identified risks across severity levels for ${company}.`,
      type: "chart",
      data: { chartType: "pie" },
    },
    {
      title: "Risk Appetite Alignment & Trend Analysis",
      content: appetite,
      type: "paragraph",
    },
    {
      title: "Top Priority Risk Areas",
      content: "The following table summarizes the highest-priority risks requiring executive attention:",
      type: "table",
      data: {
        headers: ["Risk Area", "Level", "Score", "Business Impact"],
        rows: analyses
          .filter(a => a.riskLevel === "CRITICAL" || a.riskLevel === "HIGH")
          .slice(0, 8)
          .map(a => [a.question, a.riskLevel, String(a.riskScore), a.impactDescription || a.impactLabel || "High business impact"]),
      },
    },
    {
      title: "Executive Recommendations",
      content: recommendation,
      type: "paragraph",
    },
  ];
}

// ── Tactical Report Generator ─────────────────────────────────────────────────
async function generateTactical(
  company: string, category: string, analyses: Analysis[], apiKey: string
): Promise<ReportSection[]> {
  const c = {
    critical: analyses.filter(a => a.riskLevel === "CRITICAL").length,
    high:     analyses.filter(a => a.riskLevel === "HIGH").length,
    total:    analyses.length,
  };
  const gapSample = analyses.filter(a => a.gap).slice(0, 5).map(a => `- ${a.gap}`).join("\n");

  const [effectiveness, compliance, treatment] = await Promise.all([
    callAI(`You are a cybersecurity risk manager writing a tactical report for ${company} (${category}).
Write 2 paragraphs assessing control effectiveness based on:
- ${c.critical} critical and ${c.high} high risks out of ${c.total} total
- Key gaps identified: ${gapSample}
Focus on which security controls are failing and why. Professional management language, paragraphs only.`, apiKey),

    callAI(`Write 1-2 paragraphs on compliance status for ${company} in the ${category} sector.
Reference ISO 27001 and NIST Cybersecurity Framework controls.
Based on ${c.critical} critical risks found. Identify which framework domains are most affected.
Professional language, paragraphs only.`, apiKey),

    callAI(`Write 1-2 paragraphs summarizing the risk treatment strategy for ${company}.
Prioritize treatment options (mitigate, transfer, accept, avoid) for ${c.critical} critical and ${c.high} high risks.
Include timeline recommendations (immediate, 30-day, 90-day).
Professional management language, paragraphs only.`, apiKey),
  ]);

  return [
    {
      title: "Control Effectiveness Assessment",
      content: effectiveness,
      type: "paragraph",
    },
    {
      title: "Risk by Assessment Level",
      content: "The following chart shows risk distribution across operational, tactical, and strategic assessment levels:",
      type: "chart",
      data: { chartType: "bar" },
    },
    {
      title: "Compliance Status — ISO 27001 / NIST CSF",
      content: compliance,
      type: "paragraph",
    },
    {
      title: "Control Gap & Treatment Plan",
      content: "The following table details identified control gaps and their corresponding treatment plans:",
      type: "table",
      data: {
        headers: ["Control Area", "Risk Level", "Identified Gap", "Treatment Plan", "Priority"],
        rows: analyses
          .filter(a => a.gap || a.mitigation)
          .slice(0, 12)
          .map(a => [
            a.question.substring(0, 60) + (a.question.length > 60 ? "..." : ""),
            a.riskLevel,
            a.gap || "—",
            a.mitigation || "—",
            a.riskLevel === "CRITICAL" ? "Immediate" : a.riskLevel === "HIGH" ? "30 days" : "90 days",
          ]),
      },
    },
    {
      title: "Risk Treatment Strategy",
      content: treatment,
      type: "paragraph",
    },
  ];
}

// ── Operational Report Generator ──────────────────────────────────────────────
async function generateOperational(
  company: string, category: string, analyses: Analysis[], apiKey: string
): Promise<ReportSection[]> {
  const critical = analyses.filter(a => a.riskLevel === "CRITICAL");
  const high = analyses.filter(a => a.riskLevel === "HIGH");
  const threatSample = analyses.filter(a => a.threat).slice(0, 5).map(a => `- ${a.threat}`).join("\n");

  const [overview, actions] = await Promise.all([
    callAI(`You are a cybersecurity technical analyst writing an operational vulnerability report for ${company}.
Write 2 paragraphs summarizing the technical vulnerability landscape based on:
- ${critical.length} critical vulnerabilities, ${high.length} high vulnerabilities
- Threat vectors: ${threatSample}
Technical but clear language. Focus on attack surface and exploitation risk. Paragraphs only.`, apiKey),

    callAI(`Write 1-2 paragraphs of immediate technical action guidance for ${company}'s IT team.
Based on ${critical.length} critical vulnerabilities in ${category} systems.
Cover: patching priorities, configuration hardening, monitoring requirements.
Direct technical language, paragraphs only.`, apiKey),
  ]);

  return [
    {
      title: "Technical Vulnerability Overview",
      content: overview,
      type: "paragraph",
    },
    {
      title: "Risk Score Distribution",
      content: "The following chart shows the distribution of risk scores across all assessed controls:",
      type: "chart",
      data: { chartType: "scoreBar" },
    },
    {
      title: "Vulnerability & Action Item Register",
      content: "The following table lists all identified vulnerabilities with their technical details and required actions:",
      type: "table",
      data: {
        headers: ["Vulnerability", "Level", "L", "I", "Score", "Threat Vector", "Required Action"],
        rows: analyses.map(a => [
          a.question.substring(0, 55) + (a.question.length > 55 ? "..." : ""),
          a.riskLevel,
          String(a.likelihood),
          String(a.impact),
          String(a.riskScore),
          (a.threat || "—").substring(0, 50),
          (a.mitigation || "—").substring(0, 60),
        ]),
      },
    },
    {
      title: "Immediate Action Requirements",
      content: actions,
      type: "paragraph",
    },
    {
      title: "Critical Items Requiring Immediate Attention",
      content: "The following items require immediate technical remediation:",
      type: "list",
      data: {
        items: critical.concat(high).slice(0, 10).map(a => ({
          title: a.question,
          level: a.riskLevel,
          action: a.mitigation || "Immediate review required",
          score: a.riskScore,
        })),
      },
    },
  ];
}

// ── Main export ───────────────────────────────────────────────────────────────
export async function generateReport(params: {
  type: ReportType;
  company: string;
  category: string;
  date: string;
  analyses: Analysis[];
  apiKey: string;
}): Promise<GeneratedReport> {
  const { type, company, category, date, analyses, apiKey } = params;

  const c = {
    critical: analyses.filter(a => a.riskLevel === "CRITICAL").length,
    high:     analyses.filter(a => a.riskLevel === "HIGH").length,
    medium:   analyses.filter(a => a.riskLevel === "MEDIUM").length,
    low:      analyses.filter(a => a.riskLevel === "LOW").length,
    total:    analyses.length,
  };
  const avg = (analyses.reduce((s, a) => s + a.riskScore, 0) / analyses.length).toFixed(1);

  // Executive summary — shared across all types but tailored
  const summaryPrompt = type === "strategic"
    ? `Write one concise executive summary paragraph (3-4 sentences) for a strategic cybersecurity report for ${company}. Data: ${c.total} risks, ${c.critical} critical, avg score ${avg}/25. Formal executive tone.`
    : type === "tactical"
    ? `Write one concise summary paragraph (3-4 sentences) for a tactical cybersecurity report for ${company}. Data: ${c.total} controls assessed, ${c.critical} critical gaps, ${c.high} high gaps. Management tone.`
    : `Write one concise summary paragraph (3-4 sentences) for an operational vulnerability report for ${company}. Data: ${c.critical} critical vulnerabilities, ${c.high} high, avg score ${avg}/25. Technical tone.`;

  const [executiveSummary, sections] = await Promise.all([
    callAI(summaryPrompt, apiKey),
    type === "strategic" ? generateStrategic(company, category, analyses, apiKey)
    : type === "tactical" ? generateTactical(company, category, analyses, apiKey)
    : generateOperational(company, category, analyses, apiKey),
  ]);

  return {
    type,
    company,
    category,
    date,
    generatedAt: new Date().toISOString(),
    executiveSummary,
    sections,
    chartData: buildChartData(analyses),
  };
}
