import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AudioProvider, usePersistentAudio } from './context/AudioContext';
import { RomanticParticles } from './components/RomanticParticles';
import { RomanticCursorH } from './components/RomanticCursorH';
import { FloatingMusicPlayer, type SceneId } from './components/FloatingMusicPlayer';
import { EntranceScene } from './components/scenes/EntranceScene';
import { GiftBox3DScene } from './components/scenes/GiftBox3DScene';
import { EyeJourneyScene } from './components/scenes/EyeJourneyScene';
import { Heart3DScene } from './components/scenes/Heart3DScene';
import { MemoriesGalleryScene } from './components/scenes/MemoriesGalleryScene';

// New order: Entrance -> Message/Gift (video sound) -> Her Eyes (Fairy) -> 3D Heart (Fairy) -> Memories (Fairy)
const SCENE_ORDER: SceneId[] = ['entrance', 'gift', 'eye', 'heart', 'memories'];

function BirthdayExperienceShell() {
  const { switchToFairySound, stopAllAudio } = usePersistentAudio();
  const [scene, setScene] = useState<SceneId>('entrance');
  const [unlockedMaxIndex, setUnlockedMaxIndex] = useState<number>(0);

  const transitionTo = (next: SceneId) => {
    const nextIdx = SCENE_ORDER.indexOf(next);
    setUnlockedMaxIndex((prev) => Math.max(prev, nextIdx));

    // Switch cleanly from the Gift Box sound to John Michael Howell — "Fairy" when moving past the gift
    if (next === 'eye' || next === 'heart' || next === 'memories') {
      switchToFairySound();
    } else if (next === 'entrance') {
      stopAllAudio();
    }

    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    setScene(next);
  };

  const isAsciiCinema = scene === 'eye' || scene === 'heart';
  const particleTheme: 'dark' | 'light' =
    scene === 'gift' || scene === 'memories' ? 'light' : 'dark';

  useEffect(() => {
    document.documentElement.style.backgroundColor = isAsciiCinema
      ? '#020204'
      : particleTheme === 'light'
        ? '#fce7f2'
        : '#210713';
  }, [isAsciiCinema, particleTheme]);

  return (
    <main className="relative min-h-screen w-full">
      {/* Custom calligraphic "H" mouse cursor dripping pink hearts */}
      <RomanticCursorH />

      {/* Subtle interactive floating hearts & sparkle layer (hidden during pure pitch-black ASCII cinema) */}
      {!isAsciiCinema && (
        <RomanticParticles
          theme={particleTheme}
          density={scene === 'memories' ? 14 : 22}
        />
      )}

      {/* Connected cinematic scene transitions — AudioProvider stays mounted above */}
      <AnimatePresence mode="wait">
        {scene === 'entrance' && (
          <motion.div
            key="scene-entrance"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          >
            <EntranceScene onStartJourney={() => transitionTo('gift')} />
          </motion.div>
        )}

        {scene === 'gift' && (
          <motion.div
            key="scene-gift"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          >
            <GiftBox3DScene onContinueToNext={() => transitionTo('eye')} />
          </motion.div>
        )}

        {scene === 'eye' && (
          <motion.div
            key="scene-eye"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 1 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          >
            <EyeJourneyScene onComplete={() => transitionTo('heart')} />
          </motion.div>
        )}

        {scene === 'heart' && (
          <motion.div
            key="scene-heart"
            initial={{ opacity: 1 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
          >
            <Heart3DScene onComplete={() => transitionTo('memories')} />
          </motion.div>
        )}

        {scene === 'memories' && (
          <motion.div
            key="scene-memories"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
          >
            <MemoriesGalleryScene onReplayJourney={() => transitionTo('entrance')} />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Persistent floating bottom music dock & chapter switcher */}
      <FloatingMusicPlayer
        currentScene={scene}
        unlockedMaxIndex={unlockedMaxIndex}
        onJumpToScene={(target) => transitionTo(target)}
      />
    </main>
  );
}

export default function App() {
  return (
    <AudioProvider>
      <BirthdayExperienceShell />
    </AudioProvider>
  );
}
