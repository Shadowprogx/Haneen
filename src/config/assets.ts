/**
 * ============================================================================
 * CENTRALIZED ASSET & STORY CONFIGURATION — FOR HANEN
 * ============================================================================
 * Replace any asset path, birthday letter line, music track, or memory video
 * right here. All scenes automatically read from this single file.
 *
 * Where to place your personal files:
 *   - Eye image / video  -> /public/assets/eye/   (already wired to your uploaded photo!)
 *   - Fairy music track  -> /public/assets/music/fairy.mp3
 *   - Personal videos    -> /public/assets/videos/video-1.mp4, video-2.mp4, ...
 * ============================================================================
 */

export interface MemoryVideoItem {
  id: string;
  chapter: string;
  title: string;
  caption: string;
  interludeNote: string;
  /**
   * Relative URL from /public (e.g. "/assets/videos/video-1.mp4").
   * Leave empty ("") while waiting to upload your personal videos.
   * All videos play automatically muted when scrolled into view.
   */
  src: string;
  /**
   * Optional date or moment label shown subtly below the video frame.
   */
  momentLabel: string;
}

export const RECIPIENT_NAME = 'Hanen';

/**
 * SCENE 1 — THE MAGICAL ENTRANCE
 */
export const ENTRANCE_CONTENT = {
  buttonLabel: 'Open Your Surprise ❤️',
  buttonCaption: 'دوسي هنا يا فحلة',
  soundNote: 'قولتلك علي الصوت',
};

/**
 * SCENE 2 — THE ASCII EYE PHOTO & PUPIL PORTAL JOURNEY
 * Pre-wired to Hanen's uploaded eye photograph.
 */
export const EYE_ASSET = {
  /** Uploaded eye photo saved in /public/assets/aistudio/... */
  imageSrc: '/assets/aistudio/IMG_20261126_221909_a466da94.jpg',
  /** Optional: drop an MP4 eye video path here if you prefer video over photo */
  videoSrc: '',
  /**
   * The uploaded vertical crop (180x508) shows her two eyes stacked vertically;
   * rotating -90 degrees places both eyes horizontally right-side up.
   */
  rotationDeg: -90,
  /** Calibrated normalized pupil centers (0..1) on the rotated horizontal frame */
  leftPupilX: 0.215,
  leftPupilY: 0.295,
  pupilFocalX: 0.805,
  pupilFocalY: 0.425,
  asciiCaption: 'Every universe I ever dreamed of begins in your eyes.',
  portalCaption: 'Falling into your world, Hanen...',
};

/**
 * SOUND 1 — GIFT & MESSAGE PAGE AUDIO (Extracted from your uploaded video)
 * Plays automatically and immediately when the Gift/Message page opens right
 * after Entrance, and stops cleanly when moving on to Her Eyes + Fairy.
 */
export const LETTER_SOUND = {
  title: 'Habibti Ya Hanoun',
  subtitle: 'For Hanen',
  src: '/assets/music/hanen-letter-sound.mp3',
};

/**
 * SOUND 2 — "FAIRY" BY JOHN MICHAEL HOWELL
 * Starts right at "She was a fairy" (0:48) the moment you leave the Message/Gift
 * page for Her Eyes, and plays uninterrupted through the 3D Heart & Memories Gallery.
 */
export const BACKGROUND_MUSIC = {
  title: 'Fairy',
  artist: 'John Michael Howell',
  subtitle: 'John Michael Howell',
  youtubeVideoId: 'saUDFU8xv3Y',
  /** Exact chorus cue where "She was a fairy" begins (0:48) */
  startSeconds: 48,
  src: '/assets/music/fairy.mp3',
  useUploadedFile: false,
};

/**
 * SCENE 3 — THE GIANT 3D HEART
 */
export const HEART_SCENE_CONTENT = {
  kicker: 'Inside Your Universe',
  approachingText: 'Every beat belongs to you...',
  readyHeadline: 'A heart that beats only for Hanen',
  buttonLabel: 'Open My Heart',
};

/**
 * SCENE 4 — THE HELLO KITTY 3D GIFT BOX & PERSONALIZED MESSAGE
 */
export const GIFT_MESSAGE = {
  closedKicker: 'A Little Box of Everything I Adore',
  closedPrompt: 'Tap the gift box to untie the ribbon',
  buttonClosed: 'Open Your Gift',
  englishParagraphs: [
    "I'm genuinely so glad I got to know you. It's crazy how someone you haven't even met in person can become such a special part of your day. I really love our random conversations, our laughs, and all the little moments we share.",
    'I hope life gives you all the happiness you deserve, because you truly deserve the best. Never change, and always keep that beautiful personality of yours and that lovely laugh that makes everything a little better.',
    "I'm really lucky to have you in my life, and I hope we get to stay this close  ❤️",
  ],
  arabicLines: [
    'كل سنة وانتي طيبة وبخير يا حنون',
    'شو هالخدود الحلوين تؤبرني هالخدود وهالعيون فريد بيك لا تتركني هيك',
  ],
  continueButton: 'Continue',
};

/**
 * CUSTOM 3D GIFT BOX STICKERS (Applied as glossy die-cut stickers on the box faces)
 */
export const GIFT_BOX_STICKERS = [
  '/assets/aistudio/IMG_20261201_214409_0615ae63.jpg',
  '/assets/aistudio/IMG_20261201_213721_619_a4f7ff1a.jpg',
];

/**
 * FOUR PERSONAL PHOTOS EMERGING WITH THE LETTER (2 on the Left, 2 on the Right)
 */
export const GIFT_LETTER_PHOTOS = {
  left: [
    {
      id: 'letter-photo-left-1',
      src: '/assets/aistudio/file_00000000d25881f4af5627a4bc3ce6fc_abc4f94f.png',
      alt: 'Memory photo 1',
    },
    {
      id: 'letter-photo-left-2',
      src: '/assets/aistudio/1796148163901_d902fa23.jpg',
      alt: 'Memory photo 2',
    },
  ],
  right: [
    {
      id: 'letter-photo-right-1',
      src: '/assets/aistudio/1796148762137_b7c124d4.jpg',
      alt: 'Memory photo 3',
    },
    {
      id: 'letter-photo-right-2',
      src: '/assets/aistudio/IMG_20261201_201427_08d5d06d.jpg',
      alt: 'Memory photo 4',
    },
  ],
};

/**
 * SCENE 5 — THE MEMORIES VIDEO GALLERY
 * Add as many videos as you upload! Every video automatically:
 *  - Plays muted (background song "Fairy" remains the sole soundtrack)
 *  - Starts when entering the screen, pauses when leaving the screen
 *  - Preserves its natural aspect ratio (vertical, square, or widescreen)
 *
 * Once you send your videos, their paths will be wired directly into `src`.
 */
export const MEMORIES_GALLERY_HEADER = {
  kicker: 'Our Story in Motion',
  title: 'Moments I Never Want to Forget',
  subtitle:
    'Scroll slowly through each frame. Every video plays softly in silence so our song stays with us.',
};

export const INITIAL_MEMORIES_VIDEOS: MemoryVideoItem[] = [
  {
    id: 'memory-01',
    chapter: '01',
    title: 'Memory 01',
    caption: 'Gorgeous',
    interludeNote: '',
    src: '/assets/videos/memory-01.mp4',
    momentLabel: '01',
  },
  {
    id: 'memory-02',
    chapter: '02',
    title: 'Memory 02',
    caption: 'Bellissima',
    interludeNote: '',
    src: '/assets/videos/memory-02.mp4',
    momentLabel: '02',
  },
  {
    id: 'memory-03',
    chapter: '03',
    title: 'Memory 03',
    caption: 'Stunning',
    interludeNote: '',
    src: '/assets/videos/memory-03.mp4',
    momentLabel: '03',
  },
  {
    id: 'memory-04',
    chapter: '04',
    title: 'Memory 04',
    caption: 'Magnifique',
    interludeNote: '',
    src: '/assets/videos/memory-04.mp4',
    momentLabel: '04',
  },
  {
    id: 'memory-05',
    chapter: '05',
    title: 'Memory 05',
    caption: '美人',
    interludeNote: '',
    src: '/assets/videos/memory-05.mp4',
    momentLabel: '05',
  },
  {
    id: 'memory-06',
    chapter: '06',
    title: 'Memory 06',
    caption: 'Breathtaking',
    interludeNote: '',
    src: '/assets/videos/memory-06.mp4',
    momentLabel: '06',
  },
  {
    id: 'memory-07',
    chapter: '07',
    title: 'Memory 07',
    caption: 'Hermosa',
    interludeNote: '',
    src: '/assets/videos/memory-07.mp4',
    momentLabel: '07',
  },
  {
    id: 'memory-08',
    chapter: '08',
    title: 'Memory 08',
    caption: 'Angel',
    interludeNote: '',
    src: '/assets/videos/memory-08.mp4',
    momentLabel: '08',
  },
  {
    id: 'memory-09',
    chapter: '09',
    title: 'Memory 09',
    caption: '예쁘다',
    interludeNote: '',
    src: '/assets/videos/memory-09.mp4',
    momentLabel: '09',
  },
  {
    id: 'memory-10',
    chapter: '10',
    title: 'Memory 10',
    caption: 'Enchanting',
    interludeNote: '',
    src: '/assets/videos/memory-10.mp4',
    momentLabel: '10',
  },
  {
    id: 'memory-11',
    chapter: '11',
    title: 'Memory 11',
    caption: 'Wunderschön',
    interludeNote: '',
    src: '/assets/videos/memory-11.mp4',
    momentLabel: '11',
  },
  {
    id: 'memory-12',
    chapter: '12',
    title: 'Memory 12',
    caption: 'Princess',
    interludeNote: '',
    src: '/assets/videos/memory-12.mp4',
    momentLabel: '12',
  },
  {
    id: 'memory-13',
    chapter: '13',
    title: 'Memory 13',
    caption: 'Linda',
    interludeNote: '',
    src: '/assets/videos/memory-13.mp4',
    momentLabel: '13',
  },
  {
    id: 'memory-14',
    chapter: '14',
    title: 'Memory 14',
    caption: 'Flawless',
    interludeNote: '',
    src: '/assets/videos/memory-14.mp4',
    momentLabel: '14',
  },
];

/**
 * FIVE GROWING-UP PHOTOS AT THE END OF THE MEMORIES PAGE
 * Arranged horizontally side-by-side with arrows from youngest to oldest,
 * finishing with the photo of both of them together.
 */
export const GROWING_UP_TIMELINE_PHOTOS = [
  {
    id: 'age-1',
    src: '/assets/aistudio/IMG_20261201_231855_f315fea8.jpg',
    alt: 'Hanen as a baby',
    isCoupleFinale: false,
  },
  {
    id: 'age-2',
    src: '/assets/aistudio/IMG_20261201_223214_e11e7901.jpg',
    alt: 'Hanen as a little girl',
    isCoupleFinale: false,
  },
  {
    id: 'age-3',
    src: '/assets/aistudio/IMG_20261201_231952_5d059f61.jpg',
    alt: 'Hanen growing up',
    isCoupleFinale: false,
  },
  {
    id: 'age-4',
    src: '/assets/aistudio/IMG_20261201_232502_3d07224b.jpg',
    alt: 'Hanen today',
    isCoupleFinale: false,
  },
  {
    id: 'age-5',
    src: '/assets/aistudio/file_00000000d25881f4af5627a4bc3ce6fc_abc4f94f.png',
    alt: 'Together',
    isCoupleFinale: true,
  },
];

export const FINAL_BIRTHDAY_TRIBUTE = {
  closingMessage: 'happy birthday to you ya malban',
  memeStickerSrc: '/assets/stickers/hanen-meme-sticker.png',
  hopeYouLiked: 'I hope you liked this simple little gift ❤️',
  replayLabel: 'Experience Again',
};
