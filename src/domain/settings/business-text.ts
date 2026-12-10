/** 개인정보처리방침 문구의 {자리표시}를 설정값으로 바꾼다. 모르는 자리표시는 그대로 둔다. */
export function fillPlaceholders(text: string, values: Record<string, string>): string {
  return text.replace(/\{([^{}\s]+)\}/g, (whole, name: string) => (Object.hasOwn(values, name) ? values[name]! : whole));
}

export interface BusinessInfo {
  name: string;
  representative: string;
  regNo: string;
  mailOrderNo: string;
  address: string;
  phone: string;
  email: string;
}

/** 사이트 아래쪽에 표시할 사업자 정보 항목(빈 값은 뺀다) */
export function businessInfoItems(b: BusinessInfo): { label: string; value: string }[] {
  return [
    { label: "상호", value: b.name },
    { label: "대표자", value: b.representative },
    { label: "사업자등록번호", value: b.regNo },
    { label: "통신판매업 신고번호", value: b.mailOrderNo },
    { label: "주소", value: b.address },
    { label: "전화", value: b.phone },
    { label: "이메일", value: b.email },
  ].filter((i) => i.value.trim() !== "");
}
