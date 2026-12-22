import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader, ReadOnlyNotice } from "@/components/admin/ui";
import { hasPermission } from "@/domain/auth/permissions";
import { placementLabel } from "@/domain/popups/popup";
import { requireAdmin } from "@/server/auth/current";
import { db } from "@/server/db/client";
import { getPopup } from "@/server/popups/popup-service";
import { deletePopupAction, savePopupAction } from "../actions";
import { DeleteButton } from "../delete-button";
import { PopupForm } from "../popup-form";

export const metadata: Metadata = { title: "팝업 수정" };

export default async function EditPopupPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const admin = await requireAdmin();
  const popup = await getPopup(db, id);
  if (!popup) notFound();
  const editable = hasPermission(admin, "settings.manage");
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title={`팝업 · ${placementLabel(popup.placement)}`} crumbs={[{ href: "/admin/settings", label: "정책 설정" }, { href: "/admin/settings/popups", label: "팝업" }]} />
      {!editable && <ReadOnlyNotice />}
      <PopupForm
        action={savePopupAction.bind(null, popup.id)}
        editable={editable}
        initial={{
          placement: popup.placement,
          title: popup.title,
          body: popup.body,
          isActive: String(popup.isActive),
          startsOn: popup.startsOn ?? "",
          endsOn: popup.endsOn ?? "",
          sortOrder: String(popup.sortOrder),
        }}
      />
      {editable && (
        <form action={deletePopupAction.bind(null, popup.id)} className="rounded-lg border border-line bg-white p-5">
          <p className="text-sm font-medium">팝업 삭제</p>
          <p className="mt-1 text-xs text-muted">잠시 내리려면 삭제 대신 &lsquo;사용 안 함&rsquo;으로 저장하세요. 삭제하면 되돌릴 수 없습니다(감사 로그에는 남습니다).</p>
          <DeleteButton />
        </form>
      )}
    </div>
  );
}
