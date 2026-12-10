import Link from "next/link";
import { PolicyPage, PolicyText } from "@/components/public/policy-page";
import { refundPolicyLines } from "@/domain/refund/policy-text";
import { db } from "@/server/db/client";
import { effectivePaymentMethod } from "@/server/payments/gateway";
import { getSettings } from "@/server/settings/service";

export const dynamic = "force-dynamic";
export const metadata = { title: "취소·환불 정책" };

export default async function RefundPolicyPage() {
  const s = await getSettings(db);
  const bank = effectivePaymentMethod(s["payment.method"]) === "bankTransfer";
  const lines = refundPolicyLines({ word: bank ? "입금" : "결제", withdrawRefundPercent: s["payment.withdrawRefundPercent"], refundTiers: s["payment.refundTiers"] });
  return (
    <PolicyPage title="취소·환불 정책">
      <h2 className="font-semibold text-navy">환불 기준</h2>
      <ul className="mt-2 flex list-disc flex-col gap-2 pl-5">
        {lines.map((l) => (
          <li key={l}>{l}</li>
        ))}
      </ul>
      {s["business.refundPolicyExtra"].trim() && (
        <>
          <h2 className="mt-6 font-semibold text-navy">환불 방법과 시기</h2>
          <div className="mt-2">
            <PolicyText text={s["business.refundPolicyExtra"]} />
          </div>
        </>
      )}
      <p className="mt-6 text-muted">
        대관료는 <Link href="/#h-fee" className="text-navy underline">공간과 요금</Link>에서 확인할 수 있습니다. 문의: {s["business.phone"]}
      </p>
    </PolicyPage>
  );
}
