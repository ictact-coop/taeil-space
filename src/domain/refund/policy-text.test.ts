import { describe, expect, it } from "vitest";
import { bookingWindowLine, refundRulesText } from "./policy-text";

describe("취소·환불 정책 문구", () => {
  it("예약 가능 기간 예시를 조회일로 만든다", () => {
    expect(bookingWindowLine("2026-12-12", 6)).toBe("대관은 조회일 기준 6개월 이내의 날짜만 예약할 수 있습니다. (예: 12월 12일에 조회하면 이듬해 6월 12일까지 예약 가능)");
    expect(bookingWindowLine("2026-03-31", 2)).toContain("3월 31일에 조회하면 5월 31일까지");
    expect(bookingWindowLine("2026-12-12", 0)).toBeNull();
  });
  it("신청서 동의 전문에 환불 기준과 당일 취소 불가가 들어간다", () => {
    const t = refundRulesText();
    expect(t).toContain("이용예정일 전날까지 취소 처리가 완료되면 결제 금액 전액(100%)을 환불합니다.");
    expect(t).toContain("다음의 경우에는 취소 시점과 관계없이 전액 환불합니다.");
    expect(t).toContain("※ 이용일 전일까지 취소시 100% 환불되며 이용 당일 및 이 후 취소는 환불되지 않습니다.");
    expect(t).toContain("취소 처리가 완료된 시각을 기준으로 판단합니다");
    expect(t).toContain("3영업일(주말·공휴일·휴관일 제외)");
  });
});
