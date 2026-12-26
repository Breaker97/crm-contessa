"use client";

import * as React from "react";
import {
  CreditCard,
  Lock,
  PackageCheck,
  RefreshCw,
  Scissors,
  ShieldCheck,
  Shirt,
  ShoppingBag,
  Sparkles,
  Truck,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { BrandLogo } from "@/components/crm/brand-logo";

const FLOATING_TILES = [
  {
    icon: ShoppingBag,
    label: "Orders",
    position: "top-[10%] left-[6%] sm:left-[12%]",
    delay: "0s",
    reverse: false,
  },
  {
    icon: Shirt,
    label: "Abayas & Dresses",
    position: "top-[16%] right-[6%] sm:right-[12%]",
    delay: "1.2s",
    reverse: true,
  },
  {
    icon: Scissors,
    label: "Atelier Tailoring",
    position: "top-[44%] left-[4%] sm:left-[8%]",
    delay: "0.8s",
    reverse: true,
  },
  {
    icon: Truck,
    label: "UAE Dispatch",
    position: "top-[48%] right-[4%] sm:right-[9%]",
    delay: "1.8s",
    reverse: false,
  },
  {
    icon: Users,
    label: "Customers",
    position: "bottom-[14%] left-[8%] sm:left-[15%]",
    delay: "2.2s",
    reverse: false,
  },
  {
    icon: CreditCard,
    label: "AED Payments",
    position: "bottom-[12%] right-[8%] sm:right-[14%]",
    delay: "0.5s",
    reverse: true,
  },
  {
    icon: PackageCheck,
    label: "Delivered",
    position: "hidden lg:flex top-[28%] left-[22%]",
    delay: "1.5s",
    reverse: false,
  },
  {
    icon: Sparkles,
    label: "Collection",
    position: "hidden lg:flex bottom-[28%] right-[22%]",
    delay: "2.6s",
    reverse: true,
  },
];

export default function LoginPage() {
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [challengeQuestion, setChallengeQuestion] = React.useState("");
  const [challengeToken, setChallengeToken] = React.useState("");
  const [challengeAnswer, setChallengeAnswer] = React.useState("");
  const [challengeLoading, setChallengeLoading] = React.useState(true);
  const [challengeError, setChallengeError] = React.useState(false);
  const challengeRequestIdRef = React.useRef(0);
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  const loadChallenge = React.useCallback(async () => {
    const reqId = ++challengeRequestIdRef.current;
    setChallengeLoading(true);
    setChallengeError(false);
    setChallengeToken("");
    setChallengeQuestion("");
    setChallengeAnswer("");
    try {
      const res = await fetch("/api/auth/challenge", { cache: "no-store" });
      if (reqId !== challengeRequestIdRef.current) return;
      if (!res.ok) {
        setChallengeError(true);
        return;
      }
      const data = (await res.json()) as {
        question: string;
        challengeToken: string;
      };
      if (reqId !== challengeRequestIdRef.current) return;
      setChallengeQuestion(data.question);
      setChallengeToken(data.challengeToken);
      setChallengeAnswer("");
    } catch {
      if (reqId === challengeRequestIdRef.current) {
        setChallengeError(true);
      }
    } finally {
      if (reqId === challengeRequestIdRef.current) {
        setChallengeLoading(false);
      }
    }
  }, []);

  React.useEffect(() => {
    const reqId = ++challengeRequestIdRef.current;
    fetch("/api/auth/challenge", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { question: string; challengeToken: string } | null) => {
        if (reqId !== challengeRequestIdRef.current) return;
        if (data) {
          setChallengeQuestion(data.question);
          setChallengeToken(data.challengeToken);
          setChallengeAnswer("");
          setChallengeError(false);
        } else {
          setChallengeError(true);
        }
      })
      .catch(() => {
        if (reqId === challengeRequestIdRef.current) {
          setChallengeError(true);
        }
      })
      .finally(() => {
        if (reqId === challengeRequestIdRef.current) {
          setChallengeLoading(false);
        }
      });
    return () => {
      challengeRequestIdRef.current += 1;
    };
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!challengeToken || challengeLoading) return;
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          password,
          challengeToken,
          challengeAnswer,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Sign in failed.");
        await loadChallenge();
        return;
      }

      window.location.assign("/");
    } catch {
      setError("Network error. Please try again.");
      await loadChallenge();
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-background px-4 py-10">
      {/* Warm Ambient Champagne & Sand Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div className="animate-pulse-soft absolute -top-32 left-1/2 h-[420px] w-[420px] -translate-x-1/2 rounded-full bg-brand-gold/15 blur-3xl" />
        <div className="animate-pulse-soft absolute -bottom-40 left-1/4 h-[360px] w-[360px] rounded-full bg-secondary blur-3xl" />
        <div
          className="absolute inset-0 opacity-[0.35]"
          style={{
            backgroundImage:
              "radial-gradient(circle at 1px 1px, #dcd4ca 1px, transparent 0)",
            backgroundSize: "28px 28px",
          }}
        />

        {/* Floating CRM / Order / Product Icon Cards */}
        {FLOATING_TILES.map((tile) => {
          const Icon = tile.icon;
          return (
            <div
              key={tile.label}
              style={{ animationDelay: tile.delay }}
              className={`absolute flex items-center gap-2 rounded-2xl border border-border/70 bg-card/75 px-3 py-2 shadow-sm backdrop-blur-sm ${tile.reverse ? "animate-float-reverse" : "animate-float-slow"
                } ${tile.position}`}
            >
              <span className="flex size-7 items-center justify-center rounded-lg bg-accent text-brand-gold-deep">
                <Icon className="size-3.5" />
              </span>
              <span className="hidden sm:inline text-xs font-medium text-muted-foreground">
                {tile.label}
              </span>
            </div>
          );
        })}
      </div>

      {/* Foreground Sign-In Card */}
      <div className="relative z-10 w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center space-y-2.5">
          <BrandLogo
            size="lg"
            showSubtitle={false}
            className="flex-col gap-2.5"
          />
          <p className="text-[11px] font-medium uppercase tracking-[0.26em] text-muted-foreground">
            CRM &amp; Order Management · UAE
          </p>
        </div>

        <Card className="overflow-hidden border-border/80 bg-card/90 shadow-[0_20px_50px_-15px_rgba(28,25,23,0.14)] backdrop-blur-md">
          <div className="h-1 w-full bg-gradient-to-r from-brand-gold/40 via-brand-gold to-brand-gold/40" />
          <CardContent className="p-6 sm:p-7">
            <div className="mb-5 flex items-center gap-3">
              <span className="flex size-9 items-center justify-center rounded-xl bg-accent text-brand-gold-deep border border-brand-gold/25">
                <Lock className="size-4" />
              </span>
              <div>
                <h2 className="text-base font-semibold text-foreground">
                  Administrator Sign In
                </h2>
                <p className="text-xs text-muted-foreground">
                  Single-administrator access only
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800">
                  {error}
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="email">Administrator Email</Label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>

              <div className="space-y-2 rounded-xl border border-border bg-secondary/40 p-3">
                <div className="flex items-center justify-between gap-2">
                  <Label
                    htmlFor="security-answer"
                    className="text-xs font-semibold text-foreground"
                  >
                    {challengeLoading
                      ? "Loading security check..."
                      : challengeError
                        ? "Unable to load security check."
                        : challengeQuestion}
                  </Label>
                  <button
                    type="button"
                    onClick={loadChallenge}
                    disabled={challengeLoading}
                    title="New security question"
                    className="inline-flex size-7 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-card hover:text-foreground transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`size-3.5 ${challengeLoading ? "animate-spin" : ""}`}
                    />
                  </button>
                </div>
                {challengeError && !challengeLoading ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={loadChallenge}
                    className="w-full"
                  >
                    Retry Security Check
                  </Button>
                ) : (
                  <Input
                    id="security-answer"
                    type="text"
                    autoComplete="off"
                    required
                    disabled={challengeLoading || !challengeToken}
                    value={challengeAnswer}
                    onChange={(e) => setChallengeAnswer(e.target.value)}
                  />
                )}
              </div>

              <Button
                type="submit"
                className="w-full"
                size="lg"
                disabled={loading || challengeLoading || !challengeToken}
              >
                {loading ? "Signing in..." : "Sign In to CRM"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <div className="space-y-1.5 text-center">
          <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
            <ShieldCheck className="size-4 text-brand-gold-deep" />
            <span>Protected by HTTP-only signed session</span>
          </div>
          <p className="text-[11px] text-muted-foreground/80">
            Developed by{" "}
            <span className="font-semibold text-foreground">Faizan Afzal</span>
          </p>
        </div>
      </div>
    </div>
  );
}
