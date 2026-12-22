"use client";

import { useActionState } from "react";
import { initialFormState, str, type FormState } from "@/components/admin/form-state";
import { FieldError, Notice } from "@/components/admin/ui";
import { DEFAULT_POPUP_TITLE, popupPlacements } from "@/domain/popups/popup";

export interface PopupFormInitial {
  placement: string;
  title: string;
  body: string;
  isActive: string;
  startsOn: string;
  endsOn: string;
  sortOrder: string;
}

type Action = (prev: FormState, form: FormData) => Promise<FormState>;

export function PopupForm({ action, initial, editable }: { action: Action; initial: PopupFormInitial; editable: boolean }) {
  const [state, formAction, pending] = useActionState(action, initialFormState);
  const v = state.values;
  const e = state.fieldErrors ?? {};
  return (
    <form key={state.version} action={formAction} className="flex flex-col gap-4 rounded-lg border border-line bg-white p-5" noValidate>
      {state.formError && <Notice kind="error">{state.formError}</Notice>}
      <fieldset className="flex flex-col gap-2 text-sm">
        <legend className="mb-1 font-medium">띄울 위치</legend>
        {popupPlacements.map((p) => (
          <label key={p.key} className="flex items-start gap-2">
            <input type="radio" name="placement" value={p.key} defaultChecked={str(v, "placement", initial.placement) === p.key} disabled={!editable} className="mt-1" />
            <span>
              {p.label}
              <span className="block text-xs text-muted">{p.description}</span>
            </span>
          </label>
        ))}
        <FieldError id="err-placement" message={e.placement} />
      </fieldset>
      <label className="flex flex-col gap-1 text-sm font-medium">
        제목 <span className="text-xs font-normal text-muted">비우면 &lsquo;{DEFAULT_POPUP_TITLE}&rsquo;로 표시합니다.</span>
        <input name="title" defaultValue={str(v, "title", initial.title)} placeholder={DEFAULT_POPUP_TITLE} maxLength={100} disabled={!editable} className="input" aria-invalid={Boolean(e.title) || undefined} />
        <FieldError id="err-title" message={e.title} />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium">
        내용 <span className="text-xs font-normal text-muted">빈 줄로 문단을 나눕니다.</span>
        <textarea name="body" rows={6} defaultValue={str(v, "body", initial.body)} maxLength={2000} disabled={!editable} className="input" aria-invalid={Boolean(e.body) || undefined} />
        <FieldError id="err-body" message={e.body} />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <fieldset className="flex flex-col gap-1 text-sm">
          <legend className="font-medium">게시 기간 <span className="text-xs font-normal text-muted">(비우면 제한 없음, 시작일·끝나는 날 포함)</span></legend>
          <div className="mt-1 flex flex-wrap items-center gap-1">
            <input type="date" name="startsOn" defaultValue={str(v, "startsOn", initial.startsOn)} disabled={!editable} aria-label="시작일" className="input w-auto" />
            <span className="text-muted">~</span>
            <input type="date" name="endsOn" defaultValue={str(v, "endsOn", initial.endsOn)} disabled={!editable} aria-label="끝나는 날" className="input w-auto" aria-invalid={Boolean(e.endsOn) || undefined} />
          </div>
          <FieldError id="err-endsOn" message={e.endsOn} />
        </fieldset>
        <div className="grid grid-cols-2 gap-4">
          <fieldset className="flex flex-col gap-1 text-sm">
            <legend className="font-medium">사용 여부</legend>
            <div className="mt-1 flex gap-4">
              {[
                { value: "true", label: "사용" },
                { value: "false", label: "사용 안 함" },
              ].map((o) => (
                <label key={o.value} className="flex items-center gap-2">
                  <input type="radio" name="isActive" value={o.value} defaultChecked={str(v, "isActive", initial.isActive) === o.value} disabled={!editable} />
                  {o.label}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="flex flex-col gap-1 text-sm font-medium">
            순서 <span className="text-xs font-normal text-muted">같은 위치에서 작은 수부터</span>
            <input name="sortOrder" type="number" min={0} max={999} defaultValue={str(v, "sortOrder", initial.sortOrder)} disabled={!editable} className="input max-w-28" />
          </label>
        </div>
      </div>
      {editable && (
        <div>
          <button type="submit" className="btn-primary" disabled={pending}>
            {pending ? "저장 중…" : "저장"}
          </button>
        </div>
      )}
    </form>
  );
}
