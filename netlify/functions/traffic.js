// BAIA — funzione traffico (approccio A: punti-sentinella)
// Interroga TomTom Traffic Flow su pochi punti fissi e restituisce lo stato dei corridoi.
// La chiave API resta qui (server-side), non arriva mai al browser.

// Punti-sentinella: una coordinata sulla tratta rappresentativa di ogni corridoio.
// L'indice DEVE combaciare con l'ordine dei corridoi in index.html (0..3).
const SENTINELS = [
  { corridor: 0, name: "Genova città",       lat: 44.4010, lon: 8.9450 }, // Corso Italia / lungomare
  { corridor: 1, name: "A12 Golfo Paradiso", lat: 44.3630, lon: 9.1430 }, // A12 presso Recco
  { corridor: 2, name: "A12 Tigullio",       lat: 44.3490, lon: 9.2300 }, // A12 presso Rapallo
  { corridor: 3, name: "A12 Sestri Levante", lat: 44.2780, lon: 9.3900 }, // A12 presso Sestri
];

// Soglia: rapporto velocità attuale / velocità libera → stato 0/1/2
function stateFromRatio(ratio, roadClosure) {
  if (roadClosure) return 2;
  if (ratio >= 0.80) return 0; // scorrevole
  if (ratio >= 0.55) return 1; // rallentato
  return 2;                    // in coda
}

// Cache in memoria (persiste finché l'istanza della function resta calda)
let CACHE = { ts: 0, data: null };
const TTL_MS = 10 * 60 * 1000; // 10 minuti

async function fetchSentinel(key, s) {
  const url = `https://api.tomtom.com/traffic/services/4/flowSegmentData/absolute/10/json`
    + `?key=${encodeURIComponent(key)}&point=${s.lat},${s.lon}&unit=KMPH`;
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(6000) });
    if (!r.ok) return { corridor: s.corridor, state: null, error: `HTTP ${r.status}` };
    const j = await r.json();
    const d = j.flowSegmentData;
    if (!d || typeof d.currentSpeed !== "number" || typeof d.freeFlowSpeed !== "number") {
      return { corridor: s.corridor, state: null, error: "no data" };
    }
    const ratio = d.freeFlowSpeed > 0 ? d.currentSpeed / d.freeFlowSpeed : 1;
    return {
      corridor: s.corridor,
      name: s.name,
      state: stateFromRatio(ratio, d.roadClosure === true || d.roadClosure === "true"),
      currentSpeed: d.currentSpeed,
      freeFlowSpeed: d.freeFlowSpeed,
      confidence: d.confidence ?? null,
    };
  } catch (e) {
    return { corridor: s.corridor, state: null, error: String(e && e.name || e) };
  }
}

export default async (request) => {
  const key = process.env.TOMTOM_API_KEY;
  const headers = {
    "Content-Type": "application/json",
    "Cache-Control": "public, max-age=300",
    "Access-Control-Allow-Origin": "*",
  };

  if (!key) {
    return new Response(JSON.stringify({ ok: false, error: "missing_key", corridors: [] }),
      { status: 500, headers });
  }

  // Cache calda?
  if (CACHE.data && (Date.now() - CACHE.ts) < TTL_MS) {
    return new Response(JSON.stringify({ ok: true, cached: true, ...CACHE.data }), { headers });
  }

  const results = await Promise.all(SENTINELS.map((s) => fetchSentinel(key, s)));
  const corridors = results
    .sort((a, b) => a.corridor - b.corridor)
    .map((r) => ({
      corridor: r.corridor,
      name: r.name || null,
      state: r.state,                    // 0|1|2, oppure null se non disponibile
      currentSpeed: r.currentSpeed ?? null,
      freeFlowSpeed: r.freeFlowSpeed ?? null,
      confidence: r.confidence ?? null,
      error: r.error || null,
    }));

  const payload = { updatedAt: new Date().toISOString(), corridors };
  CACHE = { ts: Date.now(), data: payload };

  return new Response(JSON.stringify({ ok: true, cached: false, ...payload }), { headers });
};
