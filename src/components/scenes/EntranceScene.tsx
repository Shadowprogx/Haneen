import React, { useState } from 'react';
import { motion } from 'motion/react';
import { ENTRANCE_CONTENT } from '../../config/assets';
import { SilkRosePetals } from '../SilkRosePetals';

interface EntranceSceneProps {
  onStartJourney: () => void;
}

interface KineticNameRow {
  direction: 'left' | 'right';
  durationSec: number;
  outlined: boolean;
  opacityClass: string;
}

const KINETIC_NAME_ROWS: KineticNameRow[] = [
  { direction: 'left', durationSec: 34, outlined: true, opacityClass: 'opacity-80' },
  { direction: 'right', durationSec: 40, outlined: false, opacityClass: 'opacity-70' },
  { direction: 'left', durationSec: 29, outlined: true, opacityClass: 'opacity-90' },
  { direction: 'right', durationSec: 36, outlined: false, opacityClass: 'opacity-75' },
  { direction: 'left', durationSec: 32, outlined: true, opacityClass: 'opacity-80' },
];

const ROW_WORDS = Array.from({ length: 8 }, () => 'Haneen');

export const EntranceScene: React.FC<EntranceSceneProps> = ({ onStartJourney }) => {
  const [parallax, setParallax] = useState({ x: 0, y: 0 });
  const [isOpening, setIsOpening] = useState(false);

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const nx = (e.clientX / window.innerWidth - 0.5) * 24;
    const ny = (e.clientY / window.innerHeight - 0.5) * 18;
    setParallax({ x: nx, y: ny });
  };

  const handleOpenClick = () => {
    if (isOpening) return;
    setIsOpening(true);
    window.setTimeout(() => {
      onStartJourney();
    }, 340);
  };

  return (
    <section
      onPointerMove={handlePointerMove}
      className="relative flex min-h-screen w-full items-center justify-center overflow-hidden px-6 py-16"
      style={{
        background:
          'radial-gradient(ellipse at 25% 20%, #8b2252 0%, #4b102d 42%, #210713 100%)',
      }}
    >
      {/* Layered soft romantic pink bokeh orbs with gentle pointer parallax */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div
          className="animate-soft-breathing absolute -left-24 top-10 h-96 w-96 rounded-full"
          style={{
            background: 'radial-gradient(circle, rgba(255,158,207,0.34) 0%, rgba(255,158,207,0) 70%)',
            transform: `translate3d(${parallax.x * -0.9}px, ${parallax.y * -0.9}px, 0)`,
            transition: 'transform 220ms cubic-bezier(0.16, 1, 0.3, 1)',
          }}
        />
        <div
          className="animate-float-slow absolute -right-20 bottom-12 h-[28rem] w-[28rem] rounded-full"
          style={{
            background: 'radial-gradient(circle, rgba(244,114,182,0.32) 0%, rgba(244,114,182,0) 68%)',
            transform: `translate3d(${parallax.x * 1.1}px, ${parallax.y * 1.1}px, 0)`,
            transition: 'transform 220ms cubic-bezier(0.16, 1, 0.3, 1)',
          }}
        />
        <div
          className="absolute left-1/2 top-1/2 h-[34rem] w-[34rem] -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={{
            background: 'radial-gradient(circle, rgba(255,204,229,0.16) 0%, rgba(255,204,229,0) 65%)',
            transform: `translate3d(${parallax.x * 0.45}px, ${parallax.y * 0.45}px, 0)`,
          }}
        />
        {/* Soft distant bokeh lights */}
        <div className="absolute left-[18%] top-[68%] h-24 w-24 rounded-full bg-[#ffb8dc]/12 blur-2xl" />
        <div className="absolute right-[22%] top-[24%] h-32 w-32 rounded-full bg-[#ff85c0]/15 blur-2xl" />
        <div className="absolute left-[64%] top-[74%] h-20 w-20 rounded-full bg-[#ffe0ef]/15 blur-xl" />
      </div>

      {/* Realistic tumbling silk rose petals & champagne starlight dust */}
      <SilkRosePetals />

      {/* Kinetic Moving "Haneen" Typography Streams Gliding Smoothly in the Background */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex flex-col justify-between overflow-hidden py-4 select-none"
        style={{
          transform: `translate3d(${parallax.x * -0.35}px, ${parallax.y * -0.35}px, 0) rotate(-4deg) scale(1.12)`,
          transition: 'transform 280ms cubic-bezier(0.16, 1, 0.3, 1)',
          maskImage:
            'radial-gradient(ellipse 84% 78% at 50% 50%, rgba(0,0,0,0.95) 35%, rgba(0,0,0,0.12) 100%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 84% 78% at 50% 50%, rgba(0,0,0,0.95) 35%, rgba(0,0,0,0.12) 100%)',
        }}
      >
        {KINETIC_NAME_ROWS.map((row, rowIdx) => (
          <div key={rowIdx} className={`flex overflow-hidden ${row.opacityClass}`}>
            <div
              className={`flex shrink-0 items-center ${
                row.direction === 'left' ? 'animate-marquee-left' : 'animate-marquee-right'
              }`}
              style={{ ['--marquee-duration' as string]: `${row.durationSec}s` }}
            >
              {[0, 1].map((dupIdx) => (
                <div key={dupIdx} className="flex shrink-0 items-center">
                  {ROW_WORDS.map((word, wordIdx) => (
                    <span
                      key={`${dupIdx}-${wordIdx}`}
                      className={`font-editorial inline-flex items-center whitespace-nowrap px-5 text-[clamp(3.2rem,8.4vw,6.8rem)] font-semibold italic leading-none tracking-[0.04em] sm:px-7 ${
                        row.outlined ? 'haneen-stroke-text' : 'text-[#ffc4e2]/[0.16]'
                      }`}
                    >
                      <span>{word}</span>
                      <span className="ml-8 text-[0.3em] not-italic text-[#ff9ec7]/35 sm:ml-11">
                        ✦
                      </span>
                    </span>
                  ))}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Subtle central dark-velvet halo so the main button & Arabic captions always stay crisp */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 h-[22rem] w-[26rem] -translate-x-1/2 -translate-y-1/2 rounded-full"
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(42, 8, 25, 0.72) 0%, rgba(42, 8, 25, 0.32) 52%, rgba(42, 8, 25, 0) 80%)',
        }}
      />

      {/* Central romantic invitation */}
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: isOpening ? 0 : 1, y: isOpening ? -16 : 0, scale: isOpening ? 1.04 : 1 }}
        transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 mx-auto flex max-w-2xl flex-col items-center text-center"
      >
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.85, delay: 0.25 }}
        >
          <button
            type="button"
            onClick={handleOpenClick}
            className="group relative inline-flex min-h-[54px] items-center justify-center overflow-hidden rounded-full border border-[#ffc2df]/50 bg-gradient-to-r from-[#d9387a] via-[#ec4899] to-[#f472b6] px-9 py-4 text-sm font-semibold tracking-wide text-white shadow-[0_14px_45px_rgba(236,72,153,0.45)] transition-all duration-300 hover:scale-[1.03] hover:shadow-[0_18px_55px_rgba(244,114,182,0.6)] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#ffc2df] sm:text-base"
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/30 to-transparent transition-transform duration-700 group-hover:translate-x-full"
            />
            <span className="relative whitespace-nowrap">{ENTRANCE_CONTENT.buttonLabel}</span>
          </button>
        </motion.div>

        <motion.p
          dir="rtl"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 0.92, y: 0 }}
          transition={{ duration: 0.8, delay: 0.6 }}
          className="mt-5 text-base font-medium text-[#ffd7e9] sm:text-lg"
        >
          {ENTRANCE_CONTENT.buttonCaption}
        </motion.p>

        <motion.p
          dir="rtl"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 0.85, y: 0 }}
          transition={{ duration: 0.8, delay: 0.78 }}
          className="mt-2.5 text-sm font-medium text-[#ffb8dc] sm:text-base"
        >
          {ENTRANCE_CONTENT.soundNote}
        </motion.p>
      </motion.div>
    </section>
  );
};
