"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { fakePayAction, startCheckoutAction } from "./actions";

export function PayButton({ applicationNo, mode }: { applicationNo: string; mode: "toss" | "fake" | "none" }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function pay() {
    setBusy(true);
    setError(null);
    try {
      const start = await startCheckoutAction(applicationNo);
      if (!start.ok) return setError(start.error);
      const { checkout, config } = start;
      if (config.mode === "fake") {
        const result = await fakePayAction(applicationNo, checkout.paymentId, checkout.amount);
        if (!result.ok) return setError(result.error);
        router.push(`/my/${applicationNo}?paid=${result.outcome}`);
        return;
      }
      if (!config.clientKey) return setError("결제 설정(클라이언트 키)이 없습니다. 기념관에 문의해 주세요.");
      const { loadTossPayments, ANONYMOUS } = await import("@tosspayments/tosspayments-sdk");
      const toss = await loadTossPayments(config.clientKey);
      const back = `${window.location.origin}/apply/pay/${applicationNo}/complete`;
      // 결제창에서 인증이 끝나면 successUrl로, 실패·취소하면 failUrl로 이동한다(PC·모바일 모두).
      // 결제 승인은 돌아온 화면에서 서버가 금액을 확인한 뒤 한다.
      await toss.payment({ customerKey: ANONYMOUS }).requestPayment({
        method: "CARD",
        amount: { currency: "KRW", value: checkout.amount },
        orderId: checkout.paymentId,
        orderName: checkout.orderName,
        customerName: checkout.customer.fullName,
        customerEmail: checkout.customer.email || undefined,
        customerMobilePhone: checkout.customer.phoneNumber.replace(/\D/g, "") || undefined,
        successUrl: back,
        failUrl: `${back}?fail=1`,
        card: { useEscrow: false, flowMode: "DEFAULT", useCardPoint: false, useAppCardOnly: false },
      });
    } catch (e) {
      // 결제창을 닫으면 USER_CANCEL 오류가 온다
      const code = (e as { code?: string }).code;
      setError(code === "USER_CANCEL" ? "결제를 취소했습니다." : e instanceof Error ? e.message : "결제 중 오류가 발생했습니다.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-3">
      <button type="button" onClick={pay} disabled={busy || mode === "none"} className="btn-primary px-6 py-3">
        {busy ? "결제 진행 중…" : mode === "fake" ? "테스트 결제하기(개발용)" : "카드로 결제하기"}
      </button>
      {mode === "fake" && <p className="mt-2 text-xs text-muted">토스페이먼츠 키가 설정되지 않은 개발 환경입니다. 실제 결제 없이 결제 완료를 흉내 냅니다.</p>}
      {error && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
