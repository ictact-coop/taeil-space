import Link from "next/link";
import { PolicyPage, PolicyText } from "@/components/public/policy-page";
import { bookingWindowLine, cancelMethodRules, changeRules, refundBasics, refundFullCases, refundIntro, refundMethodRules, sameDayNote, serviceLine } from "@/domain/refund/policy-text";
import { kstDateOf } from "@/lib/time";
import { db } from "@/server/db/client";
import { getSettings } from "@/server/settings/service";

export const dynamic = "force-dynamic";
export const metadata = { title: "취소·환불 정책" };

function Bullets({ items }: { items: readonly string[] }) {
  return (
    <ul className="mt-2 flex list-disc flex-col gap-2 pl-5">
      {items.map((l) => (
        <li key={l}>{l}</li>
      ))}
    </ul>
  );
}

export default async function RefundPolicyPage() {
  const s = await getSettings(db);
  const windowLine = bookingWindowLine(kstDateOf(new Date()), s["application.maxAdvanceMonths"]);
  return (
    <PolicyPage title="취소·환불 정책">
      <h2 className="font-semibold text-navy">예약 가능 기간</h2>
      <Bullets items={windowLine ? [windowLine, serviceLine] : [serviceLine]} />

      <h2 className="mt-6 font-semibold text-navy">환불 기준</h2>
      <Bullets items={refundBasics} />
      <p className="mt-4">{refundIntro}</p>
      <Bullets items={refundFullCases} />
      <p className="mt-4 font-semibold underline underline-offset-4">{sameDayNote}</p>

      <h2 className="mt-6 font-semibold text-navy">변경 및 일부 취소</h2>
      <Bullets items={changeRules} />

      <h2 className="mt-6 font-semibold text-navy">취소 방법과 기준</h2>
      <Bullets items={cancelMethodRules} />

      <h2 className="mt-6 font-semibold text-navy">환불 방법과 시기</h2>
      <Bullets items={refundMethodRules} />

      {s["business.refundPolicyExtra"].trim() && (
        <>
          <h2 className="mt-6 font-semibold text-navy">추가 안내</h2>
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
