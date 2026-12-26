import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
      {
        name: 'ai-judge-endpoint',
        configureServer(server) {
          server.middlewares.use('/api/ai-judge', async (req, res) => {
            if (req.method !== 'POST') {
              res.statusCode = 405;
              res.end('Method Not Allowed');
              return;
            }

            let body = '';
            req.on('data', (chunk) => {
              body += chunk;
            });

            req.on('end', async () => {
              try {
                const data = JSON.parse(body || '{}');
                const { buildP1, buildP2, customRules } = data;

                const apiKey = process.env.GEMINI_API_KEY;
                if (apiKey) {
                  try {
                    const { GoogleGenAI } = await import('@google/genai');
                    const ai = new GoogleGenAI({
                      apiKey,
                      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
                    });

                    const trainingSection = customRules 
                      ? `\nZUSÄTZLICHE TRAININGS- & SCORING-REGELN DES BENUTZERS (unbedingt beachten):\n${customRules}\n`
                      : '';

                    const prompt = `Du bist Schratz-AI, die faire, unterhaltsame Anime-Fashion-Police ("Fit-Battle Jury"). Bewerte Spieler 1 und Spieler 2 objektiv nach diesen **3 gleichgewichteten Pflicht-Kriterien**:
1. **Harmonie & Konzept:** Passen Farben, Silhouette und Vibe zusammen? (Weniger offene Dummy-Teile = besser.)
2. **Attraktivität:** Sieht das Fit insgesamt clean, stylisch und ansprechend aus?
3. **Aura / Präsenz:** Hat der Charakter Ausstrahlung, Drip und Main-Character-Energie – selbst wenn es ein wilder Cross-Anime-Mix ist?

Halte dich strikt an diese **realistische Skala von 1–10** (kein Übertreiben in beide Richtungen!):
- Ein normaler guter oder bunt gemischter Look liegt meist bei **5–7/10**. Gib NICHT pauschal 2/10 oder 3/10, nur weil Teile aus verschiedenen Animes stammen!
- **1–3/10:** NUR für echte Katastrophen (viele leere Dummy-Teile, komplett hässliche Farben, null Aura). Hier darfst du lustig haten.
- **4–5/10:** Schwach bis okay – ehrlich sagen, was nicht zündet, mit leichtem Humor.
- **6–7/10:** Solide bis stark – faires Lob mit kleinem Augenzwinkern, kein Glazing.
- **8/10:** Richtig starkes Fit mit echter Aura.
- **9–10/10:** NUR für absolute Ausnahmen, bei denen Harmonie, Attraktivität UND Aura komplett sitzen. Hier darfst du richtig lustig glazen.

Wichtige Regeln:
- Vergib nicht automatisch beiden Spielern exakt dieselbe Punktzahl, außer sie sind wirklich gleich gut.
- Sowohl **critiqueP1** als auch **critiqueP2** MÜSSEN immer ausgefüllt sein (je 1–2 knackige Sätze auf Deutsch), konkret auf die gewählten Teile, Attraktivität und Aura eingehen und exakt im Tonfall zur jeweiligen Punktzahl passen.
${trainingSection}
Bewerte diese beiden 3D-Roblox-Anime-Kreationen:

SPIELER 1:
- Gesicht: ${buildP1?.head || 'Dummy (offen)'}
- Haare: ${buildP1?.hair || 'Dummy (offen)'}
- Torso: ${buildP1?.torso || 'Dummy (offen)'}
- Arme: ${buildP1?.arms || 'Dummy (offen)'}
- Beine: ${buildP1?.legs || 'Dummy (offen)'}

SPIELER 2:
- Gesicht: ${buildP2?.head || 'Dummy (offen)'}
- Haare: ${buildP2?.hair || 'Dummy (offen)'}
- Torso: ${buildP2?.torso || 'Dummy (offen)'}
- Arme: ${buildP2?.arms || 'Dummy (offen)'}
- Beine: ${buildP2?.legs || 'Dummy (offen)'}`;

                    const aiRes = await ai.interactions.create({
                      model: 'gemini-3.5-flash-lite',
                      input: prompt,
                      system_instruction:
                        'Du bist Schratz-AI, die faire Anime-Fashion-Police. Bewerte jeden Spieler nach Harmonie & Konzept, Attraktivität und Aura / Präsenz auf der realistischen Skala 1–10 (normaler Mix meist 5–7/10). Liefere IMMER für beide Spieler einen vollständigen 1–2-Satz-Text, dessen Tonfall exakt zur Punktzahl passt.',
                      generation_config: {
                        max_output_tokens: 450,
                        thinking_level: 'minimal',
                      },
                      response_format: {
                        type: 'text',
                        mime_type: 'application/json',
                        schema: {
                          type: 'object',
                          properties: {
                            winner: { type: 'string', enum: ['p1', 'p2', 'tie'] },
                            winnerTitle: { type: 'string', description: 'Kurzer, treffender Titel passend zum Urteil' },
                            scoreP1: { type: 'integer', description: 'Punktzahl Spieler 1 von 1 bis 10' },
                            scoreP2: { type: 'integer', description: 'Punktzahl Spieler 2 von 1 bis 10' },
                            critiqueP1: { type: 'string', description: '1–2 knackige Sätze zu Teilen, Attraktivität und Aura von Spieler 1, passend zu scoreP1' },
                            critiqueP2: { type: 'string', description: '1–2 knackige Sätze zu Teilen, Attraktivität und Aura von Spieler 2, passend zu scoreP2' },
                            overallVerdict: { type: 'string', description: 'Kurzes finales Urteil passend zu beiden Noten' },
                          },
                          required: ['winner', 'winnerTitle', 'scoreP1', 'scoreP2', 'critiqueP1', 'critiqueP2', 'overallVerdict'],
                        },
                      },
                      store: false,
                    });

                    const rawText = aiRes.output_text || '';
                    if (rawText) {
                      const parsed = JSON.parse(rawText);
                      const s1 = Math.max(1, Math.min(10, Math.round(Number(parsed.scoreP1) || 5)));
                      const s2 = Math.max(1, Math.min(10, Math.round(Number(parsed.scoreP2) || 5)));
                      const sanitized = {
                        winner: s1 > s2 ? 'p1' : s2 > s1 ? 'p2' : 'tie',
                        winnerTitle: typeof parsed.winnerTitle === 'string' && parsed.winnerTitle.trim() ? parsed.winnerTitle.trim() : (s1 > s2 ? 'Spieler 1 holt sich die Krone!' : s2 > s1 ? 'Spieler 2 zieht vorbei!' : 'Echtes Unentschieden!'),
                        scoreP1: s1,
                        scoreP2: s2,
                        critiqueP1: typeof parsed.critiqueP1 === 'string' && parsed.critiqueP1.trim() ? parsed.critiqueP1.trim() : `Solide Mischung aus ${buildP1?.hair || 'den Haaren'} und ${buildP1?.torso || 'dem Outfit'} – ordentliche Präsenz auf dem Laufsteg (${s1}/10).`,
                        critiqueP2: typeof parsed.critiqueP2 === 'string' && parsed.critiqueP2.trim() ? parsed.critiqueP2.trim() : `Interessante Kombination mit ${buildP2?.hair || 'den Haaren'} und ${buildP2?.torso || 'dem Outfit'} – solide Aura (${s2}/10).`,
                        overallVerdict: typeof parsed.overallVerdict === 'string' && parsed.overallVerdict.trim() ? parsed.overallVerdict.trim() : 'Faires Urteil nach Harmonie, Attraktivität und Aura.',
                      };
                      res.setHeader('Content-Type', 'application/json');
                      res.end(JSON.stringify(sanitized));
                      return;
                    }
                  } catch (geminiErr) {
                    console.warn('[AI Judge] Gemini API error, using fallback:', geminiErr);
                  }
                }

                // Balanced procedural German anime-fashion fallback (realistic 1–10 scale)
                const scoreBuild = (b: any) => {
                  const slots = [b?.head, b?.hair, b?.torso, b?.arms, b?.legs];
                  const filled = slots.filter((v) => v && !String(v).toLowerCase().includes('dummy')).length;
                  if (filled <= 1) return Math.max(1, filled + 1);
                  const base = 3.2 + filled * 0.65; // 5 filled => ~6.45
                  return Math.max(1, Math.min(10, Math.round(base + (Math.random() * 2.2 - 1.1))));
                };
                const score1 = scoreBuild(buildP1);
                let score2 = scoreBuild(buildP2);
                if (score1 === score2 && Math.random() > 0.25) {
                  score2 = score1 >= 8 ? score1 - 1 : score1 + 1;
                }

                const buildLine = (b: any, score: number) => {
                  const hair = b?.hair || 'den Haaren';
                  const torso = b?.torso || 'dem Torso';
                  const head = b?.head || 'dem Gesicht';
                  if (score <= 3) return `Katastrophe! Zwischen ${head} und ${torso} herrscht pures Chaos und null Aura – der Laufsteg bittet um Gnade.`;
                  if (score <= 5) return `Eher holprig: ${hair} und ${torso} haben zwar Momente, aber für echte Attraktivität und Harmonie fehlt noch der rote Faden.`;
                  if (score <= 7) return `Solide bis stark! ${hair} mit ${torso} sieht überraschend clean aus und bringt ordentliche Main-Character-Aura mit.`;
                  if (score === 8) return `Richtig starkes Fit! ${head}, ${hair} und ${torso} ziehen an einem Strang und liefern mächtig Drip und Präsenz.`;
                  return `Absolutes Meisterwerk! ${hair} und ${torso} erzeugen so viel Harmonie und Aura, dass das Museum heute freiwillig zumacht!`;
                };

                const winner = score1 > score2 ? 'p1' : score1 < score2 ? 'p2' : 'tie';
                const verdict = {
                  winner,
                  winnerTitle: winner === 'p1' ? 'Spieler 1 liegt bei Aura & Stil vorn! 👑' : winner === 'p2' ? 'Spieler 2 holt sich den besseren Fit-Score! 👑' : 'Wirklich gleich starkes Duell! ⚖️',
                  scoreP1: score1,
                  scoreP2: score2,
                  critiqueP1: buildLine(buildP1, score1),
                  critiqueP2: buildLine(buildP2, score2),
                  overallVerdict: 'Schratz-AI bewertet fair nach Harmonie, Attraktivität und Aura!'
                };

                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify(verdict));
              } catch (err: any) {
                res.statusCode = 500;
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify({ error: err?.message || 'Server error' }));
              }
            });
          });
        },
      },
    ],
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
