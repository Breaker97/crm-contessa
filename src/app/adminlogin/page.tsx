"use client";

import * as React from "react";
import {
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  KeyRound,
  Loader2,
  ShieldCheck,
  User,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface AdminChoice {
  id: string;
  name: string;
  configured: boolean;
  requiresSecurityCode?: boolean;
}

export default function SecretAdminLoginPage() {
  const [admins, setAdmins] = React.useState<AdminChoice[]>([]);
  const [securityPrompt, setSecurityPrompt] = React.useState(
    "Last 4 digits of your Emirates ID"
  );
  const [loadingAdmins, setLoadingAdmins] = React.useState(true);
  const [selectedAdmin, setSelectedAdmin] = React.useState<AdminChoice | null>(
    null
  );
  const [step, setStep] = React.useState<"select" | "security" | "otp">(
    "select"
  );
  const [securityCode, setSecurityCode] = React.useState("");
  const pinRefs = React.useRef<Array<HTMLInputElement | null>>([]);
  const [sendingOtp, setSendingOtp] = React.useState(false);
  const [otpSentInfo, setOtpSentInfo] = React.useState<string | null>(null);
  const [otp, setOtp] = React.useState("");
  const [cooldown, setCooldown] = React.useState(0);
  const [verifying, setVerifying] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  React.useEffect(() => {
    fetch("/api/auth/otp")
      .then((r) => r.json())
      .then((d) => {
        if (d.ok && Array.isArray(d.admins)) {
          setAdmins(d.admins);
        }
        if (typeof d.securityPrompt === "string" && d.securityPrompt.trim()) {
          setSecurityPrompt(d.securityPrompt.trim());
        }
      })
      .catch(() => {})
      .finally(() => setLoadingAdmins(false));
  }, []);

  async function sendOtpRequest(admin: AdminChoice, codeToSend?: string) {
    setError(null);
    setSendingOtp(true);
    setOtpSentInfo(null);
    setOtp("");

    try {
      const res = await fetch("/api/auth/otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "send",
          adminId: admin.id,
          ...(codeToSend !== undefined ? { securityCode: codeToSend } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (
          typeof data.cooldownSeconds === "number" &&
          data.cooldownSeconds > 0
        ) {
          setCooldown(data.cooldownSeconds);
        }
        setError(data.error ?? "Unable to send OTP.");
        if (res.status === 401 && admin.requiresSecurityCode) {
          setStep("security");
        } else if (res.status !== 429 && !admin.requiresSecurityCode) {
          setSelectedAdmin(null);
          setStep("select");
        }
        return;
      }

      setCooldown(
        typeof data.cooldownSeconds === "number" ? data.cooldownSeconds : 60
      );
      const channels = [
        data.sentToWhatsApp ? "WhatsApp" : null,
        data.sentToEmail ? "Email" : null,
      ]
        .filter(Boolean)
        .join(" & ");
      setOtpSentInfo(`6-digit OTP sent to ${admin.name}'s ${channels}.`);
      setStep("otp");
    } catch {
      setError("Network error while sending OTP.");
      setSelectedAdmin(null);
      setStep("select");
    } finally {
      setSendingOtp(false);
    }
  }

  function handleSelectAdmin(admin: AdminChoice) {
    setError(null);
    setSelectedAdmin(admin);
    setSecurityCode("");
    setOtp("");
    setOtpSentInfo(null);

    if (admin.requiresSecurityCode) {
      setStep("security");
      return;
    }

    setStep("otp");
    void sendOtpRequest(admin);
  }

  async function handleSubmitSecurityCode(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedAdmin) return;
    if (!securityCode.trim()) {
      setError(`Please enter the ${securityPrompt.toLowerCase()}.`);
      return;
    }
    await sendOtpRequest(selectedAdmin, securityCode.trim());
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setVerifying(true);
    try {
      const res = await fetch("/api/auth/otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "verify", otp }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Invalid OTP.");
        return;
      }
      window.location.href = "/";
    } catch {
      setError("Network error while verifying OTP.");
    } finally {
      setVerifying(false);
    }
  }

  function resetToSelect() {
    setSelectedAdmin(null);
    setStep("select");
    setSecurityCode("");
    setOtp("");
    setOtpSentInfo(null);
    setError(null);
  }

  return (
    <div className="min-h-dvh bg-[radial-gradient(ellipse_at_top,_#f6efe2_0%,_#faf8f5_55%,_#f5f0e8_100%)] flex flex-col items-center justify-center px-4 py-8 sm:py-12">
      <div className="w-full max-w-[420px] overflow-hidden rounded-3xl border border-[#e8dfd1] bg-white/95 shadow-[0_20px_50px_-15px_rgba(158,116,25,0.12)] backdrop-blur-sm">
        <div className="h-1.5 w-full bg-gradient-to-r from-[#b58924] via-[#d7b25a] to-[#b58924]" />

        <div className="p-6 sm:p-8 space-y-6">
          <div className="text-center space-y-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo/logo.png"
              alt="Contessa Collection"
              className="mx-auto h-14 w-auto"
            />
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#faf6ee] border border-[#e8dcc2] px-3 py-1 text-[11px] font-semibold tracking-wide text-[#8b6514]">
              <ShieldCheck className="size-3.5 text-[#b58924]" />
              <span>Authorized Area</span>
            </div>
            <div className="space-y-1">
              <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-stone-900">
                {selectedAdmin
                  ? step === "security"
                    ? `Security Check · ${selectedAdmin.name}`
                    : `Verify ${selectedAdmin.name}`
                  : "Welcome Back"}
              </h1>
              <p className="text-xs sm:text-sm text-stone-500">
                {step === "security"
                  ? "Confirm your identity to receive your one-time login code."
                  : step === "otp"
                    ? "Enter the 6-digit code sent to your Email & WhatsApp."
                    : "Select your profile to receive a one-time login code."}
              </p>
            </div>
          </div>

          {error && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
              {error}
            </div>
          )}

          {step === "select" ? (
            <div className="space-y-2.5">
              {loadingAdmins ? (
                <div className="flex items-center justify-center py-10 text-xs text-stone-500 gap-2">
                  <Loader2 className="size-4 animate-spin text-[#b58924]" />
                  <span>Loading admin profiles...</span>
                </div>
              ) : (
                admins.map((admin) => (
                  <button
                    key={admin.id}
                    type="button"
                    disabled={sendingOtp}
                    onClick={() => handleSelectAdmin(admin)}
                    className="group flex min-h-[66px] w-full items-center justify-between gap-3 rounded-2xl border border-[#eae3d7] bg-[#fcfaf7] px-4 py-3 text-left transition-all hover:border-[#c6972c] hover:bg-[#faf5ea] hover:shadow-sm active:scale-[0.985] cursor-pointer disabled:opacity-50"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#faf3e3] border border-[#e8d9b8] text-[#9e7419]">
                        <User className="size-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-stone-900 truncate">
                          {admin.name}
                        </p>
                      </div>
                    </div>
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-white border border-[#eae3d7] text-stone-400 group-hover:border-[#c6972c]/50 group-hover:text-[#9e7419] transition-colors">
                      <ChevronRight className="size-4" />
                    </span>
                  </button>
                ))
              )}
            </div>
          ) : step === "security" ? (
            <form onSubmit={handleSubmitSecurityCode} className="space-y-4">
              <div className="space-y-3">
                <Label
                  htmlFor="security-code-0"
                  className="flex items-center justify-center gap-2 text-center text-sm font-semibold text-stone-800"
                >
                  <KeyRound className="size-4 text-[#b58924] shrink-0" />
                  <span>{securityPrompt}</span>
                </Label>
                <div
                  className="flex items-center justify-center gap-3"
                  onPaste={(e) => {
                    e.preventDefault();
                    const pasted = e.clipboardData
                      .getData("text")
                      .replace(/\D/g, "")
                      .slice(0, 4);
                    if (!pasted) return;
                    setSecurityCode(pasted);
                    const focusIdx = Math.min(pasted.length, 3);
                    pinRefs.current[focusIdx]?.focus();
                  }}
                >
                  {[0, 1, 2, 3].map((idx) => (
                    <Input
                      key={idx}
                      ref={(el) => {
                        pinRefs.current[idx] = el;
                      }}
                      id={`security-code-${idx}`}
                      type="password"
                      inputMode="numeric"
                      autoComplete="off"
                      maxLength={1}
                      autoFocus={idx === 0}
                      placeholder="•"
                      value={securityCode[idx] ?? ""}
                      onChange={(e) => {
                        const digit = e.target.value
                          .replace(/\D/g, "")
                          .slice(-1);
                        const chars = [0, 1, 2, 3].map(
                          (i) => securityCode[i] ?? ""
                        );
                        chars[idx] = digit;
                        const next = chars.join("").slice(0, 4);
                        setSecurityCode(next);
                        if (digit && idx < 3) {
                          pinRefs.current[idx + 1]?.focus();
                        }
                      }}
                      onKeyDown={(e) => {
                        if (
                          e.key === "Backspace" &&
                          !securityCode[idx] &&
                          idx > 0
                        ) {
                          pinRefs.current[idx - 1]?.focus();
                        }
                      }}
                      className="size-14 p-0 text-center font-mono text-2xl font-semibold rounded-2xl border-[#ddd3c2] focus:border-[#c6972c]"
                    />
                  ))}
                </div>
              </div>

              <Button
                type="submit"
                variant="gold"
                className="h-12 w-full rounded-2xl text-sm font-semibold shadow-sm"
                disabled={sendingOtp || securityCode.length !== 4}
              >
                {sendingOtp ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    <span>Verifying &amp; Sending OTP...</span>
                  </>
                ) : (
                  "Verify & Send OTP"
                )}
              </Button>

              <button
                type="button"
                onClick={resetToSelect}
                className="inline-flex min-h-9 items-center gap-1.5 text-xs font-medium text-stone-500 hover:text-stone-900 cursor-pointer"
              >
                <ArrowLeft className="size-3.5" />
                <span>Different admin</span>
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              {sendingOtp ? (
                <div className="flex items-center justify-center gap-2 rounded-2xl bg-[#faf6ee] border border-[#e8dcc2] py-3.5 text-xs font-medium text-stone-700">
                  <Loader2 className="size-4 animate-spin text-[#b58924]" />
                  <span>Sending OTP to Email &amp; WhatsApp...</span>
                </div>
              ) : (
                otpSentInfo && (
                  <div className="flex items-center gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-xs font-medium text-emerald-800">
                    <CheckCircle2 className="size-4 shrink-0" />
                    <span>{otpSentInfo}</span>
                  </div>
                )
              )}

              <div className="space-y-1.5">
                <Label htmlFor="otp-code" className="text-xs font-medium">
                  6-Digit Verification Code
                </Label>
                <Input
                  id="otp-code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  required
                  autoFocus
                  placeholder="• • • • • •"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                  className="h-14 text-center font-mono text-2xl font-semibold tracking-[0.45em] rounded-2xl"
                />
              </div>

              <Button
                type="submit"
                variant="gold"
                className="h-12 w-full rounded-2xl text-sm font-semibold shadow-sm"
                disabled={verifying || sendingOtp || otp.length !== 6}
              >
                {verifying ? "Verifying..." : "Verify & Sign In"}
              </Button>

              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={resetToSelect}
                  className="inline-flex min-h-9 items-center gap-1.5 text-xs font-medium text-stone-500 hover:text-stone-900 cursor-pointer"
                >
                  <ArrowLeft className="size-3.5" />
                  <span>Different admin</span>
                </button>
                <button
                  type="button"
                  disabled={cooldown > 0 || sendingOtp}
                  onClick={() =>
                    selectedAdmin &&
                    void sendOtpRequest(selectedAdmin, securityCode || undefined)
                  }
                  className="min-h-9 text-xs font-semibold text-[#9e7419] hover:underline disabled:text-stone-400 disabled:no-underline cursor-pointer disabled:cursor-not-allowed"
                >
                  {cooldown > 0 ? `Resend OTP (${cooldown}s)` : "Resend OTP"}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      <p className="mt-6 text-center text-[11px] text-stone-400">
        Contessa Collection LLC · Developed by{" "}
        <span className="font-semibold text-[#9e7419]">Faizan Afzal</span>
      </p>
    </div>
  );
}
