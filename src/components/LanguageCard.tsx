import { Check } from 'lucide-react';
import { motion } from 'motion/react';
import { LANGUAGE_OPTIONS, UI_COPY, type Language } from '../data/stepOneContent';

interface LanguageCardProps {
  selectedLanguage: Language;
  onSelectLanguage: (lang: Language) => void;
  onContinue: () => void;
  onBack: () => void;
}

export function LanguageCard({
  selectedLanguage,
  onSelectLanguage,
  onContinue,
  onBack,
}: LanguageCardProps) {
  const copy = UI_COPY[selectedLanguage];

  return (
    <main className="min-h-screen w-full bg-[#f5f5f7] text-[#1d1d1f] flex items-center justify-center px-4 py-10 sm:px-6">
      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        aria-labelledby="language-heading"
        className="w-full max-w-[540px] bg-[#ffffff] border border-[#e0e0e0] rounded-[18px] p-6 sm:p-10"
      >
        <p className="text-[14px] leading-[1.43] tracking-[-0.015em] text-[#7a7a7a]">
          Step 1
        </p>

        <h1
          id="language-heading"
          className="mt-3 text-[28px] sm:text-[32px] font-semibold leading-[1.16] tracking-[-0.015em] text-[#1d1d1f]"
        >
          {copy.chooseLanguageTitle}
        </h1>

        <p className="mt-2.5 text-[17px] font-normal leading-[1.47] tracking-[-0.02em] text-[#7a7a7a]">
          {copy.chooseLanguageSubtitle}
        </p>

        <div
          role="radiogroup"
          aria-labelledby="language-heading"
          className="mt-8 flex flex-col gap-3"
        >
          {LANGUAGE_OPTIONS.map((option) => {
            const isSelected = selectedLanguage === option.code;
            return (
              <button
                key={option.code}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => onSelectLanguage(option.code)}
                className={`w-full flex items-center justify-between text-left px-5 py-4 min-h-[60px] rounded-[11px] cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0071e3] ${
                  isSelected
                    ? 'border-2 border-[#0071e3] bg-[#fafafc] px-[19px] py-[15px]'
                    : 'border border-[#e0e0e0] bg-[#ffffff] hover:border-[#7a7a7a]'
                }`}
              >
                <span className="flex flex-col">
                  <span className="text-[17px] font-semibold leading-[1.24] tracking-[-0.02em] text-[#1d1d1f]">
                    {option.label}
                  </span>
                  <span className="mt-0.5 text-[14px] leading-[1.43] tracking-[-0.015em] text-[#7a7a7a]">
                    {option.nativeNote}
                  </span>
                </span>

                <span
                  aria-hidden="true"
                  className={`flex h-6 w-6 items-center justify-center rounded-full shrink-0 transition-opacity duration-150 ${
                    isSelected
                      ? 'bg-[#0066cc] text-[#ffffff] opacity-100'
                      : 'border border-[#e0e0e0] opacity-40'
                  }`}
                >
                  {isSelected && <Check className="h-3.5 w-3.5" strokeWidth={2.5} />}
                </span>
              </button>
            );
          })}
        </div>

        <div className="mt-8 pt-6 border-t border-[#f0f0f0] flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBack}
            className="text-[14px] leading-[1.29] tracking-[-0.015em] text-[#7a7a7a] hover:text-[#1d1d1f] px-2 py-2.5 min-h-[44px] cursor-pointer transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0071e3] rounded-[8px]"
          >
            {copy.backLabel}
          </button>

          <button
            type="button"
            onClick={onContinue}
            className="inline-flex items-center justify-center rounded-full bg-[#0066cc] text-[#ffffff] px-7 py-2.5 min-h-[44px] text-[17px] font-normal leading-[1.47] tracking-[-0.02em] whitespace-nowrap shrink-0 cursor-pointer transition-transform duration-150 active:scale-[0.95] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0071e3]"
          >
            {copy.continueLabel}
          </button>
        </div>
      </motion.section>
    </main>
  );
}
