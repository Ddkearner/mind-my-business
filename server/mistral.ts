import { GoogleGenAI } from '@google/genai';
import type { AtlasSector } from './atlas.ts';

export type SupportedLanguage = 'en' | 'hi' | 'hinglish';

export interface StepOneQA {
  id: string;
  roundNumber: number;
  question: string;
  answer: string;
}

export interface ChanniGate {
  id: string;
  name: string;
  hardLimit: string;
  allowedScope: string;
}

export interface ChanniProfile {
  summary: string;
  gates: ChanniGate[];
  hardConstraints: string[];
  softConstraintsFlagged: string[];
  verificationNote: string;
  activeReachPipes: string[];
}

export interface SurvivingPond {
  id: string;
  sectorIndex: number;
  sectorTitle: string;
  arena: string;
  reachPipe: string;
  walletHolder: string;
  terrainGroup: string;
}

export interface SectorFilterResult {
  sectorIndex: number;
  sectorTitle: string;
  status: 'passed' | 'eliminated';
  eliminationReason: string;
  failedGates: string[];
  eliminatedSubClasses: string[];
  survivingPonds: SurvivingPond[];
}

export interface ExitGateCheckItem {
  id: 'zero_solution_pollution' | 'zero_atlas_skipping' | 'real_reach_check';
  label: string;
  passed: boolean;
  note: string;
}

export interface ExitGateResult {
  checks: ExitGateCheckItem[];
  removedPondIds: string[];
  terrainNormalization: Record<string, string>;
  finalSummary: string;
}

interface KeySlot {
  key: string;
  rejectedUntil: number;
  modelCooldowns: Map<string, number>;
}

const MISTRAL_CHAT_URL = 'https://api.mistral.ai/v1/chat/completions';

// Live-verified chat models enabled on Mistral API accounts
export const MISTRAL_REASONING_MODELS = [
  'mistral-medium-latest',
  'mistral-small-latest',
  'ministral-14b-latest',
  'ministral-8b-latest',
];

export const MISTRAL_FAST_MODELS = [
  'ministral-8b-latest',
  'mistral-small-latest',
  'ministral-14b-latest',
  'mistral-medium-latest',
];

const GEMINI_FALLBACK_MODELS = [
  'gemini-2.5-flash',
  'gemini-3.5-flash-lite',
  'gemini-3.5-flash',
  'gemini-3.6-flash',
  'gemini-3.1-flash-lite',
];
const geminiModelCooldowns = new Map<string, number>();

let keyPool: KeySlot[] = [];
let keyPoolSignature = '';
let roundRobinCursor = 0;

let cachedGeminiClient: GoogleGenAI | null = null;
let cachedGeminiKey = '';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = (process.env.GEMINI_API_KEY ?? '').trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  if (!cachedGeminiClient || cachedGeminiKey !== apiKey) {
    cachedGeminiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    cachedGeminiKey = apiKey;
  }
  return cachedGeminiClient;
}

function parseApiKeys(raw: string): string[] {
  // Accepts comma-separated, newline-separated, space-separated, or numbered lists ("1. <key>")
  const tokens = raw.split(/[\s,;|]+/);
  const cleaned: string[] = [];
  const seen = new Set<string>();

  for (const token of tokens) {
    const candidate = token.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, '');
    // Mistral keys are 32-char alphanumeric tokens; allow >= 24 chars to ignore list indices like "1."
    if (/^[A-Za-z0-9_-]{24,}$/.test(candidate) && !seen.has(candidate)) {
      seen.add(candidate);
      cleaned.push(candidate);
    }
  }

  return cleaned;
}

function loadKeyPool(): KeySlot[] {
  const combined = [
    process.env.MISTRAL_API_KEYS ?? '',
    process.env.MISTRAL_API_KEY ?? '',
  ]
    .filter(Boolean)
    .join('\n');

  if (combined !== keyPoolSignature) {
    const uniqueKeys = parseApiKeys(combined);
    keyPool = uniqueKeys.map((key) => ({
      key,
      rejectedUntil: 0,
      modelCooldowns: new Map<string, number>(),
    }));
    keyPoolSignature = combined;
    roundRobinCursor = 0;
  }

  return keyPool;
}

export function getMistralConfigStatus(): {
  configured: boolean;
  keyCount: number;
  activeMistralKeyCount: number;
  hasGeminiFallback: boolean;
} {
  const pool = loadKeyPool();
  const now = Date.now();
  const activeMistralKeyCount = pool.filter((s) => s.rejectedUntil <= now).length;
  const hasGeminiFallback = getGeminiClient() !== null;
  return {
    configured: activeMistralKeyCount > 0 || hasGeminiFallback,
    keyCount: pool.length,
    activeMistralKeyCount,
    hasGeminiFallback,
  };
}

function pickKeyAndModel(
  pool: KeySlot[],
  models: string[]
): { slot: KeySlot; model: string } | null {
  const now = Date.now();
  const healthySlots = pool.filter((s) => s.rejectedUntil <= now);
  if (healthySlots.length === 0) {
    return null;
  }

  for (const model of models) {
    for (let i = 0; i < pool.length; i += 1) {
      const idx = (roundRobinCursor + i) % pool.length;
      const slot = pool[idx];
      if (slot.rejectedUntil > now) continue;
      const cooldown = slot.modelCooldowns.get(model) ?? 0;
      if (cooldown <= now) {
        roundRobinCursor = (idx + 1) % pool.length;
        return { slot, model };
      }
    }
  }

  return null;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseJsonObject<T>(rawText: string): T {
  const trimmed = rawText.trim();
  const fencedMatch = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  const candidate = fencedMatch ? fencedMatch[1].trim() : trimmed;

  try {
    return JSON.parse(candidate) as T;
  } catch {
    const firstBrace = candidate.indexOf('{');
    const lastBrace = candidate.lastIndexOf('}');
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      return JSON.parse(candidate.slice(firstBrace, lastBrace + 1)) as T;
    }
    throw new Error('Model returned non-JSON content.');
  }
}

async function callGeminiFallbackJson<T>(options: {
  systemPrompt: string;
  userPrompt: string;
  fast?: boolean;
  deadlineTs: number;
}): Promise<T> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new Error('Fallback AI provider is not available.');
  }

  let lastError: Error = new Error('Fallback AI request failed.');
  const now = Date.now();
  const orderedModels = [
    ...GEMINI_FALLBACK_MODELS.filter((m) => (geminiModelCooldowns.get(m) ?? 0) <= now),
    ...GEMINI_FALLBACK_MODELS.filter((m) => (geminiModelCooldowns.get(m) ?? 0) > now),
  ];

  for (const model of orderedModels) {
    const remainingMs = options.deadlineTs - Date.now();
    if (remainingMs < 3000) {
      break;
    }

    const perCallTimeoutMs = Math.min(
      options.fast ? 18_000 : 21_000,
      remainingMs - 300
    );
    const controller = new AbortController();
    const timer = setTimeout(
      () => controller.abort(),
      Math.max(3000, perCallTimeoutMs)
    );

    try {
      const response = await ai.models.generateContent({
        model,
        contents: options.userPrompt,
        config: {
          systemInstruction: options.systemPrompt,
          responseMimeType: 'application/json',
          ...(options.fast ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
          abortSignal: controller.signal,
        },
      });

      const text = response.text;
      if (!text || typeof text !== 'string') {
        lastError = new Error('Fallback AI returned an empty response.');
        continue;
      }

      return parseJsonObject<T>(text);
    } catch (err) {
      const isAbort =
        err instanceof Error &&
        (err.name === 'AbortError' || /aborted|timeout/i.test(err.message));
      if (isAbort) {
        geminiModelCooldowns.set(model, Date.now() + 45_000);
        lastError = new Error(`Fallback model ${model} timed out.`);
        (lastError as Error & { statusCode?: number }).statusCode = 503;
        continue;
      }
      lastError =
        err instanceof Error ? err : new Error('Fallback AI call failed.');
      if (/404|NOT_FOUND|no longer available/i.test(lastError.message)) {
        geminiModelCooldowns.set(model, Date.now() + 60 * 60 * 1000);
        continue;
      }
      if (/429|RESOURCE_EXHAUSTED|quota/i.test(lastError.message)) {
        geminiModelCooldowns.set(model, Date.now() + 15 * 60 * 1000);
        lastError = new Error(
          'AI rate limit reached on the current model. Retrying automatically with another model.'
        );
        (lastError as Error & { statusCode?: number }).statusCode = 429;
        continue;
      }
      if (/503|unavailable|high demand/i.test(lastError.message)) {
        geminiModelCooldowns.set(model, Date.now() + 45_000);
        lastError = new Error(
          'AI service is momentarily busy. Retrying automatically.'
        );
        (lastError as Error & { statusCode?: number }).statusCode = 503;
        continue;
      }
      await sleep(250);
    } finally {
      clearTimeout(timer);
    }
  }

  if (!(lastError as Error & { statusCode?: number }).statusCode) {
    (lastError as Error & { statusCode?: number }).statusCode = 503;
  }
  throw lastError;
}

export async function callAiJson<T>(options: {
  models: string[];
  systemPrompt: string;
  userPrompt: string;
  temperature?: number;
  maxTokens?: number;
  fast?: boolean;
}): Promise<T> {
  const pool = loadKeyPool();
  const hasGemini = getGeminiClient() !== null;

  if (pool.length === 0 && !hasGemini) {
    const err = new Error(
      'AI keys are not configured on the server. Add MISTRAL_API_KEYS or GEMINI_API_KEY in .env.'
    );
    (err as Error & { statusCode?: number }).statusCode = 503;
    throw err;
  }

  // Hard overall request ceiling safely below the 30s gateway proxy timeout so we NEVER trigger an HTML 504
  const overallDeadline = Date.now() + (options.fast ? 24_000 : 26_000);
  let lastMistralError: Error | null = null;

  // Phase 1: Try rotating across all healthy Mistral keys × live-verified Mistral models
  if (pool.length > 0) {
    const maxAttempts = Math.min(Math.max(pool.length * 2, 4), 8);
    const mistralDeadline = hasGemini
      ? Math.min(overallDeadline - 9_500, Date.now() + (options.fast ? 10_500 : 13_000))
      : overallDeadline - 1_000;

    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      const remainingMistralMs = mistralDeadline - Date.now();
      if (remainingMistralMs < 2000) {
        lastMistralError = new Error('Mistral response budget reached; switching to fallback.');
        break;
      }

      const now = Date.now();
      const anyHealthy = pool.some((s) => s.rejectedUntil <= now);
      if (!anyHealthy) {
        lastMistralError = new Error(
          'All configured Mistral API keys were rejected.'
        );
        break;
      }

      let selection = pickKeyAndModel(pool, options.models);
      if (!selection) {
        const healthySlots = pool.filter((s) => s.rejectedUntil <= now);
        const soonest = Math.min(
          ...healthySlots.flatMap((s) =>
            options.models.map((m) => s.modelCooldowns.get(m) ?? 0)
          )
        );
        const waitMs = soonest - Date.now();
        if (hasGemini && waitMs > 1200) {
          lastMistralError = new Error('All Mistral keys temporarily rate-limited.');
          break;
        }
        const safeWait = Math.min(Math.max(waitMs, 350), Math.max(350, remainingMistralMs - 2500));
        await sleep(safeWait);
        selection = pickKeyAndModel(pool, options.models);
        if (!selection) break;
      }

      const { slot, model } = selection;
      const callTimeoutMs = Math.min(options.fast ? 8_500 : 12_000, Math.max(2500, mistralDeadline - Date.now()));

      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), callTimeoutMs);

        const response = await fetch(MISTRAL_CHAT_URL, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${slot.key}`,
          },
          body: JSON.stringify({
            model,
            temperature: options.temperature ?? 0.1,
            max_tokens: options.maxTokens ?? 1800,
            response_format: { type: 'json_object' },
            messages: [
              { role: 'system', content: options.systemPrompt },
              { role: 'user', content: options.userPrompt },
            ],
          }),
          signal: controller.signal,
        }).finally(() => clearTimeout(timeout));

        if (response.status === 429) {
          slot.modelCooldowns.set(model, Date.now() + 8_000);
          lastMistralError = new Error(
            `Mistral rate limit on ${model}; rotating.`
          );
          (lastMistralError as Error & { statusCode?: number }).statusCode = 429;
          continue;
        }

        if (response.status === 401 || response.status === 403) {
          slot.rejectedUntil = Date.now() + 30 * 60 * 1000;
          lastMistralError = new Error(
            'A configured Mistral API key was rejected.'
          );
          continue;
        }

        if (response.status === 404 || response.status === 400) {
          slot.modelCooldowns.set(model, Date.now() + 10 * 60 * 1000);
          lastMistralError = new Error(
            `Model ${model} unavailable on this key; trying next model.`
          );
          continue;
        }

        if (!response.ok) {
          slot.modelCooldowns.set(model, Date.now() + 4000);
          lastMistralError = new Error(
            `Mistral upstream error (${response.status}).`
          );
          (lastMistralError as Error & { statusCode?: number }).statusCode = 503;
          continue;
        }

        const data = (await response.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const content = data.choices?.[0]?.message?.content;
        if (!content || typeof content !== 'string') {
          lastMistralError = new Error('Mistral returned an empty response.');
          continue;
        }

        return parseJsonObject<T>(content);
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          slot.modelCooldowns.set(model, Date.now() + 4000);
          lastMistralError = new Error('Mistral request timed out; rotating.');
          (lastMistralError as Error & { statusCode?: number }).statusCode = 503;
          continue;
        }
        lastMistralError =
          err instanceof Error ? err : new Error('Mistral call failed.');
        (lastMistralError as Error & { statusCode?: number }).statusCode = 503;
        await sleep(200);
      }
    }
  }

  // Phase 2: Automatic server-side Gemini fallback within remaining wall-clock budget
  if (hasGemini) {
    return callGeminiFallbackJson<T>({
      systemPrompt: options.systemPrompt,
      userPrompt: options.userPrompt,
      fast: options.fast,
      deadlineTs: overallDeadline,
    });
  }

  const finalErr = lastMistralError ?? new Error('All AI providers are temporarily busy.');
  if (!(finalErr as Error & { statusCode?: number }).statusCode) {
    (finalErr as Error & { statusCode?: number }).statusCode = 503;
  }
  throw finalErr;
}

export function languageInstruction(language: SupportedLanguage): string {
  if (language === 'hi') {
    return 'Write all explanations, summaries, gate descriptions, and notes in clear, simple Hindi (Devanagari script). Keep official India sector/arena terms readable and natural.';
  }
  if (language === 'hinglish') {
    return 'Write all explanations, summaries, gate descriptions, and notes in simple, natural Hinglish (Hindi written in Roman script, everyday layman style).';
  }
  return 'Write all explanations, summaries, gate descriptions, and notes in clear, direct, plain layman English with zero jargon.';
}

function formatQaContext(qaPairs: StepOneQA[]): string {
  return qaPairs
    .map(
      (qa, idx) =>
        `[Round ${qa.roundNumber} | Q${idx + 1}] ${qa.question}\nAnswer: ${qa.answer}`
    )
    .join('\n\n');
}

export async function buildAndVerifyChanni(
  language: SupportedLanguage,
  qaPairs: StepOneQA[]
): Promise<ChanniProfile> {
  const systemPrompt = `You are the neutral Step 2A Supply-Boundary Analyst for "Mind My Business".
Your ONLY job in Stage 2A is to extract and verify Player 1's real supply boundaries (the "Channi" / filter gates) strictly from their Step 1 answers.

NON-NEGOTIABLE RULES:
1. ZERO BIAS: Never assume whether this person is digital/online or physical/offline, student or worker, urban or rural. Derive everything strictly from what they actually wrote.
2. ZERO DEMAND OR SOLUTION GUESSING: Do NOT suggest products, services, business ideas, tools to build, or customer pain points.
3. HARD VS SOFT VERIFICATION:
   - Real Hard Constraints = true physical, equipment, capital, time, delivery-mode, regulatory/licensing, or explicit ethical/personal "No" limits.
   - Soft Constraints = old fears, shyness, hesitation, lack of prior attempts, or artificial self-made locks. Flag these explicitly as soft constraints so they do NOT wrongly lock out valid sectors during filtering.
4. Build exactly 5 clear filter gates:
   - production: Production, Skills & Delivery Gate
   - reach: Active Reach & Access Gate
   - credibility: Trust & Proof Gate
   - resources: Space, Equipment, Time & Capital Gate
   - external: Regulatory, Licensing & Personal Hard "No" Gate
5. ${languageInstruction(language)}

Return strictly valid JSON with this exact schema:
{
  "summary": "2-sentence neutral snapshot of Player 1's actual reality",
  "gates": [
    {
      "id": "production | reach | credibility | resources | external",
      "name": "Short clear gate name",
      "hardLimit": "What this gate strictly blocks",
      "allowedScope": "What passes through this gate"
    }
  ],
  "hardConstraints": ["concise factual hard limit 1", "..."],
  "softConstraintsFlagged": ["soft hesitation/fear NOT allowed to act as a hard lock", "..."],
  "verificationNote": "1-2 sentences verifying no soft constraint became a hard gate and no real hard limit was missed",
  "activeReachPipes": ["exact real channels or physical/local routes Player 1 can actually use today"]
}`;

  const userPrompt = `Here are Player 1's complete Step 1 answers:\n\n${formatQaContext(qaPairs)}\n\nBuild and verify the neutral Stage 2A Channi now.`;

  const raw = await callAiJson<Partial<ChanniProfile>>({
    models: MISTRAL_REASONING_MODELS,
    systemPrompt,
    userPrompt,
    temperature: 0.1,
    maxTokens: 1600,
    fast: false,
  });

  return {
    summary: typeof raw.summary === 'string' ? raw.summary.trim() : '',
    gates: Array.isArray(raw.gates)
      ? raw.gates
          .filter((g): g is ChanniGate => Boolean(g && typeof g.name === 'string'))
          .map((g, i) => ({
            id: typeof g.id === 'string' && g.id ? g.id : `gate-${i + 1}`,
            name: g.name.trim(),
            hardLimit: typeof g.hardLimit === 'string' ? g.hardLimit.trim() : '',
            allowedScope:
              typeof g.allowedScope === 'string' ? g.allowedScope.trim() : '',
          }))
      : [],
    hardConstraints: Array.isArray(raw.hardConstraints)
      ? raw.hardConstraints.filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
      : [],
    softConstraintsFlagged: Array.isArray(raw.softConstraintsFlagged)
      ? raw.softConstraintsFlagged.filter(
          (x): x is string => typeof x === 'string' && x.trim().length > 0
        )
      : [],
    verificationNote:
      typeof raw.verificationNote === 'string' ? raw.verificationNote.trim() : '',
    activeReachPipes: Array.isArray(raw.activeReachPipes)
      ? raw.activeReachPipes.filter(
          (x): x is string => typeof x === 'string' && x.trim().length > 0
        )
      : [],
  };
}

export async function filterSingleSector(
  language: SupportedLanguage,
  sector: AtlasSector,
  channi: ChanniProfile
): Promise<SectorFilterResult> {
  const systemPrompt = `You are the neutral Step 2B & 2C Sector Filter for "Mind My Business".
You are inspecting ONE single sector from the neutral India Atlas (full_thali.md) against Player 1's verified Channi (Hard Gates ONLY).

NON-NEGOTIABLE RULES:
1. STRICT NEUTRALITY: Treat the sector as a neutral menu. Never favor digital over physical OR physical over digital — judge ONLY against Player 1's actual Hard Gates.
2. HARD GATES ONLY: Eliminate a sector or sub-class ONLY if it directly collides with one or more verified Hard Gates (e.g. heavy capital/machinery/licensing/travel/delivery-mode/reach walls or Player 1's explicit Hard "No"). Never eliminate based on Soft Constraints or personal taste.
3. GRANULAR CHECK: A single sector often contains BOTH heavy/blocked sub-classes AND accessible sub-classes. Do NOT throw away the whole sector if specific sub-classes genuinely pass all Hard Gates — eliminate the blocked sub-classes and keep ONLY the sub-classes that genuinely pass. Conversely, if NO sub-class passes, mark status as "eliminated".
4. ZERO SOLUTION POLLUTION: For surviving ponds, state ONLY 4 neutral raw facts:
   - arena: Exact Player 2 people/businesses from THIS sector (no invented niches, no services/tools/pain guesses).
   - reachPipe: Exactly where/how Player 1 can reach them today using ONLY Player 1's activeReachPipes.
   - walletHolder: Who holds the money and payment decision (Role 4) in this arena.
   - terrainGroup: Short consistent neutral grouping label describing the arena's structure (2-4 words).
5. Keep surviving ponds concise and distinct (maximum 4 well-formed ponds per sector; merge very closely related passing sub-classes cleanly so nothing important is lost without noise).
6. ${languageInstruction(language)}

Return strictly valid JSON with this exact schema:
{
  "status": "passed" | "eliminated",
  "eliminationReason": "Short factual reason if eliminated, or brief summary of what was filtered out if passed",
  "failedGates": ["gate names collided with, empty if all sub-classes passed"],
  "eliminatedSubClasses": ["sub-class headings eliminated from this sector"],
  "survivingPonds": [
    {
      "arena": "Exact Player 2 Arena from this sector (NO solution/pain words)",
      "reachPipe": "Concrete active reach route from Player 1's real pipes",
      "walletHolder": "Decision-maker who holds the wallet",
      "terrainGroup": "Short neutral structural grouping (2-4 words)"
    }
  ]
}`;

  const userPrompt = `VERIFIED PLAYER 1 CHANNI:
${JSON.stringify(channi, null, 2)}

ATLAS SECTOR #${sector.index} OF 160:
${sector.rawText}

Filter Sector #${sector.index} neutrally against the Hard Gates now.`;

  const raw = await callAiJson<{
    status?: string;
    eliminationReason?: string;
    failedGates?: string[];
    eliminatedSubClasses?: string[];
    survivingPonds?: Array<{
      arena?: string;
      reachPipe?: string;
      walletHolder?: string;
      terrainGroup?: string;
    }>;
  }>({
    models: MISTRAL_FAST_MODELS,
    systemPrompt,
    userPrompt,
    temperature: 0.05,
    maxTokens: 1100,
    fast: true,
  });

  const ponds: SurvivingPond[] = Array.isArray(raw.survivingPonds)
    ? raw.survivingPonds
        .filter(
          (p) =>
            p &&
            typeof p.arena === 'string' &&
            p.arena.trim().length > 0
        )
        .slice(0, 5)
        .map((p, idx) => ({
          id: `s${sector.index}-p${idx + 1}`,
          sectorIndex: sector.index,
          sectorTitle: sector.title,
          arena: (p.arena ?? '').trim(),
          reachPipe: (p.reachPipe ?? '').trim(),
          walletHolder: (p.walletHolder ?? '').trim(),
          terrainGroup: (p.terrainGroup ?? 'General Arena').trim(),
        }))
    : [];

  const status: 'passed' | 'eliminated' =
    ponds.length > 0 && raw.status !== 'eliminated' ? 'passed' : 'eliminated';

  return {
    sectorIndex: sector.index,
    sectorTitle: sector.title,
    status,
    eliminationReason:
      typeof raw.eliminationReason === 'string'
        ? raw.eliminationReason.trim()
        : status === 'eliminated'
          ? 'Collides with verified hard boundary.'
          : '',
    failedGates: Array.isArray(raw.failedGates)
      ? raw.failedGates.filter((g): g is string => typeof g === 'string' && g.trim().length > 0)
      : [],
    eliminatedSubClasses: Array.isArray(raw.eliminatedSubClasses)
      ? raw.eliminatedSubClasses.filter(
          (g): g is string => typeof g === 'string' && g.trim().length > 0
        )
      : [],
    survivingPonds: status === 'passed' ? ponds : [],
  };
}

export async function filterSectorBatch(
  language: SupportedLanguage,
  sectors: AtlasSector[],
  channi: ChanniProfile
): Promise<SectorFilterResult[]> {
  if (sectors.length === 0) return [];
  if (sectors.length === 1) {
    return [await filterSingleSector(language, sectors[0], channi)];
  }

  const compactChanni = {
    gates: channi.gates.map((g) => ({
      name: g.name,
      hardLimit: g.hardLimit,
      allowedScope: g.allowedScope,
    })),
    hardConstraints: channi.hardConstraints,
    softConstraintsNotBlocking: channi.softConstraintsFlagged,
    activeReachPipes: channi.activeReachPipes,
  };

  const systemPrompt = `You are the neutral Step 2B & 2C Sector Filter for "Mind My Business".
Inspect EVERY listed sector independently against Player 1's verified Hard Gates ONLY.

RULES:
1. STRICT NEUTRALITY: Judge ONLY against Player 1's Hard Gates. Never eliminate for Soft Constraints or bias.
2. GRANULAR CHECK: Keep specific accessible sub-classes even if heavy sub-classes in the same sector fail. Eliminate the sector only if NO sub-class passes.
3. ZERO SOLUTION POLLUTION: For surviving ponds, give ONLY 4 neutral facts (arena = exact Player 2 people/businesses from THAT sector, reachPipe = real route from activeReachPipes, walletHolder = who holds budget, terrainGroup = 2-4 word neutral grouping). Max 3 distinct ponds per sector.
4. Return ONE entry in "results" for EVERY sectorIndex provided — never skip any sector.
5. ${languageInstruction(language)}

Return strictly valid JSON:
{
  "results": [
    {
      "sectorIndex": 1,
      "status": "passed" | "eliminated",
      "eliminationReason": "Short factual reason",
      "failedGates": ["gate names collided with"],
      "eliminatedSubClasses": ["sub-classes removed"],
      "survivingPonds": [
        {
          "arena": "Exact Player 2 Arena (no solution/pain words)",
          "reachPipe": "Concrete active reach route",
          "walletHolder": "Budget decision-maker",
          "terrainGroup": "2-4 word neutral grouping"
        }
      ]
    }
  ]
}`;

  const sectorsBlock = sectors
    .map((s) => `=== SECTOR #${s.index} (${s.title}) ===\n${s.rawText}`)
    .join('\n\n');

  const userPrompt = `PLAYER 1 HARD GATES:\n${JSON.stringify(compactChanni)}\n\nSECTORS TO FILTER (${sectors.map((s) => `#${s.index}`).join(', ')}):\n\n${sectorsBlock}`;

  const raw = await callAiJson<{
    results?: Array<{
      sectorIndex?: number;
      status?: string;
      eliminationReason?: string;
      failedGates?: string[];
      eliminatedSubClasses?: string[];
      survivingPonds?: Array<{
        arena?: string;
        reachPipe?: string;
        walletHolder?: string;
        terrainGroup?: string;
      }>;
    }>;
  }>({
    models: MISTRAL_FAST_MODELS,
    systemPrompt,
    userPrompt,
    temperature: 0.05,
    maxTokens: 2400,
    fast: true,
  });

  const sectorByIdx = new Map(sectors.map((s) => [s.index, s]));
  const normalized: SectorFilterResult[] = [];
  const seen = new Set<number>();

  if (Array.isArray(raw.results)) {
    for (const item of raw.results) {
      if (!item || typeof item !== 'object') continue;
      const idx = Number(item.sectorIndex);
      const sector = sectorByIdx.get(idx);
      if (!sector || seen.has(idx)) continue;
      seen.add(idx);

      const ponds: SurvivingPond[] = Array.isArray(item.survivingPonds)
        ? item.survivingPonds
            .filter(
              (p) =>
                p &&
                typeof p.arena === 'string' &&
                p.arena.trim().length > 0
            )
            .slice(0, 4)
            .map((p, pIdx) => ({
              id: `s${sector.index}-p${pIdx + 1}`,
              sectorIndex: sector.index,
              sectorTitle: sector.title,
              arena: (p.arena ?? '').trim(),
              reachPipe: (p.reachPipe ?? '').trim(),
              walletHolder: (p.walletHolder ?? '').trim(),
              terrainGroup: (p.terrainGroup ?? 'General Arena').trim(),
            }))
        : [];

      const status: 'passed' | 'eliminated' =
        ponds.length > 0 && item.status !== 'eliminated'
          ? 'passed'
          : 'eliminated';

      normalized.push({
        sectorIndex: sector.index,
        sectorTitle: sector.title,
        status,
        eliminationReason:
          typeof item.eliminationReason === 'string'
            ? item.eliminationReason.trim()
            : status === 'eliminated'
              ? 'Collides with verified hard boundary.'
              : '',
        failedGates: Array.isArray(item.failedGates)
          ? item.failedGates.filter(
              (g): g is string => typeof g === 'string' && g.trim().length > 0
            )
          : [],
        eliminatedSubClasses: Array.isArray(item.eliminatedSubClasses)
          ? item.eliminatedSubClasses.filter(
              (g): g is string => typeof g === 'string' && g.trim().length > 0
            )
          : [],
        survivingPonds: status === 'passed' ? ponds : [],
      });
    }
  }

  return normalized;
}

export async function runExitGateCheck(
  language: SupportedLanguage,
  channi: ChanniProfile,
  totalScanned: number,
  eliminatedCount: number,
  survivingPonds: SurvivingPond[]
): Promise<ExitGateResult> {
  const uniqueTerrains = Array.from(
    new Set(survivingPonds.map((p) => p.terrainGroup).filter(Boolean))
  );

  const compactPonds = survivingPonds.slice(0, 100).map((p) => ({
    id: p.id,
    s: p.sectorIndex,
    arena: p.arena.slice(0, 120),
    reachPipe: p.reachPipe.slice(0, 100),
    walletHolder: p.walletHolder.slice(0, 80),
    terrainGroup: p.terrainGroup.slice(0, 60),
  }));

  const systemPrompt = `You are the Step 2D Exit Gate Auditor for "Mind My Business".
Before locking Step 2 for Step 3, run exactly 3 sanity checks on the completed 160-sector scan:
1. zero_solution_pollution: Check if any surviving pond accidentally smuggled in a solution, tool, service pitch, or assumed pain point. If any pond is polluted, add its id to removedPondIds.
2. zero_atlas_skipping: Confirm all ${totalScanned} of 160 atlas sectors were actually scanned without cherry-picking.
3. real_reach_check: Check whether each surviving pond's reachPipe genuinely opens today from Player 1's actual activeReachPipes (not just open on paper). If any pond is realistically unreachable, add its id to removedPondIds.

Also consolidate the raw terrainGroup strings into 4 to 8 clean, consistent, neutral Terrain Group names via terrainNormalization (mapping every original terrainGroup string to a clean normalized name).

${languageInstruction(language)}

Return strictly valid JSON:
{
  "checks": [
    { "id": "zero_solution_pollution", "label": "Short title", "passed": true, "note": "Concise factual finding" },
    { "id": "zero_atlas_skipping", "label": "Short title", "passed": true, "note": "Concise factual finding" },
    { "id": "real_reach_check", "label": "Short title", "passed": true, "note": "Concise factual finding" }
  ],
  "removedPondIds": ["only ids that fail pollution or real reach check"],
  "terrainNormalization": {
    "Original Terrain Name": "Normalized Clean Terrain Name"
  },
  "finalSummary": "1-2 neutral sentences summarizing the final clean Step 2 sheet ready for Step 3."
}`;

  const userPrompt = `SCAN TOTALS:
- Total Atlas Sectors Scanned: ${totalScanned} / 160
- Sectors Fully Eliminated: ${eliminatedCount}
- Surviving Ponds Before Exit Gate: ${survivingPonds.length}

PLAYER 1 ACTIVE REACH PIPES:
${JSON.stringify(channi.activeReachPipes)}

PLAYER 1 HARD CONSTRAINTS:
${JSON.stringify(channi.hardConstraints)}

UNIQUE TERRAIN GROUPS TO NORMALIZE:
${JSON.stringify(uniqueTerrains)}

SURVIVING PONDS SAMPLE/LIST:
${JSON.stringify(compactPonds)}

Run the 3 Stage 2D Exit Gate sanity checks now.`;

  const raw = await callAiJson<Partial<ExitGateResult>>({
    models: MISTRAL_REASONING_MODELS,
    systemPrompt,
    userPrompt,
    temperature: 0.1,
    maxTokens: 1800,
    fast: false,
  });

  const validIds = new Set(survivingPonds.map((p) => p.id));

  return {
    checks: Array.isArray(raw.checks)
      ? raw.checks
          .filter(
            (c): c is ExitGateCheckItem =>
              Boolean(
                c &&
                  (c.id === 'zero_solution_pollution' ||
                    c.id === 'zero_atlas_skipping' ||
                    c.id === 'real_reach_check')
              )
          )
          .map((c) => ({
            id: c.id,
            label: typeof c.label === 'string' ? c.label.trim() : c.id,
            passed: Boolean(c.passed),
            note: typeof c.note === 'string' ? c.note.trim() : '',
          }))
      : [],
    removedPondIds: Array.isArray(raw.removedPondIds)
      ? raw.removedPondIds.filter(
          (id): id is string => typeof id === 'string' && validIds.has(id)
        )
      : [],
    terrainNormalization:
      raw.terrainNormalization && typeof raw.terrainNormalization === 'object'
        ? Object.fromEntries(
            Object.entries(raw.terrainNormalization).filter(
              ([k, v]) => typeof k === 'string' && typeof v === 'string' && v.trim().length > 0
            )
          )
        : {},
    finalSummary:
      typeof raw.finalSummary === 'string' ? raw.finalSummary.trim() : '',
  };
}
