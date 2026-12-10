import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import {
  getAtlasSectorByIndex,
  loadFullThaliAtlas,
} from './server/atlas.ts';
import {
  buildAndVerifyChanni,
  filterSectorBatch,
  filterSingleSector,
  getMistralConfigStatus,
  runExitGateCheck,
  type ChanniProfile,
  type StepOneQA,
  type SupportedLanguage,
  type SurvivingPond,
} from './server/mistral.ts';
import {
  diagnoseArenaObservations,
  finalizeStepThreeCoordinate,
  generateObservationGuide,
  generateProbePlan,
  triageStepThreeArenas,
  type ArenaDiagnosisResult,
  type ArenaObservationsInput,
  type DynamicStateCode,
  type FalsificationStatus,
} from './server/step3.ts';

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

function parseLanguage(value: unknown): SupportedLanguage {
  if (value === 'hi' || value === 'hinglish' || value === 'en') {
    return value;
  }
  return 'en';
}

function sanitizeQaPairs(raw: unknown): StepOneQA[] | null {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > 20) {
    return null;
  }
  const result: StepOneQA[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') return null;
    const rec = item as Record<string, unknown>;
    const id = typeof rec.id === 'string' ? rec.id.slice(0, 80) : '';
    const roundNumber =
      typeof rec.roundNumber === 'number' && Number.isInteger(rec.roundNumber)
        ? rec.roundNumber
        : 1;
    const question =
      typeof rec.question === 'string' ? rec.question.trim().slice(0, 1000) : '';
    const answer =
      typeof rec.answer === 'string' ? rec.answer.trim().slice(0, 4000) : '';

    if (!question || !answer) return null;
    result.push({ id, roundNumber, question, answer });
  }
  return result;
}

function sanitizeChanni(raw: unknown): ChanniProfile | null {
  if (!raw || typeof raw !== 'object') return null;
  const rec = raw as Record<string, unknown>;
  if (!Array.isArray(rec.gates) || rec.gates.length === 0) return null;

  return {
    summary: typeof rec.summary === 'string' ? rec.summary.slice(0, 2000) : '',
    gates: rec.gates.slice(0, 10).map((g, idx) => {
      const gate = (g ?? {}) as Record<string, unknown>;
      return {
        id: typeof gate.id === 'string' ? gate.id.slice(0, 60) : `gate-${idx + 1}`,
        name: typeof gate.name === 'string' ? gate.name.slice(0, 200) : '',
        hardLimit:
          typeof gate.hardLimit === 'string' ? gate.hardLimit.slice(0, 600) : '',
        allowedScope:
          typeof gate.allowedScope === 'string'
            ? gate.allowedScope.slice(0, 600)
            : '',
      };
    }),
    hardConstraints: Array.isArray(rec.hardConstraints)
      ? rec.hardConstraints
          .filter((x): x is string => typeof x === 'string')
          .slice(0, 20)
          .map((x) => x.slice(0, 400))
      : [],
    softConstraintsFlagged: Array.isArray(rec.softConstraintsFlagged)
      ? rec.softConstraintsFlagged
          .filter((x): x is string => typeof x === 'string')
          .slice(0, 20)
          .map((x) => x.slice(0, 400))
      : [],
    verificationNote:
      typeof rec.verificationNote === 'string'
        ? rec.verificationNote.slice(0, 1000)
        : '',
    activeReachPipes: Array.isArray(rec.activeReachPipes)
      ? rec.activeReachPipes
          .filter((x): x is string => typeof x === 'string')
          .slice(0, 20)
          .map((x) => x.slice(0, 300))
      : [],
  };
}

function sanitizePond(raw: unknown, fallbackIndex = 1): SurvivingPond | null {
  if (!raw || typeof raw !== 'object') return null;
  const p = raw as Record<string, unknown>;
  const arena = typeof p.arena === 'string' ? p.arena.trim().slice(0, 400) : '';
  if (!arena) return null;
  return {
    id:
      typeof p.id === 'string' && p.id.trim()
        ? p.id.trim().slice(0, 60)
        : `pond-${fallbackIndex}`,
    sectorIndex: Number.isFinite(Number(p.sectorIndex)) ? Number(p.sectorIndex) : 0,
    sectorTitle:
      typeof p.sectorTitle === 'string' ? p.sectorTitle.trim().slice(0, 200) : '',
    arena,
    reachPipe: typeof p.reachPipe === 'string' ? p.reachPipe.trim().slice(0, 300) : '',
    walletHolder:
      typeof p.walletHolder === 'string' ? p.walletHolder.trim().slice(0, 300) : '',
    terrainGroup:
      typeof p.terrainGroup === 'string' ? p.terrainGroup.trim().slice(0, 120) : '',
  };
}

function sanitizePonds(raw: unknown): SurvivingPond[] {
  if (!Array.isArray(raw)) return [];
  const list: SurvivingPond[] = [];
  for (let i = 0; i < Math.min(raw.length, 400); i += 1) {
    const clean = sanitizePond(raw[i], i + 1);
    if (clean) list.push(clean);
  }
  return list;
}

function sanitizeObservations(raw: unknown): ArenaObservationsInput | null {
  if (!raw || typeof raw !== 'object') return null;
  const rec = raw as Record<string, unknown>;
  const modeA = typeof rec.modeA === 'string' ? rec.modeA.trim().slice(0, 4000) : '';
  const modeB = typeof rec.modeB === 'string' ? rec.modeB.trim().slice(0, 4000) : '';
  const modeC = typeof rec.modeC === 'string' ? rec.modeC.trim().slice(0, 4000) : '';
  if (!modeA && !modeB && !modeC) return null;
  return { modeA, modeB, modeC };
}

function sanitizeDiagnosis(raw: unknown): ArenaDiagnosisResult | null {
  if (!raw || typeof raw !== 'object') return null;
  const rec = raw as Record<string, unknown>;
  const validStates = new Set<DynamicStateCode>(['S0', 'S1', 'S2', 'S3', 'S4', 'S5']);
  const stateCode: DynamicStateCode =
    typeof rec.stateCode === 'string' && validStates.has(rec.stateCode as DynamicStateCode)
      ? (rec.stateCode as DynamicStateCode)
      : 'S1';

  const validVerdicts = new Set<FalsificationStatus>([
    'VERIFIED_ACTIVE',
    'NEEDS_MODE_D',
    'CLOSED_NON_REACTIVE',
  ]);
  const falsificationStatus: FalsificationStatus =
    typeof rec.falsificationStatus === 'string' &&
    validVerdicts.has(rec.falsificationStatus as FalsificationStatus)
      ? (rec.falsificationStatus as FalsificationStatus)
      : 'NEEDS_MODE_D';

  const validComp = new Set([
    'quietly_enduring',
    'manual_habit_or_cheap_staff',
    'free_cobbled_workaround',
    'existing_paid_vendor',
    'higher_priority_crisis',
  ]);

  const rawControl =
    rec.controlAndRisk && typeof rec.controlAndRisk === 'object'
      ? (rec.controlAndRisk as Record<string, unknown>)
      : {};

  return {
    stateCode,
    stateLabel:
      typeof rec.stateLabel === 'string' ? rec.stateLabel.slice(0, 160) : stateCode,
    stateExplanation:
      typeof rec.stateExplanation === 'string'
        ? rec.stateExplanation.slice(0, 1500)
        : '',
    existingCompetitors: Array.isArray(rec.existingCompetitors)
      ? rec.existingCompetitors
          .slice(0, 10)
          .filter((c): c is Record<string, unknown> => Boolean(c && typeof c === 'object'))
          .filter(
            (c) => typeof c.competitor === 'string' && validComp.has(c.competitor)
          )
          .map((c) => ({
            competitor: c.competitor as ArenaDiagnosisResult['existingCompetitors'][number]['competitor'],
            label: typeof c.label === 'string' ? c.label.slice(0, 160) : '',
            present: Boolean(c.present),
            note: typeof c.note === 'string' ? c.note.slice(0, 500) : '',
          }))
      : [],
    compensatorElasticity:
      rec.compensatorElasticity === 'elastic_cheap' ||
      rec.compensatorElasticity === 'straining' ||
      rec.compensatorElasticity === 'inelastic_breaking'
        ? rec.compensatorElasticity
        : 'straining',
    compensatorNote:
      typeof rec.compensatorNote === 'string' ? rec.compensatorNote.slice(0, 1000) : '',
    controlAndRisk: {
      rootConstraint:
        typeof rawControl.rootConstraint === 'string'
          ? rawControl.rootConstraint.slice(0, 800)
          : '',
      refereeRisk:
        typeof rawControl.refereeRisk === 'string'
          ? rawControl.refereeRisk.slice(0, 800)
          : '',
      ruinRisk:
        typeof rawControl.ruinRisk === 'string'
          ? rawControl.ruinRisk.slice(0, 800)
          : '',
      controllable: Boolean(rawControl.controllable),
    },
    falsePositiveTrapsTriggered: Array.isArray(rec.falsePositiveTrapsTriggered)
      ? rec.falsePositiveTrapsTriggered
          .filter((x): x is string => typeof x === 'string')
          .slice(0, 10)
          .map((x) => x.slice(0, 300))
      : [],
    falsificationStatus,
    openUnknowns: Array.isArray(rec.openUnknowns)
      ? rec.openUnknowns
          .filter((x): x is string => typeof x === 'string')
          .slice(0, 8)
          .map((x) => x.slice(0, 300))
      : [],
    verdictSummary:
      typeof rec.verdictSummary === 'string' ? rec.verdictSummary.slice(0, 1500) : '',
  };
}

function sendApiError(res: Response, err: unknown) {
  const error = err as Error & { statusCode?: number };
  const status = error?.statusCode && error.statusCode >= 400 ? error.statusCode : 500;
  const message =
    error instanceof Error && error.message
      ? error.message
      : 'Unexpected error while processing request.';
  res.status(status).json({ error: message });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '512kb' }));

  app.get('/api/step2/atlas', (_req: Request, res: Response) => {
    try {
      const sectors = loadFullThaliAtlas();
      const status = getMistralConfigStatus();
      res.json({
        configured: status.configured,
        keyCount: status.keyCount,
        activeMistralKeyCount: status.activeMistralKeyCount,
        hasGeminiFallback: status.hasGeminiFallback,
        totalSectors: sectors.length,
        sectors: sectors.map((sector) => ({
          index: sector.index,
          title: sector.title,
          subClassCount: sector.subClasses.length,
          itemCount: sector.itemCount,
        })),
      });
    } catch (err) {
      sendApiError(res, err);
    }
  });

  app.post('/api/step2/channi', async (req: Request, res: Response) => {
    try {
      const language = parseLanguage(req.body?.language);
      const qaPairs = sanitizeQaPairs(req.body?.qaPairs);
      if (!qaPairs) {
        res.status(400).json({ error: 'Valid Step 1 answers are required.' });
        return;
      }

      const channi = await buildAndVerifyChanni(language, qaPairs);
      res.json({ channi });
    } catch (err) {
      sendApiError(res, err);
    }
  });

  app.post('/api/step2/filter-sector', async (req: Request, res: Response) => {
    try {
      const language = parseLanguage(req.body?.language);
      const sectorIndex = Number(req.body?.sectorIndex);
      if (!Number.isInteger(sectorIndex) || sectorIndex < 1 || sectorIndex > 160) {
        res.status(400).json({ error: 'Valid sectorIndex (1-160) is required.' });
        return;
      }

      const channi = sanitizeChanni(req.body?.channi);
      if (!channi) {
        res.status(400).json({ error: 'Verified Channi profile is required.' });
        return;
      }

      const sector = getAtlasSectorByIndex(sectorIndex);
      if (!sector) {
        res.status(404).json({ error: `Sector #${sectorIndex} was not found.` });
        return;
      }

      const result = await filterSingleSector(language, sector, channi);
      res.json({ result });
    } catch (err) {
      sendApiError(res, err);
    }
  });

  app.post('/api/step2/filter-sectors', async (req: Request, res: Response) => {
    try {
      const language = parseLanguage(req.body?.language);
      const rawIndices: unknown[] = Array.isArray(req.body?.sectorIndices)
        ? req.body.sectorIndices
        : [];
      const sectorIndices: number[] = Array.from(
        new Set<number>(
          rawIndices
            .map((v) => Number(v))
            .filter(
              (n): n is number => Number.isInteger(n) && n >= 1 && n <= 160
            )
        )
      ).slice(0, 5);

      if (sectorIndices.length === 0) {
        res
          .status(400)
          .json({ error: 'At least one valid sectorIndex (1-160) is required.' });
        return;
      }

      const channi = sanitizeChanni(req.body?.channi);
      if (!channi) {
        res.status(400).json({ error: 'Verified Channi profile is required.' });
        return;
      }

      const sectors = sectorIndices
        .map((idx) => getAtlasSectorByIndex(idx))
        .filter((s): s is NonNullable<typeof s> => s !== null);

      if (sectors.length === 0) {
        res.status(404).json({ error: 'Requested sectors were not found.' });
        return;
      }

      const results = await filterSectorBatch(language, sectors, channi);
      res.json({ results });
    } catch (err) {
      sendApiError(res, err);
    }
  });

  app.post('/api/step2/exit-gate', async (req: Request, res: Response) => {
    try {
      const language = parseLanguage(req.body?.language);
      const channi = sanitizeChanni(req.body?.channi);
      if (!channi) {
        res.status(400).json({ error: 'Verified Channi profile is required.' });
        return;
      }

      const totalScanned = Number(req.body?.totalScanned) || 0;
      const eliminatedCount = Number(req.body?.eliminatedCount) || 0;
      const rawPonds = Array.isArray(req.body?.survivingPonds)
        ? req.body.survivingPonds
        : [];

      const survivingPonds: SurvivingPond[] = rawPonds
        .slice(0, 400)
        .filter((p: unknown): p is Record<string, unknown> => Boolean(p && typeof p === 'object'))
        .map((p: Record<string, unknown>, idx: number) => ({
          id: typeof p.id === 'string' ? p.id.slice(0, 40) : `pond-${idx + 1}`,
          sectorIndex: Number(p.sectorIndex) || 0,
          sectorTitle:
            typeof p.sectorTitle === 'string' ? p.sectorTitle.slice(0, 200) : '',
          arena: typeof p.arena === 'string' ? p.arena.slice(0, 400) : '',
          reachPipe:
            typeof p.reachPipe === 'string' ? p.reachPipe.slice(0, 300) : '',
          walletHolder:
            typeof p.walletHolder === 'string' ? p.walletHolder.slice(0, 300) : '',
          terrainGroup:
            typeof p.terrainGroup === 'string' ? p.terrainGroup.slice(0, 120) : '',
        }))
        .filter((p: SurvivingPond) => p.arena.length > 0);

      const exitGate = await runExitGateCheck(
        language,
        channi,
        totalScanned,
        eliminatedCount,
        survivingPonds
      );
      res.json({ exitGate });
    } catch (err) {
      sendApiError(res, err);
    }
  });

  app.post('/api/step3/triage', async (req: Request, res: Response) => {
    try {
      const language = parseLanguage(req.body?.language);
      const channi = sanitizeChanni(req.body?.channi);
      if (!channi) {
        res.status(400).json({ error: 'Verified Step 2 Channi profile is required.' });
        return;
      }
      const ponds = sanitizePonds(req.body?.ponds);
      if (ponds.length === 0) {
        res.status(400).json({ error: 'At least one surviving Step 2 arena is required.' });
        return;
      }
      const triage = await triageStepThreeArenas(language, channi, ponds);
      res.json({ triage });
    } catch (err) {
      sendApiError(res, err);
    }
  });

  app.post('/api/step3/observation-guide', async (req: Request, res: Response) => {
    try {
      const language = parseLanguage(req.body?.language);
      const channi = sanitizeChanni(req.body?.channi);
      const pond = sanitizePond(req.body?.pond);
      if (!channi || !pond) {
        res.status(400).json({ error: 'Verified Channi and target arena are required.' });
        return;
      }
      const guide = await generateObservationGuide(language, channi, pond);
      res.json({ guide });
    } catch (err) {
      sendApiError(res, err);
    }
  });

  app.post('/api/step3/diagnose', async (req: Request, res: Response) => {
    try {
      const language = parseLanguage(req.body?.language);
      const channi = sanitizeChanni(req.body?.channi);
      const pond = sanitizePond(req.body?.pond);
      const observations = sanitizeObservations(req.body?.observations);
      if (!channi || !pond) {
        res.status(400).json({ error: 'Verified Channi and target arena are required.' });
        return;
      }
      if (!observations) {
        res
          .status(400)
          .json({ error: 'Enter at least one silent observation before running diagnosis.' });
        return;
      }
      const diagnosis = await diagnoseArenaObservations(
        language,
        channi,
        pond,
        observations
      );
      res.json({ diagnosis });
    } catch (err) {
      sendApiError(res, err);
    }
  });

  app.post('/api/step3/probe-plan', async (req: Request, res: Response) => {
    try {
      const language = parseLanguage(req.body?.language);
      const channi = sanitizeChanni(req.body?.channi);
      const pond = sanitizePond(req.body?.pond);
      const diagnosis = sanitizeDiagnosis(req.body?.diagnosis);
      if (!channi || !pond || !diagnosis) {
        res
          .status(400)
          .json({ error: 'Channi, target arena, and Stage 3C diagnosis are required.' });
        return;
      }
      const probePlan = await generateProbePlan(language, channi, pond, diagnosis);
      res.json({ probePlan });
    } catch (err) {
      sendApiError(res, err);
    }
  });

  app.post('/api/step3/finalize', async (req: Request, res: Response) => {
    try {
      const language = parseLanguage(req.body?.language);
      const channi = sanitizeChanni(req.body?.channi);
      const pond = sanitizePond(req.body?.pond);
      const observations = sanitizeObservations(req.body?.observations);
      const diagnosis = sanitizeDiagnosis(req.body?.diagnosis);
      const probeNotes =
        typeof req.body?.probeNotes === 'string'
          ? req.body.probeNotes.trim().slice(0, 6000)
          : '';
      if (!channi || !pond || !observations || !diagnosis) {
        res.status(400).json({
          error: 'Channi, arena, silent observations, and Stage 3C diagnosis are required.',
        });
        return;
      }
      const result = await finalizeStepThreeCoordinate(
        language,
        channi,
        pond,
        observations,
        diagnosis,
        probeNotes
      );
      res.json({ result });
    } catch (err) {
      sendApiError(res, err);
    }
  });

  // Never let unknown /api/* paths fall through to SPA HTML
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  // Ensure JSON parse errors or unexpected Express errors on /api/* return JSON
  app.use(
    (
      err: unknown,
      req: Request,
      res: Response,
      next: (e?: unknown) => void
    ) => {
      if (req.path.startsWith('/api')) {
        sendApiError(res, err);
        return;
      }
      next(err);
    }
  );

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Mind My Business server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
