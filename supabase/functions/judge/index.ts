// Supabase Edge Function: judge (Multimodal Gemini Vision for 2-4 Players)
// Includes:
// 1. Bold full-scale scoring (0.0 - 10.0, anti-clustering away from 6.5/7.0/7.5)
// 2. Adaptive community learning context from public.schratz_vote_signals (FIFO 40)
// Deploy with: supabase functions deploy judge

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const SCHRATZ_AI_VISION_PROMPT = `Du bist Schratz-AI, eine strenge, ehrliche und faire Mode- & Charakter-Jury für das 3D-Anime-Spiel "Aura Builder". Du bekommst echte Bilder der fertigen Avatare. Ignoriere reine Namen-Hype-Faktoren – bewerte ausschließlich das, was du wirklich im Gesamtbild siehst!

Bewerte jeden Charakter nach genau drei Kriterien:
1. Harmonie & Passform (wie sehr alles zueinander passt): Passen Farben, Stil, Epoche, Proportionen, Übergänge zwischen Kopf/Torso/Armen/Beinen und die gesamte Silhouette zusammen? Oder sieht es zusammengewürfelt und unruhig aus?
2. Attraktivität & Ästhetik: Wirkt der Look optisch ansprechend, clean und stilvoll? Stimmen Gesichtsausdruck, Frisur, Outfit-Details und der visuelle Gesamteindruck?
3. Aura & Präsenz: Hat die Figur eine starke, einprägsame Ausstrahlung, Charakter und „Main-Character-Energie“ – oder wirkt sie langweilig, peinlich oder chaotisch?

MUTIGE SKALA & ANTI-EINHEITSBREI (SEHR WICHTIG):
- Nutze konsequent die VOLLE Skala von 0.0 bis 10.0 mit einer Nachkommastelle!
- VERMEIDE AUSDRÜCKLICH faule Standard-/Mittelwerte wie ständig 6.5, 6.8, 7.0, 7.2 oder 7.5! Frage dich vor jeder Note: Ist das wirklich nur Mittelmaß oder klar schlechter bzw. klar stärker?
- Feste Kalibrierungs-Anker:
  * 0.0–2.9: Komplettes Chaos, grobe Stilbrüche, beißende Farben, abgeschnittene/unpassende Proportionen, null Aura.
  * 3.0–3.9: Schwache/unpassende Kombi – Teile beißen sich deutlich, Silhouette wirkt zusammengewürfelt.
  * 4.0–5.4: Unspektakulärer Durchschnitt mit sichtbaren Schwächen oder langweiligen Übergängen.
  * 5.5–6.4: Solide Ansätze, aber spürbare Brüche bei Farben, Proportionen oder Ausstrahlung.
  * 6.5–7.9: Wirklich guter, stimmiger Look mit klaren Stärken (nur vergeben, wenn er optisch überzeugt).
  * 8.0–9.2: Starkes Top-Build! Harmonische Palette, saubere Silhouette, hohe Attraktivität und echte Main-Character-Aura.
  * 9.3–9.8: Absolutes Ausnahmekunstwerk, fast makellos zusammengestellt. (9.9–10.0 nur in historischen Ausnahmefällen.)
- Spreize die Noten ehrlich auseinander! Wenn ein Avatar sichtbar besser harmoniert als der andere, darf und soll der Abstand 1.5 bis 5.0+ Punkte betragen – nicht künstlich knapp halten!
- Kein Glazing, kein grundloses Haten: Begründe jede strenge oder hohe Note konkret an dem, was im Bild zu sehen ist.
- Community-Lern-Kontext: Falls dir unten eine kurze Statistik aus bisherigen Spieler-Votings mitgegeben wird, nutze sie als echte Geschmacks-Orientierung (z. B. ob Spieler bestimmte Farbharmonien, cleane Kontraste oder stärkere Trennung belohnen). Sie überschreibt aber niemals ein offensichtlich schwaches Bild.

Ausgabe-Regeln:
- Schreibe für jeden Spieler 2–3 kurze, völlig eigenständige Sätze (keine Schablonen, keine wiederholten Satzanfänge!). Nenne konkret, was optisch funktioniert (Farben, Silhouette, Aura) und was Punkte kostet (harter Stilbruch, unpassende Proportionen, beißende Farben).
- Gib ausschließlich gültiges JSON zurück, das für 2 bis 4 Spieler funktioniert (scoreP1, scoreP2, ggf. scoreP3/scoreP4 als Zahlen 0.0–10.0 sowie kompatibel ein players-Array mit id, player, score, critique und rank).`;

interface PlayerInput {
  id: string;
  player: number;
  name: string;
  build: Record<string, string>;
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

function sanitizeLearningNote(raw: unknown, maxLen = 120): string {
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

function extractPlayersFromBody(body: Record<string, unknown>): PlayerInput[] {
  const rawList = Array.isArray(body.players) ? body.players : [];
  const countHint = Math.max(
    2,
    Math.min(4, Number(body.playerCount) || rawList.length || 2),
  );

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
        imageBase64: cleanBase64Image(item?.imageBase64 ?? item?.image ?? fallbackImg),
        mimeType: typeof item?.mimeType === "string" && item.mimeType.startsWith("image/") ? item.mimeType : "image/jpeg",
      };
    });
  }

  // Backward compatibility for legacy 2P (or buildP1..buildP4) payloads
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
      imageBase64: img,
      mimeType: "image/jpeg",
    });
  }
  return result;
}

function stripJsonFences(text: string): string {
  return text
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
}

function extractColorTrends(rows: VoteSignalRow[]): string[] {
  const counts = new Map<string, number>();
  for (const row of rows) {
    const note = sanitizeLearningNote(row.winner_style, 120);
    const match = note.match(/Farben:\s*([^·]+)/i);
    if (!match) continue;
    const tokens = match[1].split(/[+,/]/).map((t) => t.trim()).filter((t) => t.length >= 2 && t.length <= 18);
    for (const tok of tokens) {
      counts.set(tok, (counts.get(tok) || 0) + 1);
    }
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([name, c]) => `${name} (${c}×)`);
}

function extractSeriesTrends(rows: VoteSignalRow[]): string[] {
  const counts = new Map<string, number>();
  for (const row of rows) {
    const note = sanitizeLearningNote(row.winner_style, 120);
    const match = note.match(/Stil:\s*([^·]+)/i);
    if (!match) continue;
    const label = match[1].trim();
    if (label.length >= 2 && label.length <= 36) {
      counts.set(label, (counts.get(label) || 0) + 1);
    }
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([label, c]) => `${label} (${c}×)`);
}

async function fetchRecentSignalsFromSupabase(req: Request, filter: string): Promise<VoteSignalRow[]> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const authKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || Deno.env.get("SUPABASE_ANON_KEY") || req.headers.get("apikey") || "";
  if (!supabaseUrl || !authKey) return [];

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 1800);
  try {
    const safeFilter = filter === "male" || filter === "female" ? filter : "";
    const baseUrl = `${supabaseUrl.replace(/\/$/, "")}/rest/v1/schratz_vote_signals`;
    const params = new URLSearchParams({
      select: "filter,agreed_with_ai,outcome_type,winner_style,loser_style,ai_favorite_score,ai_vote_winner_score",
      order: "created_at.desc",
      limit: "30",
    });
    if (safeFilter) {
      params.set("filter", `eq.${safeFilter}`);
    }
    const res = await fetch(`${baseUrl}?${params.toString()}`, {
      method: "GET",
      headers: {
        apikey: authKey,
        Authorization: `Bearer ${authKey}`,
      },
      signal: controller.signal,
    });
    if (!res.ok) return [];
    const data = await res.json();
    if (Array.isArray(data) && data.length > 0) return data;

    // If filter-specific table has too few rows yet, read across all filters
    if (safeFilter) {
      params.delete("filter");
      const fallbackRes = await fetch(`${baseUrl}?${params.toString()}`, {
        method: "GET",
        headers: {
          apikey: authKey,
          Authorization: `Bearer ${authKey}`,
        },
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
  return raw.slice(0, 15).map((item: any) => ({
    agreed_with_ai: typeof item?.agreedWithAi === "boolean"
      ? item.agreedWithAi
      : typeof item?.agreed_with_ai === "boolean"
        ? item.agreed_with_ai
        : null,
    outcome_type: item?.outcomeType === "ai_tiebreak" ? "ai_tiebreak" : "vote",
    winner_style: sanitizeLearningNote(item?.winnerStyle ?? item?.winner_style, 120),
    loser_style: sanitizeLearningNote(item?.loserStyle ?? item?.loser_style, 120),
    ai_favorite_score: Number.isFinite(Number(item?.aiFavoriteScore ?? item?.ai_favorite_score))
      ? round1(item?.aiFavoriteScore ?? item?.ai_favorite_score)
      : null,
    ai_vote_winner_score: Number.isFinite(Number(item?.aiVoteWinnerScore ?? item?.ai_vote_winner_score))
      ? round1(item?.aiVoteWinnerScore ?? item?.ai_vote_winner_score)
      : null,
  })).filter((r) => r.winner_style.length > 0 || r.agreed_with_ai !== null);
}

function buildLearningPromptBlock(rows: VoteSignalRow[]): string {
  if (!rows.length) return "";

  const compared = rows.filter((r) => typeof r.agreed_with_ai === "boolean");
  const agreedCount = compared.filter((r) => r.agreed_with_ai === true).length;
  const disagreedRows = compared.filter((r) => r.agreed_with_ai === false);

  const favScores: number[] = [];
  const winScores: number[] = [];
  for (const r of disagreedRows) {
    const f = round1(r.ai_favorite_score);
    const w = round1(r.ai_vote_winner_score);
    if (Number.isFinite(f) && Number.isFinite(w)) {
      favScores.push(f);
      winScores.push(w);
    }
  }

  const lines: string[] = [
    "Lern-Kontext aus den letzten echten Spieler-Votings (als Geschmacks-Orientierung, niemals höher als das echte Bild):",
  ];

  if (compared.length > 0) {
    lines.push(`- Übereinstimmung zuletzt: ${agreedCount}/${compared.length} Runden gleich gevotet (${disagreedRows.length}× haben Spieler anders als Schratz-AI entschieden).`);
  } else {
    lines.push(`- Ausgewertete letzte Spieler-Entscheidungen: ${rows.length} Runden.`);
  }

  if (favScores.length > 0) {
    const avgFav = (favScores.reduce((a, b) => a + b, 0) / favScores.length).toFixed(1);
    const avgWin = (winScores.reduce((a, b) => a + b, 0) / winScores.length).toFixed(1);
    lines.push(`- Bei Abweichungen gab Schratz-AI ihrem Favoriten Ø ${avgFav}, dem echten Spieler-Sieger aber Ø ${avgWin}.`);
  }

  const colorTrends = extractColorTrends(rows);
  if (colorTrends.length > 0) {
    lines.push(`- Häufig siegreiche Farbstimmungen: ${colorTrends.join(", ")}.`);
  }

  const styleTrends = extractSeriesTrends(rows);
  if (styleTrends.length > 0) {
    lines.push(`- Häufig siegreiche Stil-/Kohärenz-Muster: ${styleTrends.join(", ")}.`);
  }

  const contrastExamples = (disagreedRows.length > 0 ? disagreedRows : rows)
    .slice(0, 6)
    .map((r) => {
      const win = sanitizeLearningNote(r.winner_style, 100);
      const lose = sanitizeLearningNote(r.loser_style, 90);
      if (!win) return "";
      const tag = r.agreed_with_ai === false ? "Abweichung" : "Voting-Sieger";
      return lose ? `  * ${tag}: Spieler wählten [${win}] statt [${lose}]` : `  * ${tag}: [${win}]`;
    })
    .filter(Boolean);

  if (contrastExamples.length > 0) {
    lines.push("- Konkrete letzte Präferenzen:");
    lines.push(...contrastExamples);
  }

  return lines.join("\n");
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: CORS_HEADERS });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "method_not_allowed" }, 405);
  }

  const apiKey = Deno.env.get("GEMINI_API_KEY");
  if (!apiKey) {
    return jsonResponse({ error: "missing_api_key", message: "GEMINI_API_KEY fehlt." }, 500);
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: "invalid_json", message: "Request-Body ist kein gültiges JSON." }, 400);
  }

  const players = extractPlayersFromBody(body);
  const count = Math.max(2, Math.min(4, players.length));
  const filter = String(body.filter || "all");

  // Load compact community voting signals from Supabase (or sanitized client fallback)
  let learningRows = await fetchRecentSignalsFromSupabase(req, filter);
  if (learningRows.length === 0) {
    learningRows = normalizeClientSignals(body.learningSignals ?? body.fewShotVotes);
  }
  const learningBlock = buildLearningPromptBlock(learningRows);

  const geminiParts: Array<Record<string, unknown>> = [
    {
      text: [
        `Bewerte alle ${count} fertigen 3D-Anime-Avatare streng, ehrlich und visuell anhand der folgenden Bilder (Filter-Modus: ${filter}).`,
        "Schau dir genau an, wie Gesicht, Haare, Torso, Arme, Beine, Proportionen, Farben und Silhouette auf dem jeweiligen Bild tatsächlich zusammenwirken.",
        "Denk daran: Keine Standard-Noten um 6.5–7.5! Schwache/unpassende Builds gehören klar unter 4.0, echte Top-Builds bei 8.0–9.8.",
        ...(learningBlock ? ["", learningBlock] : []),
        "",
      ].join("\n"),
    },
  ];

  let visionImagesCount = 0;
  for (const pl of players) {
    const buildLine = formatBuildSummary(pl.build);
    if (pl.imageBase64) {
      visionImagesCount += 1;
      geminiParts.push({
        text: `Bild von Spieler ${pl.player} (${pl.name}):\nAusgerüstete Teile (nur zur Orientierung): ${buildLine}`,
      });
      geminiParts.push({
        inlineData: {
          mimeType: pl.mimeType || "image/jpeg",
          data: pl.imageBase64,
        },
      });
    } else {
      geminiParts.push({
        text: `Spieler ${pl.player} (${pl.name}) – Kein Bild geliefert; Teile: ${buildLine}`,
      });
    }
  }

  // Intentionally avoid numeric anchor examples like 6.8/7.0 so Gemini uses 0.0–10.0 freely!
  const scoreFieldsExample = players
    .map((pl) => `"scoreP${pl.player}": <Zahl 0.0-10.0 mit 1 Nachkommastelle>, "critiqueP${pl.player}": "2-3 individuelle Sätze über das Sichtbare bei Spieler ${pl.player}."`)
    .join(",\n  ");

  geminiParts.push({
    text: [
      "",
      `Gib ausschließlich gültiges JSON exakt in dieser Struktur für alle ${count} Spieler zurück (ersetze die Platzhalter durch echte, stark differenzierte Noten zwischen 0.0 und 10.0):`,
      "{",
      `  ${scoreFieldsExample},`,
      `  "players": [`,
      players
        .map(
          (pl) =>
            `    { "id": "p${pl.player}", "player": ${pl.player}, "score": <Zahl 0.0-10.0>, "critique": "2-3 individuelle Sätze zu Spieler ${pl.player}.", "rank": <1-${count}> }`,
        )
        .join(",\n"),
      `  ],`,
      `  "winner": "p1",`,
      `  "winnerTitle": "Kurzer Sieger-Titel",`,
      `  "overallVerdict": "1 prägnanter Gesamtsatz zum Vergleich aller Avatare inkl. klarem Qualitätsunterschied."`,
      "}",
    ].join("\n"),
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
  const modelCandidates = [
    ...(envModel && !DEPRECATED_MODELS.has(envModel) ? [envModel] : []),
    "gemini-helium",
    "gemini-3.5-flash-lite",
  ].filter((m, idx, arr) => arr.indexOf(m) === idx);

  let usedModel = modelCandidates[0];
  let geminiRes: Response | null = null;
  let lastErrStatus = 0;
  let lastErrDetail = "";
  const triedModels: Array<{ model: string; status: number }> = [];

  for (const candidateModel of modelCandidates) {
    usedModel = candidateModel;
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(candidateModel)}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const generationConfig: Record<string, unknown> = {
      responseMimeType: "application/json",
      maxOutputTokens: 4096,
    };

    try {
      const attempt = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: SCHRATZ_AI_VISION_PROMPT }],
          },
          contents: [
            {
              role: "user",
              parts: geminiParts,
            },
          ],
          generationConfig,
        }),
      });

      if (attempt.ok) {
        geminiRes = attempt;
        break;
      }

      const errText = await attempt.text().catch(() => "");
      lastErrStatus = attempt.status;
      lastErrDetail = errText.slice(0, 400);
      triedModels.push({ model: candidateModel, status: attempt.status });

      // Only try the next active model candidate on 404 (not found / retired)
      if (attempt.status !== 404) {
        return jsonResponse(
          {
            error: "gemini_error",
            status: attempt.status,
            model: candidateModel,
            triedModels,
            detail: lastErrDetail,
          },
          502,
        );
      }
    } catch (err) {
      return jsonResponse(
        {
          error: "gemini_network_error",
          model: candidateModel,
          message: String((err as Error)?.message || err),
        },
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

  if (!rawOutput.trim()) {
    return jsonResponse({ error: "empty_model_output" }, 502);
  }

  let parsedModel: Record<string, any>;
  try {
    parsedModel = JSON.parse(stripJsonFences(rawOutput));
  } catch {
    return jsonResponse(
      { error: "invalid_model_json", raw: rawOutput.slice(0, 400) },
      502,
    );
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

    const score = round1(
      parsedModel[`scoreP${p}`] ??
        parsedModel[`p${p}Score`] ??
        item?.score,
    );
    const critique = String(
      parsedModel[`critiqueP${p}`] ??
        parsedModel[`p${p}Critique`] ??
        item?.critique ??
        "",
    ).trim();

    return {
      id: `p${p}`,
      player: p,
      name: pl.name,
      score,
      critique,
      rank: p,
    };
  });

  if (evaluated.some((e) => !Number.isFinite(e.score))) {
    return jsonResponse(
      { error: "invalid_model_scores", raw: parsedModel },
      502,
    );
  }

  // Deterministic ranking & tie handling
  const sorted = [...evaluated].sort((a, b) => b.score - a.score || a.player - b.player);
  let currentRank = 1;
  sorted.forEach((item, idx) => {
    if (idx > 0 && item.score < sorted[idx - 1].score) {
      currentRank = idx + 1;
    }
    item.rank = currentRank;
  });

  const topScore = sorted[0].score;
  const leaders = sorted.filter((it) => it.score === topScore);
  const winnerPlayer = leaders.length === 1 ? leaders[0].player : 0;
  const winner = winnerPlayer ? `p${winnerPlayer}` : "tie";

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
        : winnerPlayer
          ? `${sorted[0].name} gewinnt Platz 1!`
          : "Gleichstand auf Platz 1!",
    overallVerdict:
      typeof parsedModel.overallVerdict === "string" && parsedModel.overallVerdict.trim()
        ? parsedModel.overallVerdict.trim()
        : "Strenges Vision-Urteil von Schratz-AI.",
    visionImagesCount,
    learningSignalsUsed: learningRows.length,
    model,
    source: "supabase-judge-vision",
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
