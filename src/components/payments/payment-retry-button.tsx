"use client";

import * as React from "react";
import { Loader2, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

export function PaymentRetryButton({
  orderId,
  amountCents,
}: {
  orderId: string;
  amountCents?: number;
}) {
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function handleRetry() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/payments/retry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId, amountCents }),
      });
      const data = (await res.json()) as {
        checkoutUrl?: string;
        error?: string;
      };
      if (!res.ok || !data.checkoutUrl) {
        setError(data.error ?? "Unable to generate a new payment link.");
        return;
      }
      window.location.href = data.checkoutUrl;
    } catch {
      setError("Network error while retrying payment.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-2">
      <Button
        type="button"
        variant="default"
        className="w-full"
        disabled={loading}
        onClick={handleRetry}
      >
        {loading ? (
          <Loader2 className="size-4 animate-spin" />
        ) : (
          <RotateCcw className="size-4" />
        )}
        <span>{loading ? "Preparing Checkout..." : "Retry Payment"}</span>
      </Button>
      {error && <p className="text-xs text-rose-700 text-center">{error}</p>}
    </div>
  );
}
