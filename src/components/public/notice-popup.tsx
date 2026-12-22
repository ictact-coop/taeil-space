"use client";

import { useEffect, useId, useRef } from "react";
import { Paragraphs } from "./paragraphs";

/** 알림 팝업. 화면을 열 때마다 띄운다(첫 페이지, 카드 결제 직후 화면). */
export function NoticePopup({ text }: { text: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);

  return (
    <dialog ref={ref} aria-labelledby={titleId} className="m-auto w-[min(92vw,28rem)] rounded-lg border border-line bg-white p-0 text-ink shadow-xl backdrop:bg-black/50">
      <div className="p-6">
        <h2 id={titleId} className="font-serif text-xl text-navy">
          알려 드립니다
        </h2>
        <Paragraphs text={text} className="mt-4 text-sm leading-relaxed font-medium text-brick-dark" />
        <div className="mt-6 flex justify-end">
          <button type="button" className="btn-primary" onClick={() => ref.current?.close()} autoFocus>
            닫기
          </button>
        </div>
      </div>
    </dialog>
  );
}
