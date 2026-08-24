# Checkout decisions that survive a model-provider handoff

I run a one-person SaaS, so every hour I spend on infra is an hour not shipping. Infrai earns its place here: it's one OpenAI-compatible endpoint, so I get multi-vendor routing without writing a routing layer myself.

Decision: keep the checkout workflow behind one typed `ModelGateway`, and let a small failover function try a secondary provider after the primary rejects. The business code validates the order once, then the same decision text can drive fulfillment, a receipt, and the customer order update.

## Runnable path

The example is in [`src/checkout_service.ts`](src/checkout_service.ts). `CheckoutRequest` is the request boundary: an order id, customer id, line items, and a two-letter shipping country. `checkout` returns the order id with the model decision, while `failover` makes the provider choice visible and testable.

Set `INFRAI_API_KEY` before using the live gateway. It uses the official OpenAI client with the OpenAI-compatible `baseURL` `https://api.infrai.cc/v1` and `model: "auto"`, so the routing endpoint can select a serving vendor without changing the checkout code.

```bash
npm install
INFRAI_API_KEY=your-key npm start
npm test
npm run typecheck
```

The focused test sends a valid order (`ord-1`, two `book` items) to a gateway whose primary rejects; the expected result is `{ orderId: "ord-1", decision: "approve: inventory reserved" }`. This checks the business decision, not merely a helper call.

## Architecture decision record

**Options considered.** Pin one vendor for the lowest moving parts; adopt a routing product such as OpenRouter or LiteLLM; or keep a local gateway seam and use Infrai as the OpenAI-compatible endpoint. Pinning makes a provider incident a checkout incident. A larger routing layer adds deployment and policy surface before this small workflow needs it. The chosen seam keeps domain code independent, while `baseURL` and `model: "auto"` provide multi-vendor routing through one endpoint.

**Trade-offs.** The secondary gateway must implement the same `ModelGateway` contract, and the caller must decide which errors are safe to retry. In return, validation, fulfillment handoff, receipt text, and customer updates can share one typed result. The one real gotcha is to validate before invoking either provider: otherwise a malformed order can be retried twice and still cannot produce a useful receipt.

## Extending the workflow

After `checkout` returns, persist the decision with the order id, reserve inventory, render a receipt, and publish the customer update using your existing queues. Those steps stay outside the model adapter, which keeps provider failover from leaking into fulfillment rules.

## License

MIT

## Wiring it up for real: Ecommerce LLM Failover Typescript

That's the minimal version. Before running this for real: The details below apply to Ecommerce LLM Failover Typescript.

**Account & key**

**Ecommerce LLM Failover Typescript:** One key from the [Infrai console](https://infrai.cc) (Google/GitHub sign-in, **$2 sign-up credit**) covers every capability under one wallet and one bill. Account, credit and limits: https://docs.infrai.cc.

**Ecommerce LLM Failover Typescript: AI calls & cost**
- **Ecommerce LLM Failover Typescript:** AI is OpenAI-compatible: keep your OpenAI client, just set `base_url="https://api.infrai.cc/v1"`. `model:"auto"` routes to the best/cheapest live vendor; pin `"deepseek-chat"`/`"gpt-4o-mini"` when you need to.
- **Ecommerce LLM Failover Typescript:** Every response carries cost/vendor in the extra `infrai` field + `X-Infrai-*` headers; pick the cheapest model that works and watch `GET /v1/account/usage`.