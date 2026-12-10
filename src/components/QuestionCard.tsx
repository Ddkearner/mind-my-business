import { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  UI_COPY,
  type Language,
  type QuestionItem,
} from '../data/stepOneContent';

interface QuestionCardProps {
  language: Language;
  question: QuestionItem;
  questionIndex: number;
  totalQuestions: number;
  value: string;
  onChange: (value: string) => void;
  onBack: () => void;
  onNext: () => void;
}

export function QuestionCard({
  language,
  question,
  questionIndex,
  totalQuestions,
  value,
  onChange,
  onBack,
  onNext,
}: QuestionCardProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const copy = UI_COPY[language];
  const isLast = questionIndex === totalQuestions - 1;
  const canProceed = value.trim().length > 0;
  const progressRatio = (questionIndex + 1) / totalQuestions;

  useEffect(() => {
    const el = textareaRef.current;
    if (el) {
      el.focus({ preventScroll: true });
    }
  }, [question.id]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter' && canProceed) {
      event.preventDefault();
      onNext();
    }
  };

  return (
    <main className="min-h-screen w-full bg-[#f5f5f7] text-[#1d1d1f] flex items-center justify-center px-4 py-8 sm:px-6 sm:py-12">
      <section
        aria-label={`${copy.roundPrefix} ${question.roundNumber}`}
        className="w-full max-w-[640px] bg-[#ffffff] border border-[#e0e0e0] rounded-[18px] p-6 sm:p-10"
      >
        {/* Quiet unboxed metadata header */}
        <div className="flex items-center justify-between gap-4 text-[14px] leading-[1.43] tracking-[-0.015em] text-[#7a7a7a]">
          <span className="truncate">
            {copy.roundPrefix} {question.roundNumber} / 3{' '}
            <span aria-hidden="true">·</span> {question.roundTitle[language]}
          </span>
          <span className="tabular-nums whitespace-nowrap shrink-0">
            {questionIndex + 1} / {totalQuestions}
          </span>
        </div>

        {/* Hairline progress bar */}
        <div
          role="progressbar"
          aria-valuenow={questionIndex + 1}
          aria-valuemin={1}
          aria-valuemax={totalQuestions}
          className="mt-4 h-[2px] w-full bg-[#f0f0f0] overflow-hidden"
        >
          <div
            className="h-full w-full bg-[#0066cc] origin-left transition-transform duration-200 ease-out"
            style={{ transform: `scaleX(${progressRatio})` }}
          />
        </div>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={question.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="mt-7"
          >
            <label
              htmlFor={`answer-${question.id}`}
              className="block text-[22px] sm:text-[26px] font-semibold leading-[1.3] tracking-[-0.015em] text-[#1d1d1f]"
            >
              {question.prompt[language]}
            </label>

            <p className="mt-3 text-[14px] leading-[1.43] tracking-[-0.015em] text-[#7a7a7a]">
              {copy.depthHint}
            </p>

            <textarea
              ref={textareaRef}
              id={`answer-${question.id}`}
              value={value}
              onChange={(event) => onChange(event.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={question.placeholder[language]}
              rows={7}
              className="mt-6 w-full min-h-[190px] sm:min-h-[210px] resize-y rounded-[11px] border border-[#e0e0e0] bg-[#fafafc] px-4 py-3.5 text-[17px] font-normal leading-[1.47] tracking-[-0.015em] text-[#1d1d1f] placeholder:text-[#7a7a7a]/70 focus:bg-[#ffffff] focus:border-[#0071e3] focus:outline-none focus:ring-2 focus:ring-[#0071e3]/20 transition-colors"
            />
          </motion.div>
        </AnimatePresence>

        <div className="mt-7 pt-6 border-t border-[#f0f0f0] flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBack}
            className="text-[14px] leading-[1.29] tracking-[-0.015em] text-[#7a7a7a] hover:text-[#1d1d1f] px-2 py-2.5 min-h-[44px] cursor-pointer transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0071e3] rounded-[8px]"
          >
            {copy.backLabel}
          </button>

          <div className="flex items-center gap-4">
            <span className="hidden sm:inline text-[12px] leading-none tracking-[-0.01em] text-[#7a7a7a]">
              {copy.shortcutHint}
            </span>

            <button
              type="button"
              onClick={onNext}
              disabled={!canProceed}
              className="inline-flex items-center justify-center rounded-full bg-[#0066cc] text-[#ffffff] px-7 py-2.5 min-h-[44px] text-[17px] font-normal leading-[1.47] tracking-[-0.02em] whitespace-nowrap shrink-0 cursor-pointer transition-transform duration-150 active:scale-[0.95] disabled:bg-[#d2d2d7] disabled:text-[#ffffff] disabled:cursor-not-allowed disabled:active:scale-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0071e3]"
            >
              {isLast ? copy.finishLabel : copy.nextLabel}
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}
