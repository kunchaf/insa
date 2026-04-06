"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import QRCode from "react-qr-code";
import Layout from "@/app/components/Layout";
import { 
  ShieldCheck, 
  Fingerprint, 
  Smartphone, 
  ChevronLeft, 
  AlertCircle,
  CheckCircle2,
  Lock,
  ArrowRight
} from "lucide-react";

interface TotpSetupResponse {
  secret: string;
  otpauthUrl: string;
}

export default function ProfileMfaPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [secret, setSecret] = useState<string>("");
  const [otpauthUrl, setOtpauthUrl] = useState<string>("");
  const [code, setCode] = useState("");
  const [verifying, setVerifying] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function setup() {
      setLoading(true);
      setError("");
      try {
        const res = await fetch("/api/auth/mfa/totp-setup", { method: "POST" });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          if (!cancelled) {
            setError(data.error || `Setup failed (${res.status}). Please try again.`);
          }
          return;
        }
        const data = (await res.json()) as TotpSetupResponse;
        if (!cancelled) {
          setSecret(data.secret);
          setOtpauthUrl(data.otpauthUrl);
          setInfo(
            "Scan the URL with Google Authenticator/Authy or enter the secret manually, then confirm with a code."
          );
        }
      } catch (err) {
        console.error(err);
        if (!cancelled) {
          setError("An error occurred while initializing MFA setup.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    setup();
    return () => {
      cancelled = true;
    };
  }, [router]);

  const handleVerify = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setInfo("");
    setVerifying(true);
    try {
      const res = await fetch("/api/auth/mfa/totp-verify-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Invalid code");
      } else {
        setInfo("MFA successfully enabled! Redirecting...");
        setCode("");
        setTimeout(() => router.push("/profile"), 1500);
      }
    } catch (err) {
      console.error(err);
      setError("An error occurred while verifying your code.");
    } finally {
      setVerifying(false);
    }
  };

  if (loading) {
    return (
      <Layout>
        <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
          <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-muted-foreground animate-pulse font-bold text-xs uppercase tracking-widest">Generating Secure Secret...</p>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="max-w-xl mx-auto space-y-8 animate-fade-in pb-20 px-4">
        {/* Navigation */}
        <button 
           onClick={() => router.push('/profile')} 
           className="group flex items-center gap-2 text-muted-foreground hover:text-foreground transition-all font-black text-[10px] uppercase tracking-[0.2em]"
        >
           <ChevronLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" /> Back to Profile Identity
        </button>

        <div className="bg-card glass border border-border rounded-[40px] overflow-hidden shadow-2xl relative">
           <div className="absolute top-0 right-0 p-8 opacity-[0.03]">
              <Fingerprint className="w-32 h-32" />
           </div>
           
           <div className="p-10 border-b border-border/50 bg-primary/5">
              <div className="flex items-center gap-4 mb-4">
                 <div className="p-3 bg-primary/10 text-primary rounded-2xl border border-primary/20">
                    <ShieldCheck className="w-6 h-6" />
                 </div>
                 <div>
                    <h1 className="text-2xl font-black text-foreground tracking-tight">Security Hardening</h1>
                    <p className="text-[10px] font-black uppercase text-primary tracking-widest">Multi-Factor Authentication</p>
                 </div>
              </div>
              <p className="text-sm text-muted-foreground font-medium leading-relaxed">
                 Protect your account with Time-based One-Time Password (TOTP) protocols.
              </p>
           </div>

           <div className="p-10 space-y-10">
              {/* Step 1: Scan */}
              <div className="space-y-6">
                 <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-primary text-white text-xs font-black flex items-center justify-center shadow-lg shadow-primary/20">1</div>
                    <h3 className="text-lg font-black text-foreground">Synchronize Authenticator</h3>
                 </div>
                 
                 <div className="flex flex-col items-center justify-center space-y-6 bg-muted/20 p-8 rounded-[32px] border border-border/30">
                    {otpauthUrl ? (
                       <div className="space-y-6 text-center">
                          <div className="bg-white p-4 rounded-3xl border-8 border-white/50 shadow-2xl inline-block group hover:scale-105 transition-transform duration-500">
                             <QRCode value={otpauthUrl} size={180} />
                          </div>
                          <div className="space-y-1">
                             <p className="text-xs font-bold text-foreground">Scan QR Code</p>
                             <p className="text-[10px] text-muted-foreground uppercase font-black tracking-widest">Use Google Authenticator or Authy</p>
                          </div>
                       </div>
                    ) : (
                       <div className="w-full text-center py-10 opacity-40">
                          <AlertCircle className="w-12 h-12 mx-auto mb-4" />
                          <p className="text-xs font-bold">QR Generation Failed</p>
                       </div>
                    )}

                    <div className="w-full pt-6 border-t border-border/30 space-y-4">
                       <p className="text-[10px] font-black uppercase text-muted-foreground tracking-widest text-center">Manual Synchronization Secret</p>
                       <div className="flex items-center justify-center gap-2 p-3 bg-card border border-border/50 rounded-2xl">
                          <code className="text-xs font-black text-primary tracking-[0.2em]">{secret}</code>
                       </div>
                    </div>
                 </div>
              </div>

              {/* Step 2: Verify */}
              <div className="space-y-6">
                 <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-primary text-white text-xs font-black flex items-center justify-center shadow-lg shadow-primary/20">2</div>
                    <h3 className="text-lg font-black text-foreground">Finalize Perimeter Access</h3>
                 </div>
                 
                 <form onSubmit={handleVerify} className="space-y-8">
                    <div className="space-y-2">
                       <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">6-Digit Verification Code</label>
                       <div className="relative group/input">
                          <Smartphone className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground group-focus-within/input:text-primary transition-colors" />
                          <input
                             type="text"
                             value={code}
                             onChange={(e) => setCode(e.target.value)}
                             required
                             maxLength={6}
                             className="w-full pl-12 pr-4 py-5 rounded-2xl bg-muted/10 border border-border/50 focus:border-primary/50 text-foreground font-black text-2xl outline-none transition-all placeholder:opacity-10 tracking-[0.8em] text-center"
                             placeholder="000000"
                          />
                       </div>
                    </div>

                    {error && (
                      <div className="p-4 bg-rose-500/10 border border-rose-500/20 text-rose-500 rounded-2xl text-xs font-bold flex items-center gap-3 transition-all animate-bounce">
                         <AlertCircle className="w-4 h-4" /> {error}
                      </div>
                    )}
                    {info && (
                      <div className="p-4 bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 rounded-2xl text-xs font-bold flex items-center gap-3 transition-all">
                         <CheckCircle2 className="w-4 h-4" /> {info}
                      </div>
                    )}

                    <button
                       type="submit"
                       disabled={verifying}
                       className="w-full flex items-center justify-center gap-3 h-16 bg-primary text-primary-foreground rounded-2xl text-sm font-black shadow-xl shadow-primary/20 hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50"
                    >
                       {verifying ? (
                          <div className="flex items-center gap-2">
                             <div className="w-4 h-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
                             <span>Verifying Secret...</span>
                          </div>
                       ) : (
                          <div className="flex items-center gap-2">
                             <span>Finalize Security Hardening</span>
                             <ArrowRight className="w-4 h-4" />
                          </div>
                       )}
                    </button>
                 </form>
              </div>

              <div className="pt-8 border-t border-border/50 text-center">
                 <div className="flex items-center justify-center gap-2 text-muted-foreground opacity-60">
                    <Lock className="w-3 h-3" />
                    <span className="text-[9px] font-black uppercase tracking-[0.3em]">End-to-End Cryptographically Secured</span>
                 </div>
              </div>
           </div>
        </div>
      </div>
    </Layout>
  );
}
