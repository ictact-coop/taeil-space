import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startFakeToss } from "../../../tests/helpers/fake-toss";
import { mapTossStatus, TossGateway, tossKeyMode, WebhookSignatureError } from "./gateway";

describe("토스페이먼츠 게이트웨이", () => {
  let toss: Awaited<ReturnType<typeof startFakeToss>>;
  let gateway: TossGateway;
  beforeAll(async () => {
    toss = await startFakeToss("test_sk_dummy");
    gateway = new TossGateway("test_sk_dummy", toss.baseUrl);
  });
  afterAll(() => toss.close());

  it("상태를 공통 상태로 바꾼다", () => {
    expect(["DONE", "CANCELED", "PARTIAL_CANCELED", "ABORTED", "EXPIRED", "IN_PROGRESS", "READY", "X"].map(mapTossStatus)).toEqual([
      "PAID", "CANCELLED", "PARTIAL_CANCELLED", "FAILED", "FAILED", "PENDING", "READY", "OTHER",
    ]);
    expect([tossKeyMode("live_sk_a"), tossKeyMode("test_ck_a"), tossKeyMode("x"), tossKeyMode(undefined)]).toEqual(["live", "test", null, null]);
  });

  it("승인 → 조회 → 부분 취소 → 전액 취소", async () => {
    const key = toss.authenticate("R2026-00001-aaaa", 60000);
    expect(await gateway.getPayment("R2026-00001-aaaa")).toMatchObject({ status: "PENDING" });
    const r = await gateway.approve(key, "R2026-00001-aaaa", 60000);
    expect(r).toMatchObject({ ok: true, payment: { status: "PAID", amountTotal: 60000, transactionId: key } });
    expect(toss.calls.at(-1)).toMatchObject({ path: "/v1/payments/confirm", idempotencyKey: "confirm-R2026-00001-aaaa" });
    expect(await gateway.approve(key, "R2026-00001-aaaa", 60000)).toMatchObject({ ok: false, code: "ALREADY_PROCESSED_PAYMENT" });
    expect(await gateway.cancel("R2026-00001-aaaa", 10000, "철회", "refund-1")).toMatchObject({ status: "SUCCEEDED" });
    expect(toss.calls.at(-1)).toMatchObject({ body: { cancelAmount: 10000, cancelReason: "철회" }, idempotencyKey: "refund-1" });
    expect((await gateway.getPayment("R2026-00001-aaaa"))?.status).toBe("PARTIAL_CANCELLED");
    expect(await gateway.cancel("R2026-00001-aaaa", 60000, "초과")).toMatchObject({ status: "FAILED" });
    expect(await gateway.cancel("R2026-00001-aaaa", 50000, "나머지")).toMatchObject({ status: "SUCCEEDED" });
    expect((await gateway.getPayment("R2026-00001-aaaa"))?.status).toBe("CANCELLED");
  });

  it("없는 주문은 null, 없는 결제 취소는 실패", async () => {
    expect(await gateway.getPayment("NONE-0000")).toBeNull();
    expect(await gateway.cancel("NONE-0000", 100, "x")).toMatchObject({ status: "FAILED" });
  });

  it("시크릿 키가 틀리면 오류로 알린다", async () => {
    const wrong = new TossGateway("test_sk_wrong", toss.baseUrl);
    await expect(wrong.getPayment("R2026-00001-aaaa")).rejects.toThrow("인증되지 않은 키");
  });

  it("웹훅 본문에서 사건 종류와 주문번호만 읽는다", async () => {
    const body = JSON.stringify({ eventType: "PAYMENT_STATUS_CHANGED", createdAt: "2026-12-10T00:00:00", data: { orderId: "R2026-00001-aaaa", status: "DONE" } });
    expect(await gateway.verifyWebhook(body)).toEqual({ type: "PAYMENT_STATUS_CHANGED", paymentId: "R2026-00001-aaaa" });
    await expect(gateway.verifyWebhook("not json")).rejects.toBeInstanceOf(WebhookSignatureError);
  });
});
