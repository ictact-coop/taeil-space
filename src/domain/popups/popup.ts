import { z } from "zod";

/** 팝업을 띄우는 자리 */
export const popupPlacements = [
  { key: "home", label: "첫 페이지(대관 안내)", description: "대관 안내 화면을 열 때마다 뜹니다." },
  { key: "apply", label: "신청 제출 직전", description: "신청서의 '신청 전 확인' 팝업 다음에 뜨고, 확인해야 신청됩니다." },
  { key: "pay", label: "결제·입금 화면", description: "신청 직후 결제·입금 안내 화면을 열 때 뜹니다." },
  { key: "card_paid", label: "카드 결제 완료 화면", description: "카드로 결제하고 '결제가 완료되어 신청이 접수되었습니다' 화면으로 돌아왔을 때 뜹니다." },
] as const;
export type PopupPlacement = (typeof popupPlacements)[number]["key"];
export const placementKeys = popupPlacements.map((p) => p.key) as [PopupPlacement, ...PopupPlacement[]];
export const placementLabel = (key: string) => popupPlacements.find((p) => p.key === key)?.label ?? key;

export const DEFAULT_POPUP_TITLE = "알려 드립니다";

const dateStr = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : v))
  .refine((v) => v === null || (/^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v))), "날짜 형식이 아닙니다.");

export const popupInputSchema = z
  .object({
    placement: z.enum(placementKeys, { message: "띄울 위치를 고르세요." }),
    title: z.string().trim().max(100, "제목은 100자 이하로 입력하세요."),
    body: z.string().trim().min(1, "내용을 입력하세요.").max(2000, "내용은 2000자 이하로 입력하세요."),
    isActive: z.enum(["true", "false"]).transform((v) => v === "true"),
    startsOn: dateStr,
    endsOn: dateStr,
    sortOrder: z.coerce.number().int("순서는 정수로 입력하세요.").min(0).max(999),
  })
  .refine((v) => !v.startsOn || !v.endsOn || v.startsOn <= v.endsOn, { path: ["endsOn"], message: "끝나는 날이 시작하는 날보다 빠릅니다." });
export type PopupInput = z.output<typeof popupInputSchema>;

export function popupInputFromForm(form: FormData): Record<string, unknown> {
  const s = (k: string) => String(form.get(k) ?? "");
  return { placement: s("placement"), title: s("title"), body: s("body"), isActive: s("isActive") || "true", startsOn: s("startsOn"), endsOn: s("endsOn"), sortOrder: s("sortOrder") || "0" };
}

export type PopupState = "showing" | "scheduled" | "ended" | "off";

/** 오늘(KST 날짜) 기준 게시 상태. 기간은 시작일·끝나는 날을 포함한다. */
export function popupState(p: { isActive: boolean; startsOn: string | null; endsOn: string | null }, today: string): PopupState {
  if (!p.isActive) return "off";
  if (p.startsOn && today < p.startsOn) return "scheduled";
  if (p.endsOn && today > p.endsOn) return "ended";
  return "showing";
}

export const popupStateLabels: Record<PopupState, string> = { showing: "게시 중", scheduled: "게시 예정", ended: "기간 끝남", off: "사용 안 함" };
