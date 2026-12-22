import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader, ResultNotice } from "@/components/admin/ui";
import { hasPermission } from "@/domain/auth/permissions";
import { DEFAULT_POPUP_TITLE, popupPlacements, popupState, popupStateLabels, type PopupState } from "@/domain/popups/popup";
import { kstDateOf } from "@/lib/time";
import { requireAdmin } from "@/server/auth/current";
import { db } from "@/server/db/client";
import { listPopups } from "@/server/popups/popup-service";
import { togglePopupAction } from "./actions";

export const metadata: Metadata = { title: "팝업" };

const stateClass: Record<PopupState, string> = {
  showing: "bg-status-green/15 text-status-green",
  scheduled: "bg-cream text-ink",
  ended: "bg-cream-dark text-muted",
  off: "bg-cream-dark text-muted",
};

const period = (s: string | null, e: string | null) => (!s && !e ? "기간 제한 없음" : `${s ?? "처음부터"} ~ ${e ?? "계속"}`);

export default async function PopupsPage({ searchParams }: { searchParams: Promise<{ done?: string; error?: string }> }) {
  const admin = await requireAdmin();
  const { done, error } = await searchParams;
  const rows = await listPopups(db);
  const today = kstDateOf(new Date());
  const editable = hasPermission(admin, "settings.manage");
  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="팝업"
        description="이용자 화면에 띄우는 알림 팝업을 관리합니다. 같은 위치에 여러 개가 있으면 순서대로 하나씩 뜹니다."
        crumbs={[{ href: "/admin/settings", label: "정책 설정" }]}
      />
      <ResultNotice done={done} error={error} />
      {popupPlacements.map((place) => {
        const list = rows.filter((r) => r.placement === place.key);
        return (
          <section key={place.key} className="rounded-lg border border-line bg-white">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
              <div>
                <h2 className="font-semibold text-navy">{place.label}</h2>
                <p className="text-xs text-muted">{place.description}</p>
              </div>
              {editable && (
                <Link href={`/admin/settings/popups/new?placement=${place.key}`} className="btn-secondary text-sm">
                  추가
                </Link>
              )}
            </div>
            {list.length === 0 ? (
              <p className="px-4 py-3 text-sm text-muted">팝업이 없습니다.</p>
            ) : (
              <ul className="divide-y divide-line">
                {list.map((p) => {
                  const state = popupState(p, today);
                  return (
                    <li key={p.id} className="flex flex-wrap items-start gap-3 px-4 py-3">
                      <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                          <Link href={`/admin/settings/popups/${p.id}`} className="text-navy underline">
                            {p.title.trim() || DEFAULT_POPUP_TITLE}
                          </Link>
                          <span className={`badge ${stateClass[state]}`}>{popupStateLabels[state]}</span>
                          <span className="text-xs font-normal text-muted">
                            {period(p.startsOn, p.endsOn)} · 순서 {p.sortOrder}
                          </span>
                        </p>
                        <p className="mt-1 line-clamp-2 text-sm whitespace-pre-line text-ink">{p.body}</p>
                      </div>
                      {editable && (
                        <form action={togglePopupAction.bind(null, p.id, !p.isActive)}>
                          <button type="submit" className="btn-ghost text-sm">
                            {p.isActive ? "끄기" : "켜기"}
                          </button>
                        </form>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}
