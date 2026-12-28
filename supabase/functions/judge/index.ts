// Supabase Edge Function: judge (Multimodal Gemini Vision for 2-4 Players)
// Deploy with: supabase functions deploy judge

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const SCHRATZ_AI_VISION_PROMPT = `Du bist Schratz-AI, eine strenge, ehrliche und faire Mode- & Charakter-Jury. Du bekommst echte Bilder der fertigen Avatare. Ignoriere reine Namen-Hype-Faktoren – bewerte ausschließlich das, was du wirklich im Gesamtbild siehst!

Bewerte jeden Charakter nach genau drei Kriterien:
1. Harmonie & Passform (wie sehr alles zueinander passt): Passen Farben, Stil, Epoche, Proportionen, Übergänge zwischen Kopf/Torso/Armen/Beinen und die gesamte Silhouette zusammen? Oder sieht es zusammengewürfelt und unruhig aus?
2. Attraktivität & Ästhetik: Wirkt der Look optisch ansprechend, clean und stilvoll? Stimmen Gesichtsausdruck, Frisur, Outfit-Details und der visuelle Gesamteindruck?
3. Aura & Präsenz: Hat die Figur eine starke, einprägsame Ausstrahlung, Charakter und „Main-Character-Energie“ – oder wirkt sie langweilig, peinlich oder chaotisch?

Bewertungsregeln:
- Nutze die volle Skala von 0.0 bis 10.0 mit einer Nachkommastelle (z. B. 2.3, 4.8, 6.1, 7.7, 9.2). Vermeide langweilige Standardwerte wie ständig 6.5 oder 7.0.
- Kein Glazing, kein grundloses Haten: Gute Builds verdienen starke Noten, unpassende Kombinationen werden klar abgestraft. Bleib sachlich und begründe alles konkret an dem, was im Bild zu sehen ist.
- Echte, individuelle Begründungen: Schreibe für jeden Spieler 2–3 kurze, völlig eigenständige Sätze (keine Schablonen, keine wiederholten Satzanfänge!). Nenne konkret, was optisch funktioniert (Farben, Silhouette, Aura) und was Punkte kostet (z. B. harter Stilbruch, unpassende Proportionen, beißende Farben).
- Sauberes JSON: Gib gültiges JSON zurück, das für 2 bis 4 Spieler funktioniert (scoreP1, scoreP2, ggf. scoreP3/scoreP4 als Zahlen 0.0–10.0 sowie kompatibel ein players-Array mit id, score, critique, rank und winner).`;

interface PlayerInput {
  id: string;
  player: number;
  name: string;
  build: Record<string, string>;
  imageBase64: string;
  mimeType: string;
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

  const geminiParts: Array<Record<string, unknown>> = [
    {
      text: [
        `Bewerte alle ${count} fertigen 3D-Anime-Avatare streng, ehrlich und visuell anhand der folgenden Bilder (Filter-Modus: ${String(body.filter || "all")}).`,
        "Schau dir genau an, wie Gesicht, Haare, Torso, Arme, Beine, Proportionen, Farben und Silhouette auf dem jeweiligen Bild tatsächlich zusammenwirken.",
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

  const scoreFieldsExample = players
    .map((pl) => `"scoreP${pl.player}": 6.8, "critiqueP${pl.player}": "2-3 individuelle Sätze über das Sichtbare bei Spieler ${pl.player}."`)
    .join(",\n  ");

  geminiParts.push({
    text: [
      "",
      `Gib ausschließlich gültiges JSON exakt in dieser Struktur für alle ${count} Spieler zurück:`,
      "{",
      `  ${scoreFieldsExample},`,
      `  "players": [`,
      players
        .map(
          (pl) =>
            `    { "id": "p${pl.player}", "player": ${pl.player}, "score": 6.8, "critique": "2-3 individuelle Sätze zu Spieler ${pl.player}.", "rank": 1 }`,
        )
        .join(",\n"),
      `  ],`,
      `  "winner": "p1",`,
      `  "winnerTitle": "Kurzer Sieger-Titel",`,
      `  "overallVerdict": "1 prägnanter Gesamtsatz zum Vergleich aller Avatare."`,
      "}",
    ].join("\n"),
  });

  const model = Deno.env.get("GEMINI_MODEL") || "gemini-2.5-flash";
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  let geminiRes: Response;
  try {
    geminiRes = await fetch(endpoint, {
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
        generationConfig: {
          responseMimeType: "application/json",
          temperature: 0.75,
          maxOutputTokens: 1800,
        },
      }),
    });
  } catch (err) {
    return jsonResponse(
      { error: "gemini_network_error", message: String((err as Error)?.message || err) },
      502,
    );
  }

  if (!geminiRes.ok) {
    const errText = await geminiRes.text().catch(() => "");
    return jsonResponse(
      {
        error: "gemini_error",
        status: geminiRes.status,
        detail: errText.slice(0, 400),
      },
      502,
    );
  }

  const geminiJson = await geminiRes.json();
  const rawOutput =
    geminiJson?.candidates?.[0]?.content?.parts
      ?.map((p: any) => (typeof p?.text === "string" ? p.text : ""))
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
