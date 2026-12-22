"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { formValues, type FormState } from "@/components/admin/form-state";
import { popupInputFromForm } from "@/domain/popups/popup";
import { withNotice } from "@/lib/url";
import { guard } from "@/server/admin-action";
import { requireAdmin } from "@/server/auth/current";
import { db } from "@/server/db/client";
import { deletePopup, savePopup, setPopupActive } from "@/server/popups/popup-service";

const LIST = "/admin/settings/popups";

export async function savePopupAction(id: string | null, prev: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin("settings.manage");
  const result = await guard(prev, async () => {
    const r = await savePopup(db, { actor: admin, id, raw: popupInputFromForm(form) });
    if (!r.ok) return { version: prev.version + 1, formError: r.formError ?? "입력값을 확인하세요.", fieldErrors: r.fieldErrors, values: formValues(form) };
    revalidatePath("/", "layout");
    return { version: prev.version + 1, ok: true, message: id ? "팝업을 수정했습니다." : "팝업을 추가했습니다." };
  });
  if (result.ok) redirect(withNotice(LIST, { done: result.message ?? "저장했습니다." }));
  return result;
}

export async function deletePopupAction(id: string): Promise<void> {
  const admin = await requireAdmin("settings.manage");
  const r = await deletePopup(db, { actor: admin, id });
  revalidatePath("/", "layout");
  redirect(withNotice(LIST, r.ok ? { done: "팝업을 삭제했습니다." } : { error: r.formError ?? "삭제하지 못했습니다." }));
}

export async function togglePopupAction(id: string, isActive: boolean): Promise<void> {
  const admin = await requireAdmin("settings.manage");
  const r = await setPopupActive(db, { actor: admin, id, isActive });
  revalidatePath("/", "layout");
  redirect(withNotice(LIST, r.ok ? { done: isActive ? "팝업을 켰습니다." : "팝업을 껐습니다." } : { error: r.formError ?? "바꾸지 못했습니다." }));
}
