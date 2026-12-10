import type { Language } from './stepOneContent';

export type SignalLevel = 'high' | 'medium' | 'low';

export type UserCheckValue = 'yes' | 'unsure' | 'no';

export interface UserArenaChecks {
  canWatchQuietly?: UserCheckValue;
  samePersonPays?: UserCheckValue;
  lessCrowded?: UserCheckValue;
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

export interface StepThreeCopy {
  kicker: string;
  backToStep2: string;
  emptyStep2Title: string;
  emptyStep2Body: string;
  emptyStep2Action: string;
  stageLabels: {
    '3A': string;
    '3B': string;
    '3C': string;
    '3D': string;
  };
  // Stage 3A — 100% neutral, user-driven, zero AI guessing
  triageTitle: string;
  triageSubtitle: string;
  triageNoAiNote: string;
  triageGuideHeading: string;
  triageCheck1Title: string;
  triageCheck1Desc: string;
  triageCheck2Title: string;
  triageCheck2Desc: string;
  triageCheck3Title: string;
  triageCheck3Desc: string;
  triageCheckShort: {
    canWatchQuietly: string;
    samePersonPays: string;
    lessCrowded: string;
  };
  triageOptionLabels: Record<UserCheckValue, string>;
  triageSearchPlaceholder: string;
  triageAllGroupsLabel: string;
  triageReachLabel: string;
  triagePaysLabel: string;
  triageSelectLabel: string;
  triageSelectedLabel: string;
  triageConfirmedTag: string;
  triageListHeading: string;
  triageSkippedHeading: string;
  triageReopenLabel: string;
  triageSelectionHint: string;
  triageSelectedCount: (n: number) => string;
  triageStartAction: string;
  // Stage 3B — Watch quietly
  observeTitle: string;
  observeSubtitle: string;
  observeLoading: string;
  observeWhereHeading: string;
  observeModeALabel: string;
  observeModeAPlaceholder: string;
  observeModeBLabel: string;
  observeModeBPlaceholder: string;
  observeModeCLabel: string;
  observeModeCPlaceholder: string;
  observeExitTriggerLabel: string;
  observeSubmitAction: string;
  observeChangeArenaAction: string;
  // Stage 3C — Reality check
  diagnoseTitle: string;
  diagnoseLoading: string;
  diagnoseStateHeading: string;
  statePlainLabels: Record<DynamicStateCode, string>;
  diagnoseCompetitorsHeading: string;
  diagnosePresentYes: string;
  diagnosePresentNo: string;
  diagnoseCompensatorHeading: string;
  diagnoseControlHeading: string;
  diagnoseRootConstraintLabel: string;
  diagnoseRefereeLabel: string;
  diagnoseRuinLabel: string;
  diagnoseTrapsHeading: string;
  diagnoseUnknownsHeading: string;
  diagnoseVerdictClosedLabel: string;
  diagnoseVerdictNeedsProbeLabel: string;
  diagnoseVerdictVerifiedLabel: string;
  diagnoseCloseAndNextAction: string;
  diagnoseProceedProbeAction: string;
  diagnoseLockCoordinateAction: string;
  diagnoseEditObservationsAction: string;
  elasticityLabels: {
    elastic_cheap: string;
    straining: string;
    inelastic_breaking: string;
  };
  // Stage 3D — Simple real-life questions & final summary
  probeTitle: string;
  probeSubtitle: string;
  probeLoading: string;
  probeQuestionsHeading: string;
  probeActiveSignalsHeading: string;
  probeDefenseSignalsHeading: string;
  probeNotesLabel: string;
  probeNotesPlaceholder: string;
  probeFinalizeAction: string;
  probeBackToDiagnosisAction: string;
  finalLoading: string;
  finalVerifiedTitle: string;
  finalVerifiedSubtitle: string;
  finalClosedTitle: string;
  finalClosedSubtitle: string;
  copyCoordinateAction: string;
  copiedLabel: string;
  switchNextWaitingAction: string;
  returnToTriageAction: string;
  retryLabel: string;
  coordinateFields: {
    brokenMechanism: string;
    costOfInaction: string;
    currentCompensator: string;
    alignedPlayerMap: string;
    observedStateEvidence: string;
    dominantBlockerOnA: string;
    falsificationCondition: string;
  };
}

export const STEP_THREE_COPY: Record<Language, StepThreeCopy> = {
  en: {
    kicker: 'Mind My Business · Step 3',
    backToStep2: 'Step 2 list',
    emptyStep2Title: 'Your Step 2 list is empty.',
    emptyStep2Body:
      'Finish Step 2 first so you have your real list of places to look into here.',
    emptyStep2Action: 'Go to Step 2',
    stageLabels: {
      '3A': '1. Pick',
      '3B': '2. Watch',
      '3C': '3. Check',
      '3D': '4. Confirm',
    },
    triageTitle: 'Pick 1 or 2 places to look at first.',
    triageSubtitle:
      'Checking everything at once drains your time and energy. Pick just 1 or 2 to start — nothing is deleted, the rest stay on your waiting list.',
    triageNoAiNote:
      'No AI guesses or old data here. You see your exact Step 2 facts and decide with your own eyes.',
    triageGuideHeading: '3 quick checks to help you choose (optional)',
    triageCheck1Title: 'Can you watch quietly?',
    triageCheck1Desc:
      'Can you see their real work and spending without texting or calling anyone first?',
    triageCheck2Title: 'Does the same person feel it and pay?',
    triageCheck2Desc:
      'Is the person dealing with the work also the one who makes the decision and pays, without middlemen?',
    triageCheck3Title: 'Is it less crowded?',
    triageCheck3Desc:
      'Or are thousands of people already spamming them with pitches every day?',
    triageCheckShort: {
      canWatchQuietly: 'Watch quietly?',
      samePersonPays: 'Same person pays?',
      lessCrowded: 'Less crowded?',
    },
    triageOptionLabels: {
      yes: 'Yes',
      unsure: 'Not sure',
      no: 'No',
    },
    triageSearchPlaceholder: 'Search your Step 2 list…',
    triageAllGroupsLabel: 'All groups',
    triageReachLabel: 'How you reach them',
    triagePaysLabel: 'Who pays',
    triageSelectLabel: 'Pick',
    triageSelectedLabel: 'Picked',
    triageConfirmedTag: 'Confirmed',
    triageListHeading: 'Your Step 2 list',
    triageSkippedHeading: 'Skipped for now',
    triageReopenLabel: 'Bring back',
    triageSelectionHint: 'Pick 1 or 2 places to start watching quietly.',
    triageSelectedCount: (n) => `${n} / 2 picked`,
    triageStartAction: 'Watch quietly',
    observeTitle: "Watch quietly first. Don't message anyone yet.",
    observeSubtitle:
      "Spend 30–60 minutes looking at how things really run. Don't pitch or ask yet. If everything looks fine, write that honestly.",
    observeLoading: 'Writing your simple checklist of what to look at…',
    observeWhereHeading: 'Where to look quietly',
    observeModeALabel: '1. Where does work get stuck, delayed, or lost?',
    observeModeAPlaceholder:
      'Write only what you actually saw slowing down, repeating, or slipping — or "nothing seen".',
    observeModeBLabel: '2. What extra manual patches are they using to keep going?',
    observeModeBPlaceholder:
      'Write any messy manual steps, side notes, or extra effort they use to hold things together — or "nothing seen".',
    observeModeCLabel: '3. Where are they already spending real money, daily hours, or redoing work?',
    observeModeCPlaceholder:
      'Write real spending, wasted hours, or rework you actually saw — not people just complaining.',
    observeExitTriggerLabel: 'When to stop and move on',
    observeSubmitAction: 'Check if this is real',
    observeChangeArenaAction: 'Pick a different place',
    diagnoseTitle: 'Is this a real struggle, or does it just look messy?',
    diagnoseLoading: 'Checking what you saw with zero assumptions…',
    diagnoseStateHeading: 'Where things stand right now',
    statePlainLabels: {
      S0: 'Calm — nothing looks broken',
      S1: 'Settled — they live with it using cheap habits',
      S2: 'Under pressure — cracks are starting to show',
      S3: 'Breaking — their current way is failing',
      S4: 'Actively looking — already trying to fix this',
      S5: 'Comparing options — weighing trust and risk',
    },
    diagnoseCompetitorsHeading: 'How they handle it today',
    diagnosePresentYes: 'Seen here',
    diagnosePresentNo: 'Not seen',
    diagnoseCompensatorHeading: 'Their current patch',
    diagnoseControlHeading: 'What could stop or backfire',
    diagnoseRootConstraintLabel: 'Real reason it keeps happening',
    diagnoseRefereeLabel: 'Outside rules or platforms out of your control',
    diagnoseRuinLabel: 'What could go badly wrong if they change',
    diagnoseTrapsHeading: 'Common illusions to watch out for',
    diagnoseUnknownsHeading: 'What we still do not know',
    diagnoseVerdictClosedLabel: 'Skip for now — looks settled',
    diagnoseVerdictNeedsProbeLabel: 'Ask a few real questions next',
    diagnoseVerdictVerifiedLabel: 'Strong real signs seen',
    diagnoseCloseAndNextAction: 'Skip this one & pick next',
    diagnoseProceedProbeAction: 'Prepare simple questions',
    diagnoseLockCoordinateAction: 'Save final summary',
    diagnoseEditObservationsAction: 'Edit what I saw',
    elasticityLabels: {
      elastic_cheap: 'Working fine for them',
      straining: 'Getting stretched',
      inelastic_breaking: 'Breaking right now',
    },
    probeTitle: 'Ask about what already happened — never pitch.',
    probeSubtitle:
      'Never ask "would you pay for X?" People give polite answers. Ask only about the last time things broke and what it actually cost them.',
    probeLoading: 'Writing 3–4 simple everyday questions…',
    probeQuestionsHeading: 'Simple questions to ask',
    probeActiveSignalsHeading: 'Signs they truly want a fix',
    probeDefenseSignalsHeading: 'Signs they are just being polite (move on)',
    probeNotesLabel: 'What you actually heard from 5–10 short chats',
    probeNotesPlaceholder:
      'Write real past events, real money or hours lost, who actually pays, or if people just gave polite brush-offs.',
    probeFinalizeAction: 'Get final answer',
    probeBackToDiagnosisAction: 'Back to reality check',
    finalLoading: 'Putting together your honest final summary…',
    finalVerifiedTitle: 'Confirmed real struggle.',
    finalVerifiedSubtitle:
      'Based only on what you saw and heard — still no guessing solutions.',
    finalClosedTitle: 'Better to skip this one.',
    finalClosedSubtitle:
      'Walking away from a quiet place early saves months. Pick another one from your waiting list.',
    copyCoordinateAction: 'Copy summary',
    copiedLabel: 'Copied',
    switchNextWaitingAction: 'Pick next from waiting list',
    returnToTriageAction: 'Back to Step 3 list',
    retryLabel: 'Try again',
    coordinateFields: {
      brokenMechanism: '1. What exactly keeps breaking',
      costOfInaction: '2. What it costs them to do nothing',
      currentCompensator: '3. How they patch it today & where it fails',
      alignedPlayerMap: '4. Who feels it, who decides, and who pays',
      observedStateEvidence: '5. Real proof they are already spending effort or money',
      dominantBlockerOnA: '6. What is still holding them back from changing',
      falsificationCondition: '7. Clear sign to walk away if this goes cold',
    },
  },
  hi: {
    kicker: 'Mind My Business · चरण 3',
    backToStep2: 'चरण 2 की सूची',
    emptyStep2Title: 'चरण 2 की सूची अभी खाली है।',
    emptyStep2Body:
      'पहले चरण 2 पूरा करें ताकि यहाँ देखने के लिए आपकी असली सूची तैयार रहे।',
    emptyStep2Action: 'चरण 2 पर जाएँ',
    stageLabels: {
      '3A': '1. चुनें',
      '3B': '2. देखें',
      '3C': '3. परखें',
      '3D': '4. पक्का करें',
    },
    triageTitle: 'पहले देखने के लिए 1 या 2 जगह चुनें।',
    triageSubtitle:
      'सब जगह एक साथ जाने से आपका समय और ऊर्जा खत्म हो जाएगी। अभी बस 1 या 2 चुनें — कुछ भी हटाया नहीं जाएगा, बाकी प्रतीक्षा सूची में रहेंगे।',
    triageNoAiNote:
      'यहाँ AI का कोई अंदाज़ा या पुराना डेटा नहीं है। आप अपने चरण 2 के असली तथ्य देखकर ख़ुद तय करते हैं।',
    triageGuideHeading: 'चुनने में मदद के लिए 3 आसान जाँच (वैकल्पिक)',
    triageCheck1Title: 'क्या आप चुपचाप देख सकते हैं?',
    triageCheck1Desc:
      'क्या किसी को संदेश या फ़ोन किए बिना आप उनका असली काम और खर्च देख सकते हैं?',
    triageCheck2Title: 'क्या तकलीफ़ झेलने वाला और पैसे देने वाला एक ही है?',
    triageCheck2Desc:
      'क्या वही व्यक्ति फ़ैसला और भुगतान करता है, या बीच में और लोग बैठे हैं?',
    triageCheck3Title: 'क्या वहाँ भीड़ कम है?',
    triageCheck3Desc:
      'या पहले से हज़ारों लोग उन्हें रोज़ बेचने के संदेश भेज रहे हैं?',
    triageCheckShort: {
      canWatchQuietly: 'चुपचाप देख सकते हैं?',
      samePersonPays: 'वही पैसे देता है?',
      lessCrowded: 'भीड़ कम है?',
    },
    triageOptionLabels: {
      yes: 'हाँ',
      unsure: 'पक्का नहीं',
      no: 'नहीं',
    },
    triageSearchPlaceholder: 'अपनी सूची में खोजें…',
    triageAllGroupsLabel: 'सभी समूह',
    triageReachLabel: 'आप कैसे पहुँचेंगे',
    triagePaysLabel: 'पैसे कौन देता है',
    triageSelectLabel: 'चुनें',
    triageSelectedLabel: 'चुना गया',
    triageConfirmedTag: 'पक्का हुआ',
    triageListHeading: 'आपकी चरण 2 सूची',
    triageSkippedHeading: 'अभी के लिए छोड़े गए',
    triageReopenLabel: 'वापस लाएँ',
    triageSelectionHint: 'चुपचाप देखना शुरू करने के लिए 1 या 2 जगह चुनें।',
    triageSelectedCount: (n) => `${n} / 2 चुने गए`,
    triageStartAction: 'चुपचाप देखें',
    observeTitle: 'पहले चुपचाप देखें। अभी किसी को संदेश न भेजें।',
    observeSubtitle:
      '30–60 मिनट तक देखें कि काम असल में कैसे चल रहा है। अभी कुछ बेचें या पूछें नहीं। अगर सब ठीक दिखे, तो साफ़ वही लिखें।',
    observeLoading: 'क्या-क्या देखना है, इसकी आसान सूची बन रही है…',
    observeWhereHeading: 'चुपचाप कहाँ देखें',
    observeModeALabel: '1. काम कहाँ अटकता, देर होता या छूट जाता है?',
    observeModeAPlaceholder:
      'सिर्फ़ वही लिखें जो वास्तव में अटकते या छूटते देखा — या "कुछ नहीं दिखा"।',
    observeModeBLabel: '2. काम चलाने के लिए वे कौन-से अजीब मैनुअल जुगाड़ कर रहे हैं?',
    observeModeBPlaceholder:
      'जो भी अतिरिक्त मेहनत, अलग से लिखी पर्ची या जुगाड़ दिखा, वही लिखें — या "कुछ नहीं दिखा"।',
    observeModeCLabel: '3. असली पैसा, रोज़ के घंटे या दोबारा मेहनत कहाँ खर्च हो रही है?',
    observeModeCPlaceholder:
      'सिर्फ़ देखा गया असली खर्च या समय लिखें — लोगों की सिर्फ़ कही हुई शिकायतें नहीं।',
    observeExitTriggerLabel: 'कब रुककर आगे बढ़ जाएँ',
    observeSubmitAction: 'परखें कि यह असली है या नहीं',
    observeChangeArenaAction: 'दूसरी जगह चुनें',
    diagnoseTitle: 'यह असली परेशानी है, या बस बाहर से बिखरा दिखता है?',
    diagnoseLoading: 'बिना किसी अंदाज़े के आपकी देखी बातें परखी जा रही हैं…',
    diagnoseStateHeading: 'अभी हालात कैसे हैं',
    statePlainLabels: {
      S0: 'शांत — कुछ टूटता नहीं दिख रहा',
      S1: 'जमा हुआ — सस्ती आदत या जुगाड़ से काम चल रहा है',
      S2: 'दबाव बढ़ रहा है — छोटी दरारें दिखने लगी हैं',
      S3: 'टूट रहा है — पुराना तरीका अब साथ छोड़ रहा है',
      S4: 'खोज जारी — वे ख़ुद हल ढूँढने में लगे हैं',
      S5: 'तौल रहे हैं — भरोसा और जोखिम देखकर फ़ैसला ले रहे हैं',
    },
    diagnoseCompetitorsHeading: 'आज वे इसे कैसे संभाल रहे हैं',
    diagnosePresentYes: 'दिखा',
    diagnosePresentNo: 'नहीं दिखा',
    diagnoseCompensatorHeading: 'उनका मौजूदा तरीका',
    diagnoseControlHeading: 'क्या चीज़ रोक सकती है या उल्टी पड़ सकती है',
    diagnoseRootConstraintLabel: 'ऐसा बार-बार होने की असली वजह',
    diagnoseRefereeLabel: 'बाहरी नियम या प्लेटफ़ॉर्म जो आपके हाथ में नहीं',
    diagnoseRuinLabel: 'बदलने पर उनके लिए क्या बड़ा नुकसान हो सकता है',
    diagnoseTrapsHeading: 'इन आम ग़लतफ़हमियों से बचें',
    diagnoseUnknownsHeading: 'क्या बातें अभी साफ़ नहीं हुईं',
    diagnoseVerdictClosedLabel: 'अभी छोड़ दें — हालात शांत दिखते हैं',
    diagnoseVerdictNeedsProbeLabel: 'आगे कुछ आसान सवाल पूछें',
    diagnoseVerdictVerifiedLabel: 'असली और मज़बूत संकेत दिखे',
    diagnoseCloseAndNextAction: 'इसे छोड़ें और अगला चुनें',
    diagnoseProceedProbeAction: 'आसान सवाल तैयार करें',
    diagnoseLockCoordinateAction: 'अंतिम सारांश सहेजें',
    diagnoseEditObservationsAction: 'देखी बातें बदलें',
    elasticityLabels: {
      elastic_cheap: 'उनके लिए आराम से चल रहा है',
      straining: 'दबाव में खिंच रहा है',
      inelastic_breaking: 'अभी टूट रहा है',
    },
    probeTitle: 'जो पहले हुआ वही पूछें — कभी कुछ बेचें नहीं।',
    probeSubtitle:
      '"क्या आप इसके पैसे देंगे?" कभी न पूछें — लोग बस शराफ़त में हाँ बोल देते हैं। सिर्फ़ पिछली बार काम बिगड़ने की असली बात और खर्च पूछें।',
    probeLoading: '3–4 आसान और सीधे सवाल तैयार हो रहे हैं…',
    probeQuestionsHeading: 'पूछने के लिए आसान सवाल',
    probeActiveSignalsHeading: 'संकेत कि वे सच में हल चाहते हैं',
    probeDefenseSignalsHeading: 'संकेत कि वे बस टाल रहे हैं (आगे बढ़ें)',
    probeNotesLabel: '5–10 छोटी बातचीत में लोगों ने असल में क्या बताया',
    probeNotesPlaceholder:
      'पिछली असली घटनाएँ, असली समय या पैसों का नुकसान, फ़ैसला कौन लेता है, या अगर लोग बस टाल गए तो वह लिखें।',
    probeFinalizeAction: 'अंतिम फ़ैसला देखें',
    probeBackToDiagnosisAction: 'जाँच पर वापस जाएँ',
    finalLoading: 'आपका ईमानदार अंतिम सारांश तैयार हो रहा है…',
    finalVerifiedTitle: 'असली परेशानी पक्की हुई।',
    finalVerifiedSubtitle:
      'सिर्फ़ आपकी देखी और सुनी बातों पर आधारित — अभी भी किसी हल का अंदाज़ा नहीं।',
    finalClosedTitle: 'इसे छोड़ देना ही बेहतर है।',
    finalClosedSubtitle:
      'ठंडी जगह से समय पर आगे बढ़ना महीने बचाता है। प्रतीक्षा सूची से अगली जगह चुनें।',
    copyCoordinateAction: 'सारांश कॉपी करें',
    copiedLabel: 'कॉपी हो गया',
    switchNextWaitingAction: 'प्रतीक्षा सूची से अगला चुनें',
    returnToTriageAction: 'चरण 3 सूची पर लौटें',
    retryLabel: 'फिर से कोशिश करें',
    coordinateFields: {
      brokenMechanism: '1. असल में क्या बार-बार टूट रहा है',
      costOfInaction: '2. कुछ न करने पर क्या नुकसान हो रहा है',
      currentCompensator: '3. आज वे कैसे काम चला रहे हैं और कहाँ फँस रहे हैं',
      alignedPlayerMap: '4. किसे दिक्कत है, कौन फ़ैसला लेता है और कौन पैसे देता है',
      observedStateEvidence: '5. असली सबूत कि वे पहले से समय या पैसा खर्च कर रहे हैं',
      dominantBlockerOnA: '6. बदलने से उन्हें अभी क्या रोक रहा है',
      falsificationCondition: '7. कब मान लें कि मामला ठंडा है और आगे बढ़ जाएँ',
    },
  },
  hinglish: {
    kicker: 'Mind My Business · Step 3',
    backToStep2: 'Step 2 list',
    emptyStep2Title: 'Step 2 ki list abhi khaali hai.',
    emptyStep2Body:
      'Pehle Step 2 poora karo taaki yahan dekhne ke liye aapki asli list ready rahe.',
    emptyStep2Action: 'Step 2 par jao',
    stageLabels: {
      '3A': '1. Chuno',
      '3B': '2. Dekho',
      '3C': '3. Parkho',
      '3D': '4. Pakka karo',
    },
    triageTitle: 'Pehle dekhne ke liye 1 ya 2 jagah chuno.',
    triageSubtitle:
      'Sab jagah ek saath ghusne se time aur energy khatam ho jaati hai. Abhi sirf 1 ya 2 chuno — kuch bhi delete nahi hoga, baaki waiting list me rahenge.',
    triageNoAiNote:
      'Yahan AI ka koi andaza ya purana data nahi hai. Aap apni Step 2 list dekh kar khud faisla karte ho.',
    triageGuideHeading: 'Chunne ke liye 3 aasaan checks (optional)',
    triageCheck1Title: 'Kya aap chupchaap dekh sakte ho?',
    triageCheck1Desc:
      'Kya kisi ko message ya call kiye bina aap unka asli kaam aur kharch dekh sakte ho?',
    triageCheck2Title: 'Kya dard jhelne wala aur paisa dene wala ek hi hai?',
    triageCheck2Desc:
      'Kya wahi insaan faisla aur payment karta hai, ya beech me aur log baithe hain?',
    triageCheck3Title: 'Kya wahan bheed kam hai?',
    triageCheck3Desc:
      'Ya pehle se hazaaron log unhe roz bechne ke message bhej rahe hain?',
    triageCheckShort: {
      canWatchQuietly: 'Chupchaap dekh sakte ho?',
      samePersonPays: 'Wahi paisa deta hai?',
      lessCrowded: 'Bheed kam hai?',
    },
    triageOptionLabels: {
      yes: 'Haan',
      unsure: 'Pakka nahi',
      no: 'Nahi',
    },
    triageSearchPlaceholder: 'Apni list me search karo…',
    triageAllGroupsLabel: 'Saare groups',
    triageReachLabel: 'Aap kaise pahunchoge',
    triagePaysLabel: 'Paisa kaun deta hai',
    triageSelectLabel: 'Chuno',
    triageSelectedLabel: 'Chuna gaya',
    triageConfirmedTag: 'Pakka hua',
    triageListHeading: 'Aapki Step 2 list',
    triageSkippedHeading: 'Abhi ke liye chhode gaye',
    triageReopenLabel: 'Wapas lao',
    triageSelectionHint: 'Chupchaap dekhna shuru karne ke liye 1 ya 2 jagah chuno.',
    triageSelectedCount: (n) => `${n} / 2 chune gaye`,
    triageStartAction: 'Chupchaap dekho',
    observeTitle: 'Pehle chupchaap dekho. Abhi kisi ko message mat karo.',
    observeSubtitle:
      '30–60 minute dekho ki kaam asal me kaise chal raha hai. Abhi kuch bechna ya puchna nahi hai. Agar sab theek chale, toh seedha wahi likho.',
    observeLoading: 'Kya-kya dekhna hai, uski simple checklist ban rahi hai…',
    observeWhereHeading: 'Chupchaap kahan dekhna hai',
    observeModeALabel: '1. Kaam kahan atak, delay ya miss ho raha hai?',
    observeModeAPlaceholder:
      'Sirf wahi likho jo sach me atakte, repeat ya miss hote dekha — ya "kuch nahi dikha".',
    observeModeBLabel: '2. Kaam chalane ke liye woh kaunse extra manual jugaad kar rahe hain?',
    observeModeBPlaceholder:
      'Jo bhi extra manual mehnat, alag notes ya jugaad dikha, wahi likho — ya "kuch nahi dikha".',
    observeModeCLabel: '3. Asli paisa, roz ke ghante ya dobara mehnat kahan kharch ho rahi hai?',
    observeModeCPlaceholder:
      'Sirf dekha gaya asli kharch ya waqt likho — logon ki zubani shikayatein nahi.',
    observeExitTriggerLabel: 'Kab ruk kar aage badh jana hai',
    observeSubmitAction: 'Check karo yeh asli hai ya nahi',
    observeChangeArenaAction: 'Doosri jagah chuno',
    diagnoseTitle: 'Yeh asli takleef hai, ya sirf bahar se bikhra lagta hai?',
    diagnoseLoading: 'Bina kisi andaze ke aapki dekhi baatein check ho rahi hain…',
    diagnoseStateHeading: 'Abhi haalat kaise hain',
    statePlainLabels: {
      S0: 'Shaant — kuch toot-ta nahi dikh raha',
      S1: 'Set hai — sasti aadat ya jugaad se kaam chal raha hai',
      S2: 'Dabav badh raha hai — chhoti dararein dikhne lagi hain',
      S3: 'Toot raha hai — purana tareeka ab fail ho raha hai',
      S4: 'Khud dhoondh rahe hain — hal ke liye koshish chal rahi hai',
      S5: 'Tol-mol kar rahe hain — bharosa aur risk dekh rahe hain',
    },
    diagnoseCompetitorsHeading: 'Aaj woh ise kaise sambhal rahe hain',
    diagnosePresentYes: 'Dikha',
    diagnosePresentNo: 'Nahi dikha',
    diagnoseCompensatorHeading: 'Unka abhi ka tareeka',
    diagnoseControlHeading: 'Kya cheez rok sakti hai ya ulta pad sakti hai',
    diagnoseRootConstraintLabel: 'Aisa baar-baar hone ki asli wajah',
    diagnoseRefereeLabel: 'Bahari rules ya platforms jo aapke haath me nahi',
    diagnoseRuinLabel: 'Badalne par unke liye kya bada nuksan ho sakta hai',
    diagnoseTrapsHeading: 'In aam galatfehmiyon se bachein',
    diagnoseUnknownsHeading: 'Kya baatein abhi saaf nahi hui',
    diagnoseVerdictClosedLabel: 'Abhi chhod do — haalat shaant lagte hain',
    diagnoseVerdictNeedsProbeLabel: 'Aage kuch seedhe sawal pucho',
    diagnoseVerdictVerifiedLabel: 'Asli aur pakke signs dikhe',
    diagnoseCloseAndNextAction: 'Ise chhodo aur agla chuno',
    diagnoseProceedProbeAction: 'Simple sawal taiyar karo',
    diagnoseLockCoordinateAction: 'Final summary save karo',
    diagnoseEditObservationsAction: 'Dekhi baatein edit karo',
    elasticityLabels: {
      elastic_cheap: 'Unke liye aasani se chal raha hai',
      straining: 'Dabav me khich raha hai',
      inelastic_breaking: 'Abhi toot raha hai',
    },
    probeTitle: 'Jo pehle hua wahi pucho — kabhi pitch mat karo.',
    probeSubtitle:
      '"Kya aap iske paise doge?" kabhi mat pucho — log bas sharafat me haan bol dete hain. Sirf pichli baar kaam bigadne ki asli baat aur kharch pucho.',
    probeLoading: '3–4 simple aur natural sawal ban rahe hain…',
    probeQuestionsHeading: 'Puchne ke liye simple sawal',
    probeActiveSignalsHeading: 'Signs ki woh sach me hal chahte hain',
    probeDefenseSignalsHeading: 'Signs ki woh bas taal rahe hain (aage badho)',
    probeNotesLabel: '5–10 chhoti baatcheet me logon ne sach me kya bataya',
    probeNotesPlaceholder:
      'Pichli asli ghatna, asli paisa ya time ka nuksan, faisla kaun leta hai, ya agar log bas taal gaye toh wahi likho.',
    probeFinalizeAction: 'Final faisla dekho',
    probeBackToDiagnosisAction: 'Reality check par wapas jao',
    finalLoading: 'Aapki imaandaar final summary ban rahi hai…',
    finalVerifiedTitle: 'Asli takleef pakki hui.',
    finalVerifiedSubtitle:
      'Sirf aapki dekhi aur suni baaton par based — abhi bhi kisi solution ka andaza nahi.',
    finalClosedTitle: 'Ise chhod dena hi behtar hai.',
    finalClosedSubtitle:
      'Thandi jagah se jaldi aage badhna mahine bachata hai. Waiting list se agla chuno.',
    copyCoordinateAction: 'Summary copy karo',
    copiedLabel: 'Copied',
    switchNextWaitingAction: 'Waiting list se agla chuno',
    returnToTriageAction: 'Step 3 list par wapas jao',
    retryLabel: 'Phir se try karo',
    coordinateFields: {
      brokenMechanism: '1. Asal me kya baar-baar toot raha hai',
      costOfInaction: '2. Kuch na karne par kya nuksan ho raha hai',
      currentCompensator: '3. Aaj woh kaise kaam chala rahe hain aur kahan atak rahe hain',
      alignedPlayerMap: '4. Kise dikkat hai, kaun faisla leta hai aur kaun paisa deta hai',
      observedStateEvidence: '5. Asli saboot ki woh pehle se waqt ya paisa kharch kar rahe hain',
      dominantBlockerOnA: '6. Badalne se unhe abhi kya rok raha hai',
      falsificationCondition: '7. Kab maan lein ki maamla thanda hai aur aage badh jayein',
    },
  },
};
