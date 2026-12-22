import { sql } from "drizzle-orm";
import {
  bigint,
  bigserial,
  boolean,
  check,
  customType,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

/** PostgreSQL tstzrange. 값은 '[2026-10-22 05:00:00+00,2026-10-22 08:00:00+00)' 형태의 문자열. */
const tstzrange = customType<{ data: string }>({
  dataType: () => "tstzrange",
});

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
};

// ─── 관리자·인증 ─────────────────────────────────────────────

/**
 * 관리자 등급. 등급마다 권한 목록(src/domain/auth/permissions.ts의 키)을 갖는다.
 * is_super 등급(시스템 최고 관리자)은 권한 목록과 관계없이 모든 권한을 가지며 하나만 있다.
 * code는 기본 등급(super·staff·club) 식별용이고, 관리자가 만든 등급은 null이다.
 */
export const adminGrades = pgTable(
  "admin_grades",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    code: text("code").unique(),
    name: text("name").notNull().unique(),
    description: text("description").notNull().default(""),
    permissions: text("permissions").array().notNull().default(sql`'{}'::text[]`),
    isSuper: boolean("is_super").notNull().default(false),
    sortOrder: integer("sort_order").notNull().default(100),
    ...timestamps,
  },
  (t) => [uniqueIndex("admin_grades_single_super_uq").on(t.isSuper).where(sql`${t.isSuper}`)],
);


export const adminUsers = pgTable("admin_users", {
  id: uuid("id").primaryKey().defaultRandom(),
  loginId: text("login_id").notNull().unique(),
  name: text("name").notNull(),
  /** 아이디 찾기·비밀번호 재설정 메일을 받을 주소(소문자로 저장). 한 사람이 여러 계정에 같은 주소를 쓸 수 있다. */
  email: text("email"),
  passwordHash: text("password_hash").notNull(),
  gradeId: uuid("grade_id")
    .notNull()
    .references(() => adminGrades.id, { onDelete: "restrict" }),
  /** AES-256-GCM으로 암호화한 TOTP 비밀키 */
  totpSecretEnc: text("totp_secret_enc"),
  /** 등록 확인 전의 TOTP 비밀키 */
  totpPendingSecretEnc: text("totp_pending_secret_enc"),
  totpEnabledAt: timestamp("totp_enabled_at", { withTimezone: true }),
  /** 마지막으로 사용한 TOTP 시간 단계. 같은 코드 재사용을 막는다. */
  totpLastStep: bigint("totp_last_step", { mode: "number" }),
  failedLoginCount: integer("failed_login_count").notNull().default(0),
  lockedUntil: timestamp("locked_until", { withTimezone: true }),
  isActive: boolean("is_active").notNull().default(true),
  ...timestamps,
});

/**
 * 관리자 비밀번호 재설정 링크. 원문 토큰은 메일에만 있고 여기에는 SHA-256 해시만 둔다.
 * 30분 안에 한 번만 쓸 수 있다. 재설정해도 2단계 인증(OTP)은 그대로 필요하다.
 */
export const adminPasswordResets = pgTable(
  "admin_password_resets",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    adminUserId: uuid("admin_user_id")
      .notNull()
      .references(() => adminUsers.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    requestIp: text("request_ip"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("admin_password_resets_user_idx").on(t.adminUserId, t.createdAt)],
);

export const adminSessions = pgTable(
  "admin_sessions",
  {
    /** 세션 토큰의 SHA-256 해시. 원문 토큰은 쿠키에만 있다. */
    id: text("id").primaryKey(),
    adminUserId: uuid("admin_user_id")
      .notNull()
      .references(() => adminUsers.id, { onDelete: "cascade" }),
    mfaVerified: boolean("mfa_verified").notNull().default(false),
    ip: text("ip"),
    userAgent: text("user_agent"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (t) => [index("admin_sessions_user_idx").on(t.adminUserId)],
);

// ─── 감사 로그 (추가만 가능, 트리거로 수정·삭제 차단) ─────────────

export const auditActorType = pgEnum("audit_actor_type", ["admin", "system", "applicant"]);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    actorType: auditActorType("actor_type").notNull(),
    actorId: text("actor_id"),
    action: text("action").notNull(),
    targetType: text("target_type").notNull(),
    targetId: text("target_id"),
    before: jsonb("before"),
    after: jsonb("after"),
    reason: text("reason"),
    ip: text("ip"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("audit_logs_target_idx").on(t.targetType, t.targetId),
    index("audit_logs_created_idx").on(t.createdAt),
  ],
);

// ─── 정책 설정 (값 버전, 추가만 가능) ────────────────────────────

export const policyValues = pgTable(
  "policy_values",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    key: text("key").notNull(),
    value: jsonb("value").notNull(),
    effectiveFrom: timestamp("effective_from", { withTimezone: true }).notNull(),
    reason: text("reason").notNull(),
    createdBy: uuid("created_by").references(() => adminUsers.id),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("policy_values_key_effective_idx").on(t.key, t.effectiveFrom.desc(), t.id.desc())],
);

// ─── 공간·운영 일정 ─────────────────────────────────────────────

export const spaces = pgTable(
  "spaces",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    code: text("code").notNull().unique(),
    name: text("name").notNull(),
    capacity: integer("capacity").notNull(),
    /** 최소 인원(공연장 20명, BR-08). 없으면 제한 없음. */
    minHeadcount: integer("min_headcount"),
    description: text("description").notNull().default(""),
    equipment: jsonb("equipment").$type<string[]>().notNull().default([]),
    notice: text("notice").notNull().default(""),
    /** 승인 안내 문구(승인 메일·나의 대관). 첫 줄은 메일 제목. 비우면 기본 승인 메일 */
    approvalNotice: text("approval_notice").notNull().default(""),
    /** 신청기한: 이용일 며칠 전까지. null이면 접수기간(booking_windows)으로 관리(교육실). */
    leadDays: integer("lead_days"),
    slotMinutes: integer("slot_minutes").notNull().default(60),
    minDurationMinutes: integer("min_duration_minutes").notNull().default(60),
    bufferBeforeMinutes: integer("buffer_before_minutes").notNull().default(0),
    bufferAfterMinutes: integer("buffer_after_minutes").notNull().default(0),
    /** 공간별 추가 동의 항목 키 (예: hallRules). 목록은 src/domain/spaces/consents.ts */
    extraConsents: jsonb("extra_consents").$type<string[]>().notNull().default([]),
    isPublic: boolean("is_public").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    ...timestamps,
  },
  (t) => [
    check("spaces_capacity_positive", sql`${t.capacity} > 0`),
    check("spaces_slot_positive", sql`${t.slotMinutes} > 0`),
  ],
);

/**
 * 휴관 규칙 (계획서 2.6).
 * weekly: 매주 weekday(0=일~6=토) / annual: 매년 month-day / date_range: start_date~end_date
 * open_exception: start_date~end_date는 다른 규칙과 상관없이 개관
 */
export const closureRuleType = pgEnum("closure_rule_type", [
  "weekly",
  "annual",
  "date_range",
  "open_exception",
]);

export const closureRules = pgTable(
  "closure_rules",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    type: closureRuleType("type").notNull(),
    name: text("name").notNull(),
    /** 이용자에게 보여줄 안내 문구 */
    publicMessage: text("public_message").notNull(),
    /** null이면 전체 공간 */
    spaceId: uuid("space_id").references(() => spaces.id, { onDelete: "cascade" }),
    weekday: smallint("weekday"),
    month: smallint("month"),
    day: smallint("day"),
    startDate: date("start_date"),
    endDate: date("end_date"),
    /** 규칙 자체의 유효기간(예: 2027년부터 화요일 휴관). null이면 무기한. */
    activeFrom: date("active_from"),
    activeUntil: date("active_until"),
    isActive: boolean("is_active").notNull().default(true),
    createdBy: uuid("created_by").references(() => adminUsers.id),
    ...timestamps,
  },
  (t) => [
    check(
      "closure_rules_shape",
      sql`(
        (${t.type} = 'weekly' and ${t.weekday} between 0 and 6)
        or (${t.type} = 'annual' and ${t.month} between 1 and 12 and ${t.day} between 1 and 31)
        or (${t.type} in ('date_range', 'open_exception') and ${t.startDate} is not null and ${t.endDate} is not null and ${t.startDate} <= ${t.endDate})
      )`,
    ),
  ],
);

export const scheduleBlockKind = pgEnum("schedule_block_kind", ["event", "maintenance", "temporary"]);

/** 자체행사·시설점검·임시차단 (시간 단위). 등록 시 공간별로 slot_occupancies(kind=block)를 만든다. */
export const scheduleBlocks = pgTable(
  "schedule_blocks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    kind: scheduleBlockKind("kind").notNull(),
    /** null이면 전체 공간 */
    spaceId: uuid("space_id").references(() => spaces.id, { onDelete: "cascade" }),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
    reason: text("reason").notNull(),
    createdBy: uuid("created_by").references(() => adminUsers.id),
    ...timestamps,
  },
  (t) => [check("schedule_blocks_range", sql`${t.startsAt} < ${t.endsAt}`)],
);

/** 교육실처럼 관리자가 공개한 기간 안에서만 신청받는 공간의 접수기간. 가장 최근 행이 유효하다. */
export const bookingWindows = pgTable(
  "booking_windows",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    spaceId: uuid("space_id")
      .notNull()
      .references(() => spaces.id, { onDelete: "cascade" }),
    opensFrom: date("opens_from").notNull(),
    opensUntil: date("opens_until").notNull(),
    createdBy: uuid("created_by").references(() => adminUsers.id),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [check("booking_windows_range", sql`${t.opensFrom} <= ${t.opensUntil}`)],
);

// ─── 요금·감면 ──────────────────────────────────────────────────

/**
 * 요금표 버전 (추가만 가능, 트리거로 수정·삭제 차단).
 * 적용 시각이 가장 늦으면서 기준 시각 이전인 행이 적용된다. 같은 시각이면 id가 큰 행.
 * items 형식은 src/domain/pricing/fee-schedule.ts
 */
export const feeSchedules = pgTable(
  "fee_schedules",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    effectiveFrom: timestamp("effective_from", { withTimezone: true }).notNull(),
    items: jsonb("items").notNull(),
    reason: text("reason").notNull(),
    createdBy: uuid("created_by").references(() => adminUsers.id),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("fee_schedules_effective_idx").on(t.effectiveFrom.desc(), t.id.desc())],
);

export const discountKind = pgEnum("discount_kind", ["percent", "amount"]);

/** 감면 규칙. 신청 건에는 적용 당시 규칙 내용을 스냅샷으로 남긴다. */
export const discountRules = pgTable(
  "discount_rules",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    kind: discountKind("kind").notNull(),
    /** percent: 1~100, amount: 원 */
    value: integer("value").notNull(),
    proofRequired: boolean("proof_required").notNull().default(true),
    /** 증빙 안내 문구 (예: 비영리단체 고유번호증 사본) */
    proofGuide: text("proof_guide").notNull().default(""),
    isActive: boolean("is_active").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    createdBy: uuid("created_by").references(() => adminUsers.id),
    ...timestamps,
  },
  (t) => [
    check(
      "discount_rules_value_range",
      sql`(${t.kind} = 'percent' and ${t.value} between 1 and 100) or (${t.kind} = 'amount' and ${t.value} > 0)`,
    ),
  ],
);

// ─── 단체·신청 ──────────────────────────────────────────────────

export const orgRegType = pgEnum("org_reg_type", ["unique_no", "business_no"]);

/** 고유번호·사업자등록번호로 판별한 단체 (계획서 2.5) */
export const organizations = pgTable("organizations", {
  id: uuid("id").primaryKey().defaultRandom(),
  regType: orgRegType("reg_type").notNull(),
  /** 하이픈을 뺀 숫자 10자리 */
  regNo: text("reg_no").notNull().unique(),
  latestName: text("latest_name").notNull(),
  ...timestamps,
});

/** 계획서 2.3 상태 모델 */
export const applicationStatus = pgEnum("application_status", [
  "draft",
  "pending_payment",
  "payment_expired",
  "submitted",
  "reviewing",
  "revision_requested",
  "closed_revision_expired",
  "rejected",
  "withdrawn",
  "confirmed",
  "cancel_requested",
  "cancelled",
  "refunded",
  "completed",
]);

export const applications = pgTable(
  "applications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** 예: R202610-00125 */
    applicationNo: text("application_no").notNull().unique(),
    status: applicationStatus("status").notNull().default("draft"),
    spaceId: uuid("space_id")
      .notNull()
      .references(() => spaces.id),
    organizationId: uuid("organization_id").references(() => organizations.id),
    orgName: text("org_name").notNull(),
    contactName: text("contact_name").notNull(),
    contactPhone: text("contact_phone").notNull(),
    contactEmail: text("contact_email").notNull(),
    eventTitle: text("event_title").notNull(),
    eventPurpose: text("event_purpose").notNull(),
    expectedHeadcount: integer("expected_headcount").notNull(),
    /** 행사 공개 여부 ([요구] 15장) */
    eventPublic: boolean("event_public").notNull().default(false),
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
    nightManagerName: text("night_manager_name"),
    nightManagerPhone: text("night_manager_phone"),
    /** 결제 시점의 요금 계산 항목 */
    priceSnapshot: jsonb("price_snapshot"),
    /** 결제 시점의 요금표·감면·환불 규정 버전 등 (계획서 2.7) */
    policySnapshot: jsonb("policy_snapshot"),
    totalAmount: integer("total_amount"),
    consents: jsonb("consents").$type<Record<string, string>>().notNull().default({}),
    discountRuleId: uuid("discount_rule_id").references(() => discountRules.id),
    /** 선택한 옵션 키 목록 */
    optionKeys: jsonb("option_keys").$type<string[]>().notNull().default([]),
    /** 로그인 없이 신청 직후 결제 화면을 볼 수 있게 하는 토큰의 해시 (원문은 신청자 쿠키에만) */
    accessTokenHash: text("access_token_hash"),
    submittedAt: timestamp("submitted_at", { withTimezone: true }),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    reviewStartedAt: timestamp("review_started_at", { withTimezone: true }),
    /** 보완요청 내용과 제출 기한 */
    revisionMessage: text("revision_message"),
    revisionDeadline: timestamp("revision_deadline", { withTimezone: true }),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    decidedBy: uuid("decided_by").references(() => adminUsers.id),
    decisionReason: text("decision_reason"),
    /**
     * 다른 곳에서 가져온 신청의 원본 식별자(예: notion:<페이지 ID>). 다시 가져와도 중복되지 않게 한다.
     * 가져온 입금 대기 신청은 자동 취소·입금 기한 알림을 하지 않는다(담당자가 직접 처리).
     */
    importRef: text("import_ref").unique(),
    /** 나의 대관 비밀번호(argon2id). 전화번호와 함께 신청 내역을 볼 때 쓴다 */
    applicantPasswordHash: text("applicant_password_hash"),
    /** 현금영수증·세금계산서 발행 희망(선택). 모양은 src/domain/booking/receipt.ts */
    receiptRequest: jsonb("receipt_request").$type<import("@/domain/booking/receipt").ReceiptRequest>(),
    ...timestamps,
  },
  (t) => [
    check("applications_range", sql`${t.startsAt} < ${t.endsAt}`),
    check("applications_headcount_positive", sql`${t.expectedHeadcount} > 0`),
    index("applications_status_idx").on(t.status),
    index("applications_org_idx").on(t.organizationId, t.startsAt),
    index("applications_space_idx").on(t.spaceId, t.startsAt),
  ],
);

export const applicationStatusHistory = pgTable(
  "application_status_history",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    applicationId: uuid("application_id")
      .notNull()
      .references(() => applications.id, { onDelete: "cascade" }),
    fromStatus: applicationStatus("from_status"),
    toStatus: applicationStatus("to_status").notNull(),
    actorType: auditActorType("actor_type").notNull(),
    actorId: text("actor_id"),
    reason: text("reason"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("application_status_history_app_idx").on(t.applicationId)],
);

/** 월별 신청번호 발급 (R202610-00125) */
export const applicationCounters = pgTable("application_counters", {
  month: text("month").primaryKey(),
  last: integer("last").notNull().default(0),
});

// ─── 첨부파일·공간 사진 ─────────────────────────────────────────

export const attachmentKind = pgEnum("attachment_kind", ["event_plan", "discount_proof", "other"]);
export const scanStatus = pgEnum("scan_status", ["clean", "infected", "unscanned", "error"]);

/**
 * 신청 첨부파일. 신청서 작성 중에 먼저 올리고(upload_token으로 묶음), 제출할 때 신청에 연결한다.
 * 연결되지 않은 파일은 정리 작업이 지운다.
 */
export const attachments = pgTable(
  "attachments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    applicationId: uuid("application_id").references(() => applications.id, { onDelete: "cascade" }),
    uploadTokenHash: text("upload_token_hash").notNull(),
    kind: attachmentKind("kind").notNull(),
    originalName: text("original_name").notNull(),
    storageKey: text("storage_key").notNull().unique(),
    contentType: text("content_type").notNull(),
    size: integer("size").notNull(),
    sha256: text("sha256").notNull(),
    scanStatus: scanStatus("scan_status").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("attachments_application_idx").on(t.applicationId), index("attachments_token_idx").on(t.uploadTokenHash)],
);

export const spacePhotos = pgTable(
  "space_photos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    spaceId: uuid("space_id")
      .notNull()
      .references(() => spaces.id, { onDelete: "cascade" }),
    storageKey: text("storage_key").notNull().unique(),
    contentType: text("content_type").notNull(),
    alt: text("alt").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    createdBy: uuid("created_by").references(() => adminUsers.id),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("space_photos_space_idx").on(t.spaceId, t.sortOrder)],
);

// ─── 일정 점유 (이중 예약 방지의 핵심, 배제 제약은 SQL 마이그레이션) ───

export const occupancyKind = pgEnum("occupancy_kind", [
  "pending_payment",
  "held",
  "confirmed",
  "block",
]);

export const slotOccupancies = pgTable(
  "slot_occupancies",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    spaceId: uuid("space_id")
      .notNull()
      .references(() => spaces.id, { onDelete: "cascade" }),
    /** 준비·철수 완충시간을 포함한 점유 범위 */
    during: tstzrange("during").notNull(),
    kind: occupancyKind("kind").notNull(),
    applicationId: uuid("application_id").references(() => applications.id, { onDelete: "cascade" }),
    scheduleBlockId: uuid("schedule_block_id").references(() => scheduleBlocks.id, {
      onDelete: "cascade",
    }),
    /** pending_payment의 결제 유효시간 */
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check(
      "slot_occupancies_owner",
      sql`(
        (${t.kind} = 'block' and ${t.scheduleBlockId} is not null and ${t.applicationId} is null)
        or (${t.kind} <> 'block' and ${t.applicationId} is not null and ${t.scheduleBlockId} is null)
      )`,
    ),
    check(
      "slot_occupancies_expiry",
      sql`(${t.kind} = 'pending_payment') = (${t.expiresAt} is not null)`,
    ),
    uniqueIndex("slot_occupancies_application_uq").on(t.applicationId),
  ],
);

// ─── 결제·환불 ──────────────────────────────────────────────────

export const paymentMethod = pgEnum("payment_method", ["pg", "bank_transfer", "free"]);
export const paymentStatus = pgEnum("payment_status", ["ready", "paid", "failed", "cancelled"]);

export const payments = pgTable(
  "payments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    applicationId: uuid("application_id")
      .notNull()
      .references(() => applications.id),
    /** 멱등성 키. PG에 넘기는 주문번호. */
    orderId: text("order_id").notNull().unique(),
    method: paymentMethod("method").notNull(),
    amount: integer("amount").notNull(),
    status: paymentStatus("status").notNull().default("ready"),
    providerTxId: text("provider_tx_id"),
    providerRaw: jsonb("provider_raw"),
    failureReason: text("failure_reason"),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    check("payments_amount_nonnegative", sql`${t.amount} >= 0`),
    index("payments_application_idx").on(t.applicationId),
  ],
);

export const refundBasis = pgEnum("refund_basis", [
  "rejected",
  "revision_expired",
  "withdrawn",
  "cancelled",
  "venue_fault",
  "late_payment",
  "payment_error",
  /** 결제 후 관리자가 감면을 적용해 차액을 돌려줌 */
  "discount",
]);
export const refundStatus = pgEnum("refund_status", ["requested", "succeeded", "failed"]);

export const refunds = pgTable(
  "refunds",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    paymentId: uuid("payment_id")
      .notNull()
      .references(() => payments.id),
    applicationId: uuid("application_id")
      .notNull()
      .references(() => applications.id),
    basis: refundBasis("basis").notNull(),
    ratePercent: integer("rate_percent").notNull(),
    amount: integer("amount").notNull(),
    status: refundStatus("status").notNull().default("requested"),
    reason: text("reason"),
    providerRaw: jsonb("provider_raw"),
    failureReason: text("failure_reason"),
    attemptCount: integer("attempt_count").notNull().default(0),
    requestedBy: uuid("requested_by").references(() => adminUsers.id),
    /** 계좌이체 환불 등 수동 처리 메모 */
    manualNote: text("manual_note"),
    completedBy: uuid("completed_by").references(() => adminUsers.id),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    check("refunds_amount_positive", sql`${t.amount} > 0`),
    check("refunds_rate_range", sql`${t.ratePercent} between 0 and 100`),
    index("refunds_status_idx").on(t.status),
  ],
);

// ─── 심사 메모·알림·신청자 인증 ────────────────────────────────

/** 담당자만 보는 내부 메모 (ADM-003) */
export const applicationNotes = pgTable(
  "application_notes",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    applicationId: uuid("application_id")
      .notNull()
      .references(() => applications.id, { onDelete: "cascade" }),
    authorId: uuid("author_id")
      .notNull()
      .references(() => adminUsers.id),
    body: text("body").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("application_notes_app_idx").on(t.applicationId)],
);

export const notificationChannel = pgEnum("notification_channel", ["email", "lms"]);
export const notificationStatus = pgEnum("notification_status", ["pending", "sent", "failed", "skipped"]);

/** 알림 발송 대기열·이력. 상태 변경 트랜잭션 안에서 pending으로 쌓고, 커밋 뒤와 작업 프로세스가 보낸다. */
export const notificationLogs = pgTable(
  "notification_logs",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    applicationId: uuid("application_id").references(() => applications.id, { onDelete: "set null" }),
    event: text("event").notNull(),
    channel: notificationChannel("channel").notNull(),
    recipient: text("recipient").notNull(),
    subject: text("subject").notNull(),
    body: text("body").notNull(),
    status: notificationStatus("status").notNull().default("pending"),
    error: text("error"),
    attempts: integer("attempts").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    sentAt: timestamp("sent_at", { withTimezone: true }),
  },
  (t) => [index("notification_logs_status_idx").on(t.status), index("notification_logs_app_idx").on(t.applicationId)],
);

/** 나의 대관 본인 확인용 일회용 코드 */
export const applicantOtps = pgTable(
  "applicant_otps",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    /** 정규화한 이메일의 해시 */
    destinationHash: text("destination_hash").notNull(),
    codeHash: text("code_hash").notNull(),
    attempts: integer("attempts").notNull().default(0),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    consumedAt: timestamp("consumed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("applicant_otps_dest_idx").on(t.destinationHash, t.createdAt)],
);

export const applicantSessions = pgTable("applicant_sessions", {
  /** 세션 토큰의 SHA-256 */
  id: text("id").primaryKey(),
  /** 이메일 확인 코드로 들어온 경우: 그 이메일로 된 신청 전체 */
  email: text("email"),
  /** 전화번호·비밀번호로 들어온 경우: 비밀번호가 맞은 신청들 */
  applicationIds: jsonb("application_ids").$type<string[]>(),
  /** 화면 표시용(이메일 또는 가린 전화번호) */
  label: text("label").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

// ─── 요청 횟수 제한 ─────────────────────────────────────────────

/** 고정 창(window) 방식 요청 횟수 제한. 서버가 여러 대여도 같은 한도를 쓰도록 DB에 둔다. */
export const rateLimits = pgTable(
  "rate_limits",
  {
    key: text("key").notNull(),
    windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
    count: integer("count").notNull().default(0),
  },
  (t) => [uniqueIndex("rate_limits_key_window_uq").on(t.key, t.windowStart), index("rate_limits_window_idx").on(t.windowStart)],
);

// ─── 알림 팝업 ─────────────────────────────────────────────────
/** 이용자 화면에 띄우는 알림 팝업. 위치(placement)별로 여러 개를 순서대로 띄운다. 기간은 KST 날짜(포함). */
export const popups = pgTable(
  "popups",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** home | apply | pay | card_paid (src/domain/popups/popup.ts) */
    placement: text("placement").notNull(),
    title: text("title").notNull().default(""),
    body: text("body").notNull(),
    isActive: boolean("is_active").notNull().default(true),
    startsOn: date("starts_on"),
    endsOn: date("ends_on"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdBy: uuid("created_by").references(() => adminUsers.id),
    ...timestamps,
  },
  (t) => [
    index("popups_placement_idx").on(t.placement, t.sortOrder),
    check("popups_placement_check", sql`${t.placement} in ('home', 'apply', 'pay', 'card_paid')`),
  ],
);
