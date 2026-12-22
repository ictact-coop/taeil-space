"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Paragraphs } from "./paragraphs";

export interface PopupItem {
  title: string;
  body: string;
}

/** 알림 팝업. 화면을 열 때마다 띄우고, 여러 개면 닫을 때마다 다음 것을 보여 준다. */
export function NoticePopup({ items }: { items: PopupItem[] }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (items.length > 0 && !ref.current?.open) ref.current?.showModal();
  }, [items.length]);

  if (items.length === 0) return null;
  const item = items[Math.min(index, items.length - 1)]!;
  const last = index >= items.length - 1;
  const next = () => {
    if (last) ref.current?.close();
    else setIndex(index + 1);
  };

  return (
    <dialog ref={ref} aria-labelledby={titleId} className="m-auto w-[min(92vw,28rem)] rounded-lg border border-line bg-white p-0 text-ink shadow-xl backdrop:bg-black/50">
      <div className="p-6">
        <h2 id={titleId} className="font-serif text-xl text-navy">
          {item.title}
        </h2>
        <Paragraphs text={item.body} className="mt-4 text-sm leading-relaxed font-medium text-brick-dark" />
        <div className="mt-6 flex items-center justify-between gap-2">
          <span className="text-xs text-muted">{items.length > 1 ? `${index + 1} / ${items.length}` : ""}</span>
          <button type="button" className="btn-primary" onClick={next} autoFocus>
            {last ? "닫기" : "다음"}
          </button>
        </div>
      </div>
    </dialog>
  );
}
