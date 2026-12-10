import { motion } from 'motion/react';

interface LandingViewProps {
  onStart: () => void;
  hasSavedProgress: boolean;
  onResume: () => void;
}

export function LandingView({
  onStart,
  hasSavedProgress,
  onResume,
}: LandingViewProps) {
  return (
    <main className="min-h-screen w-full bg-[#ffffff] text-[#1d1d1f] flex flex-col justify-between px-6 py-12 sm:px-10 sm:py-16">
      <div aria-hidden="true" className="h-4" />

      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
        className="mx-auto w-full max-w-[700px] text-center flex flex-col items-center"
      >
        <p className="text-[14px] leading-[1.43] tracking-[-0.015em] text-[#7a7a7a] mb-6">
          Mind My Business
        </p>

        <h1 className="text-[34px] sm:text-[48px] lg:text-[56px] font-semibold leading-[1.07] tracking-[-0.02em] text-[#1d1d1f]">
          Every business has only two people.
        </h1>

        <p className="mt-7 text-[20px] sm:text-[24px] font-light leading-[1.5] text-[#333333] max-w-[580px]">
          One person is missing something. Another person provides it. Delivery is what connects them.
        </p>

        <p className="mt-5 text-[17px] font-normal leading-[1.47] tracking-[-0.02em] text-[#7a7a7a] max-w-[520px]">
          Before you look for what people need, start with yourself — what you already have, what you can finish, and where your real limits sit.
        </p>

        <div className="mt-10 flex flex-col items-center gap-4">
          <button
            type="button"
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              onStart();
            }}
            className="inline-flex items-center justify-center rounded-full bg-[#0066cc] text-[#ffffff] px-9 py-3.5 min-h-[48px] text-[18px] font-light leading-none whitespace-nowrap shrink-0 cursor-pointer transition-transform duration-150 active:scale-[0.95] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0071e3]"
          >
            Start
          </button>

          {hasSavedProgress && (
            <button
              type="button"
              onClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                onResume();
              }}
              className="text-[14px] leading-[1.43] tracking-[-0.015em] text-[#0066cc] hover:underline py-2 px-3 min-h-[40px] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0071e3] rounded-[8px]"
            >
              Continue where you left off
            </button>
          )}
        </div>
      </motion.section>

      <footer className="mx-auto w-full max-w-[560px] pt-12">
        <div className="border-t border-[#f0f0f0] pt-6 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-[14px] leading-[1.43] tracking-[-0.015em] text-[#7a7a7a]">
          <span className="text-[#1d1d1f]">What you can provide</span>
          <span aria-hidden="true" className="text-[#e0e0e0]">
            —
          </span>
          <span>Delivery</span>
          <span aria-hidden="true" className="text-[#e0e0e0]">
            —
          </span>
          <span className="text-[#1d1d1f]">What someone needs</span>
        </div>
      </footer>
    </main>
  );
}
