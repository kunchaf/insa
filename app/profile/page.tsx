"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import Link from "next/link";
import Layout from "@/app/components/Layout";
import { 
  User, 
  Mail, 
  ShieldCheck, 
  KeyRound, 
  Fingerprint, 
  ChevronRight, 
  Save, 
  Settings2,
  Lock,
  Unlock,
  AlertCircle
} from "lucide-react";

interface ProfileData {
  id: string;
  email: string;
  role: string;
  name?: string;
}

export default function ProfilePage() {
  const router = useRouter();
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [name, setName] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [saveMessage, setSaveMessage] = useState("");

  const [mfaEnabled, setMfaEnabled] = useState<boolean | null>(null);
  const [mfaLoading, setMfaLoading] = useState(false);
  const [mfaError, setMfaError] = useState("");
  const [disablePassword, setDisablePassword] = useState("");
  const [disabling, setDisabling] = useState(false);
  const [disableError, setDisableError] = useState("");
  const [disableMessage, setDisableMessage] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function loadProfile() {
      try {
        const res = await fetch("/api/users/me");
        if (!res.ok) {
          if (res.status === 401) {
            router.replace("/login");
            return;
          }
          const data = await res.json().catch(() => ({}));
          if (!cancelled) {
            setError(data.error || "Failed to load profile");
          }
          return;
        }
        const data = (await res.json()) as ProfileData;
        if (!cancelled) {
          setProfile(data);
          setName(data.name || "");
        }
      } catch (err) {
        console.error(err);
        if (!cancelled) {
          setError("An error occurred while loading your profile.");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }
    async function loadMfaStatus() {
      setMfaLoading(true);
      setMfaError("");
      try {
        const res = await fetch("/api/auth/mfa/status");
        if (!res.ok) return;
        const data = await res.json().catch(() => null as any);
        if (!cancelled && data) {
          setMfaEnabled(!!data.totpEnabled);
        }
      } catch (err) {
        console.error(err);
        if (!cancelled) {
          setMfaError("Could not load MFA status.");
        }
      } finally {
        if (!cancelled) {
          setMfaLoading(false);
        }
      }
    }
    loadProfile();
    loadMfaStatus();
    return () => {
      cancelled = true;
    };
  }, [router]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;

    setSaveError("");
    setSaveMessage("");
    setSaving(true);

    try {
      const updates: { name?: string; password?: string } = {};
      if (name.trim() && name.trim() !== (profile.name || "")) {
        updates.name = name.trim();
      }

      if (newPassword || confirmPassword) {
        if (newPassword !== confirmPassword) {
          setSaveError("New password and confirmation do not match.");
          return;
        }
        if (!currentPassword) {
          setSaveError("Please enter your current password.");
          return;
        }

        const result = await signIn("credentials", {
          email: profile.email,
          password: currentPassword,
          redirect: false,
        });
        if (result?.error) {
          setSaveError("Current password is incorrect.");
          return;
        }

        updates.password = newPassword;
      }

      if (!updates.name && !updates.password) {
        setSaveError("No changes to save.");
        return;
      }

      const res = await fetch("/api/users/update", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setSaveError(data.error || "Failed to update profile.");
        return;
      }

      const updated = (await res.json()) as ProfileData;
      setProfile(updated);
      setName(updated.name || "");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setSaveMessage("Profile updated successfully.");
    } catch (err) {
      console.error(err);
      setSaveError("An error occurred while saving your changes.");
    } finally {
      setSaving(false);
    }
  };

  const handleDisableMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    setDisableError("");
    setDisableMessage("");
    setDisabling(true);

    try {
      if (!disablePassword) {
        setDisableError("Please enter your password to disable MFA.");
        return;
      }

      const res = await fetch("/api/auth/mfa/disable", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: disablePassword }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setDisableError(data.error || "Failed to disable MFA.");
        return;
      }

      setDisablePassword("");
      setMfaEnabled(false);
      setDisableMessage("Two-factor authentication has been disabled.");
    } catch (err) {
      console.error(err);
      setDisableError("An error occurred while disabling MFA.");
    } finally {
      setDisabling(false);
    }
  };

  if (loading) {
    return (
      <Layout>
        <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
          <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-muted-foreground animate-pulse font-bold text-xs uppercase tracking-widest">Accessing Identity Vault...</p>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="max-w-5xl mx-auto space-y-10 animate-fade-in pb-20 px-4">
        {/* Profile Header */}
        <div className="relative group">
           <div className="absolute -inset-1 bg-gradient-to-r from-primary to-blue-600 rounded-[48px] opacity-20 group-hover:opacity-30 blur transition-opacity duration-1000" />
           <div className="relative bg-card glass border border-border p-10 lg:p-14 rounded-[40px] flex flex-col md:flex-row items-center gap-10">
              <div className="relative">
                 <div className="w-32 h-32 rounded-[32px] bg-primary/10 flex items-center justify-center border-2 border-primary/20 shadow-2xl relative overflow-hidden group/avatar">
                    {profile?.name ? (
                       <span className="text-4xl font-black text-primary">{profile.name.substring(0, 2).toUpperCase()}</span>
                    ) : (
                       <User className="w-16 h-16 text-primary" />
                    )}
                 </div>
                 <div className="absolute -bottom-2 -right-2 w-10 h-10 bg-emerald-500 rounded-2xl border-4 border-background flex items-center justify-center shadow-lg">
                    <ShieldCheck className="w-5 h-5 text-white" />
                 </div>
              </div>
              
              <div className="flex-grow text-center md:text-left space-y-3">
                 <div className="flex flex-col md:flex-row md:items-center gap-3 justify-center md:justify-start">
                    <h1 className="text-4xl font-black tracking-tighter text-foreground">Security Identity</h1>
                    <span className="px-4 py-1 bg-primary/10 text-primary border border-primary/20 rounded-xl text-[10px] font-black uppercase tracking-widest w-fit mx-auto md:mx-0">
                       Authorized Session
                    </span>
                 </div>
                 <p className="text-muted-foreground font-medium max-w-xl">
                    Managed by organizational security protocol. Your identity ensures full accountability for risk assessments and report synthesis.
                 </p>
              </div>

              <div className="flex md:flex-col gap-3">
                 <div className="p-4 bg-muted/30 rounded-2xl border border-border/50 text-center min-w-[120px]">
                    <p className="text-[10px] font-black uppercase text-muted-foreground opacity-40 mb-1">Access Tier</p>
                    <p className="text-lg font-black text-foreground uppercase">{profile?.role}</p>
                 </div>
              </div>
           </div>
        </div>

        {error && (
          <div className="p-4 bg-rose-500/10 border border-rose-500/20 text-rose-500 rounded-2xl flex items-center gap-3 text-sm font-bold">
            <AlertCircle className="w-5 h-5" /> {error}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
           {/* Primary Identity Form */}
           <div className="lg:col-span-12">
              <div className="bg-card glass border border-border rounded-[40px] overflow-hidden">
                 <div className="p-8 border-b border-border/50 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                       <Settings2 className="w-5 h-5 text-primary" />
                       <h2 className="text-xl font-black text-foreground tracking-tight">Identity Parameters</h2>
                    </div>
                 </div>
                 
                 <form onSubmit={handleSave} className="p-10 space-y-10">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                       <div className="space-y-2">
                          <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Active Email</label>
                          <div className="flex items-center gap-4 p-4 bg-muted/20 border border-border/50 rounded-2xl text-foreground font-bold text-sm">
                             <Mail className="w-4 h-4 text-primary" />
                             {profile?.email}
                          </div>
                       </div>
                       
                       <div className="space-y-2">
                          <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Display Identity</label>
                          <div className="relative group/input">
                             <User className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground group-focus-within/input:text-primary transition-colors" />
                             <input
                                type="text"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                className="w-full pl-12 pr-4 py-4 rounded-2xl bg-muted/10 border border-border/50 focus:border-primary/50 text-foreground font-bold text-sm outline-none transition-all placeholder:opacity-30"
                                placeholder="Your display name"
                             />
                          </div>
                       </div>

                       <div className="space-y-2">
                          <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Current Password Verification</label>
                          <div className="relative group/input">
                             <KeyRound className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground group-focus-within/input:text-primary transition-colors" />
                             <input
                                type="password"
                                value={currentPassword}
                                onChange={(e) => setCurrentPassword(e.target.value)}
                                className="w-full pl-12 pr-4 py-4 rounded-2xl bg-muted/10 border border-border/50 focus:border-primary/50 text-foreground font-bold text-sm outline-none transition-all placeholder:opacity-30"
                                placeholder="Verify current secret"
                             />
                          </div>
                       </div>
                    </div>

                    <div className="pt-10 border-t border-border/50 space-y-6">
                       <div className="flex items-center gap-3">
                          <Lock className="w-4 h-4 text-amber-500" />
                          <h3 className="text-lg font-black text-foreground tracking-tight">Access Credential Rotation</h3>
                       </div>
                       
                       <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                          <div className="space-y-2">
                             <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">New Secure Key</label>
                             <div className="relative group/input">
                                <Unlock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground group-focus-within/input:text-primary transition-colors" />
                                <input
                                   type="password"
                                   value={newPassword}
                                   onChange={(e) => setNewPassword(e.target.value)}
                                   className="w-full pl-12 pr-4 py-4 rounded-2xl bg-muted/10 border border-border/50 focus:border-primary/50 text-foreground font-bold text-sm outline-none transition-all placeholder:opacity-30"
                                   placeholder="New rotation key"
                                />
                             </div>
                          </div>
                          <div className="space-y-2">
                             <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Confirm New Key</label>
                             <div className="relative group/input">
                                <ShieldCheck className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground group-focus-within/input:text-primary transition-colors" />
                                <input
                                   type="password"
                                   value={confirmPassword}
                                   onChange={(e) => setConfirmPassword(e.target.value)}
                                   className="w-full pl-12 pr-4 py-4 rounded-2xl bg-muted/10 border border-border/50 focus:border-primary/50 text-foreground font-bold text-sm outline-none transition-all placeholder:opacity-30"
                                   placeholder="Confirm rotation key"
                                />
                             </div>
                          </div>
                       </div>
                    </div>

                    {saveError && (
                      <div className="p-4 bg-rose-500/10 border border-rose-500/20 text-rose-500 rounded-2xl text-xs font-bold flex items-center gap-3">
                         <AlertCircle className="w-4 h-4" /> {saveError}
                      </div>
                    )}
                    {saveMessage && (
                      <div className="p-4 bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 rounded-2xl text-xs font-bold flex items-center gap-3">
                         <ShieldCheck className="w-4 h-4" /> {saveMessage}
                      </div>
                    )}

                    <div className="flex justify-end pt-4">
                       <button
                          type="submit"
                          disabled={saving}
                          className="flex items-center gap-3 px-10 h-14 bg-primary text-primary-foreground rounded-2xl text-xs font-black shadow-xl shadow-primary/20 hover:scale-105 active:scale-95 transition-all disabled:opacity-50"
                       >
                          <Save className="w-4 h-4" /> {saving ? "Syncing Identity..." : "Finalize Identity Sync"}
                       </button>
                    </div>
                 </form>
              </div>
           </div>

           {/* Security Module */}
           <div className="lg:col-span-12">
              <div className="bg-card glass border border-border rounded-[40px] overflow-hidden">
                 <div className="p-8 border-b border-border/50 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                       <Fingerprint className="w-5 h-5 text-primary" />
                       <h2 className="text-xl font-black text-foreground tracking-tight">Security Hardening</h2>
                    </div>
                 </div>
                 
                 <div className="p-10">
                    {mfaLoading ? (
                       <div className="flex items-center gap-3 text-muted-foreground animate-pulse">
                          <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                          <span className="text-[10px] font-black uppercase tracking-widest">Querying MFA Registry...</span>
                       </div>
                    ) : (
                       <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
                          <div className="space-y-4">
                             <div className="flex items-center gap-3">
                                <div className={`p-3 rounded-xl ${mfaEnabled ? 'bg-emerald-500/10 text-emerald-500' : 'bg-rose-500/10 text-rose-500'}`}>
                                   <ShieldCheck className="w-5 h-5" />
                                </div>
                                <div>
                                   <p className="text-sm font-black text-foreground tracking-tight">Two-Factor Authentication</p>
                                   <p className={`text-[10px] font-black uppercase tracking-[0.2em] ${mfaEnabled ? 'text-emerald-500' : 'text-rose-500'}`}>
                                      {mfaEnabled ? 'Active Perimeter' : 'Unsecured Access'}
                                   </p>
                                </div>
                             </div>
                             <p className="text-sm text-muted-foreground leading-relaxed font-medium">
                                Two-factor authentication adds an additional layer of security to your account by requiring more than just a password to log in.
                             </p>
                          </div>

                          <div className="flex flex-col justify-center">
                             {mfaEnabled ? (
                                <form onSubmit={handleDisableMfa} className="space-y-6 bg-muted/20 p-8 rounded-3xl border border-border/50">
                                   <div className="space-y-2">
                                      <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground ml-1">Master Password Authorization</label>
                                      <div className="relative group/input">
                                         <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground group-focus-within/input:text-primary transition-colors" />
                                         <input
                                            type="password"
                                            value={disablePassword}
                                            onChange={(e) => setDisablePassword(e.target.value)}
                                            className="w-full pl-12 pr-4 py-4 rounded-2xl bg-card border border-border/50 focus:border-primary/50 text-foreground font-bold text-sm outline-none transition-all placeholder:opacity-30"
                                            placeholder="Enter master password"
                                         />
                                      </div>
                                   </div>
                                   
                                   {disableError && <p className="text-xs font-bold text-rose-500 flex items-center gap-2"><AlertCircle className="w-4 h-4" /> {disableError}</p>}
                                   {disableMessage && <p className="text-xs font-bold text-emerald-500 flex items-center gap-2"><ShieldCheck className="w-4 h-4" /> {disableMessage}</p>}

                                   <button
                                      type="submit"
                                      disabled={disabling}
                                      className="w-full px-6 h-14 bg-rose-500/10 text-rose-500 border border-rose-500/20 rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-rose-500 hover:text-white transition-all disabled:opacity-50"
                                   >
                                      {disabling ? "Disabling..." : "Disable Security Layer"}
                                   </button>
                                </form>
                             ) : (
                                <Link
                                   href="/profile/mfa"
                                   className="group flex items-center justify-between p-8 bg-primary/10 border border-primary/20 rounded-3xl hover:bg-primary transition-all"
                                >
                                   <div>
                                      <p className="text-sm font-black text-primary group-hover:text-white transition-colors">Start Security Hardening</p>
                                      <p className="text-[10px] font-black uppercase text-primary/60 tracking-widest group-hover:text-white/60 transition-colors">Initiate MFA Setup</p>
                                   </div>
                                   <div className="w-12 h-12 bg-primary text-white rounded-2xl flex items-center justify-center group-hover:bg-white group-hover:text-primary transition-all shadow-lg">
                                      <ChevronRight className="w-6 h-6" />
                                   </div>
                                </Link>
                             )}
                          </div>
                       </div>
                    )}
                 </div>
              </div>
           </div>
        </div>
      </div>
    </Layout>
  );
}
