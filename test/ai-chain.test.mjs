import test from "node:test"; import assert from "node:assert/strict";
import {buildEvidenceChain,verifyCitations} from "../src/evidence-chain.mjs";
import {buildGroundedPrompt,chooseRoute,PROVIDERS} from "../src/ai-router.mjs";
import {cosine,rankByEmbedding,BROWSER_MODELS} from "../src/browser-ai.mjs";
test("partial chain refuses missing links",()=>{const c=buildEvidenceChain({money:{detail:"$5",source:"FEC",retrieved:"2026-12-22"}});
 assert.equal(c.documented,1);assert.match(c.assessment,/cannot-confirm/);});
test("uncited number rejected, cited ok, unknown rejected",()=>{
 assert.equal(verifyCitations("Paid $5,000",["E1"]).ok,false);
 assert.equal(verifyCitations("Paid $5,000 [E1]",["E1"]).ok,true);
 assert.equal(verifyCitations("Paid $5 [E9]",["E1"]).ok,false);});
test("grounded prompt cites evidence, route defaults deterministic",()=>{
 assert.match(buildGroundedPrompt("who?",[{detail:"x",source:"FEC"}]),/\[E1\]/);
 assert.equal(chooseRoute({}),"deterministic-core");
 assert.equal(chooseRoute({browserModel:true}),"browser-transformers");});
test("embedding ranking + provider table no-spend",()=>{
 assert.equal(rankByEmbedding([1,0],[{vector:[0,1]},{vector:[1,0]}])[0].score,1);
 assert.ok(Math.abs(cosine([1,1],[1,1])-1)<1e-9);
 assert.ok(PROVIDERS.every(p=>p.cost.includes("$0")||p.cost.includes("free")));
 assert.ok(BROWSER_MODELS.embedding.id.includes("MiniLM"));});
