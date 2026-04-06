import { OpenRouter } from '@openrouter/sdk';
import { initializeAI } from './utils/ai';

const MODEL = 'openai/gpt-4o-mini';

/**
 * Generate a specialized security report (Strategic, Operational, Tactical, or Human Awareness)
 * using AI synthesis of the assessment data.
 */
export async function generateReport(level: string, analysisData: any) {
  const apiKey = process.env.OPENROUTER_API_KEY || '';
  if (!apiKey) {
    throw new Error('AI Engine Key Missing (OPENROUTER_API_KEY)');
  }

  const ai = initializeAI(apiKey);

  const levelPrompts: Record<string, string> = {
    strategic: `Focus on high-level business risks, ROI of security investments, brand reputation, and long-term compliance posture. Use executive language.`,
    operational: `Focus on business continuity, internal processes, day-to-day security management, and technical oversight.`,
    tactical: `Focus on specific technical vulnerabilities, patch management, system configurations, and immediate defensive gaps.`,
    human: `Focus on security culture, employee awareness, social engineering risks, phishing susceptibility, and training gaps.`
  };

  const systemPrompt = `You are a Senior Cyber-Risk Intelligence Analyst. 
  Generate a professional, structured ${level.toUpperCase()} security report for "${analysisData.company || 'the organization'}".
  
  CONTEXT: 
  ${levelPrompts[level.toLowerCase()] || 'Provide an all-encompassing security posture summary.'}
  
  DATA SUMMARY:
  - Total Controls Analyzed: ${analysisData.vulnerabilities?.length || 0}
  - Avg Risk Score: ${analysisData.riskScore || 'N/A'}
  - Key Findings: ${JSON.stringify(analysisData.vulnerabilities?.slice(0, 5) || [])}
  
  STRUCTURE:
  1. Executive Summary (1-2 paragraphs)
  2. Key ${level.toUpperCase()} Priorities (bullet points)
  3. Risk Landscape Analysis
  4. Strategic Recommendations
  
  Keep the tone professional, authoritative, and concise. Use Markdown.`;

  try {
    const response = await ai.chat.send({
      model: MODEL,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: 'Generate the detailed report based on the provided intelligence data.' }
      ],
      temperature: 0.7,
      maxTokens: 1500,
    });

    // Extract content safely
    const anyResponse: any = response;
    const content = anyResponse?.choices?.[0]?.message?.content || anyResponse?.text || "Failed to generate report content.";

    return {
      content,
      riskMatrix: {
        high: analysisData.vulnerabilities?.filter((v: any) => v.riskLevel === 'HIGH').length || 0,
        medium: analysisData.vulnerabilities?.filter((v: any) => v.riskLevel === 'MEDIUM').length || 0,
        low: analysisData.vulnerabilities?.filter((v: any) => v.riskLevel === 'LOW').length || 0,
        matrix: [] // Required by DB but often empty from high-level AI synthesis
      },
      charts: analysisData.vulnerabilities?.map((v: any, i: number) => ({ name: `Vector ${i}`, value: 10 })) || [],
    };
  } catch (error) {
    console.error(`[AI Report] Error generating ${level} report:`, error);
    return {
       content: `## ${level.toUpperCase()} Report
       System error generating AI summary. Please review manual findings.`,
       riskMatrix: { high: 0, medium: 0, low: 0 },
       charts: []
    };
  }
}

export async function analyzeQuestionnaire(responses: any[]) {
  // Minimal deterministic mapping for compatibility or trigger real batch analysis if needed.
  return {
    vulnerabilities: responses.filter(r => r.answer === 'No').map(r => ({ question: r.question, status: 'OPEN' })),
    riskScore: 65,
    category: 'General Security',
    inherentRisk: 'HIGH',
    residualRisk: 'MEDIUM',
    aiInsights: "Review recommended based on multiple negative control responses."
  };
}

export default { generateReport, analyzeQuestionnaire };
