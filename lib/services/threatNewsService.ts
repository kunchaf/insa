import dbConnect from "@/lib/mongodb";
import ThreatNews from "@/models/ThreatNews";

const CISA_KEV_URL =
  "https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json";

// ── Fetch & parse CISA KEV feed ───────────────────────────────────────────────
async function fetchCISA(): Promise<
  { id: string; title: string; description: string; severity: string; vendor: string; product: string; url: string; dateAdded: string }[]
> {
  try {
    const res = await fetch(CISA_KEV_URL, {
      next: { revalidate: 0 },
      headers: { "User-Agent": "INSA-Risk-Platform/1.0" },
    });
    if (!res.ok) return [];
    const json = await res.json();
    const vulns = (json.vulnerabilities || []).slice(0, 20); // latest 20

    return vulns.map((v: any) => ({
      id: v.cveID,
      title: `${v.cveID}: ${v.vulnerabilityName}`,
      description: v.shortDescription || "",
      severity: deriveSeverity(v.shortDescription || ""),
      vendor: v.vendorProject || "",
      product: v.product || "",
      url: `https://nvd.nist.gov/vuln/detail/${v.cveID}`,
      dateAdded: v.dateAdded || new Date().toISOString(),
    }));
  } catch (err) {
    console.warn("[ThreatNews] CISA fetch failed:", err);
    return [];
  }
}

function deriveSeverity(text: string): "critical" | "high" | "medium" | "low" {
  const t = text.toLowerCase();
  if (t.includes("remote code execution") || t.includes("ransomware") || t.includes("zero-day") || t.includes("worm"))
    return "critical";
  if (t.includes("privilege escalation") || t.includes("authentication bypass") || t.includes("arbitrary code"))
    return "high";
  if (t.includes("denial of service") || t.includes("information disclosure") || t.includes("xss"))
    return "medium";
  return "low";
}

// ── AI summarization — makes it human-readable for non-technical users ────────
async function aiSummarize(
  title: string,
  description: string,
  vendor: string,
  product: string,
  apiKey: string
): Promise<{ summary: string; category: string; affectedSystems: string[]; actionRequired: string }> {
  try {
    const prompt = `You are a cybersecurity awareness officer writing for non-technical employees.

Vulnerability: ${title}
Affected: ${vendor} ${product}
Technical description: ${description}

Write a SHORT, plain-language security bulletin in this EXACT format (no extra text):
SUMMARY: [2 sentences max — what this threat is and why it matters to employees]
CATEGORY: [one of: Ransomware, Phishing, Zero-Day, Malware, Data Breach, Network Attack, Software Vulnerability, Other]
AFFECTED: [comma-separated list of affected software/systems employees might use, max 4]
ACTION: [one clear sentence — what the employee should do right now]`;

    const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "openai/gpt-4o-mini",
        messages: [{ role: "user", content: prompt }],
        temperature: 0.3,
        max_tokens: 200,
      }),
    });

    if (!res.ok) throw new Error(`OpenRouter ${res.status}`);
    const data = await res.json();
    const text: string = data.choices?.[0]?.message?.content || "";

    const get = (key: string) =>
      text.match(new RegExp(`${key}:\\s*(.+)`))?.[1]?.trim() || "";

    return {
      summary: get("SUMMARY") || description.slice(0, 200),
      category: get("CATEGORY") || "Software Vulnerability",
      affectedSystems: get("AFFECTED")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      actionRequired: get("ACTION") || "Keep your software updated and report suspicious activity.",
    };
  } catch {
    return {
      summary: description.slice(0, 200) || title,
      category: "Software Vulnerability",
      affectedSystems: [vendor, product].filter(Boolean),
      actionRequired: "Keep your software updated and report suspicious activity to IT.",
    };
  }
}

// ── Main: fetch, enrich, save new threats ────────────────────────────────────
export async function fetchAndSaveThreatNews(): Promise<{
  saved: number;
  skipped: number;
}> {
  await dbConnect();

  const apiKey = process.env.OPENROUTER_API_KEY || "";
  const cisaItems = await fetchCISA();

  let saved = 0;
  let skipped = 0;

  for (const item of cisaItems) {
    // Skip if already in DB
    const exists = await ThreatNews.exists({ externalId: item.id });
    if (exists) { skipped++; continue; }

    // AI enrich
    const enriched = await aiSummarize(
      item.title,
      item.description,
      item.vendor,
      item.product,
      apiKey
    );

    await ThreatNews.create({
      externalId: item.id,
      source: "cisa",
      title: item.title,
      summary: enriched.summary,
      severity: item.severity,
      category: enriched.category,
      affectedSystems: enriched.affectedSystems,
      actionRequired: enriched.actionRequired,
      originalUrl: item.url,
      publishedAt: new Date(item.dateAdded),
      notified: false,
    });

    saved++;
  }

  console.log(`[ThreatNews] Saved ${saved}, skipped ${skipped}`);
  return { saved, skipped };
}

// ── Notify users about unnotified threat news ─────────────────────────────────
export async function dispatchThreatNewsNotifications(): Promise<number> {
  await dbConnect();

  const pending = await ThreatNews.find({ notified: false })
    .sort({ severity: 1, publishedAt: -1 }) // critical first
    .limit(5)
    .lean();

  if (!pending.length) return 0;

  const { createNotification } = await import("@/lib/services/notificationService");

  const SEVERITY_EMOJI: Record<string, string> = {
    critical: "🚨",
    high: "🔴",
    medium: "🟡",
    low: "🟢",
    info: "ℹ️",
  };

  for (const item of pending) {
    await createNotification({
      type: "threat",
      severity: item.severity as any,
      title: `${SEVERITY_EMOJI[item.severity] || "⚠️"} ${item.category}: ${item.title.split(":")[0]}`,
      message: `${item.summary} — ${item.actionRequired}`,
      link: "/threats/news",
    });

    await ThreatNews.findByIdAndUpdate(item._id, { notified: true });
  }

  return pending.length;
}
