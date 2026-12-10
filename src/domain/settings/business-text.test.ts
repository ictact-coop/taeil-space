import { describe, expect, it } from "vitest";
import { businessInfoItems, fillPlaceholders } from "./business-text";

describe("fillPlaceholders", () => {
  it("아는 자리표시만 바꾼다", () => {
    expect(fillPlaceholders("{상호} 보존 {신청보존기간}, {모름}", { 상호: "전태일기념관", 신청보존기간: "3년" })).toBe("전태일기념관 보존 3년, {모름}");
  });
});

describe("businessInfoItems", () => {
  it("빈 항목은 표시하지 않는다", () => {
    const items = businessInfoItems({ name: "전태일기념관", representative: "대표", regNo: "000-00-00000", mailOrderNo: "", address: "주소", phone: "02-000-0000", email: " " });
    expect(items.map((i) => i.label)).toEqual(["상호", "대표자", "사업자등록번호", "주소", "전화"]);
  });
});
