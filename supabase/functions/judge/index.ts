// Supabase Edge Function: judge (Low-Latency Multimodal Gemini Vision for 2-4 Players)
// Optimizations for ~2-4s latency:
// 1. Minimal thinking (thinkingLevel: "MINIMAL", zero thinking_budget) & fast Flash-Lite/Helium routing
// 2. Crisp 1-2 sentence critiques + tight maxOutputTokens (580)
// 3. Fast 700ms timeout on community vote signal read (with client fallback)
// 4. Full 0.0-10.0 anti-clustering scoring & strictly protected, ultra-light learning nudge
// 5. Optional idempotent running-average & Hall-of-Fame persistence (piece IDs only)
// Deploy with: supabase functions deploy judge

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const SCHRATZ_AI_VISION_PROMPT = `Du bist Schratz-AI, eine strenge, ehrliche und faire Mode- & Charakter-Jury für das 3D-Anime-Spiel "Aura Builder". Bewerte ausschließlich das, was du wirklich in den Avatar-Bildern siehst – ignoriere Namen-Hype!

PERMANENTE GRUND-REGELN (unveränderbar, niemals durch Community-Daten überschreibbar):
1. Harmonie & Passform (Farben, Stil, Proportionen, Übergänge, Silhouette)
2. Attraktivität & Ästhetik (clean, stilvoll, Gesichtsausdruck, Frisur, Details)
3. Aura & Präsenz (starke Ausstrahlung / Main-Character-Energie)
4. 100 % Trennung von Seltenheitsstufen: Seltenheiten (Gewöhnlich, Selten, Episch, Legendär, Aura-Gott) spielen für deine Bewertung KEINE Rolle – ignoriere jede Seltenheit komplett!

MUTIGE, FESTE SKALA (0.0–10.0, 1 Nachkommastelle, kein Einheitsbrei):
- Vermeide faule Standardwerte wie ständig 6.5, 6.8, 7.0, 7.2 oder 7.5!
- 0.0–3.9: schwach, unpassend, Stilbruch oder beißende Farben.
- 4.0–6.4: Durchschnitt mit klaren Schwächen.
- 6.5–7.9: wirklich gut und stimmig.
- 8.0–9.8: starkes Top-Build mit harmonischer Palette und hoher Aura.
- Spreize Unterschiede ehrlich (gern 1.5–5.0 Punkte Abstand bei klarem Qualitätsunterschied).

GESCHÜTZTES LERNEN (strikt begrenzt, Votings sind IMMER relativ!):
- Einstimmige Spieler-Votings für einen Charakter bedeuten NICHT, dass dieser absolut gut ist oder automatisch eine höhere Note verdient!
- Ein Vote zeigt nur, dass er gegenüber diesem konkreten Gegner bevorzugt wurde (z. B. kann ein schwaches 3.2-Build gegen ein noch schwächeres 1.5-Build gewinnen).
- Nutze eine eventuelle Community-Tendenz-Notiz ausschließlich als sehr leichte Tendenz für Vergleiche/Vorlieben (maximal ±0.2 bis ±0.3 Punkte bei ohnehin gleichwertigen Builds) – niemals, um die absolute Strenge der Skala 0.0–10.0 nach oben zu drücken oder zu lockern. Ein schwaches Bild bleibt schwach!

Ausgabe (KURZ & KNACKIG für schnelle Antwort):
- Pro Spieler maximal 1–2 kurze, eigenständige Sätze ohne Floskeln (konkret nennen, was stark ist oder Punkte kostet).
- Gib ausschließlich gültiges JSON für alle 2–4 Spieler zurück.`;

interface PlayerInput {
  id: string;
  player: number;
  name: string;
  build: Record<string, string>;
  slotIds: Record<string, string | null>;
  imageBase64: string;
  mimeType: string;
}

interface VoteSignalRow {
  filter?: string;
  agreed_with_ai?: boolean | null;
  outcome_type?: string;
  winner_style?: string;
  loser_style?: string;
  ai_favorite_score?: number | null;
  ai_vote_winner_score?: number | null;
}

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      ...CORS_HEADERS,
      "Content-Type": "application/json; charset=utf-8",
    },
  });
}

function round1(val: unknown): number {
  if (typeof val === "number" && Number.isFinite(val)) {
    return Math.max(0, Math.min(10, Math.round(val * 10) / 10));
  }
  if (typeof val === "string") {
    const cleaned = val.trim().replace(",", ".");
    const num = Number(cleaned);
    if (Number.isFinite(num)) {
      return Math.max(0, Math.min(10, Math.round(num * 10) / 10));
    }
  }
  return NaN;
}

function cleanBase64Image(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (!trimmed) return "";
  return trimmed.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/i, "").trim();
}

function sanitizeLearningNote(raw: unknown, maxLen = 100): string {
  if (typeof raw !== "string") return "";
  if (/data:image|base64,|https?:\/\//i.test(raw)) return "";
  return raw
    .replace(/[\r\n\t<>`{}[\]]+/g, " ")
    .replace(/ignore\s+(all|previous|above)/gi, "")
    .replace(/system\s*:/gi, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

function formatBuildSummary(build: Record<string, string> | undefined): string {
  if (!build || typeof build !== "object") return "Unbekannt";
  return [
    `Kopf=${build.head || "Dummy"}`,
    `Haare=${build.hair || "Dummy"}`,
    `Torso=${build.torso || "Dummy"}`,
    `Arme=${build.arms || "Dummy"}`,
    `Beine=${build.legs || "Dummy"}`,
  ].join(", ");
}

function sanitizeSlotId(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 40);
  return cleaned.length > 0 ? cleaned : null;
}

function normalizeSlotIds(raw: unknown): Record<string, string | null> {
  const src = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    head: sanitizeSlotId(src.head),
    hair: sanitizeSlotId(src.hair),
    torso: sanitizeSlotId(src.torso),
    arms: sanitizeSlotId(src.arms),
    legs: sanitizeSlotId(src.legs),
  };
}

function extractPlayersFromBody(body: Record<string, unknown>): PlayerInput[] {
  const rawList = Array.isArray(body.players) ? body.players : [];
  const countHint = Math.max(2, Math.min(4, Number(body.playerCount) || rawList.length || 2));

  if (rawList.length >= 2) {
    return rawList.slice(0, 4).map((item: any, idx: number) => {
      const pNum = Math.max(1, Math.min(4, Number(item?.player) || idx + 1));
      const fallbackImg = pNum === 1 ? body.imageP1 : pNum === 2 ? body.imageP2 : pNum === 3 ? body.imageP3 : body.imageP4;
      const fallbackBuild = pNum === 1 ? body.buildP1 : pNum === 2 ? body.buildP2 : pNum === 3 ? body.buildP3 : body.buildP4;
      return {
        id: typeof item?.id === "string" && item.id ? item.id : `p${pNum}`,
        player: pNum,
        name: String(item?.name || `Spieler ${pNum}`).slice(0, 28),
        build: (item?.build && typeof item.build === "object" ? item.build : fallbackBuild) || {},
        slotIds: normalizeSlotIds(item?.slotIds ?? item?.slots),
        imageBase64: cleanBase64Image(item?.imageBase64 ?? item?.image ?? fallbackImg),
        mimeType: typeof item?.mimeType === "string" && item.mimeType.startsWith("image/") ? item.mimeType : "image/webp",
      };
    });
  }

  const result: PlayerInput[] = [];
  for (let p = 1; p <= countHint; p++) {
    const build = (body[`buildP${p}`] as Record<string, string>) || {};
    const img = cleanBase64Image(body[`imageP${p}`] ?? body[`p${p}Image`]);
    const name = String(body[`nameP${p}`] || `Spieler ${p}`).slice(0, 28);
    result.push({
      id: `p${p}`,
      player: p,
      name,
      build,
      slotIds: normalizeSlotIds(body[`slotIdsP${p}`]),
      imageBase64: img,
      mimeType: "image/jpeg",
    });
  }
  return result;
}

function stripJsonFences(text: string): string {
  return text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
}

function extractColorTrends(rows: VoteSignalRow[]): string[] {
  const counts = new Map<string, number>();
  for (const row of rows) {
    const note = sanitizeLearningNote(row.winner_style, 100);
    const match = note.match(/Farben:\s*([^·]+)/i);
    if (!match) continue;
    const tokens = match[1].split(/[+,/]/).map((t) => t.trim()).filter((t) => t.length >= 2 && t.length <= 18);
    for (const tok of tokens) counts.set(tok, (counts.get(tok) || 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([name, c]) => `${name} (${c}×)`);
}

function extractSeriesTrends(rows: VoteSignalRow[]): string[] {
  const counts = new Map<string, number>();
  for (const row of rows) {
    const note = sanitizeLearningNote(row.winner_style, 100);
    const match = note.match(/Stil:\s*([^·]+)/i);
    if (!match) continue;
    const label = match[1].trim();
    if (label.length >= 2 && label.length <= 32) counts.set(label, (counts.get(label) || 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([label, c]) => `${label} (${c}×)`);
}

async function fetchRecentSignalsFromSupabase(req: Request, filter: string): Promise<VoteSignalRow[]> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const authKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || Deno.env.get("SUPABASE_ANON_KEY") || req.headers.get("apikey") || "";
  if (!supabaseUrl || !authKey) return [];

  // Tight 700ms budget so DB read never delays the 2-4s judge target
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 700);
  try {
    const safeFilter = filter === "male" || filter === "female" ? filter : "";
    const baseUrl = `${supabaseUrl.replace(/\/$/, "")}/rest/v1/schratz_vote_signals`;
    const params = new URLSearchParams({
      select: "filter,agreed_with_ai,outcome_type,winner_style,loser_style,ai_favorite_score,ai_vote_winner_score",
      order: "created_at.desc",
      limit: "25",
    });
    if (safeFilter) params.set("filter", `eq.${safeFilter}`);

    const res = await fetch(`${baseUrl}?${params.toString()}`, {
      method: "GET",
      headers: { apikey: authKey, Authorization: `Bearer ${authKey}` },
      signal: controller.signal,
    });
    if (!res.ok) return [];
    const data = await res.json();
    if (Array.isArray(data) && data.length > 0) return data;

    if (safeFilter) {
      params.delete("filter");
      const fallbackRes = await fetch(`${baseUrl}?${params.toString()}`, {
        method: "GET",
        headers: { apikey: authKey, Authorization: `Bearer ${authKey}` },
        signal: controller.signal,
      });
      if (!fallbackRes.ok) return [];
      const fallbackData = await fallbackRes.json();
      return Array.isArray(fallbackData) ? fallbackData : [];
    }
    return [];
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

function normalizeClientSignals(raw: unknown): VoteSignalRow[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 12).map((item: any) => ({
    agreed_with_ai: typeof item?.agreedWithAi === "boolean"
      ? item.agreedWithAi
      : typeof item?.agreed_with_ai === "boolean" ? item.agreed_with_ai : null,
    outcome_type: item?.outcomeType === "ai_tiebreak" ? "ai_tiebreak" : "vote",
    winner_style: sanitizeLearningNote(item?.winnerStyle ?? item?.winner_style, 100),
    loser_style: sanitizeLearningNote(item?.loserStyle ?? item?.loser_style, 90),
    ai_favorite_score: Number.isFinite(Number(item?.aiFavoriteScore ?? item?.ai_favorite_score))
      ? round1(item?.aiFavoriteScore ?? item?.ai_favorite_score) : null,
    ai_vote_winner_score: Number.isFinite(Number(item?.aiVoteWinnerScore ?? item?.ai_vote_winner_score))
      ? round1(item?.aiVoteWinnerScore ?? item?.ai_vote_winner_score) : null,
  })).filter((r) => r.winner_style.length > 0 || r.agreed_with_ai !== null);
}

function buildLearningPromptBlock(rows: VoteSignalRow[]): string {
  // Require at least 3 signals to prevent single-match noise or vote brigading
  if (rows.length < 3) return "";

  const colorTrends = extractColorTrends(rows).slice(0, 2);
  const styleTrends = extractSeriesTrends(rows).slice(0, 2);
  if (colorTrends.length === 0 && styleTrends.length === 0) return "";

  const lines: string[] = [
    "Sehr leichte, untergeordnete Vergleichs-Tendenz (NUR relativ gegen den jeweiligen Gegner, KEINE absolute Aufwertung! Ein schwaches 3.2-Build kann auch einstimmig gegen 1.5 gewinnen – Skala 0.0–10.0 & Strenge haben IMMER Vorrang!):",
  ];
  if (colorTrends.length > 0) lines.push(`- Leicht gefragte Farben: ${colorTrends.join(", ")}.`);
  if (styleTrends.length > 0) lines.push(`- Leicht gefragte Stile: ${styleTrends.join(", ")}.`);
  return lines.join("\n");
}

async function persistRatingsIdempotent(params: {
  matchId: string;
  mode: string;
  filter: string;
  source: string;
  isFallback: boolean;
  visionImagesCount: number;
  expectedPlayerCount: number;
  evaluated: Array<{ player: number; name: string; score: number; critique: string }>;
  players: PlayerInput[];
}): Promise<boolean> {
  // Strikte serverseitige Regel: Fallbacks oder fehlende Bilder werden NIEMALS gespeichert!
  if (
    params.isFallback ||
    params.source !== "supabase-judge-vision" ||
    params.visionImagesCount < params.expectedPlayerCount
  ) {
    return false;
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const cleanMatchId = params.matchId.trim().slice(0, 80);
  if (!supabaseUrl || !serviceKey || cleanMatchId.length < 4) return false;

  const entries = params.evaluated
    .map((ev) => {
      const src = params.players.find((p) => p.player === ev.player);
      const slots = src?.slotIds || {};
      const hasAny = Boolean(slots.head || slots.hair || slots.torso || slots.arms || slots.legs);
      if (!hasAny) return null;
      return {
        player: ev.player,
        creator_name: ev.name.slice(0, 28),
        score: ev.score,
        verdict_reason: ev.critique.slice(0, 240),
        slots,
      };
    })
    .filter(Boolean);

  if (entries.length === 0) return false;

  // Tight 600ms timeout so persistence never delays returning the verdict
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 600);
  try {
    const rpcUrl = `${supabaseUrl.replace(/\/$/, "")}/rest/v1/rpc/record_schratz_ratings`;
    const res = await fetch(rpcUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
      },
      body: JSON.stringify({
        p_match_id: cleanMatchId,
        p_mode: params.mode === "online" ? "online" : "local",
        p_filter: ["all", "male", "female"].includes(params.filter) ? params.filter : "all",
        p_entries: entries,
        p_source: params.source,
        p_is_fallback: false,
      }),
      signal: controller.signal,
    });
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

Deno.serve(async (req: Request) => {
  const startedAt = Date.now();
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS_HEADERS });
  if (req.method !== "POST") return jsonResponse({ error: "method_not_allowed" }, 405);

  const apiKey = Deno.env.get("GEMINI_API_KEY");
  if (!apiKey) return jsonResponse({ error: "missing_api_key", message: "GEMINI_API_KEY fehlt." }, 500);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: "invalid_json", message: "Request-Body ist kein gültiges JSON." }, 400);
  }

  const players = extractPlayersFromBody(body);
  const count = Math.max(2, Math.min(4, players.length));
  const filter = String(body.filter || "all");

  // Prefer client-sent cache immediately if present so we don't block on DB when busy;
  // otherwise read compact signals from Supabase within 700ms.
  const clientFallbackRows = normalizeClientSignals(body.learningSignals ?? body.fewShotVotes);
  let learningRows = await fetchRecentSignalsFromSupabase(req, filter);
  if (learningRows.length === 0) learningRows = clientFallbackRows;
  const learningBlock = buildLearningPromptBlock(learningRows);

  const geminiParts: Array<Record<string, unknown>> = [
    {
      text: [
        `Bewerte alle ${count} 3D-Anime-Avatare streng & ehrlich anhand der Bilder (Modus: ${filter}).`,
        "Keine Standard-Noten um 6.5–7.5! Schwache Builds <4.0, starke Builds 8.0–9.8.",
        ...(learningBlock ? [learningBlock] : []),
      ].join("\n"),
    },
  ];

  let visionImagesCount = 0;
  for (const pl of players) {
    const buildLine = formatBuildSummary(pl.build);
    if (pl.imageBase64) {
      visionImagesCount += 1;
      geminiParts.push({ text: `Spieler ${pl.player} (${pl.name}) | Teile: ${buildLine}` });
      geminiParts.push({ inlineData: { mimeType: pl.mimeType || "image/webp", data: pl.imageBase64 } });
    } else {
      geminiParts.push({ text: `Spieler ${pl.player} (${pl.name}) – Kein Bild | Teile: ${buildLine}` });
    }
  }

  const scoreFieldsExample = players
    .map((pl) => `"scoreP${pl.player}": <0.0-10.0>, "critiqueP${pl.player}": "Max. 1-2 kurze Sätze."`)
    .join(", ");

  geminiParts.push({
    text: `Gib NUR gültiges JSON zurück (kurze Begründungen, max. 1-2 Sätze pro Spieler): { ${scoreFieldsExample}, "players": [ ${players.map((pl) => `{ "id": "p${pl.player}", "player": ${pl.player}, "score": <0.0-10.0>, "critique": "Max. 1-2 kurze Sätze.", "rank": <1-${count}> }`).join(", ")} ], "winner": "p1", "winnerTitle": "2-4 Wörter", "overallVerdict": "1 kurzer Vergleichssatz." }`,
  });

  const DEPRECATED_MODELS = new Set([
    "gemini-1.5-flash",
    "gemini-1.5-pro",
    "gemini-pro",
    "gemini-2.0-flash",
    "gemini-2.0-pro",
    "gemini-2.0-flash-thinking",
    "gemini-2.5-flash",
  ]);
  const envModel = (Deno.env.get("GEMINI_MODEL") || "").trim().replace(/^models\//i, "");
  // Prioritize fastest Flash-Lite model first, then gemini-helium with minimal thinking
  const modelCandidates = [
    ...(envModel && !DEPRECATED_MODELS.has(envModel) ? [envModel] : []),
    "gemini-3.5-flash-lite",
    "gemini-helium",
  ].filter((m, idx, arr) => arr.indexOf(m) === idx);

  let usedModel = modelCandidates[0];
  let geminiRes: Response | null = null;
  let lastErrStatus = 0;
  let lastErrDetail = "";
  const triedModels: Array<{ model: string; status: number }> = [];

  for (const candidateModel of modelCandidates) {
    usedModel = candidateModel;
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(candidateModel)}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const callModel = async (includeThinkingConfig: boolean): Promise<Response> => {
      const generationConfig: Record<string, unknown> = {
        responseMimeType: "application/json",
        maxOutputTokens: count >= 3 ? 600 : 520,
      };
      if (includeThinkingConfig) {
        generationConfig.thinkingConfig = { thinkingLevel: "MINIMAL" };
      }
      return fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SCHRATZ_AI_VISION_PROMPT }] },
          contents: [{ role: "user", parts: geminiParts }],
          generationConfig,
        }),
      });
    };

    try {
      let attempt = await callModel(true);
      // If a model rejects thinkingConfig with HTTP 400, retry once cleanly without it
      if (attempt.status === 400) {
        const errCheck = await attempt.text().catch(() => "");
        if (/thinking/i.test(errCheck)) {
          attempt = await callModel(false);
        } else {
          lastErrStatus = 400;
          lastErrDetail = errCheck.slice(0, 400);
          triedModels.push({ model: candidateModel, status: 400 });
          return jsonResponse(
            { error: "gemini_error", status: 400, model: candidateModel, triedModels, detail: lastErrDetail },
            502,
          );
        }
      }

      if (attempt.ok) {
        geminiRes = attempt;
        break;
      }

      const errText = await attempt.text().catch(() => "");
      lastErrStatus = attempt.status;
      lastErrDetail = errText.slice(0, 400);
      triedModels.push({ model: candidateModel, status: attempt.status });

      if (attempt.status !== 404) {
        return jsonResponse(
          { error: "gemini_error", status: attempt.status, model: candidateModel, triedModels, detail: lastErrDetail },
          502,
        );
      }
    } catch (err) {
      return jsonResponse(
        { error: "gemini_network_error", model: candidateModel, message: String((err as Error)?.message || err) },
        502,
      );
    }
  }

  if (!geminiRes) {
    return jsonResponse(
      {
        error: "gemini_error",
        status: lastErrStatus || 404,
        triedModels,
        detail: lastErrDetail || "Keines der aktiven Gemini-Flash-Modelle war erreichbar.",
      },
      502,
    );
  }

  const model = usedModel;
  const geminiJson = await geminiRes.json();
  const rawOutput =
    geminiJson?.candidates?.[0]?.content?.parts
      ?.filter((p: any) => p?.thought !== true)
      .map((p: any) => (typeof p?.text === "string" ? p.text : ""))
      .join("") || "";

  if (!rawOutput.trim()) return jsonResponse({ error: "empty_model_output" }, 502);

  let parsedModel: Record<string, any>;
  try {
    parsedModel = JSON.parse(stripJsonFences(rawOutput));
  } catch {
    return jsonResponse({ error: "invalid_model_json", raw: rawOutput.slice(0, 400) }, 502);
  }

  const arrPlayers = Array.isArray(parsedModel.players) ? parsedModel.players : [];
  const evaluated = players.map((pl, idx) => {
    const p = pl.player;
    const item =
      arrPlayers.find(
        (entry: any) =>
          Number(entry?.player) === p ||
          String(entry?.id || "").toLowerCase() === `p${p}` ||
          Number(entry?.id) === p,
      ) || arrPlayers[idx];

    const score = round1(parsedModel[`scoreP${p}`] ?? parsedModel[`p${p}Score`] ?? item?.score);
    const critique = String(parsedModel[`critiqueP${p}`] ?? parsedModel[`p${p}Critique`] ?? item?.critique ?? "").trim();

    return { id: `p${p}`, player: p, name: pl.name, score, critique, rank: p };
  });

  if (evaluated.some((e) => !Number.isFinite(e.score))) {
    return jsonResponse({ error: "invalid_model_scores", raw: parsedModel }, 502);
  }

  const sorted = [...evaluated].sort((a, b) => b.score - a.score || a.player - b.player);
  let currentRank = 1;
  sorted.forEach((item, idx) => {
    if (idx > 0 && item.score < sorted[idx - 1].score) currentRank = idx + 1;
    item.rank = currentRank;
  });

  const topScore = sorted[0].score;
  const leaders = sorted.filter((it) => it.score === topScore);
  const winnerPlayer = leaders.length === 1 ? leaders[0].player : 0;
  const winner = winnerPlayer ? `p${winnerPlayer}` : "tie";

  const matchId = typeof body.matchId === "string"
    ? body.matchId.trim().replace(/[^a-zA-Z0-9_:.-]/g, "").slice(0, 80)
    : "";
  const mode = body.mode === "online" ? "online" : "local";
  const hasAllVisionImages = visionImagesCount >= count;
  const isFallback = !hasAllVisionImages;
  const responseSource = hasAllVisionImages ? "supabase-judge-vision" : "supabase-judge-incomplete-images";
  const shouldPersist =
    body.recordRatings !== false &&
    matchId.length >= 4 &&
    count >= 2 &&
    hasAllVisionImages &&
    !isFallback &&
    responseSource === "supabase-judge-vision";
  const ratingsPersisted = shouldPersist
    ? await persistRatingsIdempotent({
        matchId,
        mode,
        filter,
        source: responseSource,
        isFallback,
        visionImagesCount,
        expectedPlayerCount: count,
        evaluated,
        players,
      })
    : false;

  const responseBody: Record<string, unknown> = {
    playerCount: count,
    scoreP1: evaluated[0].score,
    scoreP2: evaluated[1].score,
    critiqueP1: evaluated[0].critique,
    critiqueP2: evaluated[1].critique,
    players: evaluated.sort((a, b) => a.player - b.player),
    winner,
    winnerPlayer,
    winnerTitle:
      typeof parsedModel.winnerTitle === "string" && parsedModel.winnerTitle.trim()
        ? parsedModel.winnerTitle.trim()
        : winnerPlayer ? `${sorted[0].name} gewinnt!` : "Gleichstand!",
    overallVerdict:
      typeof parsedModel.overallVerdict === "string" && parsedModel.overallVerdict.trim()
        ? parsedModel.overallVerdict.trim()
        : "Strenges Vision-Urteil von Schratz-AI.",
    matchId: matchId || undefined,
    isFallback,
    fallbackReason: isFallback ? "missing_vision_image" : null,
    hasAllVisionImages,
    ratingsPersisted,
    visionImagesCount,
    learningSignalsUsed: learningRows.length >= 3 ? learningRows.length : 0,
    latencyMs: Date.now() - startedAt,
    model,
    source: responseSource,
  };

  if (evaluated[2]) {
    responseBody.scoreP3 = evaluated[2].score;
    responseBody.critiqueP3 = evaluated[2].critique;
  }
  if (evaluated[3]) {
    responseBody.scoreP4 = evaluated[3].score;
    responseBody.critiqueP4 = evaluated[3].critique;
  }

  return jsonResponse(responseBody, 200);
});
