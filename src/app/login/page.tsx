"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import { authClient } from "@/lib/auth-client";
import { useUIStore } from "@/store/ui-store";
import { Eye, EyeOff, ArrowRight, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

function dashboard(role: string) {
  switch (role) {
    case "ADMIN": return "/admin/dashboard";
    case "STATE_LEADER": return "/state-leader/dashboard";
    case "ZONE_LEADER": return "/zone-leader/dashboard";
    default: return "/coordinator/dashboard";
  }
}

export default function LoginPage() {
  const router = useRouter();
  const [checking, setChecking] = useState(true);
  const { setUser } = useUIStore();
  const isSubmittingRef = useRef(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const showDemoAccounts =
    process.env.NODE_ENV !== "production" &&
    process.env.NEXT_PUBLIC_ENABLE_DEMO_ACCOUNTS === "true";

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("deactivated") === "1") {
        setErrorMsg("Your account has been deactivated. Please contact an Administrator.");
        setChecking(false);
        return;
      }
    }
    let active = true;
    authClient.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) throw error;
      if (data?.user && data.user.isActive !== false) {
        setUser(data.user);
        router.replace(dashboard(data.user.role));
      } else {
        setUser(null);
        setChecking(false);
      }
    }).catch(() => {
      if (!active) return;
      setErrorMsg("Could not check your session. Check your connection and retry.");
      setChecking(false);
    });
    return () => { active = false; };
  }, [setUser]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading || isSubmittingRef.current) return;

    const cleanIdentifier = username.trim();
    const rawPassword = password;

    if (!cleanIdentifier || !rawPassword) {
      setErrorMsg("Please enter both username and password.");
      return;
    }

    isSubmittingRef.current = true;
    setErrorMsg(null);
    setLoading(true);
    try {
      let res: any;

      if (cleanIdentifier.includes("@")) {
        res = await authClient.signIn.email({
          email: cleanIdentifier.toLowerCase(),
          password: rawPassword, rememberMe: true,
        });
      } else {
        res = await authClient.signIn.username({
          username: cleanIdentifier.toLowerCase(),
          password: rawPassword, rememberMe: true,
        });

        if (res.error && cleanIdentifier !== cleanIdentifier.toLowerCase()) {
          res = await authClient.signIn.username({
            username: cleanIdentifier,
            password: rawPassword, rememberMe: true,
          });
        }
      }

      if (res.error) {
        setErrorMsg(
          res.error.message ||
            "Invalid credentials or deactivated account. Please verify and try again."
        );
        setLoading(false);
        isSubmittingRef.current = false;
        return;
      }

      const { data: session } = await authClient.getSession();
      if (!session?.user || session.user.isActive === false) throw new Error("Session unavailable");
      setUser(session.user);
      try { sessionStorage.setItem("wcm:welcome", "1"); } catch { /* Web storage may be unavailable. */ }
      router.replace(dashboard(session.user.role));
    } catch (err: any) {
      console.error("Login error:", err);
      setErrorMsg("An unexpected error occurred. Please try again.");
      setLoading(false);
      isSubmittingRef.current = false;
    }
  };

  const fillCredentials = (uname: string, pass: string) => {
    setUsername(uname);
    setPassword(pass);
    toast.info(`Filled credentials for ${uname}`);
  };

  if (checking) return (
    <main role="status" className="min-h-dvh grid place-content-center justify-items-center gap-4 bg-background text-sm">
      <span className="size-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      Checking session…
    </main>
  );

  return (
    <div className="login-screen relative flex min-h-screen items-center justify-center px-4 sm:px-6 pt-[max(2rem,calc(1.5rem+env(safe-area-inset-top,0px)))] pb-[max(2rem,calc(1.5rem+env(safe-area-inset-bottom,0px)))] pl-[max(1rem,calc(1rem+env(safe-area-inset-left,0px)))] pr-[max(1rem,calc(1rem+env(safe-area-inset-right,0px)))] font-sans bg-background text-foreground overflow-x-hidden">
      {/* Subtle decorative background pattern */}
      <div className="absolute inset-0 dot-pattern opacity-40 pointer-events-none" />

      {/* Login Card Container */}
      <div className="relative w-full max-w-100 space-y-5 animate-slideUp z-10">
        {/* Brand header */}
        <div className="flex flex-col items-center text-center">
          <div className="login-banner w-full max-w-72 sm:max-w-80 rounded-2xl p-2 border border-border bg-card shadow-lg overflow-hidden">
            <img 
              src="/wcm-brand-banner.jpg" 
              alt="WCM Ministry Outreach" 
              className="w-full h-auto object-contain rounded-xl" 
            />
          </div>
          <h2 className="mt-3 text-xl font-semibold tracking-tight text-foreground">
            WCM Outreach
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Ministry Operations & Reporting
          </p>
        </div>

        {/* Credentials Form Card */}
        <div className="adaptive-panel login-panel rounded-2xl p-5 sm:p-6 border border-border bg-card shadow-sm">
          <form className="space-y-4" onSubmit={handleSubmit}>
            <div className="space-y-3.5">
              <div>
                <label 
                  htmlFor="username" 
                  className="block text-xs font-medium text-foreground mb-1.5"
                >
                  Username or email
                </label>
                <input
                  id="username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  required
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck="false"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full rounded-xl border border-border bg-input px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none transition-all"
                  placeholder="Enter username (e.g. admin)"
                />
              </div>

              <div>
                <label 
                  htmlFor="password" 
                  className="block text-xs font-medium text-foreground mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-xl border border-border bg-input pl-3.5 pr-10 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none transition-all"
                    placeholder="Enter your password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 flex items-center pr-3 text-muted-foreground hover:text-foreground cursor-pointer transition-colors"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs font-semibold text-red-600 dark:text-red-400"
              >
                {errorMsg}
              </div>
            )}

            <div className="pt-2">
              <button
                type="submit"
                disabled={loading}
                className="flex min-h-11 items-center w-full justify-center gap-2 rounded-xl bg-primary hover:bg-primary-hover text-white px-4 py-2.5 text-sm font-semibold shadow-xs transition-all duration-150 disabled:opacity-50 cursor-pointer active:scale-[0.98]"
              >
                {loading ? (
                  <div className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <>
                    Sign in
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </div>
          </form>
        </div>

        {/* Quick Demo Accounts */}
        {showDemoAccounts && (
        <div className="adaptive-panel rounded-2xl p-4 sm:p-5 border border-border bg-card/60 shadow-xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground mb-3 flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-primary" />
            Quick Demo Accounts
          </p>
          <div className="grid grid-cols-2 gap-2">
            {[
              { label: "Admin", uname: "admin" },
              { label: "Coordinator", uname: "coordinator" },
              { label: "State Leader", uname: "stateleader" },
              { label: "Zonal Leader", uname: "zoneleader" },
            ].map((acct) => (
              <button
                key={acct.uname}
                type="button"
                onClick={() => fillCredentials(acct.uname, "Password@123")}
                className="flex flex-col p-2.5 rounded-xl border border-border bg-card hover:bg-accent hover:border-border-elevated transition-all text-left cursor-pointer active:scale-98"
              >
                <span className="font-semibold text-foreground text-xs">
                  {acct.label}
                </span>
                <span className="text-[10px] text-muted-foreground font-mono">{acct.uname}</span>
              </button>
            ))}
          </div>
        </div>
        )}
      </div>
    </div>
  );
}
