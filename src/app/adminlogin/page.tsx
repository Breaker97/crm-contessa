"use client";

import * as React from "react";
import { ArrowLeft, CheckCircle2, KeyRound, Loader2, ShieldCheck, UserCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface AdminChoice {
  id: string;
  name: string;
  configured: boolean;
}

export default function SecretAdminLoginPage() {
  const [admins, setAdmins] = React.useState<AdminChoice[]>([]);
  const [loadingAdmins, setLoadingAdmins] = React.useState(true);
  const [selectedAdmin, setSelectedAdmin] = React.useState<AdminChoice | null>(
    null
  );
  const [sendingOtp, setSendingOtp] = React.useState(false);
  const [otpSentInfo, setOtpSentInfo] = React.useState<string | null>(null);
  const [otp, setOtp] = React.useState("");
  const [verifying, setVerifying] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    fetch("/api/auth/otp")
      .then((r) => r.json())
      .then((d) => {
        if (d.ok && Array.isArray(d.admins)) {
          setAdmins(d.admins);
        }
      })
      .catch(() => {})
      .finally(() => setLoadingAdmins(false));
  }, []);

  async function handleSelectAdmin(admin: AdminChoice) {
    setError(null);
    setSelectedAdmin(admin);
    setSendingOtp(true);
    setOtpSentInfo(null);
    setOtp("");

    try {
      const res = await fetch("/api/auth/otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "send", adminId: admin.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to send OTP.");
        setSelectedAdmin(null);
        return;
      }

      const channels = [
        data.sentToWhatsApp ? "WhatsApp" : null,
        data.sentToEmail ? "Email" : null,
      ]
        .filter(Boolean)
        .join(" & ");
      setOtpSentInfo(`6-digit OTP sent to ${admin.name}'s ${channels}.`);
    } catch {
      setError("Network error while sending OTP.");
      setSelectedAdmin(null);
    } finally {
      setSendingOtp(false);
    }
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

  return (
    <div className="min-h-dvh bg-[#faf8f5] flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border border-[#ece7df] bg-white p-6 sm:p-8 shadow-sm space-y-6">
        <div className="text-center space-y-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo/logo.png"
            alt="Contessa Collection"
            className="mx-auto h-12 w-auto"
          />
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#faf8f5] border border-[#ece7df] px-3 py-1 text-[11px] font-medium text-stone-600">
            <ShieldCheck className="size-3.5 text-[#b58924]" />
            <span>Authorized Admin OTP Access</span>
          </div>
          <h1 className="text-xl font-semibold text-stone-900">
            {selectedAdmin ? `Verify ${selectedAdmin.name}` : "Select Admin Profile"}
          </h1>
          <p className="text-xs text-stone-500">
            {selectedAdmin
              ? "Enter the 6-digit OTP sent to your Email and WhatsApp."
              : "Choose your name to receive a one-time login code."}
          </p>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
            {error}
          </div>
        )}

        {!selectedAdmin ? (
          <div className="space-y-2.5">
            {loadingAdmins ? (
              <div className="flex items-center justify-center py-8 text-xs text-stone-500 gap-2">
                <Loader2 className="size-4 animate-spin" />
                <span>Loading profiles...</span>
              </div>
            ) : (
              admins.map((admin) => (
                <button
                  key={admin.id}
                  type="button"
                  disabled={sendingOtp}
                  onClick={() => handleSelectAdmin(admin)}
                  className="flex w-full items-center justify-between rounded-xl border border-[#e7e1d8] bg-[#faf8f5]/60 px-4 py-3.5 text-left transition-all hover:border-[#c6972c] hover:bg-[#faf8f5] active:scale-[0.99] cursor-pointer disabled:opacity-50"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex size-9 items-center justify-center rounded-xl bg-[#c6972c]/15 text-[#9e7419]">
                      <UserCheck className="size-4" />
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-stone-900">
                        {admin.name}
                      </p>
                      <p className="text-[11px] text-stone-500">
                        {admin.configured
                          ? "Send OTP to Email & WhatsApp"
                          : "Configure email/WhatsApp in env"}
                      </p>
                    </div>
                  </div>
                  <KeyRound className="size-4 text-stone-400" />
                </button>
              ))
            )}
          </div>
        ) : (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            {sendingOtp ? (
              <div className="flex items-center justify-center gap-2 py-4 text-xs text-stone-600">
                <Loader2 className="size-4 animate-spin text-[#b58924]" />
                <span>Sending OTP to Email &amp; WhatsApp...</span>
              </div>
            ) : (
              otpSentInfo && (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800">
                  <CheckCircle2 className="size-4 shrink-0" />
                  <span>{otpSentInfo}</span>
                </div>
              )
            )}

            <div className="space-y-1.5">
              <Label htmlFor="otp-code">6-Digit OTP Code</Label>
              <Input
                id="otp-code"
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                required
                autoFocus
                placeholder="123456"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                className="text-center font-mono text-lg tracking-[0.4em]"
              />
            </div>

            <Button
              type="submit"
              className="w-full"
              disabled={verifying || sendingOtp || otp.length !== 6}
            >
              {verifying ? "Verifying..." : "Verify & Sign In"}
            </Button>

            <button
              type="button"
              onClick={() => {
                setSelectedAdmin(null);
                setOtp("");
                setOtpSentInfo(null);
                setError(null);
              }}
              className="flex w-full items-center justify-center gap-1.5 text-xs text-stone-500 hover:text-stone-900 cursor-pointer"
            >
              <ArrowLeft className="size-3.5" />
              <span>Choose a different admin</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
