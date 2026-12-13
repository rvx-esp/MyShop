import { test } from "node:test";
import assert from "node:assert/strict";
import { BD_PHONE, TRX_ID, normalizePhone, escapeHtml } from "../src/lib/validation";
import { invoiceHtml } from "../src/lib/invoice";
import { canReturn } from "../src/modules/returns/policy";
import { isValidToken, unsubscribeToken } from "../src/modules/newsletter/token";

test("Bangladeshi phone numbers", () => {
  assert.ok(BD_PHONE.test(normalizePhone("+880 1712-345678")));
  assert.ok(!BD_PHONE.test("5552345678"));
});

test("transaction id format", () => {
  assert.ok(TRX_ID.test("9AB7CD12EF"));
  assert.ok(!TRX_ID.test("abc"));
});

test("invoice totals and escaping", () => {
  const html = invoiceHtml(
    { orderNumber: "IG1", date: new Date(), name: "<script>", phone: "01712345678", address: "Dhaka", email: null,
      paymentMethod: "BKASH", paymentStatus: "PENDING", items: [{ name: "Sleeve", quantity: 2, price: 150 }],
      discount: 0, shipping: 60, tax: 0, total: 360 },
    "logo.png",
  );
  assert.ok(!html.includes("<script>"));
  assert.ok(html.includes("360.00৳"));
  assert.equal(escapeHtml('"'), "&#34;");
});

test("7 day return window", () => {
  const day = 86_400_000;
  assert.ok(canReturn({ status: "DELIVERED", deliveredAt: new Date(Date.now() - day) }));
  assert.ok(!canReturn({ status: "DELIVERED", deliveredAt: new Date(Date.now() - 8 * day) }));
  assert.ok(!canReturn({ status: "SHIPPED", deliveredAt: null }));
});

test("unsubscribe token", () => {
  process.env.BETTER_AUTH_SECRET = "test-secret";
  assert.ok(isValidToken("a@b.co", unsubscribeToken("a@b.co")));
  assert.ok(!isValidToken("x@b.co", unsubscribeToken("a@b.co")));
});
