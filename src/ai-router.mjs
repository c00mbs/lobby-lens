// No-spend AI router. Order: browser model (free, private) -> free-tier
// provider if user supplies own key -> deterministic evidence core refusal.
// No key is bundled; no provider is called without explicit config.
export const PROVIDERS=Object.freeze([
 {id:"browser-transformers",cost:"$0, user device",key:false,privacy:"nothing leaves device"},
 {id:"groq-free",cost:"$0 free plan, rate-limited",key:true,privacy:"query+evidence sent to Groq"},
 {id:"cloudflare-workers-ai",cost:"10,000 neurons/day free, hard fail on Free plan",key:true,privacy:"sent to Cloudflare"},
 {id:"gemini-free",cost:"$0 free tier, per-project limits",key:true,privacy:"free tier content may improve Google products"},
 {id:"openrouter-free",cost:"$0 :free models, 50/day no purchase",key:true,privacy:"routed to underlying provider"},
 {id:"deterministic-core",cost:"$0",key:false,privacy:"local"}]);
export function buildGroundedPrompt(question,evidence){
  const ev=evidence.map((e,i)=>`[E${i+1}] ${e.detail} Source: ${e.source} Retrieved: ${e.retrieved??"unknown"}`).join("\n");
  return `Answer ONLY from evidence below. Cite every number as [E#]. If evidence cannot confirm, say cannot confirm. Never infer motive, bribery, or illegality.\nQuestion: ${question}\nEvidence:\n${ev||"(none loaded)"}`;
}
export function chooseRoute(config={}){
  if(config.browserModel) return "browser-transformers";
  if(config.providerKey&&config.provider) return config.provider;
  return "deterministic-core";
}
