# Lobby Lens no-spend AI loop (checked 2026-12-22)

## The loop
1. **Browser model first ($0 forever):** Transformers.js (Apache-2.0) MiniLM embeddings for semantic evidence retrieval on-device (WASM/WebGPU), optional small Qwen2.5-0.5B q4 LLM behind explicit download opt-in. Private, no key, no quota. Cost = first download (embeddings tens of MB; LLM hundreds MB).
2. **Free-tier API fallback (user's own key, never bundled):** Groq Free (no card; 10 RPM/100 RPD/8K TPM/200K TPD per chat model incl. gpt-oss-120b, read 2026-12-22) → Cloudflare Workers AI (10,000 neurons/day free, hard-fail on Free plan = cannot overspend) → OpenRouter :free (20 RPM, 50/day, no purchase) → Gemini free (per-project limits in AI Studio; free-tier content may improve Google products — disclose, avoid for sensitive queries).
3. **Deterministic evidence core always:** exact match, arithmetic, Evidence Chain grading, citation verifier rejecting uncited numbers/unknown citations. Model proposes, receipts decide.

## Not free / traps
- Hugging Face Inference Providers: free accounts get **no** monthly credits (ended Oct/Nov 2026); PRO $9/mo includes $2. Hub model downloads + ZeroGPU 5 min/day remain free. Use HF as model host, not inference API.
- GitHub Student Pack (Stephanie approved 2026-11-22): Copilot Student, Pro, Codespaces 180h, Azure $100 (18+, no card), Heroku $13/mo×24, MongoDB $50. Azure credit is finite — reserve, don't build core on it. Copilot is dev tool, not product inference.
- Never multi-account to evade limits (Groq AUP forbids); one account per provider, respect 429s.

## Architecture
Question → embedding retrieval over sourced evidence records → grounded prompt ([E#] citations) → browser LLM or free API → citation verifier → Evidence Chain (Money/Access/Policy/Action/Assessment) → answer or cannot-confirm. Cache answers by evidence hash; precompute embeddings at build time in GitHub Actions (free for public repos).

## Staging implemented
src/evidence-chain.mjs, src/ai-router.mjs, src/browser-ai.mjs, test/ai-chain.test.mjs. Not pushed; Stephanie go required. UI wiring + download-warning opt-in next.
