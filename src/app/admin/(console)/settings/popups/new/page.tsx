import type { Metadata } from "next";
import { PageHeader } from "@/components/admin/ui";
import { requireAdmin } from "@/server/auth/current";
import { savePopupAction } from "../actions";
import { PopupForm } from "../popup-form";

export const metadata: Metadata = { title: "팝업 추가" };

export default async function NewPopupPage({ searchParams }: { searchParams: Promise<{ placement?: string }> }) {
  await requireAdmin("settings.manage");
  const { placement } = await searchParams;
  return (
    <div>
      <PageHeader title="팝업 추가" crumbs={[{ href: "/admin/settings", label: "정책 설정" }, { href: "/admin/settings/popups", label: "팝업" }]} />
      <PopupForm
        action={savePopupAction.bind(null, null)}
        editable
        initial={{ placement: placement ?? "home", title: "", body: "", isActive: "true", startsOn: "", endsOn: "", sortOrder: "0" }}
      />
    </div>
  );
}
