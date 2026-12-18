"use client";

import { useEffect, useId, useRef } from "react";
import { Paragraphs } from "./paragraphs";

/**
 * 첫 페이지 알림 팝업. '오늘 하루 보지 않기'를 누르면 그날(이 브라우저)은 다시 띄우지 않는다.
 * 문구가 바뀌면 다시 뜨도록 문구 내용을 저장 키에 섞는다.
 */
export function NoticePopup({ text }: { text: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const key = `taeil-notice-hide:${hash(text)}`;

  useEffect(() => {
    let hiddenToday = false;
    try {
      hiddenToday = localStorage.getItem(key) === today();
    } catch {
      // 저장소를 쓸 수 없으면 매번 띄운다
    }
    if (!hiddenToday && !ref.current?.open) ref.current?.showModal();
  }, [key]);

  const hideToday = () => {
    try {
      localStorage.setItem(key, today());
    } catch {
      // 무시
    }
    ref.current?.close();
  };

  return (
    <dialog ref={ref} aria-labelledby={titleId} className="m-auto w-[min(92vw,28rem)] rounded-lg border border-line bg-white p-0 text-ink shadow-xl backdrop:bg-black/50">
      <div className="p-6">
        <h2 id={titleId} className="font-serif text-xl text-navy">
          알려 드립니다
        </h2>
        <Paragraphs text={text} className="mt-4 text-sm leading-relaxed font-medium text-brick-dark" />
        <div className="mt-6 flex items-center justify-between gap-2">
          <button type="button" className="text-sm text-muted underline" onClick={hideToday}>
            오늘 하루 보지 않기
          </button>
          <button type="button" className="btn-primary" onClick={() => ref.current?.close()} autoFocus>
            닫기
          </button>
        </div>
      </div>
    </dialog>
  );
}

function today(): string {
  return new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" });
}

function hash(s: string): string {
  let h = 0;
  for (let i = 0; i < s.length; i += 1) h = (h * 31 + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}
