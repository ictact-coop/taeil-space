/**
 * 결제 게이트웨이 어댑터 (토스페이먼츠 직접 연동).
 * - Toss: TOSS_SECRET_KEY가 있으면 토스페이먼츠 API를 쓴다(test_ 키는 테스트 결제, live_ 키는 실제 결제).
 * - Fake: 키가 없는 개발·테스트 환경용. 운영(NODE_ENV=production)에서는 PAYMENT_FAKE=1일 때만 켜진다.
 * 결제완료 판정은 항상 서버가 게이트웨이에 조회해서 한다([요구] 17장: 브라우저 결과만으로 완료 처리하지 않음).
 */
export type GatewayPaymentStatus = "PAID" | "READY" | "PENDING" | "FAILED" | "CANCELLED" | "PARTIAL_CANCELLED" | "OTHER";

export interface GatewayPayment {
  status: GatewayPaymentStatus;
  amountTotal: number;
  transactionId: string | null;
  paidAt: Date | null;
  method: string | null;
  receiptUrl: string | null;
  failureReason: string | null;
  raw: unknown;
}

export interface GatewayCancelResult {
  status: "SUCCEEDED" | "REQUESTED" | "FAILED";
  failureReason: string | null;
  raw: unknown;
}

export interface WebhookEvent {
  type: string;
  paymentId: string | null;
}

export interface PaymentGateway {
  mode: "toss" | "fake";
  getPayment(paymentId: string): Promise<GatewayPayment | null>;
  cancel(paymentId: string, amount: number, reason: string, idempotencyKey?: string): Promise<GatewayCancelResult>;
  verifyWebhook(body: string, headers: Record<string, string>): Promise<WebhookEvent>;
}

export class WebhookSignatureError extends Error {}

// ─── 가짜 게이트웨이 ────────────────────────────────────────────

interface FakeRecord {
  status: GatewayPaymentStatus;
  amount: number;
  cancelled: number;
  paidAt: Date | null;
}

export class FakeGateway implements PaymentGateway {
  mode = "fake" as const;
  readonly records = new Map<string, FakeRecord>();
  /** 테스트에서 취소 실패를 흉내 낼 때 */
  failNextCancel = false;

  markPaid(paymentId: string, amount: number, at: Date = new Date()): void {
    this.records.set(paymentId, { status: "PAID", amount, cancelled: 0, paidAt: at });
  }

  markFailed(paymentId: string, amount: number): void {
    this.records.set(paymentId, { status: "FAILED", amount, cancelled: 0, paidAt: null });
  }

  async getPayment(paymentId: string): Promise<GatewayPayment | null> {
    const r = this.records.get(paymentId);
    if (!r) return null;
    return {
      status: r.status,
      amountTotal: r.amount,
      transactionId: `fake-tx-${paymentId}`,
      paidAt: r.paidAt,
      method: "CARD(테스트)",
      receiptUrl: null,
      failureReason: r.status === "FAILED" ? "테스트 실패" : null,
      raw: { fake: true, ...r },
    };
  }

  async cancel(paymentId: string, amount: number, reason: string): Promise<GatewayCancelResult> {
    if (this.failNextCancel) {
      this.failNextCancel = false;
      return { status: "FAILED", failureReason: "테스트 취소 실패", raw: { fake: true } };
    }
    const r = this.records.get(paymentId);
    if (!r || (r.status !== "PAID" && r.status !== "PARTIAL_CANCELLED")) {
      return { status: "FAILED", failureReason: "취소할 수 있는 결제가 아닙니다.", raw: { fake: true } };
    }
    if (r.cancelled + amount > r.amount) return { status: "FAILED", failureReason: "취소 가능 금액을 넘었습니다.", raw: { fake: true } };
    r.cancelled += amount;
    r.status = r.cancelled === r.amount ? "CANCELLED" : "PARTIAL_CANCELLED";
    return { status: "SUCCEEDED", failureReason: null, raw: { fake: true, reason, amount } };
  }

  async verifyWebhook(body: string): Promise<WebhookEvent> {
    const parsed = JSON.parse(body) as { type?: string; data?: { paymentId?: string } };
    return { type: parsed.type ?? "", paymentId: parsed.data?.paymentId ?? null };
  }
}

// ─── 토스페이먼츠 ────────────────────────────────────────────────

/** 토스페이먼츠 결제 상태 → 공통 상태 */
export function mapTossStatus(status: string): GatewayPaymentStatus {
  switch (status) {
    case "DONE":
      return "PAID";
    case "CANCELED":
      return "CANCELLED";
    case "PARTIAL_CANCELED":
      return "PARTIAL_CANCELLED";
    case "ABORTED":
    case "EXPIRED":
      return "FAILED";
    case "READY":
      return "READY";
    case "IN_PROGRESS":
    case "WAITING_FOR_DEPOSIT":
      return "PENDING";
    default:
      return "OTHER";
  }
}

interface TossPayment {
  paymentKey: string;
  orderId: string;
  status: string;
  totalAmount: number;
  method?: string | null;
  approvedAt?: string | null;
  receipt?: { url?: string } | null;
  failure?: { code?: string; message?: string } | null;
}

export function tossToGatewayPayment(p: TossPayment): GatewayPayment {
  return {
    status: mapTossStatus(p.status),
    amountTotal: p.totalAmount ?? 0,
    transactionId: p.paymentKey ?? null,
    paidAt: p.approvedAt ? new Date(p.approvedAt) : null,
    method: p.method ?? null,
    receiptUrl: p.receipt?.url ?? null,
    failureReason: p.failure?.message ?? null,
    raw: p,
  };
}

export class TossApiError extends Error {
  constructor(
    readonly httpStatus: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

/**
 * 토스페이먼츠 API 개별 연동(결제창). 결제창에서 인증이 끝나면 successUrl로 돌아오고,
 * 서버가 금액을 확인한 뒤 결제 승인 API를 불러야 결제가 완료된다(승인하지 않으면 청구되지 않음).
 */
export class TossGateway implements PaymentGateway {
  mode = "toss" as const;
  constructor(
    private readonly secretKey: string,
    private readonly baseUrl = "https://api.tosspayments.com",
  ) {}

  private async call<T>(method: "GET" | "POST", path: string, body?: unknown, idempotencyKey?: string): Promise<T> {
    const headers: Record<string, string> = { Authorization: `Basic ${Buffer.from(`${this.secretKey}:`).toString("base64")}` };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (idempotencyKey) headers["Idempotency-Key"] = idempotencyKey;
    const res = await fetch(`${this.baseUrl}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(30_000) });
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) throw new TossApiError(res.status, String(data.code ?? "UNKNOWN"), String(data.message ?? `토스페이먼츠 API 오류(${res.status})`));
    return data as T;
  }

  async getPayment(orderId: string): Promise<GatewayPayment | null> {
    try {
      return tossToGatewayPayment(await this.call<TossPayment>("GET", `/v1/payments/orders/${encodeURIComponent(orderId)}`));
    } catch (e) {
      if (e instanceof TossApiError && (e.httpStatus === 404 || e.code === "NOT_FOUND_PAYMENT")) return null;
      throw e;
    }
  }

  async approve(paymentKey: string, orderId: string, amount: number): Promise<{ ok: true; payment: GatewayPayment } | { ok: false; code: string; message: string }> {
    try {
      const p = await this.call<TossPayment>("POST", "/v1/payments/confirm", { paymentKey, orderId, amount }, `confirm-${orderId}`);
      return { ok: true, payment: tossToGatewayPayment(p) };
    } catch (e) {
      if (e instanceof TossApiError) return { ok: false, code: e.code, message: e.message };
      return { ok: false, code: "NETWORK", message: e instanceof Error ? e.message : String(e) };
    }
  }

  async cancel(orderId: string, amount: number, reason: string, idempotencyKey?: string): Promise<GatewayCancelResult> {
    try {
      const p = await this.getPayment(orderId);
      const paymentKey = (p?.raw as TossPayment | undefined)?.paymentKey;
      if (!p || !paymentKey) return { status: "FAILED", failureReason: "토스페이먼츠에서 결제를 찾을 수 없습니다.", raw: null };
      const r = await this.call<TossPayment>("POST", `/v1/payments/${encodeURIComponent(paymentKey)}/cancel`, { cancelReason: reason.slice(0, 200), cancelAmount: amount }, idempotencyKey);
      return { status: "SUCCEEDED", failureReason: null, raw: r };
    } catch (e) {
      return { status: "FAILED", failureReason: e instanceof TossApiError ? `${e.message}(${e.code})` : e instanceof Error ? e.message : String(e), raw: null };
    }
  }

  /**
   * 토스페이먼츠 결제 상태 변경 웹훅(PAYMENT_STATUS_CHANGED)에는 서명이 없다.
   * 그래서 본문은 "이 주문을 다시 조회하라"는 신호로만 쓰고, 결제 완료 판단은 항상 API 조회 결과로 한다.
   */
  async verifyWebhook(body: string): Promise<WebhookEvent> {
    let parsed: { eventType?: string; data?: { orderId?: string } };
    try {
      parsed = JSON.parse(body);
    } catch {
      throw new WebhookSignatureError("웹훅 본문이 JSON이 아닙니다.");
    }
    return { type: parsed.eventType ?? "", paymentId: typeof parsed.data?.orderId === "string" ? parsed.data.orderId : null };
  }
}

// ─── 선택 ───────────────────────────────────────────────────────

const g = globalThis as unknown as { taeilGateway?: PaymentGateway | null };

export function getGateway(): PaymentGateway | null {
  if (g.taeilGateway !== undefined) return g.taeilGateway;
  const secret = process.env.TOSS_SECRET_KEY;
  if (secret && process.env.TOSS_CLIENT_KEY) g.taeilGateway = new TossGateway(secret);
  else if (process.env.NODE_ENV !== "production" || process.env.PAYMENT_FAKE === "1") g.taeilGateway = new FakeGateway();
  else g.taeilGateway = null;
  return g.taeilGateway;
}

export function setGatewayForTest(gateway: PaymentGateway | null | undefined): void {
  g.taeilGateway = gateway;
}

/** 브라우저 결제창에 넘기는 공개 설정 (비밀값 아님) */
export function publicPaymentConfig(): { mode: "toss" | "fake" | "none"; clientKey: string | null } {
  const gateway = getGateway();
  return { mode: gateway?.mode ?? "none", clientKey: process.env.TOSS_CLIENT_KEY ?? null };
}

/** 키 접두어로 본 토스페이먼츠 모드 */
export function tossKeyMode(key: string | undefined): "test" | "live" | null {
  if (!key) return null;
  if (key.startsWith("live_")) return "live";
  if (key.startsWith("test_")) return "test";
  return null;
}

/**
 * 실제로 쓰는 결제 방식. 설정이 PG·신청자 선택이어도 연동 키가 없으면(운영) 계좌이체로 받는다.
 * choice: 계좌이체로 신청을 받되(입금 기한·입금 안내 그대로), 결제 화면에서 카드 결제도 고를 수 있다.
 * 신청 처리와 이용자 화면 문구가 같은 판단을 쓰도록 여기 둔다.
 */
export function effectivePaymentMethod(settingValue: "pg" | "bankTransfer" | "choice"): "pg" | "bankTransfer" | "choice" {
  if (settingValue === "bankTransfer" || !getGateway()) return "bankTransfer";
  return settingValue;
}
