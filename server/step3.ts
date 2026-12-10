import {
  callAiJson,
  languageInstruction,
  MISTRAL_REASONING_MODELS,
  type ChanniProfile,
  type SupportedLanguage,
  type SurvivingPond,
} from './mistral.ts';

export type SignalLevel = 'high' | 'medium' | 'low';

export interface TriageArenaItem {
  pondId: string;
  tier: 'active' | 'waiting';
  observability: SignalLevel;
  observabilityNote: string;
  roleAlignment: SignalLevel;
  roleAlignmentNote: string;
  noiseClarity: SignalLevel;
  noiseClarityNote: string;
  summary: string;
}

export interface StepThreeTriageResult {
  summary: string;
  recommendedActiveIds: string[];
  items: TriageArenaItem[];
}

export interface SilentObservationGuide {
  pondId: string;
  observationScope: string;
  whereToLookSilently: string[];
  modeA: {
    title: string;
    whatToWatch: string[];
  };
  modeB: {
    title: string;
    whatToWatch: string[];
  };
  modeC: {
    title: string;
    whatToWatch: string[];
  };
  zeroMessagingReminder: string;
  falsificationTrigger: string;
}

export interface ArenaObservationsInput {
  modeA: string;
  modeB: string;
  modeC: string;
}

export interface ExistingCompetitorAssessment {
  competitor:
    | 'quietly_enduring'
    | 'manual_habit_or_cheap_staff'
    | 'free_cobbled_workaround'
    | 'existing_paid_vendor'
    | 'higher_priority_crisis';
  label: string;
  present: boolean;
  note: string;
}

export type DynamicStateCode = 'S0' | 'S1' | 'S2' | 'S3' | 'S4' | 'S5';

export type FalsificationStatus =
  | 'VERIFIED_ACTIVE'
  | 'NEEDS_MODE_D'
  | 'CLOSED_NON_REACTIVE';

export interface ArenaDiagnosisResult {
  stateCode: DynamicStateCode;
  stateLabel: string;
  stateExplanation: string;
  existingCompetitors: ExistingCompetitorAssessment[];
  compensatorElasticity: 'elastic_cheap' | 'straining' | 'inelastic_breaking';
  compensatorNote: string;
  controlAndRisk: {
    rootConstraint: string;
    refereeRisk: string;
    ruinRisk: string;
    controllable: boolean;
  };
  falsePositiveTrapsTriggered: string[];
  falsificationStatus: FalsificationStatus;
  openUnknowns: string[];
  verdictSummary: string;
}

export interface ModeDProbeQuestion {
  targetUnknown: string;
  question: string;
  whatItTests: string;
}

export interface ModeDProbePlan {
  whyProbingIsNeeded: string;
  avoidHypotheticalsRule: string;
  questions: ModeDProbeQuestion[];
  activeSignalsToWatch: string[];
  defenseReflexSignals: string[];
}

export interface VerifiedProblemCoordinate {
  brokenMechanism: string;
  costOfInaction: string;
  currentCompensator: string;
  alignedPlayerMap: string;
  observedStateEvidence: string;
  dominantBlockerOnA: string;
  falsificationCondition: string;
}

export interface StepThreeFinalResult {
  verdict: 'VERIFIED_COORDINATE' | 'CLOSED_NON_REACTIVE';
  reason: string;
  coordinate: VerifiedProblemCoordinate | null;
}

const LAYMAN_STYLE_RULE = `PLAIN EVERYDAY LANGUAGE RULE (MANDATORY):
- Write like one sensible friend talking plainly to another. Short, direct, clear everyday sentences.
- STRICTLY NEVER use textbook, startup, or internal framework jargon in your text values.
- BANNED WORDS IN YOUR OUTPUT TEXT: "S0", "S1", "S2", "S3", "S4", "S5", "Mode A", "Mode B", "Mode C", "Mode D", "Triage", "Falsification", "Compensator", "Elasticity", "Inelastic", "Equilibrium", "Rupture", "Activation Energy", "Ea", "Action Inequality", "P_perceived", "C_risk", "C_switching", "Ruin Variance", "Referee", "Role 1", "Role 2", "Role 3", "Role 4", "Role 5", "Role 6", "Split-Role", "Non-Reactive", "Coordinate", "Telemetry", "Archaeology", "Observer Projection", "Complaint Mirage", "Protected Dysfunction", "Peak-Stress Distortion", "Channi", "Player 1", "Player 2".
- Use plain everyday equivalents instead (for example: "working fine as is", "their current patch is breaking", "the person who pays", "extra effort to switch", "a rule or platform you don't control", "clear sign to stop and move on").
- ZERO OLD-DATA ASSUMPTIONS: Never make up statistics, market trends, or guesses from old training data. Rely ONLY on what is written in the user's input.`;

function normalizeStringArray(val: unknown, max = 8): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
    .map((x) => x.trim())
    .slice(0, max);
}

/**
 * Stage 3A — Purely neutral pass-through (ZERO AI assumptions, ZERO old-data ranking).
 * Kept as a neutral helper so no endpoint breaks if called, while never guessing scores or picking favorites.
 */
export async function triageStepThreeArenas(
  _language: SupportedLanguage,
  _channi: ChanniProfile,
  ponds: SurvivingPond[]
): Promise<StepThreeTriageResult> {
  const capped = ponds.slice(0, 200);
  return {
    summary: '',
    recommendedActiveIds: [],
    items: capped.map((p) => ({
      pondId: p.id,
      tier: 'waiting',
      observability: 'medium',
      observabilityNote: p.reachPipe,
      roleAlignment: 'medium',
      roleAlignmentNote: p.walletHolder,
      noiseClarity: 'medium',
      noiseClarityNote: '',
      summary: '',
    })),
  };
}

/**
 * Stage 3B — Quiet Observation Guide (Zero messaging, zero solution guessing, plain everyday language)
 */
export async function generateObservationGuide(
  language: SupportedLanguage,
  channi: ChanniProfile,
  pond: SurvivingPond
): Promise<SilentObservationGuide> {
  const systemPrompt = `You are a calm, neutral observation helper. Your ONLY job is to help the user spend 30–60 minutes quietly watching ONE specific group of people/businesses before texting, calling, or pitching anyone.

NON-NEGOTIABLE RULES:
1. ZERO MESSAGING / ZERO PITCHING: Do not tell the user to contact, survey, or pitch anyone yet.
2. ZERO SOLUTION BIAS & ZERO ASSUMED PROBLEMS: Do NOT assume anything is broken here! Do NOT mention any app, software, service, or business idea. Do NOT invent old-data stereotypes about this industry. Just give neutral, practical things to look at so the user can see with their own eyes whether anything is actually breaking — or whether everything is running fine.
3. STAY STRICTLY WITHIN THE USER'S REAL WAYS OF REACHING PEOPLE: Base "whereToLookSilently" ONLY on this group's reach route and the user's real channels (online or local in-person — never force one over the other).
4. Cover 3 simple silent checks (3 short, plain bullets each):
   - modeA: Where daily work, orders, requests, handoffs, or money visibly slow down, pile up, repeat, or fall through the cracks.
   - modeB: What extra manual effort, double-checking, messy workarounds, or temporary patches people are using just to keep things moving.
   - modeC: Where real money, daily hours, or redone work is ALREADY visibly being spent today (not just people complaining).
5. Give ONE plain-language "falsificationTrigger": a clear, everyday sign during this 30–60 minute check that shows things are running fine and the user should move on without wasting time.
6. ${LAYMAN_STYLE_RULE}
7. ${languageInstruction(language)}

Return strictly valid JSON:
{
  "observationScope": "1-2 short everyday sentences explaining how to watch quietly for 30-60 minutes without assuming any problem exists.",
  "whereToLookSilently": ["plain observable place 1 matching their real reach route", "place 2", "place 3"],
  "modeA": {
    "title": "Where work gets stuck or lost",
    "whatToWatch": ["short plain thing to look for 1", "thing 2", "thing 3"]
  },
  "modeB": {
    "title": "Extra manual workarounds",
    "whatToWatch": ["short plain thing to look for 1", "thing 2", "thing 3"]
  },
  "modeC": {
    "title": "Real money or time already being spent",
    "whatToWatch": ["short plain thing to look for 1", "thing 2", "thing 3"]
  },
  "zeroMessagingReminder": "1 plain sentence reminding why watching quietly beats asking people right away.",
  "falsificationTrigger": "1 clear everyday sign that means everything is settled here and it is best to move on."
}`;

  const userPrompt = `USER'S REAL LIMITS & WAYS OF REACHING PEOPLE:
${JSON.stringify(
  {
    summary: channi.summary,
    hardConstraints: channi.hardConstraints,
    activeReachPipes: channi.activeReachPipes,
  },
  null,
  2
)}

PLACE CHOSEN TO WATCH QUIETLY:
${JSON.stringify(pond, null, 2)}

Write the simple, neutral, jargon-free 30-60 minute silent observation checklist now.`;

  const raw = await callAiJson<Partial<SilentObservationGuide>>({
    models: MISTRAL_REASONING_MODELS,
    systemPrompt,
    userPrompt,
    temperature: 0.1,
    maxTokens: 1500,
    fast: false,
  });

  return {
    pondId: pond.id,
    observationScope:
      typeof raw.observationScope === 'string' ? raw.observationScope.trim() : '',
    whereToLookSilently: normalizeStringArray(raw.whereToLookSilently, 5),
    modeA: {
      title:
        typeof raw.modeA?.title === 'string' && raw.modeA.title.trim()
          ? raw.modeA.title.trim()
          : 'Where work gets stuck or lost',
      whatToWatch: normalizeStringArray(raw.modeA?.whatToWatch, 4),
    },
    modeB: {
      title:
        typeof raw.modeB?.title === 'string' && raw.modeB.title.trim()
          ? raw.modeB.title.trim()
          : 'Extra manual workarounds',
      whatToWatch: normalizeStringArray(raw.modeB?.whatToWatch, 4),
    },
    modeC: {
      title:
        typeof raw.modeC?.title === 'string' && raw.modeC.title.trim()
          ? raw.modeC.title.trim()
          : 'Real money or time already being spent',
      whatToWatch: normalizeStringArray(raw.modeC?.whatToWatch, 4),
    },
    zeroMessagingReminder:
      typeof raw.zeroMessagingReminder === 'string'
        ? raw.zeroMessagingReminder.trim()
        : '',
    falsificationTrigger:
      typeof raw.falsificationTrigger === 'string'
        ? raw.falsificationTrigger.trim()
        : '',
  };
}

/**
 * Stage 3C — Reality Check (Real struggle vs. mirage — strict internal rigor, 100% layman words)
 */
export async function diagnoseArenaObservations(
  language: SupportedLanguage,
  channi: ChanniProfile,
  pond: SurvivingPond,
  observations: ArenaObservationsInput
): Promise<ArenaDiagnosisResult> {
  const systemPrompt = `You are a completely honest, neutral reality-checker.

CRITICAL ANTI-BIAS RULE:
The user wants to find a good opportunity — YOU MUST NOT BE BIASED TOWARD FINDING ONE.
Base your judgment ONLY on what the user ACTUALLY saw and wrote below. Never invent extra facts from old training data.
If the user saw little/nothing, or only something that looks messy to an outsider while nobody is actually losing real money/time or looking for a fix, you MUST say plainly that things look settled and return falsificationStatus: "CLOSED_NON_REACTIVE".
NEVER suggest a product, tool, service, or fix.

INTERNAL CHECKS TO RUN SILENTLY (express the results in 100% plain everyday words):
1. State classification (internal JSON code only: "S0" | "S1" | "S2" | "S3" | "S4" | "S5"):
   - S0: Nothing looks broken or costly.
   - S1: Looks messy or people complain, but cheap habits/patches easily absorb it and nobody is trying to change.
   - S2: Pressure is building and patches are straining, not yet urgent.
   - S3: Their current patch is visibly failing and costing real money/time right now.
   - S4: They are actively spending time/money searching for or trying fixes right now.
   - S5: Actively comparing options and weighing trust, effort to switch, and risk.
   (Remember: spoken complaints mean nothing; real spent money, daily lost hours, or failed fix attempts are real proof.)

2. Check the 5 everyday ways people handle things today:
   - quietly_enduring (just living with it)
   - manual_habit_or_cheap_staff (doing it by hand or using cheap help)
   - free_cobbled_workaround (free makeshift patches like notes, spreadsheets, chats)
   - existing_paid_vendor (already paying a tool, agency, or helper)
   - higher_priority_crisis (a bigger fire taking all their attention)
   Set compensatorElasticity to "elastic_cheap" (handling it easily), "straining" (getting stretched), or "inelastic_breaking" (breaking right now).

3. Check what is really causing it and what could go wrong:
   - rootConstraint: The real underlying reason this keeps happening (in plain words).
   - refereeRisk: Whether an outside platform, rule, or gatekeeper outside anyone's control can break everything overnight.
   - ruinRisk: Whether trying to change this could cause serious loss, embarrassment, or trouble for the person deciding.
   - controllable: true ONLY if this is genuinely within normal control and not blocked by an outside rule/platform or fatal downside risk.

4. Check for common illusions/traps (write each triggered trap in 1 short, plain everyday sentence — NO academic trap names!):
   - Thinking something is a problem just because it looks messy from the outside
   - Mistaking casual complaining for real willingness to act
   - The person feeling the annoyance is not the person who decides or pays
   - The cost of fixing or switching is bigger than the actual loss
   - Too much trust, setup effort, or internal politics to realistically change
   - Someone inside benefits from keeping things messy
   - Watching during one rare busy day and thinking every day is like that

5. Choose falsificationStatus honestly:
   - "CLOSED_NON_REACTIVE": Settled / working fine enough / no real money or time being burned / blocked by middlemen or outside rules. Tell the user clearly to skip this one and try the next from their waiting list.
   - "NEEDS_MODE_D": Real friction and real spent effort/money were seen, BUT we still don't know key inside facts (like whether the person who feels it also pays, how much it really costs, or why they haven't changed yet). List 1–3 clear questions in openUnknowns.
   - "VERIFIED_ACTIVE": Clear, direct proof of failing workarounds, real ongoing loss, aligned decision-maker, and manageable risk was ALREADY observed.

6. ${LAYMAN_STYLE_RULE}
7. ${languageInstruction(language)}

Return strictly valid JSON:
{
  "stateCode": "S0" | "S1" | "S2" | "S3" | "S4" | "S5",
  "stateLabel": "Short plain everyday label (NO S0-S5 code in this text)",
  "stateExplanation": "2 short everyday sentences grounded ONLY in what the user actually wrote",
  "existingCompetitors": [
    { "competitor": "quietly_enduring", "label": "Just living with it", "present": true, "note": "Short plain note" },
    { "competitor": "manual_habit_or_cheap_staff", "label": "Manual work or cheap help", "present": false, "note": "Short plain note" },
    { "competitor": "free_cobbled_workaround", "label": "Free makeshift patches", "present": true, "note": "Short plain note" },
    { "competitor": "existing_paid_vendor", "label": "Already paying a vendor or tool", "present": false, "note": "Short plain note" },
    { "competitor": "higher_priority_crisis", "label": "Busy with a bigger crisis", "present": false, "note": "Short plain note" }
  ],
  "compensatorElasticity": "elastic_cheap" | "straining" | "inelastic_breaking",
  "compensatorNote": "1-2 short everyday sentences on whether their current way of handling it is holding up or breaking",
  "controlAndRisk": {
    "rootConstraint": "Plain everyday reason this keeps happening (or why nothing serious was seen)",
    "refereeRisk": "Plain note on outside rules, platforms, or gatekeepers",
    "ruinRisk": "Plain note on what could go badly wrong if they try to change",
    "controllable": true
  },
  "falsePositiveTrapsTriggered": ["Plain 1-sentence warning if a trap applies, empty array if none"],
  "falsificationStatus": "VERIFIED_ACTIVE" | "NEEDS_MODE_D" | "CLOSED_NON_REACTIVE",
  "openUnknowns": ["Plain question we still cannot see from the outside (empty if skipping)"],
  "verdictSummary": "2 direct, plain, unbiased sentences giving the honest conclusion."
}`;

  const userPrompt = `USER'S REAL LIMITS & REACH ROUTES:
${JSON.stringify(
  {
    summary: channi.summary,
    hardConstraints: channi.hardConstraints,
    activeReachPipes: channi.activeReachPipes,
  },
  null,
  2
)}

PLACE BEING CHECKED:
${JSON.stringify(pond, null, 2)}

WHAT THE USER ACTUALLY SAW WHILE WATCHING QUIETLY:
- Where work gets stuck, delayed, or lost:
${observations.modeA.trim() || '(Nothing seen)'}

- Extra manual workarounds or patches seen:
${observations.modeB.trim() || '(Nothing seen)'}

- Real money, daily hours, or redone work already being spent:
${observations.modeC.trim() || '(Nothing seen)'}

Give a completely honest, unbiased, jargon-free reality check now.`;

  const raw = await callAiJson<Partial<ArenaDiagnosisResult>>({
    models: MISTRAL_REASONING_MODELS,
    systemPrompt,
    userPrompt,
    temperature: 0.05,
    maxTokens: 2000,
    fast: false,
  });

  const validStates = new Set<DynamicStateCode>(['S0', 'S1', 'S2', 'S3', 'S4', 'S5']);
  const stateCode: DynamicStateCode =
    typeof raw.stateCode === 'string' && validStates.has(raw.stateCode as DynamicStateCode)
      ? (raw.stateCode as DynamicStateCode)
      : 'S1';

  const validVerdicts = new Set<FalsificationStatus>([
    'VERIFIED_ACTIVE',
    'NEEDS_MODE_D',
    'CLOSED_NON_REACTIVE',
  ]);
  const falsificationStatus: FalsificationStatus =
    typeof raw.falsificationStatus === 'string' &&
    validVerdicts.has(raw.falsificationStatus as FalsificationStatus)
      ? (raw.falsificationStatus as FalsificationStatus)
      : stateCode === 'S0' || stateCode === 'S1'
        ? 'CLOSED_NON_REACTIVE'
        : 'NEEDS_MODE_D';

  const validComp = new Set([
    'quietly_enduring',
    'manual_habit_or_cheap_staff',
    'free_cobbled_workaround',
    'existing_paid_vendor',
    'higher_priority_crisis',
  ]);

  const existingCompetitors: ExistingCompetitorAssessment[] = Array.isArray(
    raw.existingCompetitors
  )
    ? raw.existingCompetitors
        .filter(
          (c): c is ExistingCompetitorAssessment =>
            Boolean(c && typeof c.competitor === 'string' && validComp.has(c.competitor))
        )
        .map((c) => ({
          competitor: c.competitor,
          label: typeof c.label === 'string' ? c.label.trim() : c.competitor,
          present: Boolean(c.present),
          note: typeof c.note === 'string' ? c.note.trim() : '',
        }))
    : [];

  const elasticity =
    raw.compensatorElasticity === 'elastic_cheap' ||
    raw.compensatorElasticity === 'straining' ||
    raw.compensatorElasticity === 'inelastic_breaking'
      ? raw.compensatorElasticity
      : 'elastic_cheap';

  return {
    stateCode,
    stateLabel:
      typeof raw.stateLabel === 'string' && raw.stateLabel.trim()
        ? raw.stateLabel.trim()
        : '',
    stateExplanation:
      typeof raw.stateExplanation === 'string' ? raw.stateExplanation.trim() : '',
    existingCompetitors,
    compensatorElasticity: elasticity,
    compensatorNote:
      typeof raw.compensatorNote === 'string' ? raw.compensatorNote.trim() : '',
    controlAndRisk: {
      rootConstraint:
        typeof raw.controlAndRisk?.rootConstraint === 'string'
          ? raw.controlAndRisk.rootConstraint.trim()
          : '',
      refereeRisk:
        typeof raw.controlAndRisk?.refereeRisk === 'string'
          ? raw.controlAndRisk.refereeRisk.trim()
          : '',
      ruinRisk:
        typeof raw.controlAndRisk?.ruinRisk === 'string'
          ? raw.controlAndRisk.ruinRisk.trim()
          : '',
      controllable: Boolean(raw.controlAndRisk?.controllable),
    },
    falsePositiveTrapsTriggered: normalizeStringArray(
      raw.falsePositiveTrapsTriggered,
      7
    ),
    falsificationStatus,
    openUnknowns: normalizeStringArray(raw.openUnknowns, 5),
    verdictSummary:
      typeof raw.verdictSummary === 'string' ? raw.verdictSummary.trim() : '',
  };
}

/**
 * Stage 3D — Simple Real-Life Questions (Strictly past/present facts, never hypotheticals, plain language)
 */
export async function generateProbePlan(
  language: SupportedLanguage,
  channi: ChanniProfile,
  pond: SurvivingPond,
  diagnosis: ArenaDiagnosisResult
): Promise<ModeDProbePlan> {
  const systemPrompt = `You are helping someone prepare 3–4 short, natural, everyday questions to ask 5–10 real people so they can check the few remaining unknowns honestly.

NON-NEGOTIABLE RULES:
1. NEVER PITCH AND NEVER ASK HYPOTHETICAL QUESTIONS: Never write "Would you pay for X?", "Would you use Y?", "If there were a tool...", or "Do you struggle with...?". Those only get polite fake answers.
2. ASK ONLY ABOUT REAL PAST OR PRESENT EVENTS: Every question must sound like a normal human asking about what actually happened recently — the last time things broke, what they did to patch it, what it cost in time or money, or who actually makes the final call.
3. TARGET ONLY THE REMAINING UNKNOWNS from the reality check.
4. Give two short plain lists:
   - activeSignalsToWatch: Real signs that they are truly trying to fix this right now.
   - defenseReflexSignals: Real signs that they are just being polite, brushing it off, or actually fine as-is (meaning it is time to move on).
5. ${LAYMAN_STYLE_RULE}
6. ${languageInstruction(language)}

Return strictly valid JSON:
{
  "whyProbingIsNeeded": "1-2 plain sentences on what we still need to confirm in real conversation.",
  "avoidHypotheticalsRule": "1 plain sentence reminding never to pitch or ask 'would you pay?' questions.",
  "questions": [
    {
      "targetUnknown": "Short plain label of what this checks",
      "question": "Exact natural everyday question to ask",
      "whatItTests": "1 short plain sentence on what a real answer tells you"
    }
  ],
  "activeSignalsToWatch": ["plain sign 1", "plain sign 2", "plain sign 3"],
  "defenseReflexSignals": ["plain brush-off sign 1", "plain brush-off sign 2", "plain brush-off sign 3"]
}`;

  const userPrompt = `USER'S REACH ROUTES:
${JSON.stringify(channi.activeReachPipes)}

PLACE BEING CHECKED:
${JSON.stringify(pond, null, 2)}

REALITY CHECK NOTES & REMAINING UNKNOWNS:
${JSON.stringify(
  {
    stateExplanation: diagnosis.stateExplanation,
    compensatorNote: diagnosis.compensatorNote,
    openUnknowns: diagnosis.openUnknowns,
    falsePositiveTrapsTriggered: diagnosis.falsePositiveTrapsTriggered,
  },
  null,
  2
)}

Write 3-4 natural, jargon-free, past-reality questions now.`;

  const raw = await callAiJson<Partial<ModeDProbePlan>>({
    models: MISTRAL_REASONING_MODELS,
    systemPrompt,
    userPrompt,
    temperature: 0.1,
    maxTokens: 1500,
    fast: false,
  });

  const questions: ModeDProbeQuestion[] = Array.isArray(raw.questions)
    ? raw.questions
        .filter(
          (q): q is ModeDProbeQuestion =>
            Boolean(q && typeof q.question === 'string' && q.question.trim().length > 0)
        )
        .slice(0, 4)
        .map((q) => ({
          targetUnknown:
            typeof q.targetUnknown === 'string' ? q.targetUnknown.trim() : '',
          question: q.question.trim(),
          whatItTests:
            typeof q.whatItTests === 'string' ? q.whatItTests.trim() : '',
        }))
    : [];

  return {
    whyProbingIsNeeded:
      typeof raw.whyProbingIsNeeded === 'string' ? raw.whyProbingIsNeeded.trim() : '',
    avoidHypotheticalsRule:
      typeof raw.avoidHypotheticalsRule === 'string'
        ? raw.avoidHypotheticalsRule.trim()
        : '',
    questions,
    activeSignalsToWatch: normalizeStringArray(raw.activeSignalsToWatch, 4),
    defenseReflexSignals: normalizeStringArray(raw.defenseReflexSignals, 4),
  };
}

/**
 * Final Verdict — 7-Point Plain-Language Confirmed Summary OR Honest Skip
 */
export async function finalizeStepThreeCoordinate(
  language: SupportedLanguage,
  channi: ChanniProfile,
  pond: SurvivingPond,
  observations: ArenaObservationsInput,
  diagnosis: ArenaDiagnosisResult,
  probeNotes: string
): Promise<StepThreeFinalResult> {
  const systemPrompt = `You are the final unbiased gatekeeper deciding whether the user's real-world evidence proves an active, real struggle — OR whether they should honestly skip this one and move to the next place on their waiting list.

CRITICAL ZERO-BIAS RULE:
- NEVER force a pass! If the real observations and conversations show polite answers without past spending, brushing things off, cheap habits handling it fine, middlemen blocking decisions, or uncontrollable outside rules, return verdict: "CLOSED_NON_REACTIVE" with coordinate: null.
- Return verdict: "VERIFIED_COORDINATE" ONLY when all 7 facts below are genuinely backed by what the user actually saw and heard (never invented from old data, never mentioning solutions or product ideas):
  1. brokenMechanism: Exactly what keeps breaking, how often, and when.
  2. costOfInaction: Real money, hours, or customers already being lost if nothing changes.
  3. currentCompensator: How they patch it today, what that patch costs, and where it is failing.
  4. alignedPlayerMap: Who feels the trouble, who patches it, who decides, who pays, and who could block a change.
  5. observedStateEvidence: Concrete proof of money or effort ALREADY spent trying to deal with it (not polite wishes).
  6. dominantBlockerOnA: The main thing still holding them back from switching (lack of trust, too much setup effort, habit, or fear of breaking what works).
  7. falsificationCondition: The clear everyday sign that would tell you this cooled down and it is time to walk away.
- ZERO SOLUTION POLLUTION: Never suggest a product, offer, tool, or pitch.
- ${LAYMAN_STYLE_RULE}
- ${languageInstruction(language)}

Return strictly valid JSON:
{
  "verdict": "VERIFIED_COORDINATE" | "CLOSED_NON_REACTIVE",
  "reason": "2 plain, honest, unbiased sentences explaining the final call.",
  "coordinate": {
    "brokenMechanism": "...",
    "costOfInaction": "...",
    "currentCompensator": "...",
    "alignedPlayerMap": "...",
    "observedStateEvidence": "...",
    "dominantBlockerOnA": "...",
    "falsificationCondition": "..."
  }
}`;

  const userPrompt = `USER'S REAL LIMITS & REACH ROUTES:
${JSON.stringify(
  {
    summary: channi.summary,
    hardConstraints: channi.hardConstraints,
    activeReachPipes: channi.activeReachPipes,
  },
  null,
  2
)}

PLACE CHECKED:
${JSON.stringify(pond, null, 2)}

QUIET OBSERVATIONS:
- Where work gets stuck/lost: ${observations.modeA.trim() || '(None)'}
- Extra manual patches: ${observations.modeB.trim() || '(None)'}
- Real money/hours already spent: ${observations.modeC.trim() || '(None)'}

REALITY CHECK:
${JSON.stringify(diagnosis, null, 2)}

REAL CONVERSATION NOTES (if any):
${probeNotes.trim() || '(No conversations done — judge strictly from quiet observations and reality check)'}

Give the honest, jargon-free final call now.`;

  const raw = await callAiJson<Partial<StepThreeFinalResult>>({
    models: MISTRAL_REASONING_MODELS,
    systemPrompt,
    userPrompt,
    temperature: 0.05,
    maxTokens: 1800,
    fast: false,
  });

  const isVerified =
    raw.verdict === 'VERIFIED_COORDINATE' &&
    raw.coordinate &&
    typeof raw.coordinate === 'object';

  if (!isVerified || !raw.coordinate) {
    return {
      verdict: 'CLOSED_NON_REACTIVE',
      reason:
        typeof raw.reason === 'string' && raw.reason.trim()
          ? raw.reason.trim()
          : 'What you saw does not show an urgent, breaking struggle yet. Skip this one for now and try the next place on your waiting list.',
      coordinate: null,
    };
  }

  return {
    verdict: 'VERIFIED_COORDINATE',
    reason: typeof raw.reason === 'string' ? raw.reason.trim() : '',
    coordinate: {
      brokenMechanism:
        typeof raw.coordinate.brokenMechanism === 'string'
          ? raw.coordinate.brokenMechanism.trim()
          : '',
      costOfInaction:
        typeof raw.coordinate.costOfInaction === 'string'
          ? raw.coordinate.costOfInaction.trim()
          : '',
      currentCompensator:
        typeof raw.coordinate.currentCompensator === 'string'
          ? raw.coordinate.currentCompensator.trim()
          : '',
      alignedPlayerMap:
        typeof raw.coordinate.alignedPlayerMap === 'string'
          ? raw.coordinate.alignedPlayerMap.trim()
          : '',
      observedStateEvidence:
        typeof raw.coordinate.observedStateEvidence === 'string'
          ? raw.coordinate.observedStateEvidence.trim()
          : '',
      dominantBlockerOnA:
        typeof raw.coordinate.dominantBlockerOnA === 'string'
          ? raw.coordinate.dominantBlockerOnA.trim()
          : '',
      falsificationCondition:
        typeof raw.coordinate.falsificationCondition === 'string'
          ? raw.coordinate.falsificationCondition.trim()
          : '',
    },
  };
}
