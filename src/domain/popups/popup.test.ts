import { describe, expect, it } from "vitest";
import { popupInputSchema, popupState } from "./popup";

describe("팝업", () => {
  it("기간과 사용 여부로 게시 상태를 정한다", () => {
    const base = { isActive: true, startsOn: "2026-12-20", endsOn: "2026-12-31" };
    expect(popupState(base, "2026-12-19")).toBe("scheduled");
    expect(popupState(base, "2026-12-20")).toBe("showing");
    expect(popupState(base, "2026-12-31")).toBe("showing");
    expect(popupState(base, "2027-01-01")).toBe("ended");
    expect(popupState({ ...base, isActive: false }, "2026-12-25")).toBe("off");
    expect(popupState({ isActive: true, startsOn: null, endsOn: null }, "2030-01-01")).toBe("showing");
  });
  it("입력값을 검사한다", () => {
    const ok = popupInputSchema.safeParse({ placement: "home", title: "", body: "안내", isActive: "true", startsOn: "", endsOn: "", sortOrder: "0" });
    expect(ok.success && ok.data).toMatchObject({ startsOn: null, endsOn: null, isActive: true });
    expect(popupInputSchema.safeParse({ placement: "x", title: "", body: "", isActive: "true", startsOn: "", endsOn: "", sortOrder: "0" }).success).toBe(false);
    expect(popupInputSchema.safeParse({ placement: "home", title: "", body: "a", isActive: "true", startsOn: "2026-12-31", endsOn: "2026-12-01", sortOrder: "0" }).success).toBe(false);
  });
});
