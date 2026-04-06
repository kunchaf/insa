"use client";

import { useEffect, useState, useCallback } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";

export interface QuestionAnalysis {
  questionId?: string;
  level?: string;
  question: string;
  answer: string;
  likelihood: number;
  impact: number;
  riskScore: number;
  riskLevel: string;
  gap: string;
  threat: string;
  mitigation: string;
  impactLabel?: string;
  impactDescription?: string;
}

export interface ProcessedAssessment {
  _id: string;
  company: string;
  category: string;
  date: string;
  analyses: QuestionAnalysis[];
  riskMatrix: { likelihood: number; impact: number; count: number }[];
}

export function useRiskData() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [assessments, setAssessments] = useState<ProcessedAssessment[]>([]);
  const [companyFilter, setCompanyFilter] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [availableCompanies, setAvailableCompanies] = useState<string[]>([]);
  const [availableDates, setAvailableDates] = useState<string[]>([]);

  const fetchAssessments = useCallback(async () => {
    try {
      const res = await fetch("/api/analysis/processed");
      const data = await res.json();
      const list: ProcessedAssessment[] =
        data.success && Array.isArray(data.assessments) ? data.assessments : [];
      setAssessments(list);
      setAvailableCompanies(
        Array.from(new Set(list.map((a) => a.company).filter(Boolean))) as string[]
      );
      setAvailableDates(
        Array.from(new Set(list.map((a) => a.date).filter(Boolean))).sort() as string[]
      );
    } catch {
      setAssessments([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (status === "unauthenticated") router.push("/login");
    else if (status === "authenticated") fetchAssessments();
  }, [status, router, fetchAssessments]);

  // SSE + polling
  useEffect(() => {
    if (status !== "authenticated") return;
    let es: EventSource | null = null;
    if (typeof window !== "undefined" && "EventSource" in window) {
      try {
        es = new EventSource("/api/notifications/stream");
        es.addEventListener("analysis", fetchAssessments);
        es.onerror = () => { es?.close(); es = null; };
      } catch { es = null; }
    }
    const interval = setInterval(() => { if (!es) fetchAssessments(); }, 15000);
    return () => { es?.close(); clearInterval(interval); };
  }, [status, fetchAssessments]);

  const saveEdit = async (payload: object) => {
    const res = await fetch("/api/analysis/processed/update", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (res.ok && data.success) {
      setAssessments((prev) =>
        prev.map((a) => (a._id === data.assessment._id ? data.assessment : a))
      );
      return true;
    }
    return false;
  };

  const reanalyze = async (assessmentId: string) => {
    const res = await fetch("/api/analysis/reanalyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ analysisId: assessmentId }),
    });
    const data = await res.json();
    if (data.success) { await fetchAssessments(); return true; }
    return false;
  };

  const filtered = assessments
    .filter((a) => {
      const mc = !companyFilter || a.company === companyFilter;
      const md = !dateFilter || a.date === dateFilter;
      return mc && md;
    })
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  return {
    session, status, loading,
    assessments: filtered,
    companyFilter, setCompanyFilter,
    dateFilter, setDateFilter,
    availableCompanies, availableDates,
    fetchAssessments, saveEdit, reanalyze,
  };
}
