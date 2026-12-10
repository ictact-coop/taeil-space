import { describeRefundTiers, type RefundTier } from "./tiers";

/**
 * 공개 화면(첫 페이지·신청서·취소·환불 정책)에 같은 환불 기준을 보여 주기 위한 문장 목록.
 * word는 결제 방식에 따라 "입금" 또는 "결제".
 */
export function refundPolicyLines(input: { word: string; withdrawRefundPercent: number; refundTiers: readonly RefundTier[] }): string[] {
  return [
    `심사에서 반려되면 ${input.word} 금액 전액을 환불합니다.`,
    `승인 전에 신청을 철회하면 ${input.withdrawRefundPercent}%를 환불합니다.`,
    `예약 확정 후 환불 요청이 정당하다고 인정되는 경우(당일 취소 불가)${input.refundTiers.length > 0 ? `: ${describeRefundTiers(input.refundTiers)}` : ""}`,
    "기념관 사정으로 취소되면 전액 환불합니다.",
  ];
}
