export type SectionType =
  | 'verse'
  | 'chorus'
  | 'pre-chorus'
  | 'bridge'
  | 'intro'
  | 'outro'
  | 'custom';

export interface SlideSection {
  id: string;
  label: string;
  lines: string[];
  type: SectionType;
}

export interface Song {
  id: string;
  title: string;
  artist: string;
  language: 'ID' | 'EN' | 'MIX';
  musicalKey?: string;
  category: string;
  rawLyrics: string;
  source: 'builtin' | 'custom' | 'online';
  updatedAt: number;
}

export interface OnlineSongResult {
  id: string;
  title: string;
  artist: string;
  album?: string;
  duration?: number;
  rawLyrics: string;
  provider: 'LRCLIB' | 'Lyrics.ovh';
}

export type BackgroundPresetId =
  | 'video-colour-dunes'
  | 'video-glow-frames'
  | 'video-glass-glare'
  | 'video-rainbow-zoom'
  | 'video-vault-ocean'
  | 'video-hometown-sky'
  | 'praise-pulse-3d'
  | 'praise-stage-strobe'
  | 'praise-eq-waves'
  | 'praise-fire-glory'
  | '3d-worship-waves'
  | '3d-glory-tunnel'
  | '3d-sacred-prism'
  | '3d-stage-rays'
  | 'golden-rays'
  | 'aurora-worship'
  | 'celestial-nebula'
  | 'sacred-embers'
  | 'living-waters'
  | 'heavenly-bokeh'
  | 'cross-radiance'
  | 'midnight-grace'
  | 'custom-image'
  | 'custom-video';

export interface BackgroundPreset {
  id: BackgroundPresetId;
  name: string;
  subtitle: string;
  mood: string;
  previewGradient: string;
  videoUrl?: string;
}

export type ProjectionMode = 'live' | 'clear' | 'black' | 'logo';

export type FontFamilyOption =
  | 'sans'
  | 'display'
  | 'rounded'
  | 'serif'
  | 'condensed'
  | 'script'
  | 'brush'
  | 'handwriting';

export interface FontPresetMeta {
  id: FontFamilyOption;
  label: string;
  familyName: string;
  className: string;
}

export const FONT_PRESETS: FontPresetMeta[] = [
  { id: 'sans', label: 'Modern Bersih', familyName: 'Plus Jakarta Sans', className: 'font-sans' },
  { id: 'display', label: 'Rapi Modern', familyName: 'Outfit', className: 'font-display' },
  { id: 'script', label: 'Tulisan Sambung', familyName: 'Dancing Script', className: 'font-script' },
  { id: 'brush', label: 'Miring Elegan', familyName: 'Cormorant Italic', className: 'font-brush' },
  { id: 'handwriting', label: 'Tulisan Tangan', familyName: 'Caveat', className: 'font-handwriting' },
  { id: 'serif', label: 'Klasik Elegan', familyName: 'Playfair Display', className: 'font-serif' },
  { id: 'condensed', label: 'Tinggi Ramping', familyName: 'Barlow Condensed', className: 'font-condensed' },
  { id: 'rounded', label: 'Minimalis Bulat', familyName: 'Quicksand', className: 'font-rounded' },
];

export type TextStyleOption =
  | 'clean-worship'
  | 'golden-glow'
  | 'neon-glory'
  | 'gold-gradient'
  | 'glass-card'
  | 'cinema-bold'
  | 'royal-serif'
  | 'outline-stroke';

export interface TextStylePresetMeta {
  id: TextStyleOption;
  label: string;
  subtitle: string;
  fontFamily: FontFamilyOption;
  sampleText: string;
}

export const TEXT_STYLE_PRESETS: TextStylePresetMeta[] = [
  {
    id: 'clean-worship',
    label: 'Klasik Bersih',
    subtitle: 'Putih tegas & bayangan halus',
    fontFamily: 'sans',
    sampleText: 'Haleluya',
  },
  {
    id: 'golden-glow',
    label: 'Cahaya Emas',
    subtitle: 'Kilau emas hangat menyala',
    fontFamily: 'display',
    sampleText: 'Haleluya',
  },
  {
    id: 'neon-glory',
    label: 'Neon Menyala',
    subtitle: 'Aura biru-putih panggung LED',
    fontFamily: 'display',
    sampleText: 'Haleluya',
  },
  {
    id: 'gold-gradient',
    label: 'Gradasi Emas 3D',
    subtitle: 'Kilau metalik emas-putih mewah',
    fontFamily: 'display',
    sampleText: 'Haleluya',
  },
  {
    id: 'glass-card',
    label: 'Kaca Modern',
    subtitle: 'Bingkai kaca buram super jelas',
    fontFamily: 'rounded',
    sampleText: 'Haleluya',
  },
  {
    id: 'cinema-bold',
    label: 'Sinema Konser',
    subtitle: 'Huruf tinggi tebal gaya konser',
    fontFamily: 'condensed',
    sampleText: 'HALELUYA',
  },
  {
    id: 'royal-serif',
    label: 'Elegan Sakral',
    subtitle: 'Serif anggun nuansa keemasan',
    fontFamily: 'serif',
    sampleText: 'Haleluya',
  },
  {
    id: 'outline-stroke',
    label: 'Garis Tegas',
    subtitle: 'Outline hitam tajam anti-silau',
    fontFamily: 'display',
    sampleText: 'Haleluya',
  },
];

export type TextShadowOption = 'soft' | 'strong' | 'outline';
export type TransitionOption = 'fade' | 'slide' | 'zoom' | 'none';

export interface TypographySettings {
  textStyle?: TextStyleOption;
  textColor?: string;
  fontFamily: FontFamilyOption;
  fontSize: number; // percentage scale 3.2 - 7.5 cqw
  textAlign: 'center' | 'left';
  uppercase: boolean;
  textShadow: TextShadowOption;
  overlayOpacity: number; // 0 - 0.85
  showSongMeta: boolean;
  transition: TransitionOption;
  churchName: string;
  welcomeMessage: string;
}

export interface AnnouncementSlide {
  id: string;
  title: string;
  body: string;
  footer?: string;
  imageUrl?: string;
}

export interface LiveProjectionState {
  contentType?: 'song' | 'scripture' | 'announcement';
  scriptureReference?: string;
  announcementTitle?: string;
  announcementFooter?: string;
  announcementImageUrl?: string;
  songId: string | null;
  songTitle: string;
  songArtist: string;
  slideIndex: number;
  slideLabel: string;
  slideLines: string[];
  totalSlides: number;
  mode: ProjectionMode;
  backgroundId: BackgroundPresetId;
  customBackgroundUrl?: string;
  customBackgroundType?: 'image' | 'video';
  typography: TypographySettings;
  updatedAt: number;
}

export const DEFAULT_TYPOGRAPHY: TypographySettings = {
  textStyle: 'clean-worship',
  textColor: '#ffffff',
  fontFamily: 'sans',
  fontSize: 4.8,
  textAlign: 'center',
  uppercase: false,
  textShadow: 'strong',
  overlayOpacity: 0.2,
  showSongMeta: false,
  transition: 'fade',
  churchName: 'Selamat Beribadah',
  welcomeMessage: 'Tuhan Yesus Memberkati',
};

export const BACKGROUND_PRESETS: BackgroundPreset[] = [
  {
    id: 'video-colour-dunes',
    name: 'Colour Dunes',
    subtitle: 'Video HD • Isaac Rees',
    mood: 'Video HD',
    previewGradient: 'linear-gradient(135deg, #1b0c3b 0%, #c026d3 42%, #f59e0b 78%, #1d4ed8 100%)',
    videoUrl: 'https://d2xetmp2kkvvii.cloudfront.net/Colour+Dunes+1.mp4',
  },
  {
    id: 'video-glow-frames',
    name: 'Neon Glow Frame',
    subtitle: 'Video HD • Isaac Rees',
    mood: 'Video HD',
    previewGradient: 'linear-gradient(135deg, #060913 0%, #1e3a8a 45%, #06b6d4 82%, #090d16 100%)',
    videoUrl: 'https://d2xetmp2kkvvii.cloudfront.net/Glow+Frames+1.mp4',
  },
  {
    id: 'video-glass-glare',
    name: 'Warm Glass Glare',
    subtitle: 'Video HD • Isaac Rees',
    mood: 'Video HD',
    previewGradient: 'linear-gradient(135deg, #2d180a 0%, #92400e 45%, #d97706 78%, #fca5a5 100%)',
    videoUrl: 'https://d2xetmp2kkvvii.cloudfront.net/Glass+Glare+1.mp4',
  },
  {
    id: 'video-rainbow-zoom',
    name: 'Golden Light Zoom',
    subtitle: 'Video HD • Isaac Rees',
    mood: 'Video HD',
    previewGradient: 'linear-gradient(135deg, #1a1608 0%, #a16207 45%, #fde047 80%, #1c1917 100%)',
    videoUrl: 'https://d2xetmp2kkvvii.cloudfront.net/Rainbow+Zoom+1.mp4',
  },
  {
    id: 'video-vault-ocean',
    name: 'Sunset Ocean',
    subtitle: 'Video HD • Isaac Rees',
    mood: 'Video HD',
    previewGradient: 'linear-gradient(135deg, #1e293b 0%, #475569 42%, #fb923c 72%, #64748b 100%)',
    videoUrl: 'https://d2xetmp2kkvvii.cloudfront.net/Vault+1.mp4',
  },
  {
    id: 'video-hometown-sky',
    name: 'Twilight Horizon',
    subtitle: 'Video HD • Isaac Rees',
    mood: 'Video HD',
    previewGradient: 'linear-gradient(135deg, #312e81 0%, #9333ea 40%, #fb7185 72%, #334155 100%)',
    videoUrl: 'https://d2xetmp2kkvvii.cloudfront.net/Hometown+1.mp4',
  },
  {
    id: 'praise-pulse-3d',
    name: 'Radiant Praise',
    subtitle: 'Sinar cahaya, bokeh & pita 3D',
    mood: 'Pujian',
    previewGradient: 'linear-gradient(135deg, #0b1647 0%, #2563eb 38%, #a855f7 70%, #fcd34d 100%)',
  },
  {
    id: 'praise-stage-strobe',
    name: 'Stage Glory',
    subtitle: 'Sorot lampu panggung & percikan cahaya',
    mood: 'Pujian',
    previewGradient: 'linear-gradient(135deg, #0c1338 0%, #1d4ed8 40%, #d97706 76%, #fef08a 100%)',
  },
  {
    id: 'praise-eq-waves',
    name: 'Vibrant Horizon',
    subtitle: 'Gelombang cahaya teal-ungu menyala',
    mood: 'Pujian',
    previewGradient: 'linear-gradient(135deg, #0a1438 0%, #0d9488 38%, #9333ea 72%, #f472b6 100%)',
  },
  {
    id: 'praise-fire-glory',
    name: 'Blazing Glory',
    subtitle: 'Sinar emas & bara cahaya hangat',
    mood: 'Pujian',
    previewGradient: 'linear-gradient(135deg, #2e0e06 0%, #c2410c 38%, #f59e0b 72%, #fef08a 100%)',
  },
  {
    id: '3d-worship-waves',
    name: '3D Luminous Waves',
    subtitle: 'Gelombang cahaya 3D menyala',
    mood: 'Semi 3D',
    previewGradient: 'linear-gradient(135deg, #050b1f 0%, #1d2671 42%, #00b4d8 78%, #ffd166 100%)',
  },
  {
    id: '3d-glory-tunnel',
    name: '3D Glory Tunnel',
    subtitle: 'Lorong cahaya emas 3D',
    mood: 'Semi 3D',
    previewGradient: 'linear-gradient(135deg, #120624 0%, #4c1d95 45%, #d97706 82%, #fde68a 100%)',
  },
  {
    id: '3d-sacred-prism',
    name: '3D Sacred Prism',
    subtitle: 'Kristal & bias cahaya 3D',
    mood: 'Semi 3D',
    previewGradient: 'linear-gradient(135deg, #0b061d 0%, #6d28d9 45%, #ec4899 78%, #fbbf24 100%)',
  },
  {
    id: '3d-stage-rays',
    name: '3D Sanctuary Lights',
    subtitle: 'Sorot lampu ibadah 3D',
    mood: 'Semi 3D',
    previewGradient: 'linear-gradient(135deg, #070d1e 0%, #1e3a8a 42%, #b45309 80%, #fef08a 100%)',
  },
  {
    id: 'golden-rays',
    name: 'Golden Sanctuary',
    subtitle: 'Sinar cahaya emas hangat',
    mood: 'Penyembahan',
    previewGradient: 'linear-gradient(135deg, #1b1106 0%, #6b4212 45%, #d99b38 100%)',
  },
  {
    id: 'aurora-worship',
    name: 'Aurora Worship',
    subtitle: 'Gelombang cahaya lembut',
    mood: 'Hadirat',
    previewGradient: 'linear-gradient(135deg, #061426 0%, #0f4c5c 45%, #5b21b6 100%)',
  },
  {
    id: 'celestial-nebula',
    name: 'Celestial Nebula',
    subtitle: 'Langit malam berbintang',
    mood: 'Teduh',
    previewGradient: 'linear-gradient(135deg, #07071a 0%, #24144b 50%, #581c87 100%)',
  },
  {
    id: 'sacred-embers',
    name: 'Sacred Embers',
    subtitle: 'Percikan bara api hangat',
    mood: 'Pujian',
    previewGradient: 'linear-gradient(135deg, #1a0707 0%, #6b1d14 50%, #c25119 100%)',
  },
  {
    id: 'living-waters',
    name: 'Living Waters',
    subtitle: 'Riak air biru mendalam',
    mood: 'Damai',
    previewGradient: 'linear-gradient(135deg, #041322 0%, #0a3d62 50%, #177e89 100%)',
  },
  {
    id: 'heavenly-bokeh',
    name: 'Heavenly Bokeh',
    subtitle: 'Bola cahaya lembut melayang',
    mood: 'Syukur',
    previewGradient: 'linear-gradient(135deg, #1a1026 0%, #5b2c51 50%, #c78b62 100%)',
  },
  {
    id: 'cross-radiance',
    name: 'Cross Radiance',
    subtitle: 'Siluet cahaya salib halus',
    mood: 'Sakral',
    previewGradient: 'linear-gradient(135deg, #0c0d1c 0%, #2e2047 50%, #b57a3c 100%)',
  },
  {
    id: 'midnight-grace',
    name: 'Midnight Grace',
    subtitle: 'Gradasi gelap modern elegan',
    mood: 'Minimalis',
    previewGradient: 'linear-gradient(135deg, #090d16 0%, #152238 50%, #1e3a5f 100%)',
  },
];

export const DEFAULT_PROJECTION_STATE: LiveProjectionState = {
  songId: null,
  songTitle: '',
  songArtist: '',
  slideIndex: 0,
  slideLabel: '',
  slideLines: [],
  totalSlides: 0,
  mode: 'logo',
  backgroundId: 'praise-pulse-3d',
  typography: DEFAULT_TYPOGRAPHY,
  updatedAt: Date.now(),
};
