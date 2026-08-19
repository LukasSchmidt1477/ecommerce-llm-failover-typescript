import test from "node:test";
import assert from "node:assert/strict";
import { checkout, failover } from "../src/checkout_service.js";

test("checkout uses the secondary model when the first provider rejects", async () => {
  const primary = async () => { throw new Error("primary unavailable"); };
  const secondary = async () => "approve: inventory reserved";
  const result = await checkout(
    { orderId: "ord-1", customerId: "cus-1", items: [{ sku: "book", quantity: 2 }], shippingCountry: "DE" },
    failover(primary, secondary)
  );
  assert.deepEqual(result, { orderId: "ord-1", decision: "approve: inventory reserved" });
});
