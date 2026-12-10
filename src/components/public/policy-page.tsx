import { Paragraphs } from "./paragraphs";

/** 이용약관·개인정보처리방침 같은 긴 문서 화면의 공통 틀 */
export function PolicyPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <h1 className="font-serif text-3xl text-navy">{title}</h1>
      <div className="mt-6 rounded-lg border border-line bg-white p-5 text-sm leading-relaxed sm:p-8">{children}</div>
    </div>
  );
}

export function PolicyText({ text }: { text: string }) {
  return <Paragraphs text={text} className="gap-4" />;
}
