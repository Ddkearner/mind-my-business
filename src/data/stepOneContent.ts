export type Language = 'en' | 'hi' | 'hinglish';

export interface QuestionItem {
  id: string;
  roundNumber: 1 | 2 | 3;
  indexInRound: number;
  roundTotal: number;
  roundTitle: Record<Language, string>;
  prompt: Record<Language, string>;
  placeholder: Record<Language, string>;
}

export interface LanguageOption {
  code: Language;
  label: string;
  nativeNote: string;
}

export const LANGUAGE_OPTIONS: LanguageOption[] = [
  {
    code: 'en',
    label: 'English',
    nativeNote: 'Simple, direct English',
  },
  {
    code: 'hi',
    label: 'हिन्दी',
    nativeNote: 'सरल और सीधी हिन्दी',
  },
  {
    code: 'hinglish',
    label: 'Hinglish',
    nativeNote: 'Seedhi aur aasaan Hinglish',
  },
];

export const UI_COPY: Record<
  Language,
  {
    chooseLanguageTitle: string;
    chooseLanguageSubtitle: string;
    continueLabel: string;
    backLabel: string;
    nextLabel: string;
    finishLabel: string;
    roundPrefix: string;
    depthHint: string;
    shortcutHint: string;
    thankYouTitle: string;
    thankYouBody: string;
    thankYouSubtle: string;
    viewAnswersLabel: string;
    hideAnswersLabel: string;
    copyAnswersLabel: string;
    copiedLabel: string;
    startFreshLabel: string;
    editLabel: string;
    backHomeLabel: string;
  }
> = {
  en: {
    chooseLanguageTitle: 'Choose your language',
    chooseLanguageSubtitle: 'Pick the language you are most comfortable answering in.',
    continueLabel: 'Continue',
    backLabel: 'Back',
    nextLabel: 'Next',
    finishLabel: 'Finish',
    roundPrefix: 'Round',
    depthHint: 'Write as thoroughly as you can. If something does not apply, simply write "nothing".',
    shortcutHint: 'Press Ctrl + Enter to continue',
    thankYouTitle: 'Thank you.',
    thankYouBody:
      'Your answers for Step 1 are complete. Seeing clearly what you have, what you can finish, and where your real limits sit is the right place to begin.',
    thankYouSubtle: 'Everything you wrote stays on this device unless you choose to copy it.',
    viewAnswersLabel: 'View my answers',
    hideAnswersLabel: 'Hide my answers',
    copyAnswersLabel: 'Copy answers',
    copiedLabel: 'Copied',
    startFreshLabel: 'Start again',
    editLabel: 'Edit',
    backHomeLabel: 'Return to start',
  },
  hi: {
    chooseLanguageTitle: 'अपनी भाषा चुनें',
    chooseLanguageSubtitle: 'वह भाषा चुनें जिसमें आप सबसे सहजता से उत्तर दे सकें।',
    continueLabel: 'आगे बढ़ें',
    backLabel: 'पीछे',
    nextLabel: 'अगला',
    finishLabel: 'पूरा करें',
    roundPrefix: 'राउंड',
    depthHint: 'जितना विस्तार से हो सके लिखें। अगर कोई बात आप पर लागू न हो, तो सीधे "कुछ नहीं" लिख दें।',
    shortcutHint: 'आगे बढ़ने के लिए Ctrl + Enter दबाएँ',
    thankYouTitle: 'धन्यवाद।',
    thankYouBody:
      'चरण 1 के आपके सभी उत्तर पूरे हो गए हैं। आपके पास क्या है, आप क्या पूरा कर सकते हैं और आपकी असली सीमाएँ क्या हैं — इसे साफ़ समझना ही सही शुरुआत है।',
    thankYouSubtle: 'आपने जो भी लिखा है वह इसी डिवाइस पर सुरक्षित है।',
    viewAnswersLabel: 'अपने उत्तर देखें',
    hideAnswersLabel: 'उत्तर छुपाएँ',
    copyAnswersLabel: 'उत्तर कॉपी करें',
    copiedLabel: 'कॉपी हो गया',
    startFreshLabel: 'फिर से शुरू करें',
    editLabel: 'बदलें',
    backHomeLabel: 'शुरुआत पर लौटें',
  },
  hinglish: {
    chooseLanguageTitle: 'Apni bhasha chunein',
    chooseLanguageSubtitle: 'Woh bhasha chunein jismein aap aasaani se jawab de sakein.',
    continueLabel: 'Aage badhein',
    backLabel: 'Peeche',
    nextLabel: 'Agla',
    finishLabel: 'Poora karein',
    roundPrefix: 'Round',
    depthHint: 'Jitna detail mein ho sake likhein. Agar kuch laagu nahi hota, toh seedha "kuch nahi" likh dein.',
    shortcutHint: 'Aage badhne ke liye Ctrl + Enter dabayein',
    thankYouTitle: 'Shukriya.',
    thankYouBody:
      'Step 1 ke aapke saare jawab poore ho gaye hain. Aapke paas kya hai, aap kya poora kar sakte hain, aur aapki asli seemayein kya hain — isse saaf samajhna hi sahi shuruat hai.',
    thankYouSubtle: 'Aapne jo bhi likha hai woh isi device par save hai.',
    viewAnswersLabel: 'Apne jawab dekhein',
    hideAnswersLabel: 'Jawab chhupayein',
    copyAnswersLabel: 'Jawab copy karein',
    copiedLabel: 'Copy ho gaya',
    startFreshLabel: 'Phir se shuru karein',
    editLabel: 'Edit',
    backHomeLabel: 'Shuruat par lautien',
  },
};

export const STEP_TWO_COPY: Record<
  Language,
  {
    eyebrow: string;
    workingTitle: string;
    doneTitle: string;
    workingSubtitle: string;
    doneSubtitle: string;
    stageAtlas: string;
    stageChanni: string;
    stageScanning: string;
    stageExitGate: string;
    stagePaused: string;
    stageDone: string;
    pauseLabel: string;
    resumeLabel: string;
    rerunLabel: string;
    retryLabel: string;
    backToStep1: string;
    copySheetLabel: string;
    copiedLabel: string;
    downloadCsvLabel: string;
    allTerrainsLabel: string;
    channiHeading: string;
    hardLimitsHeading: string;
    softLimitsHeading: string;
    reachPipesHeading: string;
    scanLogHeading: string;
    exitGateHeading: string;
    passedTag: string;
    eliminatedTag: string;
    colArena: string;
    colReach: string;
    colWallet: string;
    colTerrain: string;
    sheetHeading: string;
    sheetWaiting: string;
    sheetEmptyDone: string;
    sectorsCheckedLabel: string;
    arenasPassedLabel: string;
    eliminatedSectorsLabel: string;
    continueToStep3: string;
  }
> = {
  en: {
    eyebrow: 'Mind My Business · Step 2',
    workingTitle: 'Finding where you can actually play.',
    doneTitle: 'Your playable arenas.',
    workingSubtitle:
      'Checking all 160 sectors one by one against your real limits — no guessing, no skipping.',
    doneSubtitle:
      'Every sector in the full map has been checked neutrally against your Step 1 limits. This sheet is ready for Step 3.',
    stageAtlas: 'Loading all 160 sectors from the full map...',
    stageChanni: 'Stage 2A · Building and verifying your filter gates (hard vs soft limits)...',
    stageScanning: 'Stage 2B · Checking sector',
    stageExitGate: 'Stage 2D · Running final 3 sanity checks...',
    stagePaused: 'Paused — your progress is saved.',
    stageDone: 'Completed · All 160 sectors checked and verified.',
    pauseLabel: 'Pause',
    resumeLabel: 'Resume',
    rerunLabel: 'Run again',
    retryLabel: 'Retry',
    backToStep1: 'Edit Step 1 answers',
    copySheetLabel: 'Copy sheet',
    copiedLabel: 'Copied',
    downloadCsvLabel: 'Download CSV',
    allTerrainsLabel: 'All groups',
    channiHeading: 'Stage 2A · Verified filter gates',
    hardLimitsHeading: 'Verified hard limits',
    softLimitsHeading: 'Soft limits kept open',
    reachPipesHeading: 'Active reach routes',
    scanLogHeading: 'Stage 2B · Sector-by-sector check',
    exitGateHeading: 'Stage 2D · Final sanity checks',
    passedTag: 'Passed',
    eliminatedTag: 'Filtered out',
    colArena: 'Player 2 Arena',
    colReach: 'Active Reach Pipe',
    colWallet: 'Wallet-Holder',
    colTerrain: 'Terrain Group',
    sheetHeading: 'Playable arenas sheet',
    sheetWaiting: 'Passing arenas will appear here one by one as each sector is checked.',
    sheetEmptyDone:
      'No sector passed all hard limits. You can edit your Step 1 answers to review your limits and run again.',
    sectorsCheckedLabel: 'sectors checked',
    arenasPassedLabel: 'playable arenas',
    eliminatedSectorsLabel: 'sectors filtered out',
    continueToStep3: 'Continue to Step 3',
  },
  hi: {
    eyebrow: 'Mind My Business · चरण 2',
    workingTitle: 'आपके खेलने लायक मैदान छांटे जा रहे हैं।',
    doneTitle: 'आपके खेलने लायक मैदान।',
    workingSubtitle:
      'सभी 160 क्षेत्रों को आपकी असली सीमाओं पर एक-एक करके परखा जा रहा है — बिना किसी अंदाज़े या चूक के।',
    doneSubtitle:
      'पूरे नक्शे के हर क्षेत्र को निष्पक्ष रूप से परखा जा चुका है। यह शीट चरण 3 के लिए तैयार है।',
    stageAtlas: 'पूरे नक्शे के सभी 160 क्षेत्र लोड हो रहे हैं...',
    stageChanni: 'चरण 2A · आपकी असली छन्नी (कठोर बनाम नरम सीमाएँ) तैयार और सत्यापित हो रही है...',
    stageScanning: 'चरण 2B · क्षेत्र की जाँच',
    stageExitGate: 'चरण 2D · अंतिम 3 जाँच पूरी हो रही हैं...',
    stagePaused: 'रोका गया — आपकी प्रगति सहेजी गई है।',
    stageDone: 'पूरा हुआ · सभी 160 क्षेत्रों की जाँच और सत्यापन पूरा।',
    pauseLabel: 'रोकें',
    resumeLabel: 'जारी रखें',
    rerunLabel: 'फिर से चलाएँ',
    retryLabel: 'पुनः प्रयास करें',
    backToStep1: 'चरण 1 के उत्तर बदलें',
    copySheetLabel: 'शीट कॉपी करें',
    copiedLabel: 'कॉपी हो गया',
    downloadCsvLabel: 'CSV डाउनलोड करें',
    allTerrainsLabel: 'सभी समूह',
    channiHeading: 'चरण 2A · सत्यापित फ़िल्टर गेट्स',
    hardLimitsHeading: 'पक्की कठोर सीमाएँ',
    softLimitsHeading: 'नरम झिझक (इन्हें रुकावट नहीं बनाया)',
    reachPipesHeading: 'सक्रिय पहुँच के रास्ते',
    scanLogHeading: 'चरण 2B · एक-एक क्षेत्र की जाँच',
    exitGateHeading: 'चरण 2D · अंतिम 3 जाँच',
    passedTag: 'पास',
    eliminatedTag: 'बाहर किया गया',
    colArena: 'प्लेयर 2 मैदान',
    colReach: 'सक्रिय पहुँच मार्ग',
    colWallet: 'भुगतान करने वाला (Role 4)',
    colTerrain: 'समूह',
    sheetHeading: 'खेलने लायक मैदानों की शीट',
    sheetWaiting: 'जैसे-जैसे क्षेत्र पास होंगे, मैदान एक-एक करके यहाँ जुड़ते जाएंगे।',
    sheetEmptyDone:
      'कोई भी क्षेत्र सभी कठोर सीमाओं को पार नहीं कर पाया। आप चरण 1 के उत्तर बदलकर दोबारा चला सकते हैं।',
    sectorsCheckedLabel: 'क्षेत्र जाँचे गए',
    arenasPassedLabel: 'खेलने लायक मैदान',
    eliminatedSectorsLabel: 'क्षेत्र बाहर किए गए',
    continueToStep3: 'चरण 3 पर बढ़ें',
  },
  hinglish: {
    eyebrow: 'Mind My Business · Step 2',
    workingTitle: 'Aapke khelne layak maidan chhaante ja rahe hain.',
    doneTitle: 'Aapke playable maidan.',
    workingSubtitle:
      'Saare 160 sectors ko aapki asli limits par ek-ek karke check kiya ja raha hai — bina kisi guess ya skip ke.',
    doneSubtitle:
      'Poore map ke har sector ko neutrally filter kar liya gaya hai. Yeh sheet Step 3 ke liye ready hai.',
    stageAtlas: 'Poore map ke 160 sectors load ho rahe hain...',
    stageChanni: 'Stage 2A · Aapki asli Channi (hard vs soft limits) ban aur verify ho rahi hai...',
    stageScanning: 'Stage 2B · Sector check ho raha hai',
    stageExitGate: 'Stage 2D · Final 3 sanity checks chal rahe hain...',
    stagePaused: 'Roka gaya — aapka progress save hai.',
    stageDone: 'Poora hua · Saare 160 sectors check aur verify ho gaye.',
    pauseLabel: 'Pause',
    resumeLabel: 'Resume',
    rerunLabel: 'Phir se chalayein',
    retryLabel: 'Retry',
    backToStep1: 'Step 1 ke jawab edit karein',
    copySheetLabel: 'Sheet copy karein',
    copiedLabel: 'Copy ho gaya',
    downloadCsvLabel: 'CSV download karein',
    allTerrainsLabel: 'Saare groups',
    channiHeading: 'Stage 2A · Verified Channi gates',
    hardLimitsHeading: 'Pakki hard limits',
    softLimitsHeading: 'Soft limits (inhe lock nahi banaya)',
    reachPipesHeading: 'Active reach routes',
    scanLogHeading: 'Stage 2B · Sector-by-sector check',
    exitGateHeading: 'Stage 2D · Final 3 sanity checks',
    passedTag: 'Pass',
    eliminatedTag: 'Bahar kiya',
    colArena: 'Player 2 Arena',
    colReach: 'Active Reach Pipe',
    colWallet: 'Wallet-Holder',
    colTerrain: 'Terrain Group',
    sheetHeading: 'Playable arenas ki sheet',
    sheetWaiting: 'Jaise-jaise sectors Channi pass karenge, arenas ek-ek karke yahan aate jayenge.',
    sheetEmptyDone:
      'Koi bhi sector saari hard limits pass nahi kar paaya. Aap Step 1 ke jawab edit karke phir se chala sakte hain.',
    sectorsCheckedLabel: 'sectors check hue',
    arenasPassedLabel: 'playable arenas',
    eliminatedSectorsLabel: 'sectors bahar hue',
    continueToStep3: 'Step 3 par chalo',
  },
};

const ROUND_TITLES: Record<1 | 2 | 3, Record<Language, string>> = {
  1: {
    en: 'Equipment, tools & resources',
    hi: 'उपकरण, साधन और संसाधन',
    hinglish: 'Upkaran, saadhan aur resources',
  },
  2: {
    en: 'Abilities & finished work',
    hi: 'क्षमता और पूरा काम',
    hinglish: 'Kaabiliyat aur poora kaam',
  },
  3: {
    en: 'Real boundaries & limits',
    hi: 'असली सीमाएँ और मर्यादाएँ',
    hinglish: 'Asli seemayein aur limits',
  },
};

export const STEP_ONE_QUESTIONS: QuestionItem[] = [
  // Round 1 — 4 questions
  {
    id: 'r1-physical-items',
    roundNumber: 1,
    indexInRound: 1,
    roundTotal: 4,
    roundTitle: ROUND_TITLES[1],
    prompt: {
      en: 'What working tools, machines, devices, or physical items do you have right now that you can freely use?',
      hi: 'अभी आपके पास कौन-से चालू उपकरण, मशीनें, साधन या भौतिक चीज़ें हैं जिनका आप आज़ादी से उपयोग कर सकते हैं?',
      hinglish: 'Abhi aapke paas kaunse working tools, machines, ya physical cheezein hain jinhe aap freely use kar sakte hain?',
    },
    placeholder: {
      en: 'List everything you can freely use, or write "nothing"...',
      hi: 'जो भी चीज़ें आपके पास हैं विस्तार से लिखें, या "कुछ नहीं" लिखें...',
      hinglish: 'Jo bhi cheezein aapke paas hain detail mein likhein, ya "kuch nahi" likhein...',
    },
  },
  {
    id: 'r1-accounts-tools',
    roundNumber: 1,
    indexInRound: 2,
    roundTotal: 4,
    roundTitle: ROUND_TITLES[1],
    prompt: {
      en: 'What active software, accounts, services, or memberships do you already have set up and ready to use?',
      hi: 'आपके पास पहले से कौन-से सक्रिय सॉफ़्टवेयर, खाते, सेवाएँ या सदस्यताएँ तैयार हैं जिनका आप अभी उपयोग कर सकते हैं?',
      hinglish: 'Aapke paas pehle se kaunse active software, accounts, services, ya memberships setup aur ready hain?',
    },
    placeholder: {
      en: 'Share what is already active and ready, or write "nothing"...',
      hi: 'जो पहले से तैयार और सक्रिय हैं वह लिखें, या "कुछ नहीं" लिखें...',
      hinglish: 'Jo pehle se active aur ready hai woh likhein, ya "kuch nahi" likhein...',
    },
  },
  {
    id: 'r1-space-access',
    roundNumber: 1,
    indexInRound: 3,
    roundTotal: 4,
    roundTitle: ROUND_TITLES[1],
    prompt: {
      en: 'What dedicated space, materials, or direct access to any local place, group, or network do you currently have?',
      hi: 'आपके पास काम करने की कोई अलग जगह, सामग्री, या किसी स्थानीय स्थान, समूह या नेटवर्क तक सीधी पहुँच है?',
      hinglish: 'Kya aapke paas kaam karne ki koi alag jagah, saamaan, ya kisi local jagah, group, ya network tak seedhi pahunch hai?',
    },
    placeholder: {
      en: 'Describe any space, materials, or direct access you have, or write "nothing"...',
      hi: 'जगह, सामग्री या सीधी पहुँच के बारे में लिखें, या "कुछ नहीं" लिखें...',
      hinglish: 'Jagah, saamaan ya seedhi pahunch ke baare mein likhein, ya "kuch nahi" likhein...',
    },
  },
  {
    id: 'r1-time-money',
    roundNumber: 1,
    indexInRound: 4,
    roundTotal: 4,
    roundTitle: ROUND_TITLES[1],
    prompt: {
      en: 'How many hours a day or week can you comfortably give without stress, and how much money do you have available right now (even if it is zero)?',
      hi: 'बिना किसी तनाव के आप रोज़ या हफ़्ते में कितने घंटे निकाल सकते हैं, और अभी आपके पास कितना पैसा उपलब्ध है (भले ही वह शून्य हो)?',
      hinglish: 'Bina kisi stress ke aap roz ya hafte mein kitne ghante nikal sakte hain, aur abhi aapke paas kitna paisa available hai (chahe woh zero hi kyun na ho)?',
    },
    placeholder: {
      en: 'Be honest about your comfortable hours and available amount...',
      hi: 'अपना आरामदायक समय और उपलब्ध राशि साफ़-साफ़ लिखें...',
      hinglish: 'Apna comfortable samay aur available amount saaf-saaf likhein...',
    },
  },

  // Round 2 — 3 questions
  {
    id: 'r2-finished-work',
    roundNumber: 2,
    indexInRound: 1,
    roundTotal: 3,
    roundTitle: ROUND_TITLES[2],
    prompt: {
      en: 'What work have you personally completed from start to finish on your own so that it was ready for someone else to use?',
      hi: 'आपने अब तक कौन-से काम ख़ुद शुरुआत से अंत तक पूरे किए हैं जो किसी और के सीधे काम आ सकें?',
      hinglish: 'Aapne ab tak kaunse kaam khud shuru se aakhir tak poore kiye hain jo kisi aur ke seedhe kaam aa sakein?',
    },
    placeholder: {
      en: 'Describe finished work you have actually completed yourself...',
      hi: 'वे काम लिखें जिन्हें आपने ख़ुद शुरू से अंत तक पूरा किया है...',
      hinglish: 'Woh kaam likhein jinhe aapne khud shuru se aakhir tak poora kiya hai...',
    },
  },
  {
    id: 'r2-speed-gaps',
    roundNumber: 2,
    indexInRound: 2,
    roundTotal: 3,
    roundTitle: ROUND_TITLES[2],
    prompt: {
      en: 'Out of what you can do, what can you finish cleanly and reliably on your own, and where do you still get stuck or depend on outside help?',
      hi: 'आप जो कर सकते हैं, उनमें से कौन-सा काम आप बिना अटके और साफ़-सुथरे ढंग से ख़ुद पूरा कर सकते हैं, और कहाँ आपको अभी भी अड़चन आती है या दूसरों की मदद चाहिए होती है?',
      hinglish: 'Aap jo kar sakte hain, unmein se kaunsa kaam aap bina atke aur clean tareeke se khud poora kar sakte hain, aur kahan abhi bhi atak jaate hain ya doosron par depend hona padta hai?',
    },
    placeholder: {
      en: 'Share both what you finish reliably and where you still get stuck...',
      hi: 'जो आप आराम से पूरा कर लेते हैं और जहाँ अटकते हैं, दोनों बातें लिखें...',
      hinglish: 'Jo aap reliably poora kar lete hain aur jahan atakte hain, dono likhein...',
    },
  },
  {
    id: 'r2-human-skills',
    roundNumber: 2,
    indexInRound: 3,
    roundTotal: 3,
    roundTitle: ROUND_TITLES[2],
    prompt: {
      en: 'Beyond tool-based or technical work, what everyday or people-related abilities are you genuinely comfortable and good at?',
      hi: 'किसी उपकरण या तकनीकी काम से हटकर, रोज़मर्रा की या लोगों से जुड़ी किन बातों में आपकी पकड़ सचमुच अच्छी है?',
      hinglish: 'Kisi tool ya technical kaam ke alawa, rozmarra ki ya logon se judi kin cheezon mein aapki pakad sach mein acchi hai?',
    },
    placeholder: {
      en: 'Write about your real-world and people strengths...',
      hi: 'लोगों और रोज़मर्रा के कामों से जुड़ी अपनी खूबियाँ लिखें...',
      hinglish: 'Logon aur real-world kaamon se judi apni strengths likhein...',
    },
  },

  // Round 3 — 3 questions
  {
    id: 'r3-delivery-support',
    roundNumber: 3,
    indexInRound: 1,
    roundTotal: 3,
    roundTitle: ROUND_TITLES[3],
    prompt: {
      en: 'How can you realistically deliver your work — from a distance, in person, or both — and how much ongoing follow-up or support can you handle without disturbing your daily life?',
      hi: 'आप अपना काम असल में कैसे पहुँचा सकते हैं — दूर से, ख़ुद जाकर, या दोनों तरह से — और अपनी रोज़ की दिनचर्या बिगाड़े बिना आप काम के बाद कितनी देखरेख या मदद संभाल सकते हैं?',
      hinglish: 'Aap apna kaam asal mein kaise deliver kar sakte hain — door se, khud jaakar, ya dono tareeke se — aur apni daily life disturb kiye bina kaam ke baad kitna follow-up ya support sambhal sakte hain?',
    },
    placeholder: {
      en: 'Explain how you can deliver and how much ongoing support fits your routine...',
      hi: 'बताएँ कि आप काम कैसे पहुँचा सकते हैं और बाद में कितना समय दे सकते हैं...',
      hinglish: 'Batayein ki aap kaise deliver kar sakte hain aur baad mein kitna support de sakte hain...',
    },
  },
  {
    id: 'r3-reach-limit',
    roundNumber: 3,
    indexInRound: 2,
    roundTotal: 3,
    roundTitle: ROUND_TITLES[3],
    prompt: {
      en: 'Which ways of reaching and talking to people are you genuinely open to using, and which ways are a hard limit for you?',
      hi: 'लोगों तक पहुँचने और उनसे बात करने के कौन-से तरीक़े आप सच में अपनाने को तैयार हैं, और कौन-से तरीक़े आपके लिए साफ़ सीमा हैं?',
      hinglish: 'Logon tak pahunchne aur unse baat karne ke kaunse tareeke aap sach mein use karne ke liye open hain, aur kahan aapki hard limit hai?',
    },
    placeholder: {
      en: 'Share how you are willing to reach people, and what you will not do...',
      hi: 'बताएँ कि आप लोगों तक कैसे पहुँच सकते हैं और क्या नहीं कर सकते...',
      hinglish: 'Batayein ki aap logon tak kaise pahunch sakte hain aur kya aapke liye hard limit hai...',
    },
  },
  {
    id: 'r3-trust-boundaries',
    roundNumber: 3,
    indexInRound: 3,
    roundTotal: 3,
    roundTitle: ROUND_TITLES[3],
    prompt: {
      en: 'When someone does not know you yet, are you willing to show a small working proof first to earn trust — and what kinds of work, areas, or deals are a strict "no" for you?',
      hi: 'जब कोई आपको पहले से नहीं जानता, तो क्या आप भरोसा जीतने के लिए पहले कोई छोटा प्रमाण या नमूना दिखाने को तैयार हैं — और किस तरह के काम, क्षेत्र या सौदे आपके लिए पूरी तरह से "ना" हैं?',
      hinglish: 'Jab koi aapko pehle se nahi jaanta, toh kya aap bharosa jeetne ke liye pehle koi chhota working proof dikhane ko ready hain — aur kis tarah ke kaam, areas, ya deals aapke liye strictly "no" hain?',
    },
    placeholder: {
      en: 'Share your comfort with showing proof first, and list your strict "no" areas...',
      hi: 'पहले प्रमाण दिखाने की सहजता और अपने सख़्त "ना" वाले क्षेत्र लिखें...',
      hinglish: 'Pehle proof dikhane ke baare mein aur apne strict "no" areas likhein...',
    },
  },
];
