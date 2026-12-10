import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getApplicantView } from "@/server/applicant/current";
import { db } from "@/server/db/client";
import { getGateway } from "@/server/payments/gateway";
import { approveCheckout } from "@/server/payments/service";

export const metadata: Metadata = { title: "결제 확인" };
export const dynamic = "force-dynamic";

/**
 * 토스페이먼츠 결제창에서 돌아오는 화면.
 * - 성공(successUrl): ?paymentKey&orderId&amount → 서버가 주문·금액·기한을 확인하고 결제를 승인한다.
 * - 실패·취소(failUrl): ?fail=1&code&message
 */
export default async function PaymentCompletePage({
  params,
  searchParams,
}: {
  params: Promise<{ no: string }>;
  searchParams: Promise<{ paymentKey?: string; orderId?: string; amount?: string; fail?: string; code?: string; message?: string }>;
}) {
  const { no } = await params;
  const q = await searchParams;
  const view = await getApplicantView(no);
  const gateway = getGateway();
  let error: string;
  if (!view || !gateway) error = "신청 내역을 확인할 수 없습니다. 나의 대관에서 다시 확인해 주세요.";
  else if (q.fail || q.code) error = q.code === "PAY_PROCESS_CANCELED" ? "결제를 취소했습니다." : (q.message ?? "결제가 취소되었거나 실패했습니다.");
  else if (!q.paymentKey || !q.orderId || !q.amount || !q.orderId.startsWith(`${no}-`)) error = "결제 정보가 올바르지 않습니다.";
  else {
    const out = await approveCheckout(db, gateway, { paymentKey: q.paymentKey, orderId: q.orderId, amount: Number(q.amount) });
    if (out.outcome === "paid" || out.outcome === "already" || out.outcome === "late_refunded" || out.outcome === "amount_mismatch") {
      redirect(`/my/${no}?paid=${out.outcome}`);
    }
    error =
      out.outcome === "rejected"
        ? out.reason
        : out.outcome === "not_paid" && out.reason
          ? `결제가 완료되지 않았습니다: ${out.reason}`
          : "결제가 완료되지 않았습니다. 다시 시도해 주세요.";
  }
  return (
    <div className="mx-auto max-w-xl px-4 py-16 text-center">
      <p className="text-lg font-semibold text-navy">결제가 완료되지 않았습니다</p>
      <p className="mt-3 text-sm text-danger">{error}</p>
      <Link href={`/apply/pay/${no}`} className="btn-primary mt-6">
        결제 화면으로
      </Link>
    </div>
  );
}
