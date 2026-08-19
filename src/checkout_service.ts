import OpenAI from "openai";
import { z } from "zod";

export const CheckoutRequest = z.object({
  orderId: z.string().min(1),
  customerId: z.string().min(1),
  items: z.array(z.object({ sku: z.string().min(1), quantity: z.number().int().positive() })).min(1),
  shippingCountry: z.string().length(2)
});
export type CheckoutInput = z.infer<typeof CheckoutRequest>;

export type ModelGateway = (input: CheckoutInput) => Promise<string>;

export function failover(primary: ModelGateway, secondary: ModelGateway): ModelGateway {
  return async (input) => {
    try {
      return await primary(input);
    } catch (firstError) {
      try {
        return await secondary(input);
      } catch {
        throw new Error(`checkout model failure after two providers: ${String(firstError)}`);
      }
    }
  };
}

export function makeInfraiGateway(): ModelGateway {
  const apiKey = process.env.INFRAI_API_KEY;
  if (!apiKey) throw new Error("INFRAI_API_KEY is required");
  const client = new OpenAI({ apiKey, baseURL: "https://api.infrai.cc/v1" });
  return async (input) => {
    const response = await client.chat.completions.create({
      model: "auto",
      messages: [
        { role: "system", content: "Return a concise checkout decision for the supplied order." },
        { role: "user", content: JSON.stringify(input) }
      ]
    });
    return response.choices[0]?.message.content ?? "";
  };
}

export async function checkout(body: unknown, gateway: ModelGateway): Promise<{ orderId: string; decision: string }> {
  const input = CheckoutRequest.parse(body);
  return { orderId: input.orderId, decision: await gateway(input) };
}

if (process.argv[1]?.endsWith("checkout_service.ts")) {
  const sample: CheckoutInput = { orderId: "ord-100", customerId: "cus-7", items: [{ sku: "shoe-42", quantity: 1 }], shippingCountry: "US" };
  checkout(sample, makeInfraiGateway()).then(console.log).catch((error) => { console.error(error.message); process.exitCode = 1; });
}
