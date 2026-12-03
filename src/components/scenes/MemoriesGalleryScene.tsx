import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Film, Heart, Maximize2, Pause, Play, Plus, RotateCcw, VolumeX, X } from 'lucide-react';
import {
  FINAL_BIRTHDAY_TRIBUTE,
  GROWING_UP_TIMELINE_PHOTOS,
  INITIAL_MEMORIES_VIDEOS,
  MEMORIES_GALLERY_HEADER,
  type MemoryVideoItem,
} from '../../config/assets';
import { BirthdayCakeWish } from '../BirthdayCakeWish';

interface MemoriesGallerySceneProps {
  onReplayJourney: () => void;
}

interface MemoryVideoCardProps {
  item: MemoryVideoItem;
  index: number;
  onAttachVideoToSlot: (id: string, file: File) => void;
}

const MemoryVideoCard: React.FC<MemoryVideoCardProps> = ({
  item,
  index,
  onAttachVideoToSlot,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const slotInputRef = useRef<HTMLInputElement | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [userPaused, setUserPaused] = useState(false);

  // Alternating zig-zag side: 0 -> Left (top-left), 1 -> Right (below-right), 2 -> Left, 3 -> Right...
  const isLeftVideo = index % 2 === 0;

  // CRITICAL: Every video stays strictly muted so John Michael Howell — "Fairy" plays uninterrupted
  const enforceSilentVideo = (video: HTMLVideoElement) => {
    video.muted = true;
    video.defaultMuted = true;
    video.volume = 0;
  };

  // Auto-play when entering viewport, auto-pause when leaving viewport
  useEffect(() => {
    if (!item.src) return;
    const video = videoRef.current;
    const target = containerRef.current;
    if (!video || !target) return;

    enforceSilentVideo(video);

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.3) {
            if (!userPaused) {
              enforceSilentVideo(video);
              video
                .play()
                .then(() => setIsPlaying(true))
                .catch(() => {});
            }
          } else {
            if (!video.paused) {
              video.pause();
              setIsPlaying(false);
            }
          }
        });
      },
      { threshold: [0.1, 0.3, 0.65] }
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, [item.src, userPaused]);

  const handleTogglePlay = () => {
    const video = videoRef.current;
    if (!video) return;
    enforceSilentVideo(video);

    if (video.paused) {
      setUserPaused(false);
      video
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => {});
    } else {
      setUserPaused(true);
      video.pause();
      setIsPlaying(false);
    }
  };

  const handleFullscreen = () => {
    const video = videoRef.current;
    if (!video) return;
    const anyVideo = video as HTMLVideoElement & {
      webkitEnterFullscreen?: () => void;
      webkitRequestFullscreen?: () => void;
    };
    if (video.requestFullscreen) {
      video.requestFullscreen().catch(() => {});
    } else if (anyVideo.webkitEnterFullscreen) {
      anyVideo.webkitEnterFullscreen();
    } else if (anyVideo.webkitRequestFullscreen) {
      anyVideo.webkitRequestFullscreen();
    }
  };

  const handleSlotFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onAttachVideoToSlot(item.id, file);
    }
    e.target.value = '';
  };

  const videoFrame = (
    <div className="relative overflow-hidden rounded-[28px] border border-[#f3c6da] bg-white p-2.5 shadow-[0_22px_65px_rgba(194,49,107,0.13)] sm:p-3">
      {item.src ? (
        <div className="group relative flex items-center justify-center overflow-hidden rounded-[20px] bg-[#210713]">
          {/* Preserves natural aspect ratio (vertical 9:16, 4:5, square, or 16:9 landscape) */}
          <video
            ref={videoRef}
            src={item.src}
            muted
            loop
            playsInline
            preload="metadata"
            onVolumeChange={(e) => enforceSilentVideo(e.currentTarget)}
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            onClick={handleTogglePlay}
            className="block h-auto max-h-[72vh] w-full cursor-pointer object-contain"
          />

          {/* Measured contrast scrim with clean Play/Pause & Fullscreen controls */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between bg-gradient-to-t from-black/72 via-black/25 to-transparent px-4 pb-4 pt-12">
            <div className="pointer-events-auto flex items-center gap-2">
              <button
                type="button"
                onClick={handleTogglePlay}
                aria-label={isPlaying ? `Pause ${item.title}` : `Play ${item.title}`}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-white/92 text-[#43152a] shadow-md transition-transform hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                {isPlaying ? (
                  <Pause className="h-4 w-4" />
                ) : (
                  <Play className="h-4 w-4 translate-x-[1px]" />
                )}
              </button>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-white/85">
                <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Muted</span>
              </span>
            </div>

            <button
              type="button"
              onClick={handleFullscreen}
              aria-label={`Fullscreen ${item.title}`}
              className="pointer-events-auto flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-[#43152a] shadow-md transition-transform hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <Maximize2 className="h-4 w-4" />
            </button>
          </div>
        </div>
      ) : (
        /* Clean minimal ready-frame awaiting personal video (zero filler text) */
        <div className="flex min-h-[240px] flex-col items-center justify-center rounded-[20px] bg-gradient-to-b from-[#fff5fa] via-[#fce9f3] to-[#f8dce9] px-6 py-10 text-center sm:min-h-[300px]">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-[#c82d6f] shadow-sm">
            <Film className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="font-editorial mt-3 text-xl font-semibold text-[#47142b]">
            Video {String(index + 1).padStart(2, '0')}
          </p>
          <button
            type="button"
            onClick={() => slotInputRef.current?.click()}
            className="mt-4 inline-flex min-h-[42px] items-center gap-2 rounded-full border border-[#e9a3c2] bg-white px-5 py-2 text-xs font-semibold text-[#9d2459] shadow-sm transition-colors hover:bg-[#fdf2f7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c82d6f]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="whitespace-nowrap">Load Video {index + 1}</span>
          </button>
          <input
            ref={slotInputRef}
            type="file"
            accept="video/*"
            onChange={handleSlotFile}
            className="hidden"
          />
        </div>
      )}
    </div>
  );

  return (
    <motion.article
      ref={containerRef}
      initial={{ opacity: 0, x: isLeftVideo ? -36 : 36, y: 24 }}
      whileInView={{ opacity: 1, x: 0, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
      className={`relative pb-10 sm:pb-14 ${index > 0 ? 'md:-mt-28' : ''}`}
    >
      {/* Subtle central heart node on the zig-zag spine (desktop/tablet) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 z-10 hidden h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-[#f2bdd6] bg-[#fff7fa] text-[#d9387a] shadow-sm md:flex"
      >
        <Heart className="h-3.5 w-3.5 fill-current" />
      </div>

      {/* Pure Alternating Two-Side Staggered Zig-Zag Videos:
          Even index (0, 2, 4...) -> Top-Left
          Odd  index (1, 3, 5...) -> Below-Right */}
      <div
        className={
          isLeftVideo
            ? 'mr-auto w-[88%] md:w-[45%] md:pr-2'
            : 'ml-auto w-[88%] md:w-[45%] md:pl-2'
        }
      >
        {videoFrame}
        {item.caption && (
          <p
            dir="auto"
            className="font-editorial mt-3 text-center text-2xl font-semibold italic tracking-wide text-[#b82362] sm:text-3xl"
          >
            {item.caption}
          </p>
        )}
      </div>
    </motion.article>
  );
};

export const MemoriesGalleryScene: React.FC<MemoriesGallerySceneProps> = ({
  onReplayJourney,
}) => {
  const [videos, setVideos] = useState<MemoryVideoItem[]>(INITIAL_MEMORIES_VIDEOS);
  const [zoomedPhoto, setZoomedPhoto] = useState<{ src: string; alt: string } | null>(null);
  const createdUrlsRef = useRef<string[]>([]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    return () => {
      createdUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  useEffect(() => {
    if (!zoomedPhoto) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setZoomedPhoto(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [zoomedPhoto]);

  const handleAttachVideoToSlot = (id: string, file: File) => {
    const objectUrl = URL.createObjectURL(file);
    createdUrlsRef.current.push(objectUrl);
    const cleanName = file.name.replace(/\.[^/.]+$/, '');

    setVideos((prev) =>
      prev.map((v) =>
        v.id === id
          ? {
              ...v,
              src: objectUrl,
              momentLabel: cleanName || 'Personal Memory',
            }
          : v
      )
    );
  };

  return (
    <section
      className="relative min-h-screen w-full overflow-x-hidden pb-36 pt-16 text-[#43152a] sm:pt-24"
      style={{
        background:
          'linear-gradient(180deg, #fce7f2 0%, #fff7fa 14%, #fff9fc 82%, #fce4ef 100%)',
      }}
    >
      {/* Light, tasteful birthday celebration atmosphere (delicate pastel bunting + soft ambient balloons) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 z-0 overflow-hidden"
      >
        {/* Delicate pastel rose & gold birthday pennant bunting draped across the top */}
        <svg
          viewBox="0 0 1200 110"
          preserveAspectRatio="none"
          className="h-16 w-full opacity-80 sm:h-24"
          fill="none"
        >
          <path
            d="M0 12 Q 300 76 600 22 Q 900 76 1200 12"
            stroke="#e89ec0"
            strokeWidth="2"
          />
          {[
            { x: 75, y: 31, c: '#f9a8d4' },
            { x: 165, y: 45, c: '#fde68a' },
            { x: 255, y: 50, c: '#f472b6' },
            { x: 345, y: 46, c: '#ffffff' },
            { x: 435, y: 38, c: '#fbcfe8' },
            { x: 525, y: 27, c: '#fde68a' },
            { x: 675, y: 27, c: '#f9a8d4' },
            { x: 765, y: 38, c: '#ffffff' },
            { x: 855, y: 46, c: '#f472b6' },
            { x: 945, y: 50, c: '#fde68a' },
            { x: 1035, y: 45, c: '#fbcfe8' },
            { x: 1125, y: 31, c: '#f9a8d4' },
          ].map((flag, i) => (
            <polygon
              key={i}
              points={`${flag.x - 18},${flag.y} ${flag.x + 18},${flag.y} ${flag.x},${flag.y + 34}`}
              fill={flag.c}
              stroke="#efb8d2"
              strokeWidth="1"
            />
          ))}
        </svg>

        {/* Soft translucent pastel birthday balloons floating lightly near the edges */}
        <svg
          viewBox="0 0 80 140"
          className="animate-float-slow absolute left-4 top-20 hidden w-14 opacity-45 sm:block md:left-10 md:w-16"
          fill="none"
        >
          <ellipse cx="40" cy="44" rx="28" ry="34" fill="#f9a8d4" />
          <ellipse cx="31" cy="32" rx="7" ry="12" fill="#ffffff" fillOpacity="0.45" transform="rotate(-18 31 32)" />
          <polygon points="36,78 44,78 40,84" fill="#ec4899" />
          <path d="M40 84 Q 34 106 43 136" stroke="#d882aa" strokeWidth="1.5" />
        </svg>

        <svg
          viewBox="0 0 80 140"
          className="animate-float-slow absolute right-4 top-24 hidden w-14 opacity-45 sm:block md:right-12 md:w-16"
          style={{ animationDelay: '1.8s' }}
          fill="none"
        >
          <ellipse cx="40" cy="44" rx="26" ry="32" fill="#fde68a" />
          <ellipse cx="31" cy="32" rx="6.5" ry="11" fill="#ffffff" fillOpacity="0.55" transform="rotate(-18 31 32)" />
          <polygon points="36,76 44,76 40,82" fill="#f59e0b" />
          <path d="M40 82 Q 46 105 37 136" stroke="#d8a258" strokeWidth="1.5" />
        </svg>
      </div>

      {/* Clean Gallery Header */}
      <motion.header
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 mx-auto max-w-3xl px-6 text-center"
      >
        <p className="mb-2 text-xs font-semibold tracking-[0.22em] text-[#c82d6f]/85">
          ✦ Happy Birthday, Hanen ✦
        </p>

        <h1 className="font-editorial text-[clamp(2.2rem,5vw,3.75rem)] font-semibold leading-[1.08] text-[#43152a]">
          {MEMORIES_GALLERY_HEADER.title}
        </h1>

        <div
          aria-hidden="true"
          className="mx-auto mt-8 h-px w-24 bg-gradient-to-r from-transparent via-[#e89ec0] to-transparent"
        />
      </motion.header>

      {/* Alternating Zig-Zag Two-Side Video Timeline (Top-Left -> Below-Right -> Left -> Right) */}
      <div className="relative mx-auto mt-12 max-w-5xl px-5 sm:mt-16 sm:px-10">
        {/* Delicate rose hairline timeline spine down the center on desktop/tablet */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-10 left-1/2 top-0 hidden w-px -translate-x-1/2 bg-gradient-to-b from-transparent via-[#efb8d2] to-transparent md:block"
        />

        {videos.map((video, index) => (
          <MemoryVideoCard
            key={video.id}
            item={video}
            index={index}
            onAttachVideoToSlot={handleAttachVideoToSlot}
          />
        ))}
      </div>

      {/* Horizontal Growing-Up Photo Progression: Youngest -> Oldest -> Together */}
      <motion.section
        initial={{ opacity: 0, y: 28 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
        aria-label="Growing up timeline"
        className="mx-auto mt-14 w-full max-w-[1360px] px-4 sm:mt-20 sm:px-8"
      >
        <div
          aria-hidden="true"
          className="mx-auto mb-10 h-px w-28 bg-gradient-to-r from-transparent via-[#e89ec0] to-transparent"
        />

        {/* Always horizontal side-by-side row with glowing arrows connecting youngest -> oldest -> together */}
        <div className="flex w-full flex-nowrap items-center justify-start gap-2 overflow-x-auto pb-4 pt-2 sm:gap-3 lg:justify-center lg:gap-4 lg:overflow-visible">
          {GROWING_UP_TIMELINE_PHOTOS.map((photo, idx) => (
            <React.Fragment key={photo.id}>
              <motion.button
                type="button"
                onClick={() => setZoomedPhoto({ src: photo.src, alt: photo.alt })}
                initial={{ opacity: 0, scale: 0.88, y: 18 }}
                whileInView={{ opacity: 1, scale: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{
                  duration: 0.7,
                  delay: idx * 0.1,
                  ease: [0.16, 1, 0.3, 1],
                }}
                whileHover={{ y: -5, scale: 1.03 }}
                className={`group relative shrink-0 overflow-hidden rounded-[22px] bg-white p-2 shadow-[0_18px_46px_rgba(194,49,107,0.16)] transition-shadow hover:shadow-[0_24px_60px_rgba(217,56,122,0.28)] ${
                  photo.isCoupleFinale
                    ? 'w-[205px] border-[3px] border-[#ec4899]/75 ring-4 ring-[#fbcfe8]/70 sm:w-[230px] lg:w-[245px]'
                    : 'w-[148px] border-2 border-[#f3c6da] sm:w-[168px] lg:w-[180px]'
                }`}
                aria-label={photo.alt}
              >
                <div
                  className={`relative overflow-hidden rounded-[15px] bg-[#fdf1f7] ${
                    photo.isCoupleFinale ? 'aspect-[4/3]' : 'aspect-[4/5]'
                  }`}
                >
                  <img
                    src={photo.src}
                    alt={photo.alt}
                    className="h-full w-full object-cover object-center transition-transform duration-500 group-hover:scale-[1.04]"
                    loading="lazy"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/35 to-transparent transition-transform duration-700 group-hover:translate-x-full"
                  />
                </div>
              </motion.button>

              {idx < GROWING_UP_TIMELINE_PHOTOS.length - 1 && (
                <div
                  aria-hidden="true"
                  className="flex shrink-0 items-center justify-center text-[#d9387a]"
                >
                  <div className="flex h-8 w-8 items-center justify-center rounded-full border border-[#f2bdd6] bg-white/95 shadow-sm sm:h-9 sm:w-9">
                    <ArrowRight className="h-4 w-4 stroke-[2.4]" />
                  </div>
                </div>
              )}
            </React.Fragment>
          ))}
        </div>

        {/* Interactive Make-a-Wish Birthday Cake (Blow into Mic / Tap Candles -> Full-Screen Fireworks!) */}
        <BirthdayCakeWish />

        {/* Final Birthday Line + Cropped Meme Sticker right next to it + English closing line */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.9, delay: 0.15, ease: [0.16, 1, 0.3, 1] }}
          className="mt-10 flex flex-col items-center px-4 text-center sm:mt-14"
        >
          <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-6">
            <h2 className="font-editorial text-[clamp(2.1rem,5.2vw,3.8rem)] font-semibold leading-tight tracking-tight text-[#b82362] drop-shadow-[0_6px_22px_rgba(236,72,153,0.22)]">
              {FINAL_BIRTHDAY_TRIBUTE.closingMessage}
            </h2>

            {/* Cropped glossy die-cut meme sticker right beside the birthday wish */}
            <motion.button
              type="button"
              onClick={() =>
                setZoomedPhoto({
                  src: FINAL_BIRTHDAY_TRIBUTE.memeStickerSrc,
                  alt: 'Birthday meme sticker',
                })
              }
              whileHover={{ scale: 1.08, rotate: 0 }}
              whileTap={{ scale: 0.96 }}
              className="group relative w-24 shrink-0 rotate-[4deg] overflow-hidden rounded-[18px] border-[4px] border-white bg-white p-1 shadow-[0_14px_34px_rgba(194,49,107,0.26)] ring-1 ring-[#f3bfd7] transition-shadow hover:shadow-[0_18px_42px_rgba(217,56,122,0.36)] sm:w-28"
              aria-label="View meme sticker"
            >
              <img
                src={FINAL_BIRTHDAY_TRIBUTE.memeStickerSrc}
                alt="Birthday meme sticker"
                className="h-auto w-full rounded-[12px] object-contain"
                loading="lazy"
              />
            </motion.button>
          </div>

          <p className="mt-5 max-w-lg text-base font-medium text-[#7c3556] sm:text-lg">
            {FINAL_BIRTHDAY_TRIBUTE.hopeYouLiked}
          </p>
        </motion.div>
      </motion.section>

      {/* Clean Replay Button */}
      <div className="mt-10 flex justify-center px-6">
        <button
          type="button"
          onClick={onReplayJourney}
          className="inline-flex min-h-[46px] items-center gap-2 rounded-full border border-[#e9a3c2] bg-white px-7 py-2.5 text-xs font-semibold text-[#9d2459] shadow-sm transition-colors hover:bg-[#fce4ef] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c82d6f]"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="whitespace-nowrap">{FINAL_BIRTHDAY_TRIBUTE.replayLabel}</span>
        </button>
      </div>

      {/* Optional clean photo lightbox when tapping any of the 5 timeline photos */}
      {zoomedPhoto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#280917]/80 p-4 backdrop-blur-md"
          onClick={() => setZoomedPhoto(null)}
        >
          <div
            className="relative max-h-[88vh] max-w-3xl overflow-hidden rounded-[24px] border-4 border-white bg-white p-2 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setZoomedPhoto(null)}
              aria-label="Close photo"
              className="absolute right-4 top-4 z-10 inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#3a0d22]/75 text-white transition hover:bg-[#c82d6f]"
            >
              <X className="h-5 w-5" />
            </button>
            <img
              src={zoomedPhoto.src}
              alt={zoomedPhoto.alt}
              className="max-h-[82vh] w-auto rounded-[16px] object-contain"
            />
          </div>
        </div>
      )}
    </section>
  );
};
