import { PolicyPage, PolicyText } from "@/components/public/policy-page";
import { db } from "@/server/db/client";
import { getSettings } from "@/server/settings/service";

export const dynamic = "force-dynamic";
export const metadata = { title: "이용약관" };

export default async function TermsPage() {
  const s = await getSettings(db);
  return (
    <PolicyPage title="이용약관">
      <PolicyText text={s["business.terms"]} />
    </PolicyPage>
  );
}
