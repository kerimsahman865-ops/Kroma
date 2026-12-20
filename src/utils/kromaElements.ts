import { ShapeConfig } from '../types/kroma';

export type ElementCategory =
  | 'All'
  | 'Shapes'
  | 'Arrows'
  | 'Badges'
  | 'Sports'
  | 'Callouts'
  | 'Social'
  | 'Frames'
  | 'Stickers';

export const ELEMENT_CATEGORIES: ElementCategory[] = [
  'All',
  'Shapes',
  'Arrows',
  'Badges',
  'Sports',
  'Callouts',
  'Social',
  'Frames',
  'Stickers',
];

export interface KromaElementItem {
  id: string;
  name: string;
  category: Exclude<ElementCategory, 'All'>;
  keywords: string;
  config: ShapeConfig;
}

/**
 * Helper to create a crisp recolorable vector element using CSS/SVG tokens:
 *   __FILL__   -> shape fill (or linear gradient url)
 *   __STROKE__ -> shape stroke color
 *   __SW__     -> shape stroke width
 */
const svgEl = (
  id: string,
  name: string,
  category: Exclude<ElementCategory, 'All'>,
  keywords: string,
  svgMarkup: string,
  opts: Partial<ShapeConfig> = {}
): KromaElementItem => ({
  id,
  name,
  category,
  keywords,
  config: {
    shape: 'custom_svg',
    width: opts.width ?? 280,
    height: opts.height ?? 280,
    fillColor: opts.fillColor ?? '#1473E6',
    fillColor2: opts.fillColor2,
    gradientEnabled: opts.gradientEnabled ?? false,
    fillOpacity: opts.fillOpacity ?? 1,
    strokeColor: opts.strokeColor ?? '#FFFFFF',
    strokeWidth: opts.strokeWidth ?? 0,
    cornerRadius: 0,
    glow: opts.glow ?? 0,
    glowColor: opts.glowColor ?? '#1473E6',
    svgMarkup,
    svgViewBox: opts.svgViewBox ?? '0 0 100 100',
    svgPreserveColors: opts.svgPreserveColors ?? false,
  },
});

export function buildElementSvgDataUrl(sc: ShapeConfig): string {
  const vb = sc.svgViewBox || '0 0 100 100';
  const fillDef =
    sc.gradientEnabled && sc.fillColor2
      ? `<defs><linearGradient id="kg" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="${sc.fillColor}"/><stop offset="100%" stop-color="${sc.fillColor2}"/></linearGradient></defs>`
      : '';
  const fillVal =
    sc.fillOpacity <= 0
      ? 'none'
      : sc.gradientEnabled && sc.fillColor2
      ? 'url(#kg)'
      : sc.fillColor;
  const body = (sc.svgMarkup || '')
    .replace(/__FILL__/g, fillVal)
    .replace(/__STROKE__/g, sc.strokeColor || '#FFFFFF')
    .replace(/__SW__/g, String(sc.strokeWidth || 0))
    .replace(/__FO__/g, String(sc.fillOpacity ?? 1));

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="512" height="512">${fillDef}${body}</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export const KROMA_ELEMENTS: KromaElementItem[] = [
  // ── SHAPES ────────────────────────────────────────────────────────────────
  svgEl(
    'el-diamond',
    'Diamond',
    'Shapes',
    'rhombus geometric',
    `<polygon points="50,6 94,50 50,94 6,50" fill="__FILL__" fill-opacity="__FO__" stroke="__STROKE__" stroke-width="__SW__" stroke-linejoin="round"/>`,
    { fillColor: '#1473E6', strokeWidth: 0 }
  ),
  svgEl(
    'el-hexagon',
    'Hexagon',
    'Shapes',
    'polygon geometric badge',
    `<polygon points="50,6 90,28 90,72 50,94 10,72 10,28" fill="__FILL__" fill-opacity="__FO__" stroke="__STROKE__" stroke-width="__SW__" stroke-linejoin="round"/>`,
    { fillColor: '#2563EB' }
  ),
  svgEl(
    'el-pentagon',
    'Pentagon',
    'Shapes',
    'polygon geometric',
    `<polygon points="50,6 95,38 78,92 22,92 5,38" fill="__FILL__" fill-opacity="__FO__" stroke="__STROKE__" stroke-width="__SW__" stroke-linejoin="round"/>`,
    { fillColor: '#0EA5E9' }
  ),
  svgEl(
    'el-octagon',
    'Octagon',
    'Shapes',
    'stop polygon geometric',
    `<polygon points="31,6 69,6 94,31 94,69 69,94 31,94 6,69 6,31" fill="__FILL__" fill-opacity="__FO__" stroke="__STROKE__" stroke-width="__SW__" stroke-linejoin="round"/>`,
    { fillColor: '#EF4444' }
  ),
  svgEl(
    'el-parallelogram',
    'Slant Card',
    'Shapes',
    'parallelogram banner slant sports',
    `<polygon points="22,22 96,22 78,78 4,78" fill="__FILL__" fill-opacity="__FO__" stroke="__STROKE__" stroke-width="__SW__" stroke-linejoin="round"/>`,
    { fillColor: '#F59E0B', width: 420, height: 180 }
  ),
  svgEl(
    'el-pill',
    'Pill Shape',
    'Shapes',
    'capsule button rounded tag',
    `<rect x="6" y="28" width="88" height="44" rx="22" fill="__FILL__" fill-opacity="__FO__" stroke="__STROKE__" stroke-width="__SW__"/>`,
    { fillColor: '#1473E6', width: 380, height: 180 }
  ),
  svgEl(
    'el-arch',
    'Arch',
    'Shapes',
    'window arch rounded top',
    `<path d="M16 94 V46 A34 34 0 0 1 84 46 V94 Z" fill="__FILL__" fill-opacity="__FO__" stroke="__STROKE__" stroke-width="__SW__" stroke-linejoin="round"/>`,
    { fillColor: '#6366F1' }
  ),
  svgEl(
    'el-cross',
    'Plus Cross',
    'Shapes',
    'plus add cross medical',
    `<path d="M38 10 H62 V38 H90 V62 H62 V90 H38 V62 H10 V38 H38 Z" fill="__FILL__" fill-opacity="__FO__" stroke="__STROKE__" stroke-width="__SW__" stroke-linejoin="round"/>`,
    { fillColor: '#10B981' }
  ),
  svgEl(
    'el-star4',
    '4-Point Star',
    'Shapes',
    'star flare shine twinkle',
    `<path d="M50 4 L61 39 L96 50 L61 61 L50 96 L39 61 L4 50 L39 39 Z" fill="__FILL__" fill-opacity="__FO__" stroke="__STROKE__" stroke-width="__SW__" stroke-linejoin="round"/>`,
    { fillColor: '#FACC15' }
  ),
  svgEl(
    'el-star6',
    '6-Point Star',
    'Shapes',
    'star badge geometric',
    `<polygon points="50,5 62,28 89,28 75,50 89,72 62,72 50,95 38,72 11,72 25,50 11,28 38,28" fill="__FILL__" fill-opacity="__FO__" stroke="__STROKE__" stroke-width="__SW__" stroke-linejoin="round"/>`,
    { fillColor: '#F97316' }
  ),
  svgEl(
    'el-star8',
    'Burst Star',
    'Shapes',
    'starburst sale seal explosion',
    `<polygon points="50,4 59,23 79,14 75,35 96,41 80,55 91,74 69,75 65,96 48,83 31,96 29,75 8,72 20,54 5,38 26,34 23,13 43,23" fill="__FILL__" fill-opacity="__FO__" stroke="__STROKE__" stroke-width="__SW__" stroke-linejoin="round"/>`,
    { fillColor: '#EF4444' }
  ),
  svgEl(
    'el-moon',
    'Crescent',
    'Shapes',
    'moon night crescent',
    `<path d="M68 14 A38 38 0 1 0 86 68 A30 30 0 1 1 68 14 Z" fill="__FILL__" fill-opacity="__FO__" stroke="__STROKE__" stroke-width="__SW__" stroke-linejoin="round"/>`,
    { fillColor: '#FDE047' }
  ),
  svgEl(
    'el-wave-bar',
    'Wave Ribbon',
    'Shapes',
    'divider wave accent line',
    `<path d="M4 58 Q25 20 50 50 T96 42 V72 Q75 90 50 66 T4 76 Z" fill="__FILL__" fill-opacity="__FO__" stroke="__STROKE__" stroke-width="__SW__"/>`,
    { fillColor: '#06B6D4', width: 520, height: 180 }
  ),
  svgEl(
    'el-dashed-line',
    'Dashed Line',
    'Shapes',
    'divider border dashed rule',
    `<line x1="6" y1="50" x2="94" y2="50" stroke="__FILL__" stroke-width="6" stroke-dasharray="10 8" stroke-linecap="round"/>`,
    { fillColor: '#FFFFFF', width: 640, height: 80 }
  ),
  svgEl(
    'el-blob',
    'Organic Blob',
    'Shapes',
    'abstract modern background shape',
    `<path d="M52,8 C72,6 92,24 91,46 C90,68 78,90 54,92 C30,94 9,78 8,54 C7,30 32,10 52,8 Z" fill="__FILL__" fill-opacity="__FO__" stroke="__STROKE__" stroke-width="__SW__"/>`,
    { fillColor: '#8B5CF6' }
  ),

  // ── ARROWS ────────────────────────────────────────────────────────────────
  svgEl(
    'el-arrow-right',
    'Arrow Right',
    'Arrows',
    'arrow next pointer right',
    `<path d="M8 38 H58 V18 L92 50 L58 82 V62 H8 Z" fill="__FILL__" fill-opacity="__FO__" stroke="__STROKE__" stroke-width="__SW__" stroke-linejoin="round"/>`,
    { fillColor: '#FFFFFF', width: 320, height: 220 }
  ),
  svgEl(
    'el-arrow-left',
    'Arrow Left',
    'Arrows',
    'arrow back pointer left',
    `<path d="M92 38 H42 V18 L8 50 L42 82 V62 H92 Z" fill="__FILL__" fill-opacity="__FO__" stroke="__STROKE__" stroke-width="__SW__" stroke-linejoin="round"/>`,
    { fillColor: '#FFFFFF', width: 320, height: 220 }
  ),
  svgEl(
    'el-arrow-up',
    'Arrow Up',
    'Arrows',
    'arrow top up pointer',
    `<path d="M38 92 V42 H18 L50 8 L82 42 H62 V92 Z" fill="__FILL__" fill-opacity="__FO__" stroke="__STROKE__" stroke-width="__SW__" stroke-linejoin="round"/>`,
    { fillColor: '#10B981', width: 220, height: 320 }
  ),
  svgEl(
    'el-arrow-down',
    'Arrow Down',
    'Arrows',
    'arrow bottom down pointer',
    `<path d="M38 8 V58 H18 L50 92 L82 58 H62 V8 Z" fill="__FILL__" fill-opacity="__FO__" stroke="__STROKE__" stroke-width="__SW__" stroke-linejoin="round"/>`,
    { fillColor: '#EF4444', width: 220, height: 320 }
  ),
  svgEl(
    'el-arrow-double',
    'Double Arrow',
    'Arrows',
    'both sides compare vs swap',
    `<path d="M6 50 L28 28 V42 H72 V28 L94 50 L72 72 V58 H28 V72 Z" fill="__FILL__" fill-opacity="__FO__" stroke="__STROKE__" stroke-width="__SW__" stroke-linejoin="round"/>`,
    { fillColor: '#1473E6', width: 380, height: 200 }
  ),
  svgEl(
    'el-arrow-curved',
    'Curved Arrow',
    'Arrows',
    'hand drawn arc callout pointer',
    `<path d="M12 78 C20 26 56 18 78 36" fill="none" stroke="__FILL__" stroke-width="9" stroke-linecap="round"/><path d="M64 18 L86 38 L58 46" fill="none" stroke="__FILL__" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>`,
    { fillColor: '#FACC15' }
  ),
  svgEl(
    'el-arrow-diag',
    'Trend Up',
    'Arrows',
    'diagonal growth chart arrow',
    `<path d="M10 82 L38 54 L54 70 L86 24" fill="none" stroke="__FILL__" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/><path d="M66 22 H88 V44" fill="none" stroke="__FILL__" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>`,
    { fillColor: '#22C55E' }
  ),
  svgEl(
    'el-chevron',
    'Double Chevron',
    'Arrows',
    'swipe next fast arrow',
    `<path d="M18 20 L48 50 L18 80 M52 20 L82 50 L52 80" fill="none" stroke="__FILL__" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>`,
    { fillColor: '#38BDF8' }
  ),
  svgEl(
    'el-location-pin',
    'Map Pin',
    'Arrows',
    'location gps place marker',
    `<path d="M50 8 C30 8 15 23 15 43 C15 66 50 94 50 94 C50 94 85 66 85 43 C85 23 70 8 50 8 Z" fill="__FILL__" fill-opacity="__FO__" stroke="__STROKE__" stroke-width="__SW__"/><circle cx="50" cy="42" r="14" fill="#141414" fill-opacity="0.7"/>`,
    { fillColor: '#EF4444' }
  ),
  svgEl(
    'el-cursor',
    'Cursor Click',
    'Arrows',
    'mouse click pointer tap',
    `<path d="M22 10 L78 52 L53 56 L66 84 L54 90 L41 62 L22 76 Z" fill="__FILL__" fill-opacity="__FO__" stroke="__STROKE__" stroke-width="4" stroke-linejoin="round"/>`,
    { fillColor: '#FFFFFF', strokeColor: '#141414', strokeWidth: 4 }
  ),
  svgEl(
    'el-loop-arrow',
    'Refresh Loop',
    'Arrows',
    'repeat sync cycle update',
    `<path d="M78 36 A30 30 0 1 0 80 64" fill="none" stroke="__FILL__" stroke-width="9" stroke-linecap="round"/><polygon points="84,18 90,46 64,38" fill="__FILL__"/>`,
    { fillColor: '#0EA5E9' }
  ),
  svgEl(
    'el-play-btn',
    'Play Button',
    'Arrows',
    'video youtube media play',
    `<circle cx="50" cy="50" r="44" fill="__FILL__" fill-opacity="__FO__" stroke="__STROKE__" stroke-width="__SW__"/><polygon points="40,30 74,50 40,70" fill="#FFFFFF"/>`,
    { fillColor: '#EF4444' }
  ),

  // ── BADGES & SHIELDS ──────────────────────────────────────────────────────
  svgEl(
    'el-shield',
    'Football Shield',
    'Badges',
    'crest emblem sports shield logo',
    `<path d="M50 6 L88 20 V52 C88 74 71 88 50 96 C29 88 12 74 12 52 V20 Z" fill="__FILL__" fill-opacity="__FO__" stroke="__STROKE__" stroke-width="5" stroke-linejoin="round"/>`,
    { fillColor: '#1E3A8A', strokeColor: '#FFFFFF', strokeWidth: 5 }
  ),
  svgEl(
    'el-crest-split',
    'Split Crest',
    'Badges',
    'football team two tone badge',
    `<path d="M50 6 L88 20 V52 C88 74 71 88 50 96 C29 88 12 74 12 52 V20 Z" fill="__FILL__" stroke="__STROKE__" stroke-width="5" stroke-linejoin="round"/><path d="M50 6 L88 20 V52 C88 74 71 88 50 96 Z" fill="#000000" fill-opacity="0.26"/>`,
    { fillColor: '#DC2626', strokeColor: '#FACC15', strokeWidth: 5 }
  ),
  svgEl(
    'el-ribbon',
    'Banner Ribbon',
    'Badges',
    'banner title header ribbon award',
    `<polygon points="4,30 22,30 22,74 4,74 14,52" fill="__FILL__" fill-opacity="0.72"/><polygon points="96,30 78,30 78,74 96,74 86,52" fill="__FILL__" fill-opacity="0.72"/><rect x="16" y="20" width="68" height="44" rx="4" fill="__FILL__" stroke="__STROKE__" stroke-width="__SW__"/>`,
    { fillColor: '#1473E6', width: 520, height: 180 }
  ),
  svgEl(
    'el-verified',
    'Verified Check',
    'Badges',
    'blue tick badge verified official',
    `<polygon points="50,6 60,16 74,14 79,28 92,35 88,49 94,62 82,72 80,86 65,86 55,95 43,88 29,92 22,79 9,72 13,58 7,44 19,35 21,21 36,21" fill="__FILL__" stroke="__STROKE__" stroke-width="__SW__"/><path d="M33 52 L45 64 L69 38" fill="none" stroke="#FFFFFF" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>`,
    { fillColor: '#1473E6' }
  ),
  svgEl(
    'el-crown',
    'Crown',
    'Badges',
    'king champion vip royal winner',
    `<path d="M10 76 L6 28 L30 48 L50 18 L70 48 L94 28 L90 76 Z" fill="__FILL__" fill-opacity="__FO__" stroke="__STROKE__" stroke-width="__SW__" stroke-linejoin="round"/><rect x="10" y="76" width="80" height="10" rx="3" fill="__FILL__"/>`,
    { fillColor: '#FACC15' }
  ),
  svgEl(
    'el-trophy',
    'Trophy Cup',
    'Badges',
    'award winner champion football cup',
    `<path d="M28 14 H72 V44 C72 58 62 66 50 66 C38 66 28 58 28 44 Z" fill="__FILL__" stroke="__STROKE__" stroke-width="__SW__"/><path d="M28 22 H14 C14 38 18 46 28 48 M72 22 H86 C86 38 82 46 72 48" fill="none" stroke="__FILL__" stroke-width="6"/><rect x="44" y="64" width="12" height="14" fill="__FILL__"/><rect x="30" y="78" width="40" height="10" rx="3" fill="__FILL__"/>`,
    { fillColor: '#F59E0B' }
  ),
  svgEl(
    'el-medal',
    'Award Medal',
    'Badges',
    'ribbon medal prize gold',
    `<polygon points="30,6 44,6 50,36 36,36" fill="#EF4444"/><polygon points="70,6 56,6 50,36 64,36" fill="#1D4ED8"/><circle cx="50" cy="60" r="28" fill="__FILL__" stroke="__STROKE__" stroke-width="4"/><polygon points="50,42 55,54 68,54 57,62 61,74 50,66 39,74 43,62 32,54 45,54" fill="#FFFFFF" fill-opacity="0.85"/>`,
    { fillColor: '#FACC15', strokeColor: '#FFFFFF', strokeWidth: 4 }
  ),
  svgEl(
    'el-seal',
    'Seal Badge',
    'Badges',
    'stamp certificate round badge',
    `<circle cx="50" cy="50" r="44" fill="__FILL__" fill-opacity="__FO__" stroke="__STROKE__" stroke-width="3"/><circle cx="50" cy="50" r="35" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-dasharray="4 4"/>`,
    { fillColor: '#10B981', strokeColor: '#FFFFFF', strokeWidth: 3 }
  ),
  svgEl(
    'el-ticket',
    'Ticket Stub',
    'Badges',
    'match ticket event pass coupon',
    `<path d="M6 26 H94 V40 A10 10 0 0 0 94 60 V74 H6 V60 A10 10 0 0 0 6 40 Z" fill="__FILL__" fill-opacity="__FO__" stroke="__STROKE__" stroke-width="__SW__"/><line x1="66" y1="28" x2="66" y2="72" stroke="#FFFFFF" stroke-width="3" stroke-dasharray="5 5" stroke-opacity="0.7"/>`,
    { fillColor: '#F97316', width: 420, height: 220 }
  ),
  svgEl(
    'el-price-tag',
    'Price Tag',
    'Badges',
    'label sale offer tag',
    `<path d="M12 46 L48 10 H86 V48 L50 84 Z" fill="__FILL__" fill-opacity="__FO__" stroke="__STROKE__" stroke-width="__SW__" stroke-linejoin="round"/><circle cx="69" cy="27" r="7" fill="#141414" fill-opacity="0.65"/>`,
    { fillColor: '#EC4899' }
  ),

  // ── SPORTS & ACTION ───────────────────────────────────────────────────────
  svgEl(
    'el-soccer',
    'Football',
    'Sports',
    'soccer ball goal match sport',
    `<circle cx="50" cy="50" r="44" fill="#FFFFFF" stroke="#111827" stroke-width="4"/><polygon points="50,28 66,40 60,59 40,59 34,40" fill="#111827"/><path d="M50 28 V8 M66 40 L87 31 M60 59 L74 82 M40 59 L26 82 M34 40 L13 31" stroke="#111827" stroke-width="4"/>`,
    { fillColor: '#FFFFFF', strokeColor: '#111827', strokeWidth: 4, svgPreserveColors: true }
  ),
  svgEl(
    'el-basketball',
    'Basketball',
    'Sports',
    'basket ball orange sport',
    `<circle cx="50" cy="50" r="44" fill="__FILL__" stroke="#1F2937" stroke-width="4"/><line x1="6" y1="50" x2="94" y2="50" stroke="#1F2937" stroke-width="4"/><line x1="50" y1="6" x2="50" y2="94" stroke="#1F2937" stroke-width="4"/><path d="M20 18 C36 38 36 62 20 82 M80 18 C64 38 64 62 80 82" fill="none" stroke="#1F2937" stroke-width="4"/>`,
    { fillColor: '#F97316', strokeColor: '#1F2937', strokeWidth: 4 }
  ),
  svgEl(
    'el-lightning',
    'Lightning',
    'Sports',
    'bolt flash energy power fast',
    `<polygon points="58,4 16,56 46,56 38,96 84,42 54,42" fill="__FILL__" fill-opacity="__FO__" stroke="__STROKE__" stroke-width="__SW__" stroke-linejoin="round"/>`,
    { fillColor: '#FACC15' }
  ),
  svgEl(
    'el-flame',
    'Fire Flame',
    'Sports',
    'fire hot hype energy streak',
    `<path d="M52 6 C54 24 72 34 72 56 C72 74 60 92 48 92 C30 92 22 76 22 58 C22 44 30 34 36 28 C36 38 42 42 46 38 C42 26 44 16 52 6 Z" fill="__FILL__" stroke="__STROKE__" stroke-width="__SW__" stroke-linejoin="round"/><path d="M50 52 C56 60 60 68 56 78 C52 84 42 84 38 76 C36 68 44 60 50 52 Z" fill="#FEF08A"/>`,
    { fillColor: '#EF4444' }
  ),
  svgEl(
    'el-target',
    'Crosshair',
    'Sports',
    'target aim focus bullseye scope',
    `<circle cx="50" cy="50" r="36" fill="none" stroke="__FILL__" stroke-width="6"/><circle cx="50" cy="50" r="18" fill="none" stroke="__FILL__" stroke-width="5"/><circle cx="50" cy="50" r="6" fill="__FILL__"/><line x1="50" y1="4" x2="50" y2="20" stroke="__FILL__" stroke-width="6" stroke-linecap="round"/><line x1="50" y1="80" x2="50" y2="96" stroke="__FILL__" stroke-width="6" stroke-linecap="round"/><line x1="4" y1="50" x2="20" y2="50" stroke="__FILL__" stroke-width="6" stroke-linecap="round"/><line x1="80" y1="50" x2="96" y2="50" stroke="__FILL__" stroke-width="6" stroke-linecap="round"/>`,
    { fillColor: '#EF4444' }
  ),
  svgEl(
    'el-stopwatch',
    'Stopwatch',
    'Sports',
    'timer match minute clock speed',
    `<circle cx="50" cy="56" r="34" fill="__FILL__" fill-opacity="0.18" stroke="__FILL__" stroke-width="7"/><rect x="38" y="8" width="24" height="8" rx="3" fill="__FILL__"/><line x1="50" y1="16" x2="50" y2="22" stroke="__FILL__" stroke-width="6"/><line x1="50" y1="56" x2="66" y2="40" stroke="__FILL__" stroke-width="7" stroke-linecap="round"/><circle cx="50" cy="56" r="5" fill="__FILL__"/>`,
    { fillColor: '#38BDF8' }
  ),
  svgEl(
    'el-jersey',
    'Kit Jersey',
    'Sports',
    'shirt football jersey uniform',
    `<path d="M28 16 L40 24 H60 L72 16 L92 34 L78 48 L72 42 V88 H28 V42 L22 48 L8 34 Z" fill="__FILL__" fill-opacity="__FO__" stroke="__STROKE__" stroke-width="4" stroke-linejoin="round"/>`,
    { fillColor: '#2563EB', strokeColor: '#FFFFFF', strokeWidth: 4 }
  ),
  svgEl(
    'el-flag',
    'Goal Flag',
    'Sports',
    'corner flag pennant win',
    `<line x1="22" y1="10" x2="22" y2="92" stroke="#E5E7EB" stroke-width="6" stroke-linecap="round"/><polygon points="24,14 88,30 24,52" fill="__FILL__" stroke="__STROKE__" stroke-width="__SW__" stroke-linejoin="round"/>`,
    { fillColor: '#EF4444' }
  ),
  svgEl(
    'el-checkered',
    'Finish Flag',
    'Sports',
    'race finish winner checkered',
    `<rect x="16" y="14" width="68" height="44" fill="#FFFFFF" stroke="#111827" stroke-width="3"/><rect x="16" y="14" width="17" height="15" fill="#111827"/><rect x="50" y="14" width="17" height="15" fill="#111827"/><rect x="33" y="29" width="17" height="14" fill="#111827"/><rect x="67" y="29" width="17" height="14" fill="#111827"/><rect x="16" y="43" width="17" height="15" fill="#111827"/><rect x="50" y="43" width="17" height="15" fill="#111827"/><line x1="16" y1="12" x2="16" y2="92" stroke="#E5E7EB" stroke-width="6" stroke-linecap="round"/>`,
    { fillColor: '#111827', svgPreserveColors: true }
  ),

  // ── CALLOUTS ──────────────────────────────────────────────────────────────
  svgEl(
    'el-chat',
    'Chat Bubble',
    'Callouts',
    'speech bubble talk message comment',
    `<path d="M12 16 H88 A6 6 0 0 1 94 22 V66 A6 6 0 0 1 88 72 H42 L20 90 V72 H12 A6 6 0 0 1 6 66 V22 A6 6 0 0 1 12 16 Z" fill="__FILL__" fill-opacity="__FO__" stroke="__STROKE__" stroke-width="__SW__" stroke-linejoin="round"/>`,
    { fillColor: '#FFFFFF', width: 340, height: 280 }
  ),
  svgEl(
    'el-thought',
    'Thought Bubble',
    'Callouts',
    'cloud idea think comic',
    `<path d="M26 66 C12 66 8 44 22 40 C22 22 44 16 56 26 C68 14 90 26 86 44 C96 50 92 68 76 66 Z" fill="__FILL__" stroke="__STROKE__" stroke-width="__SW__"/><circle cx="32" cy="78" r="6" fill="__FILL__"/><circle cx="22" cy="89" r="3.5" fill="__FILL__"/>`,
    { fillColor: '#FFFFFF' }
  ),
  svgEl(
    'el-quotes',
    'Quote Marks',
    'Callouts',
    'citation testimonial quote text',
    `<path d="M14 54 C14 34 26 20 42 16 L45 25 C34 29 29 37 29 46 H44 V78 H14 Z M56 54 C56 34 68 20 84 16 L87 25 C76 29 71 37 71 46 H86 V78 H56 Z" fill="__FILL__" fill-opacity="__FO__"/>`,
    { fillColor: '#1473E6', width: 260, height: 200 }
  ),
  svgEl(
    'el-info',
    'Info Icon',
    'Callouts',
    'information detail notice help',
    `<circle cx="50" cy="50" r="42" fill="__FILL__" stroke="__STROKE__" stroke-width="__SW__"/><circle cx="50" cy="30" r="6" fill="#FFFFFF"/><rect x="44" y="42" width="12" height="32" rx="5" fill="#FFFFFF"/>`,
    { fillColor: '#1473E6' }
  ),
  svgEl(
    'el-warning',
    'Warning Sign',
    'Callouts',
    'alert caution triangle danger',
    `<path d="M50 10 L92 86 H8 Z" fill="__FILL__" stroke="__STROKE__" stroke-width="__SW__" stroke-linejoin="round"/><rect x="45" y="34" width="10" height="28" rx="4" fill="#141414"/><circle cx="50" cy="73" r="6" fill="#141414"/>`,
    { fillColor: '#FACC15' }
  ),
  svgEl(
    'el-heart',
    'Heart',
    'Callouts',
    'love like favorite reaction',
    `<path d="M50 86 C20 66 8 50 8 32 C8 18 19 8 32 8 C41 8 47 14 50 20 C53 14 59 8 68 8 C81 8 92 18 92 32 C92 50 80 66 50 86 Z" fill="__FILL__" fill-opacity="__FO__" stroke="__STROKE__" stroke-width="__SW__" stroke-linejoin="round"/>`,
    { fillColor: '#EF4444' }
  ),
  svgEl(
    'el-thumb',
    'Thumbs Up',
    'Callouts',
    'like subscribe approve social',
    `<rect x="10" y="44" width="18" height="44" rx="4" fill="__FILL__"/><path d="M34 44 L48 16 C52 10 60 14 58 26 L54 40 H82 C90 40 94 48 90 56 L82 80 C80 86 74 88 68 88 H34 Z" fill="__FILL__"/>`,
    { fillColor: '#1473E6' }
  ),
  svgEl(
    'el-bell',
    'Notify Bell',
    'Callouts',
    'subscribe notification alarm ring',
    `<path d="M50 10 C32 10 22 24 22 44 V62 L12 74 H88 L78 62 V44 C78 24 68 10 50 10 Z" fill="__FILL__"/><circle cx="50" cy="84" r="9" fill="__FILL__"/>`,
    { fillColor: '#F59E0B' }
  ),
  svgEl(
    'el-bookmark',
    'Bookmark',
    'Callouts',
    'save tag ribbon favorite',
    `<path d="M22 10 H78 V90 L50 70 L22 90 Z" fill="__FILL__" fill-opacity="__FO__" stroke="__STROKE__" stroke-width="__SW__" stroke-linejoin="round"/>`,
    { fillColor: '#8B5CF6' }
  ),

  // ── SOCIAL & UI ───────────────────────────────────────────────────────────
  svgEl(
    'el-camera',
    'Camera',
    'Social',
    'photo lens shoot picture',
    `<rect x="8" y="28" width="84" height="56" rx="10" fill="__FILL__"/><polygon points="34,28 40,14 60,14 66,28" fill="__FILL__"/><circle cx="50" cy="56" r="17" fill="#141414" fill-opacity="0.72"/><circle cx="50" cy="56" r="10" fill="#FFFFFF" fill-opacity="0.9"/>`,
    { fillColor: '#E5E7EB' }
  ),
  svgEl(
    'el-music',
    'Music Note',
    'Social',
    'song audio sound beat',
    `<path d="M40 72 V24 L82 14 V62" fill="none" stroke="__FILL__" stroke-width="9" stroke-linejoin="round"/><circle cx="29" cy="74" r="12" fill="__FILL__"/><circle cx="71" cy="64" r="12" fill="__FILL__"/>`,
    { fillColor: '#38BDF8' }
  ),
  svgEl(
    'el-mic',
    'Microphone',
    'Social',
    'podcast voice audio record',
    `<rect x="34" y="10" width="32" height="48" rx="16" fill="__FILL__"/><path d="M22 46 A28 28 0 0 0 78 46" fill="none" stroke="__FILL__" stroke-width="7" stroke-linecap="round"/><line x1="50" y1="74" x2="50" y2="90" stroke="__FILL__" stroke-width="7"/><line x1="34" y1="90" x2="66" y2="90" stroke="__FILL__" stroke-width="7" stroke-linecap="round"/>`,
    { fillColor: '#F43F5E' }
  ),
  svgEl(
    'el-globe',
    'Globe',
    'Social',
    'world web internet international',
    `<circle cx="50" cy="50" r="40" fill="none" stroke="__FILL__" stroke-width="6"/><ellipse cx="50" cy="50" rx="18" ry="40" fill="none" stroke="__FILL__" stroke-width="5"/><line x1="10" y1="50" x2="90" y2="50" stroke="__FILL__" stroke-width="5"/><line x1="16" y1="30" x2="84" y2="30" stroke="__FILL__" stroke-width="4"/><line x1="16" y1="70" x2="84" y2="70" stroke="__FILL__" stroke-width="4"/>`,
    { fillColor: '#0EA5E9' }
  ),
  svgEl(
    'el-search',
    'Search Glass',
    'Social',
    'find zoom magnifier inspect',
    `<circle cx="43" cy="43" r="28" fill="none" stroke="__FILL__" stroke-width="9"/><line x1="64" y1="64" x2="90" y2="90" stroke="__FILL__" stroke-width="10" stroke-linecap="round"/>`,
    { fillColor: '#FFFFFF' }
  ),
  svgEl(
    'el-mail',
    'Mail Envelope',
    'Social',
    'email contact message inbox',
    `<rect x="8" y="22" width="84" height="56" rx="7" fill="__FILL__" stroke="__STROKE__" stroke-width="__SW__"/><path d="M10 26 L50 56 L90 26" fill="none" stroke="#141414" stroke-width="6" stroke-linejoin="round"/>`,
    { fillColor: '#FFFFFF', width: 320, height: 240 }
  ),
  svgEl(
    'el-phone',
    'Phone Call',
    'Social',
    'call contact mobile telephone',
    `<path d="M22 14 H38 L44 34 L32 42 C38 56 44 62 58 68 L66 56 L86 62 V78 C86 84 80 90 72 88 C38 82 18 62 12 28 C10 20 16 14 22 14 Z" fill="__FILL__"/>`,
    { fillColor: '#22C55E' }
  ),
  svgEl(
    'el-clock',
    'Clock',
    'Social',
    'time schedule hour minute',
    `<circle cx="50" cy="50" r="42" fill="__FILL__" fill-opacity="0.16" stroke="__FILL__" stroke-width="7"/><line x1="50" y1="50" x2="50" y2="24" stroke="__FILL__" stroke-width="7" stroke-linecap="round"/><line x1="50" y1="50" x2="68" y2="58" stroke="__FILL__" stroke-width="7" stroke-linecap="round"/>`,
    { fillColor: '#FFFFFF' }
  ),
  svgEl(
    'el-check',
    'Check Mark',
    'Social',
    'done ok yes tick approve',
    `<path d="M14 52 L38 76 L86 24" fill="none" stroke="__FILL__" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>`,
    { fillColor: '#22C55E' }
  ),
  svgEl(
    'el-x-mark',
    'X Cross',
    'Social',
    'wrong no close delete error',
    `<path d="M20 20 L80 80 M80 20 L20 80" fill="none" stroke="__FILL__" stroke-width="13" stroke-linecap="round"/>`,
    { fillColor: '#EF4444' }
  ),
  svgEl(
    'el-eye',
    'Eye View',
    'Social',
    'views watch visible look',
    `<path d="M6 50 C20 24 80 24 94 50 C80 76 20 76 6 50 Z" fill="none" stroke="__FILL__" stroke-width="7" stroke-linejoin="round"/><circle cx="50" cy="50" r="14" fill="__FILL__"/>`,
    { fillColor: '#38BDF8' }
  ),
  svgEl(
    'el-lock',
    'Lock',
    'Social',
    'security private key protected',
    `<path d="M30 44 V30 A20 20 0 0 1 70 30 V44" fill="none" stroke="__FILL__" stroke-width="8"/><rect x="18" y="44" width="64" height="44" rx="8" fill="__FILL__"/><circle cx="50" cy="64" r="6" fill="#141414"/>`,
    { fillColor: '#F59E0B' }
  ),
  svgEl(
    'el-share',
    'Share Icon',
    'Social',
    'network social link share',
    `<line x1="28" y1="50" x2="72" y2="24" stroke="__FILL__" stroke-width="7"/><line x1="28" y1="50" x2="72" y2="76" stroke="__FILL__" stroke-width="7"/><circle cx="24" cy="50" r="12" fill="__FILL__"/><circle cx="76" cy="22" r="12" fill="__FILL__"/><circle cx="76" cy="78" r="12" fill="__FILL__"/>`,
    { fillColor: '#1473E6' }
  ),
  svgEl(
    'el-wifi',
    'Signal WiFi',
    'Social',
    'broadcast wireless stream live',
    `<path d="M12 36 C34 14 66 14 88 36" fill="none" stroke="__FILL__" stroke-width="8" stroke-linecap="round"/><path d="M26 52 C40 38 60 38 74 52" fill="none" stroke="__FILL__" stroke-width="8" stroke-linecap="round"/><circle cx="50" cy="72" r="8" fill="__FILL__"/>`,
    { fillColor: '#10B981' }
  ),

  // ── FRAMES & OVERLAYS ─────────────────────────────────────────────────────
  svgEl(
    'el-polaroid',
    'Polaroid Frame',
    'Frames',
    'photo instant border card',
    `<rect x="10" y="6" width="80" height="88" rx="3" fill="#FFFFFF" stroke="#111827" stroke-width="2"/><rect x="17" y="13" width="66" height="56" fill="#141414" fill-opacity="0.22"/>`,
    { fillColor: '#FFFFFF', width: 380, height: 420, svgPreserveColors: true }
  ),
  svgEl(
    'el-hud-frame',
    'HUD Frame',
    'Frames',
    'camera viewfinder rec focus corners',
    `<path d="M6 28 V6 H28 M72 6 H94 V28 M94 72 V94 H72 M28 94 H6 V72" fill="none" stroke="__FILL__" stroke-width="5" stroke-linecap="square"/><circle cx="50" cy="50" r="3" fill="__FILL__"/><line x1="42" y1="50" x2="58" y2="50" stroke="__FILL__" stroke-width="2"/><line x1="50" y1="42" x2="50" y2="58" stroke="__FILL__" stroke-width="2"/>`,
    { fillColor: '#FFFFFF', width: 640, height: 400 }
  ),
  svgEl(
    'el-double-frame',
    'Double Border',
    'Frames',
    'editorial poster border outline',
    `<rect x="6" y="6" width="88" height="88" fill="none" stroke="__FILL__" stroke-width="3"/><rect x="13" y="13" width="74" height="74" fill="none" stroke="__FILL__" stroke-width="1.5"/>`,
    { fillColor: '#FACC15', width: 520, height: 520 }
  ),
  svgEl(
    'el-film-strip',
    'Film Border',
    'Frames',
    'cinema analog 35mm sprocket',
    `<rect x="0" y="0" width="100" height="100" fill="none" stroke="__FILL__" stroke-width="12"/><rect x="3" y="14" width="6" height="10" rx="1" fill="#141414"/><rect x="3" y="34" width="6" height="10" rx="1" fill="#141414"/><rect x="3" y="56" width="6" height="10" rx="1" fill="#141414"/><rect x="3" y="76" width="6" height="10" rx="1" fill="#141414"/><rect x="91" y="14" width="6" height="10" rx="1" fill="#141414"/><rect x="91" y="34" width="6" height="10" rx="1" fill="#141414"/><rect x="91" y="56" width="6" height="10" rx="1" fill="#141414"/><rect x="91" y="76" width="6" height="10" rx="1" fill="#141414"/>`,
    { fillColor: '#111111', width: 640, height: 420 }
  ),
  svgEl(
    'el-brackets',
    'Brackets',
    'Frames',
    'code quote frame accent',
    `<path d="M26 14 H10 V86 H26 M74 14 H90 V86 H74" fill="none" stroke="__FILL__" stroke-width="7" stroke-linecap="square"/>`,
    { fillColor: '#1473E6', width: 460, height: 220 }
  ),
  svgEl(
    'el-grid-box',
    'Grid Pattern',
    'Frames',
    'blueprint mesh texture overlay',
    `<path d="M0 25 H100 M0 50 H100 M0 75 H100 M25 0 V100 M50 0 V100 M75 0 V100" stroke="__FILL__" stroke-width="1.5" stroke-opacity="0.7"/><rect x="1" y="1" width="98" height="98" fill="none" stroke="__FILL__" stroke-width="2"/>`,
    { fillColor: '#FFFFFF', width: 480, height: 480, fillOpacity: 0.65 }
  ),

  // ── STICKERS & BADGES ─────────────────────────────────────────────────────
  svgEl(
    'el-stk-live',
    'LIVE Pill',
    'Stickers',
    'stream live broadcast badge red',
    `<rect x="4" y="22" width="92" height="56" rx="12" fill="#DC2626"/><circle cx="24" cy="50" r="8" fill="#FFFFFF"/><text x="61" y="61" text-anchor="middle" font-family="Arial, sans-serif" font-weight="900" font-size="28" fill="#FFFFFF">LIVE</text>`,
    { width: 280, height: 140, svgPreserveColors: true }
  ),
  svgEl(
    'el-stk-new',
    'NEW Badge',
    'Stickers',
    'fresh launch tag sticker blue',
    `<rect x="6" y="22" width="88" height="56" rx="8" fill="#1473E6"/><text x="50" y="61" text-anchor="middle" font-family="Arial, sans-serif" font-weight="900" font-size="30" fill="#FFFFFF">NEW</text>`,
    { width: 260, height: 130, svgPreserveColors: true }
  ),
  svgEl(
    'el-stk-sale',
    'SALE Tag',
    'Stickers',
    'discount promo shop badge',
    `<polygon points="50,2 62,18 82,12 82,32 98,42 88,60 94,80 74,82 62,98 44,88 26,96 20,76 2,68 12,50 4,30 24,26 32,8" fill="#EF4444"/><text x="50" y="59" text-anchor="middle" font-family="Arial, sans-serif" font-weight="900" font-size="25" fill="#FFFFFF">SALE</text>`,
    { width: 240, height: 240, svgPreserveColors: true }
  ),
  svgEl(
    'el-stk-vip',
    'VIP Gold',
    'Stickers',
    'exclusive premium gold badge',
    `<rect x="6" y="20" width="88" height="60" rx="10" fill="#18181B" stroke="#FACC15" stroke-width="6"/><text x="50" y="62" text-anchor="middle" font-family="Arial, sans-serif" font-weight="900" font-size="34" fill="#FACC15">VIP</text>`,
    { width: 260, height: 140, svgPreserveColors: true }
  ),
  svgEl(
    'el-stk-pro',
    'PRO Tag',
    'Stickers',
    'professional badge sticker',
    `<rect x="8" y="24" width="84" height="52" rx="8" fill="#1473E6" stroke="#FFFFFF" stroke-width="4"/><text x="50" y="60" text-anchor="middle" font-family="Arial, sans-serif" font-weight="900" font-size="30" fill="#FFFFFF">PRO</text>`,
    { width: 240, height: 130, svgPreserveColors: true }
  ),
  svgEl(
    'el-stk-goal',
    'GOAL!',
    'Stickers',
    'football soccer score goal sticker',
    `<polygon points="6,26 94,16 88,76 12,86" fill="#16A34A" stroke="#FFFFFF" stroke-width="5"/><text x="50" y="62" text-anchor="middle" font-family="Arial, sans-serif" font-weight="900" font-size="26" fill="#FFFFFF">GOAL!</text>`,
    { width: 300, height: 150, svgPreserveColors: true }
  ),
  svgEl(
    'el-stk-win',
    'WIN!',
    'Stickers',
    'victory champion sticker gold',
    `<polygon points="6,22 94,22 86,78 14,78" fill="#F59E0B" stroke="#18181B" stroke-width="5"/><text x="50" y="61" text-anchor="middle" font-family="Arial, sans-serif" font-weight="900" font-size="30" fill="#18181B">WIN!</text>`,
    { width: 280, height: 140, svgPreserveColors: true }
  ),
  svgEl(
    'el-stk-top1',
    'TOP #1',
    'Stickers',
    'rank number one best winner',
    `<circle cx="50" cy="50" r="44" fill="#FACC15" stroke="#111827" stroke-width="5"/><text x="50" y="42" text-anchor="middle" font-family="Arial, sans-serif" font-weight="900" font-size="18" fill="#111827">TOP</text><text x="50" y="75" text-anchor="middle" font-family="Arial, sans-serif" font-weight="900" font-size="34" fill="#111827">#1</text>`,
    { width: 220, height: 220, svgPreserveColors: true }
  ),
  svgEl(
    'el-stk-100',
    '100%',
    'Stickers',
    'perfect score hundred sticker',
    `<rect x="6" y="18" width="88" height="64" rx="14" fill="#DC2626" stroke="#FFFFFF" stroke-width="4"/><text x="50" y="56" text-anchor="middle" font-family="Arial, sans-serif" font-weight="900" font-size="30" fill="#FFFFFF">100</text><line x1="22" y1="64" x2="78" y2="64" stroke="#FACC15" stroke-width="5" stroke-linecap="round"/><line x1="26" y1="73" x2="74" y2="73" stroke="#FACC15" stroke-width="5" stroke-linecap="round"/>`,
    { width: 250, height: 160, svgPreserveColors: true }
  ),
  svgEl(
    'el-stk-vs',
    'VS Badge',
    'Stickers',
    'versus match football battle',
    `<polygon points="50,4 94,28 94,72 50,96 6,72 6,28" fill="#111827" stroke="#EF4444" stroke-width="6"/><text x="50" y="64" text-anchor="middle" font-family="Arial, sans-serif" font-weight="900" font-size="36" fill="#FFFFFF">VS</text>`,
    { width: 220, height: 220, svgPreserveColors: true }
  ),
  svgEl(
    'el-stk-rec',
    'REC Dot',
    'Stickers',
    'recording camera indicator red',
    `<rect x="6" y="22" width="88" height="56" rx="28" fill="#111827" fill-opacity="0.88" stroke="#FFFFFF" stroke-width="3"/><circle cx="28" cy="50" r="10" fill="#EF4444"/><text x="64" y="60" text-anchor="middle" font-family="monospace" font-weight="700" font-size="24" fill="#FFFFFF">REC</text>`,
    { width: 260, height: 130, svgPreserveColors: true }
  ),
  svgEl(
    'el-stk-hot',
    'HOT Tag',
    'Stickers',
    'trending viral fire sticker',
    `<rect x="8" y="24" width="84" height="52" rx="26" fill="#EA580C" stroke="#FEF08A" stroke-width="4"/><text x="50" y="60" text-anchor="middle" font-family="Arial, sans-serif" font-weight="900" font-size="28" fill="#FFFFFF">HOT</text>`,
    { width: 240, height: 130, svgPreserveColors: true }
  ),
];

export const QUICK_COLOR_SWATCHES = [
  '#FFFFFF',
  '#141414',
  '#1473E6',
  '#0EA5E9',
  '#06B6D4',
  '#10B981',
  '#22C55E',
  '#FACC15',
  '#F97316',
  '#EF4444',
  '#EC4899',
  '#8B5CF6',
];
