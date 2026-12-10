import Link from "next/link";
import { SiteHeader } from "@/components/public/site-header";
import { businessInfoItems } from "@/domain/settings/business-text";
import { db } from "@/server/db/client";
import { getSettings } from "@/server/settings/service";

const policyLinks = [
  { href: "/terms", label: "이용약관" },
  { href: "/privacy", label: "개인정보처리방침", strong: true },
  { href: "/refund-policy", label: "취소·환불 정책" },
];

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const s = await getSettings(db);
  const info = businessInfoItems({
    name: s["business.name"],
    representative: s["business.representative"],
    regNo: s["business.regNo"],
    mailOrderNo: s["business.mailOrderNo"],
    address: s["business.address"],
    phone: s["business.phone"],
    email: s["business.email"],
  });
  return (
    <div className="flex min-h-dvh flex-col bg-[#fbf9f4]">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2">
        본문으로 건너뛰기
      </a>
      <SiteHeader />
      <main id="main" className="flex-1">
        {children}
      </main>
      <footer className="border-t border-line bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-6 text-xs text-muted sm:px-6">
          <nav aria-label="약관과 정책">
            <ul className="flex flex-wrap gap-x-4 gap-y-1">
              {policyLinks.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className={`hover:underline ${l.strong ? "font-semibold text-navy" : "text-ink"}`}>
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <dl className="flex flex-wrap gap-x-3 gap-y-1">
            {info.map((i) => (
              <div key={i.label} className="flex gap-1">
                <dt>{i.label}</dt>
                <dd className="text-ink">{i.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </footer>
    </div>
  );
}
