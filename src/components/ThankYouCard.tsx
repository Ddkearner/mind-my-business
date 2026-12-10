import { useEffect, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { motion } from 'motion/react';
import {
  STEP_ONE_QUESTIONS,
  UI_COPY,
  type Language,
} from '../data/stepOneContent';
import { preloadTapBucketAssets } from './TapBucketStage';

interface ThankYouCardProps {
  language: Language;
  answers: Record<string, string>;
  onEditAnswers: (questionIndex?: number) => void;
  onContinueToStep2: () => void;
}

export function ThankYouCard({
  language,
  answers,
  onEditAnswers,
  onContinueToStep2,
}: ThankYouCardProps) {
  const [showAnswers, setShowAnswers] = useState(false);
  const [copied, setCopied] = useState(false);
  const copy = UI_COPY[language];

  // Quietly warm-decode Step 2 tap & bucket assets in background while user reviews Thank You screen
  useEffect(() => {
    preloadTapBucketAssets();
  }, []);

  const handleCopyAnswers = async () => {
    const lines: string[] = [];
    let lastRound = 0;

    for (const q of STEP_ONE_QUESTIONS) {
      if (q.roundNumber !== lastRound) {
        if (lines.length > 0) lines.push('');
        lines.push(
          `${copy.roundPrefix} ${q.roundNumber}: ${q.roundTitle[language]}`
        );
        lastRound = q.roundNumber;
      }
      lines.push(`Q: ${q.prompt[language]}`);
      lines.push(`A: ${(answers[q.id] ?? '').trim()}`);
      lines.push('');
    }

    try {
      await navigator.clipboard.writeText(lines.join('\n').trim());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <main className="min-h-screen w-full bg-[#f5f5f7] text-[#1d1d1f] flex items-center justify-center px-4 py-10 sm:px-6 sm:py-16">
      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        aria-labelledby="thank-you-heading"
        className="w-full max-w-[600px] bg-[#ffffff] border border-[#e0e0e0] rounded-[18px] p-8 sm:p-12"
      >
        <p className="text-[14px] leading-[1.43] tracking-[-0.015em] text-[#7a7a7a]">
          Mind My Business <span aria-hidden="true">·</span> Step 1
        </p>

        <h1
          id="thank-you-heading"
          className="mt-4 text-[34px] sm:text-[40px] font-semibold leading-[1.1] tracking-[-0.015em] text-[#1d1d1f]"
        >
          {copy.thankYouTitle}
        </h1>

        <p className="mt-5 text-[17px] font-normal leading-[1.47] tracking-[-0.02em] text-[#333333]">
          {copy.thankYouBody}
        </p>

        <p className="mt-4 text-[14px] leading-[1.43] tracking-[-0.015em] text-[#7a7a7a]">
          {copy.thankYouSubtle}
        </p>

        <div className="mt-8 pt-6 border-t border-[#f0f0f0] flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={() => setShowAnswers((prev) => !prev)}
              className="text-[14px] leading-[1.29] tracking-[-0.015em] text-[#0066cc] hover:underline py-2 min-h-[40px] cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0071e3] rounded-[6px]"
            >
              {showAnswers ? copy.hideAnswersLabel : copy.viewAnswersLabel}
            </button>

            <button
              type="button"
              onClick={handleCopyAnswers}
              className="inline-flex items-center gap-1.5 text-[14px] leading-[1.29] tracking-[-0.015em] text-[#0066cc] hover:underline py-2 min-h-[40px] cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0071e3] rounded-[6px]"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5" strokeWidth={2} />
              ) : (
                <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
              )}
              <span>{copied ? copy.copiedLabel : copy.copyAnswersLabel}</span>
            </button>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onEditAnswers(0)}
              className="inline-flex items-center justify-center rounded-full bg-[#ffffff] border border-[#0066cc] text-[#0066cc] px-5 py-2.5 min-h-[44px] text-[14px] font-normal leading-[1.29] tracking-[-0.015em] whitespace-nowrap shrink-0 cursor-pointer transition-transform duration-150 active:scale-[0.95] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0071e3]"
            >
              {copy.editLabel}
            </button>

            <button
              type="button"
              onClick={onContinueToStep2}
              className="inline-flex items-center justify-center rounded-full bg-[#0066cc] text-[#ffffff] px-6 py-2.5 min-h-[44px] text-[14px] font-normal leading-[1.29] tracking-[-0.015em] whitespace-nowrap shrink-0 cursor-pointer transition-transform duration-150 active:scale-[0.95] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0071e3]"
            >
              {copy.continueLabel}
            </button>
          </div>
        </div>

        {showAnswers && (
          <div className="mt-8 pt-6 border-t border-[#f0f0f0] space-y-6">
            {STEP_ONE_QUESTIONS.map((question, idx) => (
              <div
                key={question.id}
                className={idx > 0 ? 'pt-5 border-t border-[#f0f0f0]' : ''}
              >
                <div className="flex items-center justify-between gap-3">
                  <p className="text-[12px] leading-[1.4] tracking-[-0.01em] text-[#7a7a7a]">
                    {copy.roundPrefix} {question.roundNumber}{' '}
                    <span aria-hidden="true">·</span>{' '}
                    {question.roundTitle[language]}
                  </p>
                  <button
                    type="button"
                    onClick={() => onEditAnswers(idx)}
                    className="text-[12px] leading-[1.4] text-[#0066cc] hover:underline py-1 px-1.5 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0071e3] rounded-[4px]"
                  >
                    {copy.editLabel}
                  </button>
                </div>
                <p className="mt-1.5 text-[15px] font-semibold leading-[1.35] text-[#1d1d1f]">
                  {question.prompt[language]}
                </p>
                <p className="mt-2 text-[15px] font-normal leading-[1.5] text-[#333333] whitespace-pre-wrap">
                  {(answers[question.id] ?? '').trim()}
                </p>
              </div>
            ))}
          </div>
        )}
      </motion.section>
    </main>
  );
}
