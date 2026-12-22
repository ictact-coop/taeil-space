import { and, asc, eq, gte, isNull, lte, or } from "drizzle-orm";
import { DEFAULT_POPUP_TITLE, popupInputSchema, type PopupPlacement } from "@/domain/popups/popup";
import { kstDateOf } from "@/lib/time";
import { writeAudit } from "@/server/audit/log";
import { type Actor, fieldErrorsFrom, type MutationResult } from "@/server/actor";
import { assertPermission } from "@/server/auth/permissions";
import { popups } from "@/server/db/schema";
import type { Db, DbOrTx } from "@/server/db/types";

export type Popup = typeof popups.$inferSelect;

/** 이용자 화면에 띄울 팝업(사용 중이고 오늘이 게시 기간 안인 것, 순서대로) */
export async function activePopups(db: DbOrTx, placement: PopupPlacement, now: Date = new Date()): Promise<{ title: string; body: string }[]> {
  const today = kstDateOf(now);
  const rows = await db
    .select({ title: popups.title, body: popups.body })
    .from(popups)
    .where(
      and(
        eq(popups.placement, placement),
        eq(popups.isActive, true),
        or(isNull(popups.startsOn), lte(popups.startsOn, today)),
        or(isNull(popups.endsOn), gte(popups.endsOn, today)),
      ),
    )
    .orderBy(asc(popups.sortOrder), asc(popups.createdAt));
  return rows.map((r) => ({ title: r.title.trim() || DEFAULT_POPUP_TITLE, body: r.body }));
}

export function listPopups(db: DbOrTx): Promise<Popup[]> {
  return db.select().from(popups).orderBy(asc(popups.placement), asc(popups.sortOrder), asc(popups.createdAt));
}

export async function getPopup(db: DbOrTx, id: string): Promise<Popup | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [row] = await db.select().from(popups).where(eq(popups.id, id));
  return row ?? null;
}

const auditView = (p: Popup) => ({ placement: p.placement, title: p.title, body: p.body, isActive: p.isActive, startsOn: p.startsOn, endsOn: p.endsOn, sortOrder: p.sortOrder });

export async function savePopup(db: Db, params: { actor: Actor; id: string | null; raw: Record<string, unknown> }): Promise<MutationResult<Popup>> {
  assertPermission(params.actor, "settings.manage");
  const parsed = popupInputSchema.safeParse(params.raw);
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrorsFrom(parsed.error.issues) };
  return db.transaction(async (tx) => {
    if (params.id === null) {
      const [created] = await tx.insert(popups).values({ ...parsed.data, createdBy: params.actor.id }).returning();
      await writeAudit(tx, { actorType: "admin", actorId: params.actor.id, action: "popup.create", targetType: "popup", targetId: created!.id, after: auditView(created!), ip: params.actor.ip });
      return { ok: true, value: created! } as const;
    }
    const [before] = await tx.select().from(popups).where(eq(popups.id, params.id)).for("update");
    if (!before) return { ok: false, formError: "팝업을 찾을 수 없습니다." } as const;
    const [after] = await tx.update(popups).set(parsed.data).where(eq(popups.id, params.id)).returning();
    await writeAudit(tx, { actorType: "admin", actorId: params.actor.id, action: "popup.update", targetType: "popup", targetId: params.id, before: auditView(before), after: auditView(after!), ip: params.actor.ip });
    return { ok: true, value: after! } as const;
  });
}

export async function deletePopup(db: Db, params: { actor: Actor; id: string }): Promise<MutationResult> {
  assertPermission(params.actor, "settings.manage");
  return db.transaction(async (tx) => {
    const [before] = await tx.delete(popups).where(eq(popups.id, params.id)).returning();
    if (!before) return { ok: false, formError: "팝업을 찾을 수 없습니다." } as const;
    await writeAudit(tx, { actorType: "admin", actorId: params.actor.id, action: "popup.delete", targetType: "popup", targetId: params.id, before: auditView(before), ip: params.actor.ip });
    return { ok: true } as const;
  });
}

/** 목록에서 켜기·끄기 */
export async function setPopupActive(db: Db, params: { actor: Actor; id: string; isActive: boolean }): Promise<MutationResult> {
  assertPermission(params.actor, "settings.manage");
  return db.transaction(async (tx) => {
    const [after] = await tx.update(popups).set({ isActive: params.isActive }).where(eq(popups.id, params.id)).returning();
    if (!after) return { ok: false, formError: "팝업을 찾을 수 없습니다." } as const;
    await writeAudit(tx, { actorType: "admin", actorId: params.actor.id, action: params.isActive ? "popup.enable" : "popup.disable", targetType: "popup", targetId: params.id, after: auditView(after), ip: params.actor.ip });
    return { ok: true } as const;
  });
}
