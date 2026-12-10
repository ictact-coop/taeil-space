import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";

interface Rec {
  paymentKey: string;
  orderId: string;
  status: string;
  totalAmount: number;
  balanceAmount: number;
  approvedAt: string | null;
}

/** 토스페이먼츠 API(승인·조회·취소)를 흉내 내는 로컬 서버 */
export async function startFakeToss(secretKey: string) {
  const payments = new Map<string, Rec>(); // orderId → 결제
  const calls: { method: string; path: string; body: unknown; idempotencyKey: string | null }[] = [];
  const auth = `Basic ${Buffer.from(`${secretKey}:`).toString("base64")}`;
  const server: Server = createServer((req, res) => {
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", () => {
      const body = raw ? JSON.parse(raw) : undefined;
      calls.push({ method: req.method!, path: req.url!, body, idempotencyKey: (req.headers["idempotency-key"] as string) ?? null });
      const send = (status: number, data: unknown) => {
        res.writeHead(status, { "Content-Type": "application/json" });
        res.end(JSON.stringify(data));
      };
      if (req.headers.authorization !== auth) return send(401, { code: "UNAUTHORIZED_KEY", message: "인증되지 않은 키" });
      const url = req.url!;
      if (req.method === "POST" && url === "/v1/payments/confirm") {
        const p = [...payments.values()].find((x) => x.paymentKey === body.paymentKey && x.orderId === body.orderId);
        if (!p) return send(404, { code: "NOT_FOUND_PAYMENT_SESSION", message: "결제 시간이 만료되어 결제 진행 데이터가 존재하지 않습니다." });
        if (p.status === "DONE") return send(400, { code: "ALREADY_PROCESSED_PAYMENT", message: "이미 처리된 결제 입니다." });
        if (p.totalAmount !== body.amount) return send(400, { code: "INVALID_REQUEST", message: "금액 불일치" });
        p.status = "DONE";
        p.approvedAt = new Date().toISOString();
        return send(200, { ...p, method: "카드", receipt: { url: "https://example.test/receipt" } });
      }
      let m = url.match(/^\/v1\/payments\/orders\/(.+)$/);
      if (req.method === "GET" && m) {
        const p = payments.get(decodeURIComponent(m[1]!));
        return p ? send(200, { ...p, method: "카드" }) : send(404, { code: "NOT_FOUND_PAYMENT", message: "존재하지 않는 결제 정보 입니다." });
      }
      m = url.match(/^\/v1\/payments\/([^/]+)\/cancel$/);
      if (req.method === "POST" && m) {
        const p = [...payments.values()].find((x) => x.paymentKey === decodeURIComponent(m![1]!));
        if (!p) return send(404, { code: "NOT_FOUND_PAYMENT", message: "없음" });
        if (body.cancelAmount > p.balanceAmount) return send(400, { code: "NOT_CANCELABLE_AMOUNT", message: "취소 할 수 없는 금액 입니다." });
        p.balanceAmount -= body.cancelAmount;
        p.status = p.balanceAmount === 0 ? "CANCELED" : "PARTIAL_CANCELED";
        return send(200, p);
      }
      send(404, { code: "NOT_FOUND", message: url });
    });
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const { port } = server.address() as AddressInfo;
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    calls,
    payments,
    /** 결제창에서 카드 인증까지 끝난 상태(승인 전)를 만든다 */
    authenticate(orderId: string, amount: number) {
      const paymentKey = `tpk_${orderId}`;
      payments.set(orderId, { paymentKey, orderId, status: "IN_PROGRESS", totalAmount: amount, balanceAmount: amount, approvedAt: null });
      return paymentKey;
    },
    close: () => new Promise<void>((r) => server.close(() => r())),
  };
}
