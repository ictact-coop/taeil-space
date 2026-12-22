CREATE TABLE "popups" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"placement" text NOT NULL,
	"title" text DEFAULT '' NOT NULL,
	"body" text NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"starts_on" date,
	"ends_on" date,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "popups_placement_check" CHECK ("popups"."placement" in ('home', 'apply', 'pay', 'card_paid'))
);
--> statement-breakpoint
ALTER TABLE "popups" ADD CONSTRAINT "popups_created_by_admin_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."admin_users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "popups_placement_idx" ON "popups" USING btree ("placement","sort_order");--> statement-breakpoint
-- 정책 설정(안내·규정 문구)에 있던 알림 팝업 3개를 팝업 관리로 옮긴다(지금 적용 중인 값, 없으면 기본 문구. 비어 있으면 옮기지 않음)
INSERT INTO "popups" ("placement", "title", "body") SELECT 'home', '알려 드립니다', v FROM (SELECT COALESCE((SELECT "value" #>> '{}' FROM "policy_values" WHERE "key" = 'content.homePopup' AND "effective_from" <= now() ORDER BY "effective_from" DESC, "id" DESC LIMIT 1), '※ 계좌이체 외 결제방식(카드 등)은 테스트 중으로 이용할 수 없습니다. 계좌이체를 선택해 주세요.') AS v) s WHERE btrim(v) <> '';--> statement-breakpoint
INSERT INTO "popups" ("placement", "title", "body") SELECT 'apply', '알려 드립니다', v FROM (SELECT COALESCE((SELECT "value" #>> '{}' FROM "policy_values" WHERE "key" = 'content.submitExtraPopup' AND "effective_from" <= now() ORDER BY "effective_from" DESC, "id" DESC LIMIT 1), '※ 계좌이체 외 결제방식(카드 등)은 테스트 중으로 이용할 수 없습니다. 계좌이체를 선택해 주세요.') AS v) s WHERE btrim(v) <> '';--> statement-breakpoint
INSERT INTO "popups" ("placement", "title", "body") SELECT 'card_paid', '알려 드립니다', v FROM (SELECT COALESCE((SELECT "value" #>> '{}' FROM "policy_values" WHERE "key" = 'content.cardPaidPopup' AND "effective_from" <= now() ORDER BY "effective_from" DESC, "id" DESC LIMIT 1), '※ 계좌이체 외 결제방식(카드 등)으로 진행할 경우 본 신청접수 페이지에 "결제가 완료되어 신청이 접수되었습니다"로 표기되지만 실제로 결제는 되지 않으니 주의 바랍니다.') AS v) s WHERE btrim(v) <> '';
