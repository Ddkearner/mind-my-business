import { Component, type ReactNode, useCallback, useEffect, useState } from 'react';
import { MotionConfig } from 'motion/react';
import { LandingView } from './components/LandingView';
import { LanguageCard } from './components/LanguageCard';
import { QuestionCard } from './components/QuestionCard';
import { ThankYouCard } from './components/ThankYouCard';
import { StepTwoView } from './components/StepTwoView';
import { StepThreeView } from './components/StepThreeView';
import { STEP_ONE_QUESTIONS, type Language } from './data/stepOneContent';

type ViewStage =
  | 'landing'
  | 'language'
  | 'questions'
  | 'thankyou'
  | 'step2'
  | 'step3';

interface SavedSession {
  stage: ViewStage;
  language: Language;
  questionIndex: number;
  answers: Record<string, string>;
  completed: boolean;
}

const STORAGE_KEY = 'mmb_step_one_session_v1';

const STAGE_TO_HASH: Record<ViewStage, string> = {
  landing: '#/',
  language: '#/language',
  questions: '#/step-1',
  thankyou: '#/thank-you',
  step2: '#/step-2',
  step3: '#/step-3',
};

function stageFromHash(hash: string): ViewStage | null {
  switch (hash) {
    case '#/language':
      return 'language';
    case '#/step-1':
      return 'questions';
    case '#/thank-you':
      return 'thankyou';
    case '#/step-2':
      return 'step2';
    case '#/step-3':
      return 'step3';
    case '#/':
      return 'landing';
    default:
      return null;
  }
}

function readSavedSession(): SavedSession {
  const fallback: SavedSession = {
    stage: 'landing',
    language: 'en',
    questionIndex: 0,
    answers: {},
    completed: false,
  };

  try {
    const hashStage = stageFromHash(window.location.hash);
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        ...fallback,
        stage: hashStage ?? 'landing',
      };
    }

    const parsed = JSON.parse(raw) as Partial<SavedSession>;
    const lang: Language =
      parsed.language === 'en' ||
      parsed.language === 'hi' ||
      parsed.language === 'hinglish'
        ? parsed.language
        : 'en';
    const index =
      typeof parsed.questionIndex === 'number' &&
      parsed.questionIndex >= 0 &&
      parsed.questionIndex < STEP_ONE_QUESTIONS.length
        ? parsed.questionIndex
        : 0;
    const answers =
      parsed.answers && typeof parsed.answers === 'object'
        ? parsed.answers
        : {};
    const savedStage: ViewStage =
      parsed.stage === 'landing' ||
      parsed.stage === 'language' ||
      parsed.stage === 'questions' ||
      parsed.stage === 'thankyou' ||
      parsed.stage === 'step2' ||
      parsed.stage === 'step3'
        ? parsed.stage
        : 'landing';

    return {
      stage: hashStage ?? savedStage,
      language: lang,
      questionIndex: index,
      answers,
      completed: Boolean(parsed.completed),
    };
  } catch {
    return fallback;
  }
}

function writeSavedSession(payload: SavedSession) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

class AppErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="min-h-screen w-full bg-[#f5f5f7] text-[#1d1d1f] flex items-center justify-center px-6">
          <div className="w-full max-w-[480px] bg-[#ffffff] border border-[#e0e0e0] rounded-[18px] p-8 text-center">
            <h1 className="text-[24px] font-semibold text-[#1d1d1f]">
              Something went wrong.
            </h1>
            <p className="mt-3 text-[17px] text-[#7a7a7a]">
              Please try going back to the start.
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false });
                window.location.hash = '#/';
              }}
              className="mt-6 inline-flex items-center justify-center rounded-full bg-[#0066cc] text-[#ffffff] px-6 py-2.5 min-h-[44px] text-[17px] cursor-pointer"
            >
              Return to start
            </button>
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const [initial] = useState<SavedSession>(() => readSavedSession());
  const [stage, setStage] = useState<ViewStage>(initial.stage);
  const [language, setLanguage] = useState<Language>(initial.language);
  const [questionIndex, setQuestionIndex] = useState<number>(initial.questionIndex);
  const [answers, setAnswers] = useState<Record<string, string>>(initial.answers);
  const [completed, setCompleted] = useState<boolean>(initial.completed);

  useEffect(() => {
    writeSavedSession({
      stage,
      language,
      questionIndex,
      answers,
      completed,
    });
  }, [stage, language, questionIndex, answers, completed]);

  useEffect(() => {
    const syncFromLocation = () => {
      const nextStage = stageFromHash(window.location.hash);
      setStage(nextStage ?? 'landing');
    };
    window.addEventListener('hashchange', syncFromLocation);
    window.addEventListener('popstate', syncFromLocation);
    return () => {
      window.removeEventListener('hashchange', syncFromLocation);
      window.removeEventListener('popstate', syncFromLocation);
    };
  }, []);

  const navigateTo = useCallback(
    (
      nextStage: ViewStage,
      overrides?: Partial<Omit<SavedSession, 'stage'>>
    ) => {
      const nextSession: SavedSession = {
        stage: nextStage,
        language: overrides?.language ?? language,
        questionIndex: overrides?.questionIndex ?? questionIndex,
        answers: overrides?.answers ?? answers,
        completed: overrides?.completed ?? completed,
      };
      writeSavedSession(nextSession);
      setStage(nextStage);

      const targetHash = STAGE_TO_HASH[nextStage];
      if (window.location.hash !== targetHash) {
        try {
          window.history.pushState(null, '', targetHash);
        } catch {
          window.location.hash = targetHash;
        }
      }

      window.scrollTo(0, 0);
    },
    [language, questionIndex, answers, completed]
  );

  const hasSavedProgress =
    Object.values(answers).some((val) => val.trim().length > 0) && !completed;

  const handleStartNew = () => {
    setAnswers({});
    setQuestionIndex(0);
    setCompleted(false);
    navigateTo('language', {
      answers: {},
      questionIndex: 0,
      completed: false,
    });
  };

  const handleResume = () => {
    navigateTo('questions');
  };

  const handleLanguageContinue = () => {
    navigateTo('questions');
  };

  const currentQuestion = STEP_ONE_QUESTIONS[questionIndex] ?? STEP_ONE_QUESTIONS[0];

  const handleAnswerChange = (value: string) => {
    setAnswers((prev) => ({
      ...prev,
      [currentQuestion.id]: value,
    }));
  };

  const handleQuestionBack = () => {
    if (questionIndex === 0) {
      navigateTo('language');
    } else {
      setQuestionIndex((prev) => prev - 1);
    }
  };

  const handleQuestionNext = () => {
    if (questionIndex < STEP_ONE_QUESTIONS.length - 1) {
      setQuestionIndex((prev) => prev + 1);
    } else {
      setCompleted(true);
      navigateTo('thankyou', { completed: true });
    }
  };

  const handleEditAnswers = (targetIndex = 0) => {
    const safeIdx = Math.max(
      0,
      Math.min(targetIndex, STEP_ONE_QUESTIONS.length - 1)
    );
    setQuestionIndex(safeIdx);
    navigateTo('questions', { questionIndex: safeIdx });
  };

  const handleContinueToStep2 = () => {
    navigateTo('step2');
  };

  return (
    <AppErrorBoundary>
      <MotionConfig reducedMotion="user">
        {stage === 'landing' && (
          <LandingView
            onStart={handleStartNew}
            hasSavedProgress={hasSavedProgress}
            onResume={handleResume}
          />
        )}

        {stage === 'language' && (
          <LanguageCard
            selectedLanguage={language}
            onSelectLanguage={setLanguage}
            onContinue={handleLanguageContinue}
            onBack={() => navigateTo('landing')}
          />
        )}

        {stage === 'questions' && (
          <QuestionCard
            language={language}
            question={currentQuestion}
            questionIndex={questionIndex}
            totalQuestions={STEP_ONE_QUESTIONS.length}
            value={answers[currentQuestion.id] ?? ''}
            onChange={handleAnswerChange}
            onBack={handleQuestionBack}
            onNext={handleQuestionNext}
          />
        )}

        {stage === 'thankyou' && (
          <ThankYouCard
            language={language}
            answers={answers}
            onEditAnswers={handleEditAnswers}
            onContinueToStep2={handleContinueToStep2}
          />
        )}

        {stage === 'step2' && (
          <StepTwoView
            language={language}
            answers={answers}
            onEditStep1={() => handleEditAnswers(0)}
            onContinueToStep3={() => navigateTo('step3')}
          />
        )}

        {stage === 'step3' && (
          <StepThreeView
            language={language}
            answers={answers}
            onBackToStep2={() => navigateTo('step2')}
          />
        )}
      </MotionConfig>
    </AppErrorBoundary>
  );
}
