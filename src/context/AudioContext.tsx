import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { BACKGROUND_MUSIC, LETTER_SOUND } from '../config/assets';
import { FairySynthEngine } from '../audio/fairySynth';

interface YTPlayer {
  playVideo: () => void;
  pauseVideo: () => void;
  loadVideoById: (options: { videoId: string; startSeconds?: number }) => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  getCurrentTime: () => number;
  mute: () => void;
  unMute: () => void;
  setVolume: (volume: number) => void;
  getPlayerState: () => number;
  destroy: () => void;
}

interface YTNamespace {
  Player: new (
    element: HTMLElement | string,
    options: {
      height?: string | number;
      width?: string | number;
      videoId: string;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: (event: { target: YTPlayer }) => void;
        onStateChange?: (event: { data: number; target: YTPlayer }) => void;
        onError?: () => void;
      };
    }
  ) => YTPlayer;
  PlayerState: {
    ENDED: number;
    PLAYING: number;
    PAUSED: number;
    BUFFERING: number;
    CUED: number;
  };
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

type FairySourceMode = 'youtube' | 'local' | 'synth';
export type ActiveTrackMode = 'none' | 'letter' | 'fairy';

interface AudioContextValue {
  isInitialized: boolean;
  isPlaying: boolean;
  isMuted: boolean;
  activeTrack: ActiveTrackMode;
  trackTitle: string;
  trackSubtitle: string;
  /** Starts the fast-preloaded audio extracted from the uploaded video for the Message/Gift page */
  playLetterSound: (forceRestart?: boolean) => void;
  /** Stops the Message/Gift video sound and launches "Fairy" right from "She was a fairy" (0:48) */
  switchToFairySound: () => void;
  /** Ensures Fairy continues playing without restarting */
  triggerFairySong: () => void;
  togglePlay: () => void;
  toggleMute: () => void;
  /** Restarts whichever soundtrack is active (Letter from 0:00, or Fairy from 0:48) */
  restartSong: () => void;
  /** Stops all active soundtracks cleanly (used when replaying the journey from Entrance) */
  stopAllAudio: () => void;
  /** Allows attaching a local MP3 override for Fairy */
  loadLocalAudioFile: (file: File) => void;
}

const PersistentAudioContext = createContext<AudioContextValue | null>(null);

export const AudioProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Persistent HTMLAudioElement #1: Fast-loading extracted audio for the Message/Gift scene
  const letterAudioRef = useRef<HTMLAudioElement | null>(null);
  // Persistent HTMLAudioElement #2: Optional local MP3 override for Fairy
  const fairyLocalAudioRef = useRef<HTMLAudioElement | null>(null);
  // Persistent YouTube IFrame Player for John Michael Howell — "Fairy" (0:48)
  const ytMountRef = useRef<HTMLDivElement | null>(null);
  const ytPlayerRef = useRef<YTPlayer | null>(null);
  const ytReadyRef = useRef(false);
  const ytFailedRef = useRef(false);
  const pendingYouTubeStartRef = useRef(false);
  const needsChorusSeekRef = useRef(true);
  const chorusVerifyTimerRef = useRef<number | null>(null);
  const synthRef = useRef<FairySynthEngine | null>(null);
  const customBlobUrlRef = useRef<string | null>(null);

  const isMutedRef = useRef(false);
  const activeTrackRef = useRef<ActiveTrackMode>('none');
  const fairySourceRef = useRef<FairySourceMode>(
    BACKGROUND_MUSIC.useUploadedFile ? 'local' : 'youtube'
  );
  const fairyCustomTitleRef = useRef(BACKGROUND_MUSIC.title);
  const fairyCustomSubtitleRef = useRef(BACKGROUND_MUSIC.subtitle);

  const [isInitialized, setIsInitialized] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [activeTrack, setActiveTrack] = useState<ActiveTrackMode>('none');
  const [trackTitle, setTrackTitle] = useState(LETTER_SOUND.title);
  const [trackSubtitle, setTrackSubtitle] = useState(LETTER_SOUND.subtitle);

  isMutedRef.current = isMuted;
  activeTrackRef.current = activeTrack;

  const clearChorusVerifyTimer = useCallback(() => {
    if (chorusVerifyTimerRef.current !== null) {
      window.clearInterval(chorusVerifyTimerRef.current);
      chorusVerifyTimerRef.current = null;
    }
  }, []);

  const stopLetterAudio = useCallback(() => {
    const audio = letterAudioRef.current;
    if (audio) {
      audio.pause();
      try {
        audio.currentTime = 0;
      } catch {
        // ignore if not seekable yet
      }
    }
  }, []);

  const stopFairyAudio = useCallback(() => {
    clearChorusVerifyTimer();
    pendingYouTubeStartRef.current = false;
    synthRef.current?.pause();
    if (fairyLocalAudioRef.current) {
      fairyLocalAudioRef.current.pause();
    }
    if (ytPlayerRef.current && ytReadyRef.current) {
      try {
        ytPlayerRef.current.pauseVideo();
      } catch {
        // ignore
      }
    }
  }, [clearChorusVerifyTimer]);

  /**
   * Launches YouTube cleanly right at `startSeconds` (0:48 — "She was a fairy").
   * Keeps audio muted until playback confirms currentTime >= startSeconds - 1.2,
   * preventing any flash of 0:00!
   */
  const playYouTubeFromChorus = useCallback(
    (yt: YTPlayer) => {
      synthRef.current?.pause();
      clearChorusVerifyTimer();
      needsChorusSeekRef.current = true;
      yt.mute();
      yt.setVolume(95);
      yt.loadVideoById({
        videoId: BACKGROUND_MUSIC.youtubeVideoId,
        startSeconds: BACKGROUND_MUSIC.startSeconds,
      });
      yt.playVideo();
      setIsPlaying(true);

      let attempts = 0;
      chorusVerifyTimerRef.current = window.setInterval(() => {
        attempts += 1;
        if (!needsChorusSeekRef.current || activeTrackRef.current !== 'fairy' || attempts > 35) {
          clearChorusVerifyTimer();
          if (
            needsChorusSeekRef.current &&
            activeTrackRef.current === 'fairy' &&
            !isMutedRef.current
          ) {
            needsChorusSeekRef.current = false;
            try {
              yt.unMute();
              yt.setVolume(95);
            } catch {
              // ignore
            }
          }
          return;
        }
        try {
          const t = yt.getCurrentTime();
          if (t >= BACKGROUND_MUSIC.startSeconds - 1.2) {
            needsChorusSeekRef.current = false;
            clearChorusVerifyTimer();
            if (!isMutedRef.current) {
              yt.unMute();
              yt.setVolume(95);
            }
          } else if (attempts >= 3 && t > 0.1) {
            yt.seekTo(BACKGROUND_MUSIC.startSeconds, true);
          }
        } catch {
          // ignore
        }
      }, 150);
    },
    [clearChorusVerifyTimer]
  );

  // Initialize YouTube IFrame API & preload the fast 507KB letter sound immediately on mount
  useEffect(() => {
    synthRef.current = new FairySynthEngine();
    letterAudioRef.current?.load();

    let destroyed = false;

    const createYTPlayer = () => {
      if (destroyed || !ytMountRef.current || !window.YT?.Player || ytPlayerRef.current) return;
      try {
        ytPlayerRef.current = new window.YT.Player(ytMountRef.current, {
          height: '200',
          width: '200',
          videoId: BACKGROUND_MUSIC.youtubeVideoId,
          playerVars: {
            autoplay: 0,
            controls: 0,
            disablekb: 1,
            fs: 0,
            iv_load_policy: 3,
            modestbranding: 1,
            playsinline: 1,
            rel: 0,
            start: BACKGROUND_MUSIC.startSeconds,
            enablejsapi: 1,
            origin: window.location.origin,
          },
          events: {
            onReady: (ev) => {
              if (destroyed) return;
              ytReadyRef.current = true;
              ev.target.setVolume(95);
              if (
                pendingYouTubeStartRef.current &&
                activeTrackRef.current === 'fairy' &&
                fairySourceRef.current === 'youtube'
              ) {
                pendingYouTubeStartRef.current = false;
                playYouTubeFromChorus(ev.target);
              }
            },
            onStateChange: (ev) => {
              if (
                destroyed ||
                activeTrackRef.current !== 'fairy' ||
                fairySourceRef.current !== 'youtube' ||
                !window.YT
              ) {
                return;
              }

              if (ev.data === window.YT.PlayerState.PLAYING) {
                const current =
                  typeof ev.target.getCurrentTime === 'function'
                    ? ev.target.getCurrentTime()
                    : BACKGROUND_MUSIC.startSeconds;

                if (needsChorusSeekRef.current) {
                  if (current < BACKGROUND_MUSIC.startSeconds - 1.2) {
                    ev.target.mute();
                    ev.target.seekTo(BACKGROUND_MUSIC.startSeconds, true);
                    return;
                  }
                  needsChorusSeekRef.current = false;
                  clearChorusVerifyTimer();
                  ev.target.setVolume(95);
                  if (isMutedRef.current) {
                    ev.target.mute();
                  } else {
                    ev.target.unMute();
                  }
                }
                setIsPlaying(true);
              } else if (ev.data === window.YT.PlayerState.ENDED) {
                playYouTubeFromChorus(ev.target);
              }
            },
            onError: () => {
              if (destroyed) return;
              ytFailedRef.current = true;
              if (fairySourceRef.current === 'youtube') {
                fairySourceRef.current = 'synth';
                if (activeTrackRef.current === 'fairy') {
                  synthRef.current?.swellToFull();
                  setIsPlaying(true);
                }
              }
            },
          },
        });
      } catch {
        ytFailedRef.current = true;
      }
    };

    if (!BACKGROUND_MUSIC.useUploadedFile) {
      if (window.YT?.Player) {
        createYTPlayer();
      } else {
        const existingCallback = window.onYouTubeIframeAPIReady;
        window.onYouTubeIframeAPIReady = () => {
          if (existingCallback) existingCallback();
          createYTPlayer();
        };

        if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
          const script = document.createElement('script');
          script.src = 'https://www.youtube.com/iframe_api';
          script.async = true;
          document.head.appendChild(script);
        }
      }
    }

    return () => {
      destroyed = true;
      clearChorusVerifyTimer();
      synthRef.current?.dispose();
      try {
        ytPlayerRef.current?.destroy();
      } catch {
        // ignore
      }
      ytPlayerRef.current = null;
      if (customBlobUrlRef.current) {
        URL.revokeObjectURL(customBlobUrlRef.current);
      }
    };
  }, [clearChorusVerifyTimer, playYouTubeFromChorus]);

  const playFairyLocalFromChorus = useCallback((audio: HTMLAudioElement) => {
    const begin = () => {
      try {
        if (!Number.isFinite(audio.duration) || audio.duration > BACKGROUND_MUSIC.startSeconds + 4) {
          audio.currentTime = BACKGROUND_MUSIC.startSeconds;
        }
      } catch {
        // ignore
      }
      audio.muted = isMutedRef.current;
      audio.volume = 0.92;
      audio
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => {
          fairySourceRef.current = 'synth';
          synthRef.current?.swellToFull();
          setIsPlaying(true);
        });
    };

    if (audio.readyState >= 1) {
      begin();
    } else {
      const onLoaded = () => {
        audio.removeEventListener('loadedmetadata', onLoaded);
        begin();
      };
      audio.addEventListener('loadedmetadata', onLoaded);
      audio.load();
    }
  }, []);

  /**
   * SOUND 1: Plays the fast-preloaded audio extracted from the uploaded video
   * immediately when the Gift/Message page arrives or opens!
   */
  const playLetterSound = useCallback(
    (forceRestart = false) => {
      setIsInitialized(true);
      stopFairyAudio();

      const audio = letterAudioRef.current;
      const alreadyPlayingLetter =
        activeTrackRef.current === 'letter' && audio && !audio.paused && !forceRestart;

      activeTrackRef.current = 'letter';
      setActiveTrack('letter');
      setTrackTitle(LETTER_SOUND.title);
      setTrackSubtitle(LETTER_SOUND.subtitle);

      if (alreadyPlayingLetter) {
        setIsPlaying(true);
        return;
      }

      if (audio) {
        if (forceRestart) {
          try {
            audio.currentTime = 0;
          } catch {
            // ignore
          }
        }
        audio.loop = true;
        audio.muted = isMutedRef.current;
        audio.volume = 0.96;
        audio
          .play()
          .then(() => setIsPlaying(true))
          .catch(() => {
            setIsPlaying(false);
          });
      }
    },
    [stopFairyAudio]
  );

  /**
   * SOUND 2: Stops the Gift/Message video sound completely and launches
   * John Michael Howell — "Fairy" right from "She was a fairy" (0:48)!
   */
  const switchToFairySound = useCallback(() => {
    setIsInitialized(true);
    stopLetterAudio();

    const wasAlreadyFairy = activeTrackRef.current === 'fairy';
    activeTrackRef.current = 'fairy';
    setActiveTrack('fairy');
    setTrackTitle(fairyCustomTitleRef.current);
    setTrackSubtitle(fairyCustomSubtitleRef.current);

    if (wasAlreadyFairy && isPlaying) {
      return;
    }

    if (fairySourceRef.current === 'local' && fairyLocalAudioRef.current) {
      synthRef.current?.pause();
      playFairyLocalFromChorus(fairyLocalAudioRef.current);
      return;
    }

    if (fairySourceRef.current === 'youtube' && !ytFailedRef.current) {
      const yt = ytPlayerRef.current;
      if (yt && ytReadyRef.current) {
        try {
          playYouTubeFromChorus(yt);
          return;
        } catch {
          // fall through
        }
      } else {
        pendingYouTubeStartRef.current = true;
        setIsPlaying(true);
        return;
      }
    }

    synthRef.current?.swellToFull();
    setIsPlaying(true);
  }, [isPlaying, playFairyLocalFromChorus, playYouTubeFromChorus, stopLetterAudio]);

  const triggerFairySong = useCallback(() => {
    if (activeTrackRef.current === 'fairy') return;
    switchToFairySound();
  }, [switchToFairySound]);

  const togglePlay = useCallback(() => {
    if (activeTrackRef.current === 'none') {
      playLetterSound(false);
      return;
    }

    if (activeTrackRef.current === 'letter' && letterAudioRef.current) {
      const audio = letterAudioRef.current;
      if (audio.paused) {
        audio.play().then(() => setIsPlaying(true)).catch(() => {});
      } else {
        audio.pause();
        setIsPlaying(false);
      }
      return;
    }

    // Active track is Fairy
    if (fairySourceRef.current === 'local' && fairyLocalAudioRef.current) {
      const audio = fairyLocalAudioRef.current;
      if (audio.paused) {
        audio.play().then(() => setIsPlaying(true)).catch(() => {});
      } else {
        audio.pause();
        setIsPlaying(false);
      }
      return;
    }

    if (fairySourceRef.current === 'youtube' && ytPlayerRef.current && ytReadyRef.current) {
      const yt = ytPlayerRef.current;
      if (isPlaying) {
        yt.pauseVideo();
        synthRef.current?.pause();
        setIsPlaying(false);
      } else {
        if (!isMutedRef.current && !needsChorusSeekRef.current) {
          yt.unMute();
        }
        yt.playVideo();
        setIsPlaying(true);
      }
      return;
    }

    if (isPlaying) {
      synthRef.current?.pause();
      setIsPlaying(false);
    } else {
      synthRef.current?.resume();
      setIsPlaying(true);
    }
  }, [isPlaying, playLetterSound]);

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      isMutedRef.current = next;

      if (letterAudioRef.current) {
        letterAudioRef.current.muted = next;
      }
      if (fairyLocalAudioRef.current) {
        fairyLocalAudioRef.current.muted = next;
      }
      if (ytPlayerRef.current && ytReadyRef.current) {
        try {
          if (next) {
            ytPlayerRef.current.mute();
          } else if (activeTrackRef.current === 'fairy' && !needsChorusSeekRef.current) {
            ytPlayerRef.current.unMute();
            ytPlayerRef.current.setVolume(95);
          }
        } catch {
          // ignore
        }
      }
      synthRef.current?.setMuted(next);
      return next;
    });
  }, []);

  /**
   * Restarts the currently active soundtrack cleanly:
   *  - On Message/Gift page -> restarts the extracted video sound from 0:00
   *  - On Her Eyes / Heart / Memories -> restarts Fairy right from 0:48 ("She was a fairy")
   */
  const restartSong = useCallback(() => {
    if (activeTrackRef.current === 'letter') {
      playLetterSound(true);
      return;
    }

    setIsInitialized(true);
    stopLetterAudio();
    activeTrackRef.current = 'fairy';
    setActiveTrack('fairy');
    setTrackTitle(fairyCustomTitleRef.current);
    setTrackSubtitle(fairyCustomSubtitleRef.current);

    if (fairySourceRef.current === 'local' && fairyLocalAudioRef.current) {
      playFairyLocalFromChorus(fairyLocalAudioRef.current);
      return;
    }

    if (fairySourceRef.current === 'youtube' && ytPlayerRef.current && ytReadyRef.current) {
      try {
        playYouTubeFromChorus(ytPlayerRef.current);
        return;
      } catch {
        // fall through
      }
    }

    synthRef.current?.restart();
    setIsPlaying(true);
  }, [playFairyLocalFromChorus, playLetterSound, playYouTubeFromChorus, stopLetterAudio]);

  const stopAllAudio = useCallback(() => {
    stopLetterAudio();
    stopFairyAudio();
    activeTrackRef.current = 'none';
    setActiveTrack('none');
    setIsPlaying(false);
  }, [stopFairyAudio, stopLetterAudio]);

  const loadLocalAudioFile = useCallback(
    (file: File) => {
      if (customBlobUrlRef.current) {
        URL.revokeObjectURL(customBlobUrlRef.current);
      }
      const url = URL.createObjectURL(file);
      customBlobUrlRef.current = url;

      stopLetterAudio();
      synthRef.current?.pause();
      try {
        ytPlayerRef.current?.pauseVideo();
      } catch {
        // ignore
      }

      fairySourceRef.current = 'local';
      activeTrackRef.current = 'fairy';
      setActiveTrack('fairy');
      setIsInitialized(true);

      const cleanName = file.name.replace(/\.[^/.]+$/, '');
      fairyCustomTitleRef.current = cleanName || BACKGROUND_MUSIC.title;
      fairyCustomSubtitleRef.current = BACKGROUND_MUSIC.artist;
      setTrackTitle(fairyCustomTitleRef.current);
      setTrackSubtitle(fairyCustomSubtitleRef.current);

      const audio = fairyLocalAudioRef.current;
      if (audio) {
        audio.src = url;
        playFairyLocalFromChorus(audio);
      }
    },
    [playFairyLocalFromChorus, stopLetterAudio]
  );

  const handleFairyLocalEnded = useCallback(() => {
    if (activeTrackRef.current === 'fairy' && fairyLocalAudioRef.current) {
      playFairyLocalFromChorus(fairyLocalAudioRef.current);
    }
  }, [playFairyLocalFromChorus]);

  return (
    <PersistentAudioContext.Provider
      value={{
        isInitialized,
        isPlaying,
        isMuted,
        activeTrack,
        trackTitle,
        trackSubtitle,
        playLetterSound,
        switchToFairySound,
        triggerFairySong,
        togglePlay,
        toggleMute,
        restartSong,
        stopAllAudio,
        loadLocalAudioFile,
      }}
    >
      {/* Persistent off-screen YouTube IFrame Player for John Michael Howell — "Fairy" (0:48) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -left-[9999px] top-0 h-[200px] w-[200px] opacity-0"
      >
        <div ref={ytMountRef} />
      </div>

      {/* Persistent HTMLAudioElement #1: Fast-preloaded extracted audio for Message/Gift page */}
      <audio
        ref={letterAudioRef}
        src={LETTER_SOUND.src}
        loop
        preload="auto"
        playsInline
        className="hidden"
      />

      {/* Persistent HTMLAudioElement #2: Optional local MP3 override for Fairy */}
      <audio
        ref={fairyLocalAudioRef}
        src={BACKGROUND_MUSIC.useUploadedFile ? BACKGROUND_MUSIC.src : undefined}
        onEnded={handleFairyLocalEnded}
        preload="auto"
        playsInline
        className="hidden"
      />
      {children}
    </PersistentAudioContext.Provider>
  );
};

export function usePersistentAudio(): AudioContextValue {
  const ctx = useContext(PersistentAudioContext);
  if (!ctx) {
    throw new Error('usePersistentAudio must be used within AudioProvider');
  }
  return ctx;
}
