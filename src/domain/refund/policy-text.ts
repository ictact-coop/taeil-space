import { latestBookableDate } from "@/domain/booking/rules";

/**
 * 취소·환불 정책 문구(2026-12 기념관 요청 문서). 첫 페이지·신청서 동의·취소·환불 정책 화면이 같은 문장을 쓴다.
 * 실제 환불 계산은 정책 설정(승인 전 철회 환불률, 확정 후 취소 시점별 환불률)으로 하므로 두 쪽을 함께 맞춘다.
 */
export const refundBasics = [
  "이용예정일 전날까지 취소 처리가 완료되면 결제 금액 전액(100%)을 환불합니다.",
  "취소 시점에 따른 위약금은 없습니다.",
  "이용 당일 취소는 환불되지 않습니다.",
] as const;

export const refundIntro = "다음의 경우에는 취소 시점과 관계없이 전액 환불합니다.";

export const refundFullCases = [
  "천재지변 등 불가항력적인 사유로 시설 이용이 불가능한 경우",
  "서울시의 행사 또는 전태일기념관 시설 사정으로 이용이 어렵게 된 경우",
  "담당자 심사에서 대관 신청이 반려된 경우",
  "그 밖에 환불 요구가 정당하다고 인정되는 경우 (사유와 증빙을 바탕으로 전태일기념관이 검토하여 결정합니다.)",
] as const;

export const sameDayNote = "※ 이용일 전일까지 취소시 100% 환불되며 이용 당일 및 이 후 취소는 환불되지 않습니다.";

export const changeRules = [
  "신청한 날짜·공간·시간의 변경이나 일부 취소는 할 수 없습니다.",
  "변경이 필요하면 기존 신청을 취소한 뒤 다시 신청해 주세요. 이때 환불은 위 환불 기준을 따릅니다.",
] as const;

export const cancelMethodRules = [
  "'나의 대관'에서 직접 취소하거나 대관 문의 전화로 요청할 수 있습니다.",
  "환불 여부는 취소를 요청한 시각과 관계없이, 취소 처리가 완료된 시각을 기준으로 판단합니다. ('나의 대관'에서 직접 취소한 경우와 담당자가 대신 처리한 경우 모두 같습니다.)",
  "'나의 대관'에서 직접 취소하면 바로 처리됩니다. 전화 요청은 평일 09:30~18:30에만 처리하며, 그 외 시간에 요청한 건은 다음 근무일에 처리됩니다.",
] as const;

export const refundMethodRules = [
  "카드 결제는 결제를 취소하고, 계좌이체는 신청자가 알려 준 계좌로 환불됩니다.",
  "환불이 결정된 날부터 3영업일(주말·공휴일·휴관일 제외) 안에 처리합니다. 카드 취소는 카드사 사정에 따라 며칠 더 걸릴 수 있습니다.",
] as const;

export const serviceLine = "결제 후 담당자가 승인하면 예약이 확정되며, 서비스는 신청한 이용 일시에 제공됩니다.";

const md = (date: string) => {
  const [, m, d] = date.split("-").map(Number);
  return `${m}월 ${d}일`;
};

/** "대관은 조회일 기준 6개월 이내의 날짜만 예약할 수 있습니다. (예: 12월 12일에 조회하면 이듬해 6월 12일까지 예약 가능)" — 제한이 없으면 null */
export function bookingWindowLine(today: string, months: number | undefined): string | null {
  const latest = latestBookableDate(today, months);
  if (!latest) return null;
  const yearDiff = Number(latest.slice(0, 4)) - Number(today.slice(0, 4));
  const yearWord = yearDiff === 0 ? "" : yearDiff === 1 ? "이듬해 " : `${latest.slice(0, 4)}년 `;
  return `대관은 조회일 기준 ${months}개월 이내의 날짜만 예약할 수 있습니다. (예: ${md(today)}에 조회하면 ${yearWord}${md(latest)}까지 예약 가능)`;
}

/** 신청서 동의 항목에 펼쳐 보이는 환불 규정 전문 */
export function refundRulesText(): string {
  return [
    ...refundBasics.map((c) => `- ${c}`),
    "",
    refundIntro,
    ...refundFullCases.map((c) => `- ${c}`),
    "",
    sameDayNote,
    "",
    "변경 및 일부 취소",
    ...changeRules.map((c) => `- ${c}`),
    "",
    "취소 방법과 기준",
    ...cancelMethodRules.map((c) => `- ${c}`),
    "",
    "환불 방법과 시기",
    ...refundMethodRules.map((c) => `- ${c}`),
  ].join("\n");
}
