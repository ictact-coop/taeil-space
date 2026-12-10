import { PolicyPage, PolicyText } from "@/components/public/policy-page";
import { fillPlaceholders } from "@/domain/settings/business-text";
import { db } from "@/server/db/client";
import { getSettings } from "@/server/settings/service";

export const dynamic = "force-dynamic";
export const metadata = { title: "개인정보처리방침" };

export default async function PrivacyPage() {
  const s = await getSettings(db);
  const text = fillPlaceholders(s["business.privacyPolicy"], {
    상호: s["business.name"],
    보호책임자: s["business.privacyOfficer"],
    신청보존기간: `${s["privacy.applicationRetentionYears"]}년`,
    첨부보존기간: `${s["privacy.attachmentRetentionYears"]}년`,
    결제보존기간: `${s["privacy.paymentRetentionYears"]}년`,
  });
  return (
    <PolicyPage title="개인정보처리방침">
      <PolicyText text={text} />
    </PolicyPage>
  );
}
