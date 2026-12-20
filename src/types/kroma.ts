export type AspectRatio = '16:9' | '9:16' | '1:1' | '4:5' | '2.39:1';

export type DeviceMode = 'pc' | 'mobile';

export type ClipKind = 'video' | 'image' | 'text' | 'shape' | 'backdrop' | 'audio';

export type ActiveTool = 'select' | 'transform' | 'razor' | 'text' | 'brush' | 'hand';

export type BlendMode =
  | 'source-over'
  | 'screen'
  | 'multiply'
  | 'overlay'
  | 'lighten'
  | 'darken'
  | 'difference';

export type MotionEffect =
  | 'none'
  | 'ken_burns_in'
  | 'ken_burns_out'
  | 'pan_left'
  | 'pan_right'
  | 'handheld'
  | 'float'
  | 'pulse';

export type TextAnimation =
  | 'none'
  | 'fade'
  | 'slide_up'
  | 'slide_down'
  | 'slide_left'
  | 'slide_right'
  | 'zoom_in'
  | 'zoom_out'
  | 'typewriter'
  | 'pop'
  | 'bounce'
  | 'spin_in'
  | 'glitch'
  | 'neon';

export type EasingType =
  | 'linear'
  | 'ease-in'
  | 'ease-out'
  | 'ease-in-out'
  | 'spring'
  | 'bounce';

export interface Keyframe {
  id: string;
  time: number; // relative seconds inside clip (0 .. duration)
  x: number;
  y: number;
  scale: number;
  rotation: number;
  opacity: number;
  blur?: number;
}

export interface CustomAnimationPreset {
  id: string;
  name: string;
  easing: EasingType;
  loop: boolean;
  // Normalized keyframes at t in [0..1]
  frames: Array<{
    progress: number;
    x: number;
    y: number;
    scale: number;
    rotation: number;
    opacity: number;
    blur?: number;
  }>;
}

export type ShapeKind =
  | 'rect'
  | 'rounded_card'
  | 'circle'
  | 'ring'
  | 'triangle'
  | 'line'
  | 'star'
  | 'corner_frame'
  | 'lower_third'
  | 'letterbox'
  | 'custom_svg';

export interface ShapeConfig {
  shape: ShapeKind;
  width: number;
  height: number;
  fillColor: string;
  fillColor2?: string;
  gradientEnabled?: boolean;
  fillOpacity: number;
  strokeColor: string;
  strokeWidth: number;
  cornerRadius: number;
  glow?: number;
  glowColor?: string;
  svgMarkup?: string;
  svgViewBox?: string;
  svgPreserveColors?: boolean;
}

export interface BackdropConfig {
  color1: string;
  color2: string;
  angle: number;
  radial?: boolean;
}

export interface AspectRatioOption {
  id: AspectRatio;
  label: string;
  width: number;
  height: number;
  iconName: string;
}

export interface ColorGrading {
  exposure: number;            // -100 to 100
  contrast: number;            // -100 to 100
  highlights: number;          // -100 to 100
  shadows: number;             // -100 to 100
  temperature: number;         // -100 to 100
  tint: number;                // -100 to 100
  saturation: number;          // -100 to 100
  vibrance: number;            // -100 to 100
  hueRotate?: number;          // -180 to 180
  sepia?: number;              // 0 to 100
  invert?: number;             // 0 to 100
  blur?: number;               // 0 to 40
  vignette: number;            // 0 to 100
  grain: number;               // 0 to 100
  sharpness: number;           // 0 to 100
  halation: number;            // 0 to 100
  bloom: number;               // 0 to 100
  chromaticAberration: number; // 0 to 100
  lut: string;
}

export interface Transform {
  x: number;
  y: number;
  scale: number;
  rotation: number;
  opacity: number;
  flipX: boolean;
  flipY: boolean;
  blendMode?: BlendMode;
  cornerRadius?: number;       // 0 to 250 px
  motionEffect?: MotionEffect;
  fadeIn?: number;             // 0 to 2.0s
  fadeOut?: number;            // 0 to 2.0s
  cropTop?: number;            // 0 to 0.9 fraction cropped from top edge
  cropRight?: number;          // 0 to 0.9 fraction cropped from right edge
  cropBottom?: number;         // 0 to 0.9 fraction cropped from bottom edge
  cropLeft?: number;           // 0 to 0.9 fraction cropped from left edge
}

export interface TextLayer {
  text: string;
  fontFamily: string;
  fontSize: number;
  fontWeight: '400' | '500' | '600' | '700' | '800' | '900';
  fontStyle?: 'normal' | 'italic';
  textTransform?: 'none' | 'uppercase' | 'lowercase';
  letterSpacing?: number;      // -4 to 30
  lineHeight?: number;         // 0.8 to 2.2
  color: string;
  gradientEnabled?: boolean;
  gradientColor2?: string;
  strokeColor: string;
  strokeWidth: number;
  glow: number;
  glowColor: string;
  shadowBlur?: number;
  shadowColor?: string;
  shadowOffsetX?: number;
  shadowOffsetY?: number;
  backgroundColor?: string;
  backgroundOpacity?: number;  // 0 to 1
  backgroundPadding?: number;  // 4 to 32
  backgroundRadius?: number;   // 0 to 24
  textAlign: 'left' | 'center' | 'right';
  animation: TextAnimation;
}

export interface DrawingPoint {
  x: number;
  y: number;
}

export interface DrawingStroke {
  id: string;
  points: DrawingPoint[];
  color: string;
  size: number;
  opacity: number;
}

export interface BackgroundRemovalSettings {
  mode: 'smart' | 'ai' | 'auto' | 'color';
  aiQuality?: 'fast' | 'hd' | 'ultra'; // 'fast' = isnet_quint8, 'hd' = isnet_fp16, 'ultra' = isnet
  targetColor: string; // hex color for 'color' mode
  tolerance: number;   // 5 to 100
  feather: number;     // 0 to 40
  edgeCleanup: number; // 0 to 3 (decontamination + halo removal)
  edgeShift?: number;  // -5 to +5 (shrink / expand cutout edge)
  globalMatch: boolean; // remove enclosed interior matching areas too
  fillHoles?: boolean; // restore completely enclosed interior regions from original image
  lastStrategy?: 'logo' | 'ai' | 'color'; // engine chosen by Smart / last run
}

export interface KromaClip {
  id: string;
  name: string;
  kind: ClipKind;
  trackId: 'v1' | 'v2' | 'text' | 'audio';
  start: number;
  duration: number;
  trimStart: number;
  speed: number;
  mediaUrl: string;
  originalMediaUrl?: string;
  backgroundRemoved?: boolean;
  bgRemovalSettings?: BackgroundRemovalSettings;
  volume: number;
  muted: boolean;
  colorGrade: ColorGrading;
  transform: Transform;
  textConfig?: TextLayer;
  shapeConfig?: ShapeConfig;
  backdropConfig?: BackdropConfig;
  keyframes?: Keyframe[];
  easing?: EasingType;
  animationLoop?: boolean;
  hidden?: boolean;
  zIndex?: number;
}

export type FontCategory =
  | 'Modern Sans'
  | 'Display & Poster'
  | 'Editorial Serif'
  | 'Script & Brush'
  | 'Mono & Tech'
  | 'Retro & Pixel';

export interface FontOption {
  family: string;
  label: string;
  category: FontCategory;
}

export interface FilmLookLUT {
  id: string;
  name: string;
  subtitle: string;
  accent: string;
  previewGradient: string;
  settings: Partial<ColorGrading>;
}

export interface AnimationPresetItem {
  id: string;
  name: string;
  subtitle: string;
  category: 'Entrance' | 'Kinetic' | 'Camera';
  textAnimation?: TextAnimation;
  motionEffect?: MotionEffect;
  fadeIn?: number;
  fadeOut?: number;
  keyframes?: Array<{
    progress: number;
    x: number;
    y: number;
    scale: number;
    rotation: number;
    opacity: number;
    blur?: number;
  }>;
  easing?: EasingType;
  loop?: boolean;
}
