import { db } from "@/server/db/client";
import { getGateway, WebhookSignatureError } from "@/server/payments/gateway";
import { confirmPayment } from "@/server/payments/service";

/**
 * 토스페이먼츠 웹훅(PAYMENT_STATUS_CHANGED). 서명이 없는 웹훅이므로 본문은 신호로만 쓰고,
 * 주문번호로 결제를 다시 조회해 확정한다. 같은 웹훅이 여러 번 와도 결과는 같다(멱등).
 * 토스페이먼츠는 200을 받지 못하면 다시 보내므로, 우리 쪽에 없는 주문도 200으로 답한다.
 */
export async function POST(req: Request) {
  const gateway = getGateway();
  if (!gateway) return new Response("payment gateway not configured", { status: 503 });
  const body = await req.text();
  const headers: Record<string, string> = {};
  req.headers.forEach((v, k) => (headers[k] = v));
  let event;
  try {
    event = await gateway.verifyWebhook(body, headers);
  } catch (e) {
    if (e instanceof WebhookSignatureError) return new Response("invalid body", { status: 400 });
    return new Response("bad request", { status: 400 });
  }
  if (event.paymentId && event.type === "PAYMENT_STATUS_CHANGED" && /^[A-Za-z0-9_-]{6,64}$/.test(event.paymentId)) {
    await confirmPayment(db, gateway, event.paymentId);
  }
  return new Response("ok");
}
