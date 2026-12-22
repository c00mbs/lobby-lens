// Browser AI via Transformers.js (Apache-2.0). Lazy-loaded only on user click,
// with download-size warning in UI. Embeddings first (tens of MB, MiniLM);
// small LLM optional on WebGPU. WASM fallback. Nothing leaves the device.
export const BROWSER_MODELS=Object.freeze({
 embedding:{id:"Xenova/all-MiniLM-L6-v2",task:"feature-extraction",note:"small, CPU/WASM ok"},
 llm:{id:"onnx-community/Qwen2.5-0.5B-Instruct",task:"text-generation",note:"hundreds MB, WebGPU preferred, explicit opt-in"}});
export async function loadBrowserPipeline(kind,onProgress){
  const {pipeline}=await import("https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2");
  const m=BROWSER_MODELS[kind]; if(!m) throw new Error("unknown model kind");
  const device=(typeof navigator!=="undefined"&&navigator.gpu&&await navigator.gpu.requestAdapter())?"webgpu":"wasm";
  return {pipe:await pipeline(m.task,m.id,{device,dtype:kind==="llm"?"q4":"q8",progress_callback:onProgress}),device,model:m.id};
}
export function cosine(a,b){let d=0,na=0,nb=0;for(let i=0;i<a.length;i++){d+=a[i]*b[i];na+=a[i]**2;nb+=b[i]**2;}
 return na&&nb?d/Math.sqrt(na*nb):0;}
export function rankByEmbedding(queryVec,docs){return docs.map(d=>({doc:d,score:cosine(queryVec,d.vector)}))
 .sort((x,y)=>y.score-x.score);}
