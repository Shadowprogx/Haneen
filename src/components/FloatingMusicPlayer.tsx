import React, { useRef } from 'react';
import { Music, Pause, Play, RotateCcw, Upload, Volume2, VolumeX } from 'lucide-react';
import { usePersistentAudio } from '../context/AudioContext';

export type SceneId = 'entrance' | 'eye' | 'heart' | 'flowers' | 'gift' | 'memories';

interface FloatingMusicPlayerProps {
  currentScene: SceneId;
  unlockedMaxIndex: number;
  onJumpToScene: (scene: SceneId) => void;
}

const SCENE_STEPS: { id: SceneId; label: string }[] = [
  { id: 'entrance', label: 'Entrance' },
  { id: 'gift', label: 'Message' },
  { id: 'eye', label: 'Her Eyes' },
  { id: 'heart', label: 'Heart' },
  { id: 'flowers', label: 'Flowers' },
  { id: 'memories', label: 'Memories' },
];

export const FloatingMusicPlayer: React.FC<FloatingMusicPlayerProps> = ({
  currentScene,
  unlockedMaxIndex,
  onJumpToScene,
}) => {
  const {
    isInitialized,
    isPlaying,
    isMuted,
    activeTrack,
    trackTitle,
    trackSubtitle,
    togglePlay,
    toggleMute,
    restartSong,
    loadLocalAudioFile,
  } = usePersistentAudio();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const isLightScene = currentScene === 'gift' || currentScene === 'memories';

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      loadLocalAudioFile(file);
    }
    e.target.value = '';
  };

  if (!isInitialized && currentScene === 'entrance') {
    return null;
  }

  return (
    <aside
      aria-label="Background music player and journey navigation"
      className="fixed bottom-4 left-1/2 z-50 w-[min(94vw,680px)] -translate-x-1/2 px-1"
    >
      {/* Solid/rgba surface without backdrop-filter so WebGL rendering stays 60fps smooth */}
      <div
        className={`flex items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 shadow-xl transition-colors duration-500 ${
          isLightScene
            ? 'border-[#f2c6da] bg-[#fff9fc]/95 text-[#43152a] shadow-[#d86d9b]/15'
            : 'border-[#ff9ec7]/25 bg-[#2a0a1a]/92 text-[#fff5fa] shadow-black/40'
        }`}
      >
        {/* Left: Song info + animated music bars */}
        <div className="flex min-w-0 items-center gap-2.5">
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
              isLightScene ? 'bg-[#fce4ef] text-[#c2316b]' : 'bg-[#ff7eb6]/18 text-[#ff9ec7]'
            }`}
          >
            {isPlaying && !isMuted ? (
              <div className="flex h-4 items-end gap-[2.5px]" aria-hidden="true">
                <span className="eq-bar-1 h-full w-[2.5px] origin-bottom rounded-full bg-current" />
                <span className="eq-bar-2 h-full w-[2.5px] origin-bottom rounded-full bg-current" />
                <span className="eq-bar-3 h-full w-[2.5px] origin-bottom rounded-full bg-current" />
                <span className="eq-bar-4 h-full w-[2.5px] origin-bottom rounded-full bg-current" />
              </div>
            ) : (
              <Music className="h-4 w-4" aria-hidden="true" />
            )}
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-semibold leading-tight">
              <span className="truncate">{trackTitle}</span>
              <span aria-hidden="true" className="opacity-45">
                ·
              </span>
              <span className="truncate font-normal opacity-75">
                {trackSubtitle}
              </span>
            </div>
            <p className="truncate text-[11px] opacity-60">
              {isPlaying ? (isMuted ? 'Muted' : 'Playing softly') : 'Paused'}
            </p>
          </div>
        </div>

        {/* Center: Subtle chapter links (desktop / tablet) */}
        <nav
          aria-label="Story chapters"
          className="hidden items-center gap-1 sm:flex"
        >
          {SCENE_STEPS.map((step, idx) => {
            const isActive = step.id === currentScene;
            const isUnlocked = idx <= unlockedMaxIndex;
            return (
              <button
                key={step.id}
                type="button"
                disabled={!isUnlocked}
                onClick={() => onJumpToScene(step.id)}
                className={`whitespace-nowrap rounded-lg px-2 py-1 text-[11px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f472b6] ${
                  isActive
                    ? isLightScene
                      ? 'bg-[#c2316b] text-white'
                      : 'bg-[#f472b6] text-[#240614]'
                    : isUnlocked
                      ? isLightScene
                        ? 'text-[#7c3556] hover:bg-[#fce4ef]'
                        : 'text-[#ffd8ea]/80 hover:bg-white/10 hover:text-white'
                      : 'cursor-not-allowed opacity-30'
                }`}
              >
                {step.label}
              </button>
            );
          })}
        </nav>

        {/* Right: Play/Pause, Restart Song, Mute/Unmute, Attach Fairy MP3 */}
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={togglePlay}
            aria-label={isPlaying ? 'Pause music' : 'Play music'}
            className={`flex h-9 w-9 items-center justify-center rounded-xl transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f472b6] ${
              isLightScene
                ? 'bg-[#c2316b] text-white hover:bg-[#a62659]'
                : 'bg-[#f472b6] text-[#240614] hover:bg-[#fb92c5]'
            }`}
          >
            {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 translate-x-[1px]" />}
          </button>

          <button
            type="button"
            onClick={restartSong}
            title={activeTrack === 'letter' ? 'Replay song' : 'Replay from "She was a fairy"'}
            aria-label={activeTrack === 'letter' ? 'Replay song' : 'Replay song from "She was a fairy"'}
            className={`flex h-9 w-9 items-center justify-center rounded-xl transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f472b6] ${
              isLightScene
                ? 'bg-[#fce4ef] text-[#7c3556] hover:bg-[#f8d0e3]'
                : 'bg-white/10 text-[#ffd8ea] hover:bg-white/18'
            }`}
          >
            <RotateCcw className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={toggleMute}
            aria-label={isMuted ? 'Unmute music' : 'Mute music'}
            className={`flex h-9 w-9 items-center justify-center rounded-xl transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f472b6] ${
              isLightScene
                ? 'bg-[#fce4ef] text-[#7c3556] hover:bg-[#f8d0e3]'
                : 'bg-white/10 text-[#ffd8ea] hover:bg-white/18'
            }`}
          >
            {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Load your Fairy audio file (.mp3 / .m4a)"
            aria-label="Load Fairy audio file"
            className={`flex h-9 w-9 items-center justify-center rounded-xl transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f472b6] ${
              isLightScene
                ? 'bg-[#fce4ef] text-[#7c3556] hover:bg-[#f8d0e3]'
                : 'bg-white/10 text-[#ffd8ea] hover:bg-white/18'
            }`}
          >
            <Upload className="h-3.5 w-3.5" />
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>
      </div>
    </aside>
  );
};
