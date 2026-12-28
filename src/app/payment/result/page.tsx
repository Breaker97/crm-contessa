import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { CheckCircle2, Clock, ExternalLink, XCircle } from "lucide-react";
import { formatAED } from "@/lib/utils";
import { PaymentRetryButton } from "@/components/payments/payment-retry-button";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = {
  title: "Payment Status · Contessa Collection",
};

async function PaymentResultContent({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await connection();
  const params = await searchParams;

  const getStr = (key: string) => {
    const val = params[key];
    return Array.isArray(val) ? val[0] : val;
  };

  const success = getStr("success") === "true";
  const pending = getStr("pending") === "true";
  const errorOccured = getStr("error_occured") === "true";
  const orderId = getStr("orderId") ?? "";
  const txId = getStr("id") ?? "";
  const rawOrderRef = getStr("merchant_order_id") ?? "";
  const orderNumber = rawOrderRef.replace(/-\d{10,}$/, "");
  const amountCents = Number(getStr("amount_cents") ?? 0);
  const amountAed = Number.isFinite(amountCents) ? amountCents / 100 : 0;
  const gatewayMessage = getStr("data.message") ?? "";

  const isSuccess = success && !pending && !errorOccured;
  const isPending = pending && !errorOccured;

  return (
    <div className="min-h-dvh bg-[#faf8f5] flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border border-[#ece7df] bg-white p-6 sm:p-8 shadow-sm space-y-6 text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/logo/logo.png"
          alt="Contessa Collection"
          className="mx-auto h-11 w-auto"
        />

        {isSuccess ? (
          <div className="space-y-3">
            <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 border border-emerald-200">
              <CheckCircle2 className="size-7" />
            </div>
            <h1 className="text-xl font-semibold text-stone-900">
              Thank You for Your Payment!
            </h1>
            <p className="text-sm text-stone-600">
              Your payment has been confirmed. Our Dubai atelier is preparing
              your order and you will receive an update shortly.
            </p>
          </div>
        ) : isPending ? (
          <div className="space-y-3">
            <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-amber-50 text-amber-600 border border-amber-200">
              <Clock className="size-7" />
            </div>
            <h1 className="text-xl font-semibold text-stone-900">
              Payment Processing
            </h1>
            <p className="text-sm text-stone-600">
              Your payment is currently being verified by your bank. You will
              receive a confirmation message once settled.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-rose-50 text-rose-600 border border-rose-200">
              <XCircle className="size-7" />
            </div>
            <h1 className="text-xl font-semibold text-stone-900">
              Payment Not Completed
            </h1>
            <p className="text-sm text-stone-600">
              {gatewayMessage ||
                "Your payment was declined or cancelled. No charge was completed."}
            </p>
          </div>
        )}

        {(orderNumber || amountAed > 0 || txId) && (
          <div className="rounded-xl border border-stone-200 bg-[#faf8f5] p-4 text-xs space-y-2 text-left">
            {orderNumber && (
              <div className="flex justify-between">
                <span className="text-stone-500">Order Reference</span>
                <span className="font-mono font-semibold text-stone-900">
                  {orderNumber}
                </span>
              </div>
            )}
            {amountAed > 0 && (
              <div className="flex justify-between">
                <span className="text-stone-500">Amount</span>
                <span className="font-mono font-semibold text-stone-900">
                  {formatAED(amountAed)}
                </span>
              </div>
            )}
            {txId && (
              <div className="flex justify-between">
                <span className="text-stone-500">Transaction ID</span>
                <span className="font-mono text-stone-700">{txId}</span>
              </div>
            )}
          </div>
        )}

        <div className="space-y-2.5 pt-1">
          {!isSuccess && !isPending && orderId && (
            <PaymentRetryButton
              orderId={orderId}
              amountCents={amountCents > 0 ? amountCents : undefined}
            />
          )}
          <Button asChild variant={isSuccess ? "gold" : "outline"} className="w-full">
            <a
              href="https://contessacollection.com"
              target="_blank"
              rel="noreferrer"
            >
              <span>Visit Contessa Collection</span>
              <ExternalLink className="size-3.5" />
            </a>
          </Button>
        </div>

        <p className="text-[11px] text-stone-500">
          Need assistance? Contact{" "}
          <a
            href="mailto:help@contessacollection.com"
            className="font-medium text-[#b58924] hover:underline"
          >
            help@contessacollection.com
          </a>
        </p>
      </div>
    </div>
  );
}

export default function PaymentResultPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh bg-[#faf8f5] flex items-center justify-center p-4">
          <Skeleton className="h-96 w-full max-w-md rounded-2xl" />
        </div>
      }
    >
      <PaymentResultContent searchParams={searchParams} />
    </Suspense>
  );
}
