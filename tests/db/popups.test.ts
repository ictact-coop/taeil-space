import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Actor } from "@/server/actor";
import { PermissionError } from "@/server/auth/permissions";
import { auditLogs, popups } from "@/server/db/schema";
import type { Db } from "@/server/db/types";
import { activePopups, deletePopup, listPopups, savePopup, setPopupActive } from "@/server/popups/popup-service";
import { createTestAdmin, hasTestDb, resetTestDb } from "../helpers/db";

const raw = (over: Record<string, string> = {}) => ({ placement: "home", title: "", body: "안내 문구", isActive: "true", startsOn: "", endsOn: "", sortOrder: "0", ...over });

describe.skipIf(!hasTestDb)("팝업 관리", () => {
  let db: Db;
  let close: () => Promise<void>;
  let system: Actor;
  let accounting: Actor;

  beforeAll(async () => {
    ({ db, close } = await resetTestDb());
    system = (await createTestAdmin(db, "system")).actor;
    accounting = (await createTestAdmin(db, "accounting")).actor;
  });
  afterAll(async () => close?.());

  it("마이그레이션이 기존 알림 문구 3개를 팝업으로 옮긴다", async () => {
    const rows = await listPopups(db);
    expect(rows.map((r) => r.placement).sort()).toEqual(["apply", "card_paid", "home"]);
    await db.delete(popups);
  });

  it("위치·기간·사용 여부·순서대로 이용자 화면에 띄운다", async () => {
    const now = new Date("2026-12-23T03:00:00Z"); // KST 12/23
    expect(await savePopup(db, { actor: system, id: null, raw: raw({ body: "둘째", sortOrder: "2" }) })).toMatchObject({ ok: true });
    expect(await savePopup(db, { actor: system, id: null, raw: raw({ body: "첫째", title: "공지", sortOrder: "1", startsOn: "2026-12-23", endsOn: "2026-12-23" }) })).toMatchObject({ ok: true });
    await savePopup(db, { actor: system, id: null, raw: raw({ body: "예정", startsOn: "2026-12-24" }) });
    await savePopup(db, { actor: system, id: null, raw: raw({ body: "끝남", endsOn: "2026-12-22" }) });
    await savePopup(db, { actor: system, id: null, raw: raw({ body: "꺼짐", isActive: "false" }) });
    await savePopup(db, { actor: system, id: null, raw: raw({ body: "결제 화면", placement: "pay" }) });
    expect(await activePopups(db, "home", now)).toEqual([
      { title: "공지", body: "첫째" },
      { title: "알려 드립니다", body: "둘째" },
    ]);
    expect((await activePopups(db, "pay", now)).map((p) => p.body)).toEqual(["결제 화면"]);
    expect(await activePopups(db, "apply", now)).toEqual([]);
  });

  it("수정·끄기·삭제는 감사 로그에 남고, 정책 변경 권한이 있어야 한다", async () => {
    const created = await savePopup(db, { actor: system, id: null, raw: raw({ body: "수정 전", placement: "card_paid" }) });
    if (!created.ok) throw new Error("생성 실패");
    const id = created.value.id;
    expect(await savePopup(db, { actor: system, id, raw: raw({ body: "수정 후", placement: "card_paid" }) })).toMatchObject({ ok: true, value: { body: "수정 후" } });
    expect(await setPopupActive(db, { actor: system, id, isActive: false })).toEqual({ ok: true });
    expect(await activePopups(db, "card_paid")).toEqual([]);
    expect(await deletePopup(db, { actor: system, id })).toEqual({ ok: true });
    expect(await deletePopup(db, { actor: system, id })).toMatchObject({ ok: false });
    const actions = (await db.select({ action: auditLogs.action }).from(auditLogs)).map((a) => a.action);
    expect(actions).toEqual(expect.arrayContaining(["popup.create", "popup.update", "popup.disable", "popup.delete"]));
    await expect(savePopup(db, { actor: accounting, id: null, raw: raw() })).rejects.toBeInstanceOf(PermissionError);
    expect(await savePopup(db, { actor: system, id: null, raw: raw({ body: "", startsOn: "2026-12-31", endsOn: "2026-12-01" }) })).toMatchObject({ ok: false });
  });
});
