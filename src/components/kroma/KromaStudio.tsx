import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  ActiveTool,
  AnimationPresetItem,
  AspectRatio,
  BackdropConfig,
  BackgroundRemovalSettings,
  ColorGrading,
  CustomAnimationPreset,
  DrawingStroke,
  Keyframe,
  KromaClip,
  ShapeConfig,
  TextLayer,
  Transform,
} from '../../types/kroma';
import { INITIAL_CLIPS, FILM_LUTS } from '../../utils/kromaPresets';
import { evaluateKeyframes, kromaAudio } from '../../utils/kromaEngine';
import {
  BgRemovalProgress,
  DEFAULT_BG_REMOVAL_SETTINGS,
  applyCutoutEdgePolish,
  removeImageBackground,
} from '../../utils/kromaBackgroundRemoval';
import { KromaHeader } from './KromaHeader';
import { KromaAssetBin, RailTab } from './KromaAssetBin';
import { KromaCanvas } from './KromaCanvas';
import { InspectorTab, KromaInspector } from './KromaInspector';
import { KromaTimeline } from './KromaTimeline';
import { KromaLayersPanel } from './KromaLayersPanel';
import { KromaExportModal } from './KromaExportModal';
import { KromaLauncherModal, StudioAppId } from './KromaLauncherModal';
import { KromaProjectsScreen } from './KromaProjectsScreen';
import { KromaCommandPalette, CommandItem } from './KromaCommandPalette';
import { KromaCutoutBrushModal } from './KromaCutoutBrushModal';
import { KromaUpdateModal } from './KromaUpdateModal';
import { ContextMenuState, KromaContextMenu } from './KromaContextMenu';
import {
  KromaProject,
  createNewProject,
  flushAllProjectsToDiskBeacon,
  loadAllProjects,
  loadAllProjectsFromDisk,
  mergeProjects,
  removeProject,
  saveAllProjects,
  upsertProject,
} from '../../utils/kromaProjects';
import {
  Film,
  Scissors,
  Download,
  Square,
  RectangleHorizontal,
  RectangleVertical,
  Wand2,
  Layers,
  Image as ImageIcon,
  Type,
  Play,
  Shapes,
  Music,
  Brush,
  Sliders,
} from 'lucide-react';

const CUSTOM_ANIMATIONS_STORAGE_KEY = 'kroma_custom_animations';

function getInitialAppFromUrl(): StudioAppId | null {
  if (typeof window === 'undefined') return null;
  const appParam = new URLSearchParams(window.location.search).get('app');
  if (appParam === 'video' || appParam === 'effect' || appParam === 'photo' || appParam === 'mobile') {
    return appParam;
  }
  if (appParam === 'motion') {
    return 'effect';
  }
  return null;
}

function detectMobileLayout(): boolean {
  if (typeof window === 'undefined') return false;
  const isCapacitorNative = Boolean(
    (window as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.()
  );
  if (isCapacitorNative) return true;
  const ua = (navigator.userAgent || '').toLowerCase();
  if (/android|iphone|ipod|mobile/.test(ua)) return true;
  return window.innerWidth < 860;
}

function loadCustomAnimations(): CustomAnimationPreset[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(CUSTOM_ANIMATIONS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

type MobileSheet = RailTab | 'inspector' | 'layers' | null;

export const KromaStudio: React.FC = () => {
  const [isMobileLayout, setIsMobileLayout] = useState<boolean>(detectMobileLayout);
  const [mobileSheet, setMobileSheet] = useState<MobileSheet>(null);
  const [mobileToast, setMobileToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setMobileToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setMobileToast(null), 1900);
  }, []);

  useEffect(() => {
    const handleResize = () => setIsMobileLayout(detectMobileLayout());
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const [projectTitle, setProjectTitle] = useState('Untitled Project');
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('16:9');
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [masterVolume, setMasterVolume] = useState<number>(0.5);
  const [activeTool, setActiveTool] = useState<ActiveTool>('select');

  const [clips, setClips] = useState<KromaClip[]>(INITIAL_CLIPS);
  const [selectedClipId, setSelectedClipId] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

  const [drawingStrokes, setDrawingStrokes] = useState<DrawingStroke[]>([]);
  const [brushColor, setBrushColor] = useState<string>('#FFFFFF');
  const [brushSize, setBrushSize] = useState<number>(6);

  const initialApp = getInitialAppFromUrl();
  const [activeApp, setActiveApp] = useState<StudioAppId>(initialApp || 'video');
  const [screen, setScreen] = useState<'launcher' | 'projects' | 'editor'>(
    initialApp && initialApp !== 'mobile' ? 'projects' : initialApp === 'mobile' ? 'editor' : 'launcher'
  );
  const [savedProjects, setSavedProjects] = useState<KromaProject[]>(loadAllProjects);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [showInspector, setShowInspector] = useState<boolean>(true);
  const [requestedInspectorTab, setRequestedInspectorTab] = useState<InspectorTab | null>(
    initialApp === 'effect' ? 'animate' : initialApp === 'photo' ? 'color' : null
  );
  const [requestedRailTab, setRequestedRailTab] = useState<RailTab | null>(
    initialApp === 'effect' ? 'fx' : initialApp === 'photo' ? 'luts' : null
  );
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [isLauncherOpen, setIsLauncherOpen] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [customAnimationPresets, setCustomAnimationPresets] = useState<CustomAnimationPreset[]>(
    loadCustomAnimations
  );

  const [history, setHistory] = useState<KromaClip[][]>([INITIAL_CLIPS]);
  const [historyIndex, setHistoryIndex] = useState(0);
  const [bgProcessingClipId, setBgProcessingClipId] = useState<string | null>(null);
  const [bgProgress, setBgProgress] = useState<BgRemovalProgress | null>(null);
  const [bgError, setBgError] = useState<string | null>(null);
  const [touchUpClipId, setTouchUpClipId] = useState<string | null>(null);
  const [compareClipId, setCompareClipId] = useState<string | null>(null);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [clipboardClip, setClipboardClip] = useState<KromaClip | null>(null);
  const aiCutoutCacheRef = useRef<Map<string, string>>(new Map());

  const pushHistory = (newClips: KromaClip[]) => {
    const nextHistory = history.slice(0, historyIndex + 1);
    nextHistory.push(newClips);
    if (nextHistory.length > 25) nextHistory.shift();
    setHistory(nextHistory);
    setHistoryIndex(nextHistory.length - 1);
  };

  const handleUndo = () => {
    if (historyIndex > 0) {
      setHistoryIndex(historyIndex - 1);
      setClips(history[historyIndex - 1]);
    }
  };

  const handleRedo = () => {
    if (historyIndex < history.length - 1) {
      setHistoryIndex(historyIndex + 1);
      setClips(history[historyIndex + 1]);
    }
  };

  const sequenceDuration = Math.max(
    12.0,
    ...clips.map((c) => c.start + c.duration)
  );

  const handleMasterVolumeChange = (vol: number) => {
    setMasterVolume(vol);
  };

  const lastTimeRef = useRef<number | null>(null);

  useEffect(() => {
    if (activeApp === 'photo') {
      kromaAudio.stop();
      return;
    }
    kromaAudio.syncTimeline(clips, currentTime, isPlaying, masterVolume);
  }, [activeApp, clips, currentTime, isPlaying, masterVolume]);

  // Hydrate projects saved on disk when running inside Electron desktop app
  useEffect(() => {
    let cancelled = false;
    void loadAllProjectsFromDisk().then((diskProjects) => {
      if (cancelled || !diskProjects) return;
      setSavedProjects((prev) => {
        const merged = mergeProjects(prev, diskProjects);
        saveAllProjects(merged);
        return merged;
      });
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Auto-save active project whenever edits happen inside the editor
  useEffect(() => {
    if (screen !== 'editor' || !activeProjectId || activeApp === 'mobile') return;
    const timer = window.setTimeout(() => {
      setSavedProjects((prev) => {
        const existing = prev.find((p) => p.id === activeProjectId);
        const now = Date.now();
        const updated: KromaProject = {
          id: activeProjectId,
          appId: activeApp,
          title: projectTitle.trim() || 'Untitled Project',
          aspectRatio,
          clips,
          drawingStrokes,
          createdAt: existing?.createdAt || now,
          updatedAt: now,
        };
        return upsertProject(prev, updated);
      });
    }, 120);
    return () => window.clearTimeout(timer);
  }, [screen, activeProjectId, activeApp, projectTitle, aspectRatio, clips, drawingStrokes]);

  // Flush the active project immediately before the window closes
  useEffect(() => {
    const handleBeforeUnload = () => {
      if (screen !== 'editor' || !activeProjectId || activeApp === 'mobile') return;
      const existing = savedProjects.find((p) => p.id === activeProjectId);
      const now = Date.now();
      const updated: KromaProject = {
        id: activeProjectId,
        appId: activeApp,
        title: projectTitle.trim() || 'Untitled Project',
        aspectRatio,
        clips,
        drawingStrokes,
        createdAt: existing?.createdAt || now,
        updatedAt: now,
      };
      const merged = upsertProject(savedProjects, updated);
      flushAllProjectsToDiskBeacon(merged);
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [screen, activeProjectId, activeApp, projectTitle, aspectRatio, clips, drawingStrokes, savedProjects]);

  useEffect(() => {
    let animId: number;

    if (isPlaying) {
      const loop = (time: number) => {
        if (lastTimeRef.current !== null) {
          const deltaSec = (time - lastTimeRef.current) / 1000;
          setCurrentTime((prev) => {
            const next = prev + deltaSec;
            if (next >= sequenceDuration) {
              return 0;
            }
            return next;
          });
        }
        lastTimeRef.current = time;
        animId = requestAnimationFrame(loop);
      };

      animId = requestAnimationFrame(loop);
    } else {
      lastTimeRef.current = null;
    }

    return () => {
      cancelAnimationFrame(animId);
    };
  }, [isPlaying, sequenceDuration]);

  useEffect(() => {
    return () => {
      kromaAudio.stop();
    };
  }, []);

  const togglePlay = useCallback(() => {
    setIsPlaying((prev) => {
      const next = !prev;
      if (next) {
        kromaAudio.prime();
        kromaAudio.syncTimeline(clips, currentTime, true, masterVolume);
      } else {
        kromaAudio.syncTimeline(clips, currentTime, false, masterVolume);
      }
      return next;
    });
  }, [clips, currentTime, masterVolume]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.code === 'KeyK') {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
        return;
      }

      if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement).tagName)) {
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.code === 'KeyC') {
        if (selectedClipId) {
          e.preventDefault();
          const target = clips.find((c) => c.id === selectedClipId);
          if (target) setClipboardClip(target);
        }
      } else if ((e.ctrlKey || e.metaKey) && e.code === 'KeyV') {
        if (clipboardClip) {
          e.preventDefault();
          handlePasteClip();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.code === 'KeyD') {
        if (selectedClipId) {
          e.preventDefault();
          handleDuplicateClip(selectedClipId);
        }
      } else if (e.code === 'Space') {
        if (activeApp === 'photo') return;
        e.preventDefault();
        togglePlay();
      } else if (e.code === 'KeyC') {
        if (activeApp === 'photo') return;
        if (selectedClipId) {
          handleSplitClip(selectedClipId, currentTime);
        }
      } else if (e.code === 'KeyB') {
        setActiveTool((t) => (t === 'brush' ? 'select' : 'brush'));
      } else if (e.code === 'KeyV' || e.code === 'Escape') {
        setActiveTool('select');
        setContextMenu(null);
      } else if (e.code === 'KeyT') {
        setActiveTool('transform');
      } else if (e.code === 'Delete' || e.code === 'Backspace') {
        if (selectedClipId) {
          handleDeleteClip(selectedClipId);
        }
      } else if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && e.code === 'KeyY') {
        e.preventDefault();
        handleRedo();
      } else if (e.code === 'Home') {
        e.preventDefault();
        setCurrentTime(0);
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        setCurrentTime((prev) => Math.max(0, prev - 1 / 30));
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        setCurrentTime((prev) => Math.min(sequenceDuration, prev + 1 / 30));
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeApp, togglePlay, selectedClipId, currentTime, sequenceDuration, historyIndex, history, clips, clipboardClip]);

  const getTargetClipId = useCallback((): string | null => {
    if (selectedClipId && clips.some((c) => c.id === selectedClipId)) {
      return selectedClipId;
    }
    const activeAtPlayhead = clips.find(
      (c) => c.trackId !== 'audio' && currentTime >= c.start && currentTime <= c.start + c.duration
    );
    if (activeAtPlayhead) return activeAtPlayhead.id;
    return clips[0]?.id || null;
  }, [selectedClipId, clips, currentTime]);

  const handleUpdateColorGrade = (clipId: string, cg: Partial<ColorGrading>) => {
    setClips((prev) => {
      const next = prev.map((c) =>
        c.id === clipId ? { ...c, colorGrade: { ...c.colorGrade, ...cg } } : c
      );
      pushHistory(next);
      return next;
    });
  };

  const handleUpdateTransform = (clipId: string, t: Partial<Transform>) => {
    setClips((prev) =>
      prev.map((c) =>
        c.id === clipId ? { ...c, transform: { ...c.transform, ...t } } : c
      )
    );
  };

  const handleUpdateClipTransformDelta = (clipId: string, deltaX: number, deltaY: number) => {
    setClips((prev) =>
      prev.map((c) =>
        c.id === clipId
          ? {
              ...c,
              transform: {
                ...c.transform,
                x: c.transform.x + deltaX,
                y: c.transform.y + deltaY,
              },
            }
          : c
      )
    );
  };

  const handleUpdateTextConfig = (clipId: string, tc: Partial<TextLayer>) => {
    setClips((prev) => {
      const next = prev.map((c) => {
        if (c.id !== clipId || !c.textConfig) return c;
        return {
          ...c,
          textConfig: { ...c.textConfig, ...tc },
        };
      });
      pushHistory(next);
      return next;
    });
  };

  const handleUpdateShapeConfig = (clipId: string, sc: Partial<ShapeConfig>) => {
    setClips((prev) => {
      const next = prev.map((c) => {
        if (c.id !== clipId || !c.shapeConfig) return c;
        return {
          ...c,
          shapeConfig: { ...c.shapeConfig, ...sc },
        };
      });
      pushHistory(next);
      return next;
    });
  };

  const handleUpdateShapeConfigLive = (clipId: string, sc: Partial<ShapeConfig>) => {
    setClips((prev) =>
      prev.map((c) =>
        c.id === clipId && c.shapeConfig
          ? { ...c, shapeConfig: { ...c.shapeConfig, ...sc } }
          : c
      )
    );
  };

  const handleUpdateBackdropConfig = (clipId: string, bc: Partial<BackdropConfig>) => {
    setClips((prev) => {
      const next = prev.map((c) => {
        if (c.id !== clipId || !c.backdropConfig) return c;
        return {
          ...c,
          backdropConfig: { ...c.backdropConfig, ...bc },
        };
      });
      pushHistory(next);
      return next;
    });
  };

  const handleUpdateClipMeta = (clipId: string, meta: Partial<KromaClip>) => {
    setClips((prev) =>
      prev.map((c) => {
        if (c.id === clipId) return { ...c, ...meta };
        if (c.id === `${clipId}-audio` && typeof meta.muted === 'boolean') {
          return { ...c, muted: meta.muted };
        }
        return c;
      })
    );
  };

  const getCutoutCacheKey = (
    clipId: string,
    sourceUrl: string,
    settings: BackgroundRemovalSettings
  ) => {
    const quality = settings.aiQuality || 'hd';
    const srcSig = `${sourceUrl.slice(0, 64)}:${sourceUrl.length}`;
    const fh = settings.fillHoles === false ? 0 : 1;
    if (settings.mode === 'ai') {
      return `${clipId}::ai::${quality}::${srcSig}`;
    }
    if (settings.mode === 'color') {
      return `${clipId}::color::${settings.targetColor}::${settings.tolerance}::${settings.globalMatch ? 1 : 0}::${fh}::${srcSig}`;
    }
    return `${clipId}::${settings.mode}::${quality}::${settings.tolerance}::${settings.globalMatch ? 1 : 0}::${fh}::${srcSig}`;
  };

  const handleRemoveBackground = async (
    clipId: string,
    overrideSettings?: Partial<BackgroundRemovalSettings>,
    forceRerun = false
  ) => {
    const clip = clips.find((c) => c.id === clipId);
    if (!clip || clip.kind !== 'image') return;
    const sourceUrl = clip.originalMediaUrl || clip.mediaUrl;
    if (!sourceUrl) return;

    const nextSettings: BackgroundRemovalSettings = {
      ...DEFAULT_BG_REMOVAL_SETTINGS,
      ...clip.bgRemovalSettings,
      ...overrideSettings,
    };

    const cacheKey = getCutoutCacheKey(clipId, sourceUrl, nextSettings);

    setBgError(null);
    setBgProcessingClipId(clipId);

    try {
      // If polishing an existing cutout (edge shift / softness / halo cleanup / fill holes),
      // skip re-running AI or flood-fill and polish directly from the cached raw cutout.
      const cachedRaw = !forceRerun
        ? aiCutoutCacheRef.current.get(cacheKey)
        : undefined;

      if (cachedRaw) {
        setBgProgress({ label: 'Refining cutout...', percent: 85 });
        const shouldFillHoles =
          nextSettings.globalMatch && nextSettings.lastStrategy !== 'ai'
            ? false
            : nextSettings.fillHoles !== false;
        const preserveSharpEdges =
          nextSettings.lastStrategy === 'logo' || nextSettings.lastStrategy === 'color';

        const polished = await applyCutoutEdgePolish(
          cachedRaw,
          nextSettings.feather,
          nextSettings.edgeCleanup,
          nextSettings.edgeShift || 0,
          {
            originalUrl: sourceUrl,
            fillHoles: shouldFillHoles,
            preserveSharpEdges,
          }
        );
        setClips((prev) => {
          const next = prev.map((c) =>
            c.id === clipId
              ? {
                  ...c,
                  originalMediaUrl: sourceUrl,
                  mediaUrl: polished,
                  backgroundRemoved: true,
                  bgRemovalSettings: nextSettings,
                }
              : c
          );
          pushHistory(next);
          return next;
        });
        return;
      }

      if (nextSettings.mode === 'ai' || nextSettings.mode === 'smart') {
        setBgProgress({
          label:
            nextSettings.mode === 'smart'
              ? 'Analyzing image edges...'
              : 'Starting AI engine...',
          percent: 5,
        });
      } else {
        setBgProgress(null);
      }

      const result = await removeImageBackground(
        sourceUrl,
        nextSettings,
        1800,
        nextSettings.mode === 'ai' || nextSettings.mode === 'smart'
          ? (p) => setBgProgress(p)
          : undefined
      );

      if (result.rawCutoutUrl) {
        aiCutoutCacheRef.current.set(cacheKey, result.rawCutoutUrl);
      }

      const savedSettings: BackgroundRemovalSettings = {
        ...nextSettings,
        lastStrategy: result.usedStrategy,
        targetColor:
          result.usedStrategy === 'logo' ? result.detectedColor : nextSettings.targetColor,
      };
      setClips((prev) => {
        const next = prev.map((c) =>
          c.id === clipId
            ? {
                ...c,
                originalMediaUrl: sourceUrl,
                mediaUrl: result.dataUrl,
                backgroundRemoved: true,
                bgRemovalSettings: savedSettings,
              }
            : c
        );
        pushHistory(next);
        return next;
      });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Could not remove background for this image.';
      setBgError(
        (nextSettings.mode === 'ai' || nextSettings.mode === 'smart') &&
          /fetch|network|load|failed/i.test(msg)
          ? 'Could not download the AI model. Check your internet connection once (or use Logo / Color mode offline).'
          : msg
      );
    } finally {
      setBgProcessingClipId((cur) => (cur === clipId ? null : cur));
      setBgProgress(null);
    }
  };

  const handleRestoreBackground = (clipId: string) => {
    setBgError(null);
    setCompareClipId(null);
    setClips((prev) => {
      const next = prev.map((c) =>
        c.id === clipId && c.originalMediaUrl
          ? {
              ...c,
              mediaUrl: c.originalMediaUrl,
              backgroundRemoved: false,
            }
          : c
      );
      pushHistory(next);
      return next;
    });
  };

  const handleSaveCutoutTouchUp = (clipId: string, newCutoutDataUrl: string) => {
    const target = clips.find((c) => c.id === clipId);
    if (!target) return;
    const sourceUrl = target.originalMediaUrl || target.mediaUrl;
    const activeSettings: BackgroundRemovalSettings = {
      ...DEFAULT_BG_REMOVAL_SETTINGS,
      ...target.bgRemovalSettings,
    };
    aiCutoutCacheRef.current.set(
      getCutoutCacheKey(clipId, sourceUrl, activeSettings),
      newCutoutDataUrl
    );
    setClips((prev) => {
      const next = prev.map((c) =>
        c.id === clipId
          ? {
              ...c,
              originalMediaUrl: sourceUrl,
              mediaUrl: newCutoutDataUrl,
              backgroundRemoved: true,
            }
          : c
      );
      pushHistory(next);
      return next;
    });
  };

  const handleAddClip = (clipData: Partial<KromaClip>) => {
    const newId = `clip-${Date.now()}`;
    const isOverlayImage = clipData.trackId === 'v2' && (clipData.kind === 'image' || clipData.kind === 'video');
    const newClip: KromaClip = {
      id: newId,
      name: clipData.name || 'New Clip',
      kind: clipData.kind || 'image',
      trackId: clipData.trackId || 'v1',
      start: currentTime,
      duration: clipData.duration || 4.5,
      trimStart: clipData.trimStart ?? 0,
      speed: clipData.speed ?? 1,
      mediaUrl: clipData.mediaUrl || '',
      volume: clipData.volume ?? 1,
      muted: clipData.muted ?? false,
      colorGrade: {
        exposure: 0,
        contrast: 0,
        highlights: 0,
        shadows: 0,
        temperature: 0,
        tint: 0,
        saturation: 0,
        vibrance: 0,
        vignette: 0,
        grain: 0,
        sharpness: 0,
        halation: 0,
        bloom: 0,
        chromaticAberration: 0,
        lut: 'none',
        ...clipData.colorGrade,
      },
      transform: {
        x: 0,
        y: 0,
        scale: isOverlayImage ? 0.48 : 1,
        rotation: 0,
        opacity: 1,
        flipX: false,
        flipY: false,
        blendMode: 'source-over',
        cornerRadius: isOverlayImage ? 16 : 0,
        motionEffect: 'none',
        fadeIn: 0,
        fadeOut: 0,
        ...clipData.transform,
      },
      textConfig: clipData.textConfig,
      shapeConfig: clipData.shapeConfig,
      backdropConfig: clipData.backdropConfig,
      keyframes: clipData.keyframes,
      easing: clipData.easing,
      animationLoop: clipData.animationLoop,
    };

    const isRealVideoWithMedia =
      newClip.kind === 'video' &&
      Boolean(newClip.mediaUrl) &&
      !/\.(png|jpe?g|webp|gif|svg|bmp|avif)(\?.*)?$/i.test(newClip.mediaUrl);

    const companionAudioClip: KromaClip | null = isRealVideoWithMedia
      ? {
          id: `${newId}-audio`,
          name: `${newClip.name} (Audio)`,
          kind: 'audio',
          trackId: 'audio',
          start: newClip.start,
          duration: newClip.duration,
          trimStart: newClip.trimStart,
          speed: newClip.speed,
          mediaUrl: newClip.mediaUrl,
          volume: 1,
          muted: false,
          colorGrade: {
            exposure: 0,
            contrast: 0,
            highlights: 0,
            shadows: 0,
            temperature: 0,
            tint: 0,
            saturation: 0,
            vibrance: 0,
            vignette: 0,
            grain: 0,
            sharpness: 0,
            halation: 0,
            bloom: 0,
            chromaticAberration: 0,
            lut: 'none',
          },
          transform: {
            x: 0,
            y: 0,
            scale: 1,
            rotation: 0,
            opacity: 1,
            flipX: false,
            flipY: false,
            fadeIn: 0,
            fadeOut: 0,
          },
        }
      : null;

    const isRealAudioClip = newClip.kind === 'audio' && Boolean(newClip.mediaUrl);

    setClips((prev) => {
      const base =
        isRealVideoWithMedia || isRealAudioClip
          ? prev.filter((c) => c.id !== 'clip-audio-ambient')
          : prev;
      const next = companionAudioClip
        ? [...base, newClip, companionAudioClip]
        : [...base, newClip];
      pushHistory(next);
      return next;
    });
    setSelectedClipId(newId);
    if (isMobileLayout) {
      setMobileSheet(null);
      showToast(`Added "${newClip.name}"`);
    }
  };

  const handleSplitClip = (clipId: string, splitTime: number) => {
    const clip = clips.find((c) => c.id === clipId);
    if (!clip) return;
    if (splitTime <= clip.start || splitTime >= clip.start + clip.duration) return;

    const firstDuration = splitTime - clip.start;
    const secondDuration = clip.duration - firstDuration;

    const firstClip: KromaClip = {
      ...clip,
      duration: firstDuration,
    };

    const secondClip: KromaClip = {
      ...clip,
      id: `clip-${Date.now()}`,
      name: `${clip.name} (2)`,
      start: splitTime,
      duration: secondDuration,
      trimStart: clip.trimStart + firstDuration,
    };

    setClips((prev) => {
      const filtered = prev.filter((c) => c.id !== clipId);
      const next = [...filtered, firstClip, secondClip];
      pushHistory(next);
      return next;
    });
    setSelectedClipId(secondClip.id);
  };

  const handleDuplicateClip = (clipId: string) => {
    const clip = clips.find((c) => c.id === clipId);
    if (!clip) return;

    const duplicated: KromaClip = {
      ...clip,
      id: `clip-${Date.now()}`,
      name: `${clip.name} (copy)`,
      start: clip.start + clip.duration + 0.2,
      textConfig: clip.textConfig ? { ...clip.textConfig } : undefined,
      shapeConfig: clip.shapeConfig ? { ...clip.shapeConfig } : undefined,
      backdropConfig: clip.backdropConfig ? { ...clip.backdropConfig } : undefined,
      keyframes: clip.keyframes ? clip.keyframes.map((k) => ({ ...k })) : undefined,
    };

    setClips((prev) => {
      const next = [...prev, duplicated];
      pushHistory(next);
      return next;
    });
    setSelectedClipId(duplicated.id);
  };

  const handleDeleteClip = (clipId: string) => {
    setClips((prev) => {
      const next = prev.filter((c) => c.id !== clipId);
      pushHistory(next);
      return next;
    });
    if (selectedClipId === clipId) {
      setSelectedClipId(null);
    }
  };

  const handleSetClipSpeed = (clipId: string, newSpeed: number) => {
    setClips((prev) =>
      prev.map((c) => {
        if (c.id !== clipId) return c;
        const speedRatio = c.speed / newSpeed;
        return {
          ...c,
          speed: newSpeed,
          duration: Math.max(0.5, c.duration * speedRatio),
        };
      })
    );
  };

  const handleMoveClip = (clipId: string, newStart: number) => {
    setClips((prev) =>
      prev.map((c) => {
        if (c.id === clipId) return { ...c, start: newStart };
        if (c.id === `${clipId}-audio`) return { ...c, start: newStart };
        return c;
      })
    );
  };

  const handleTrimClip = (clipId: string, edge: 'left' | 'right', deltaSec: number) => {
    setClips((prev) =>
      prev.map((c) => {
        if (c.id !== clipId && c.id !== `${clipId}-audio`) return c;
        if (edge === 'left') {
          const maxShift = c.duration - 0.4;
          const clamped = Math.max(-c.start, Math.min(maxShift, deltaSec));
          return {
            ...c,
            start: Number((c.start + clamped).toFixed(2)),
            duration: Number((c.duration - clamped).toFixed(2)),
            trimStart: Math.max(0, Number((c.trimStart + clamped).toFixed(2))),
          };
        }
        return {
          ...c,
          duration: Math.max(0.4, Number((c.duration + deltaSec).toFixed(2))),
        };
      })
    );
  };

  const handleToggleLayerHidden = (clipId: string) => {
    setClips((prev) => {
      const next = prev.map((c) => (c.id === clipId ? { ...c, hidden: !c.hidden } : c));
      pushHistory(next);
      return next;
    });
  };

  const handleReorderLayer = (clipId: string, direction: 'up' | 'down') => {
    const trackWeight: Record<string, number> = { v1: 100, v2: 200, text: 300, audio: 0 };
    setClips((prev) => {
      const visual = prev
        .filter((c) => c.kind !== 'audio' && c.kind !== 'video')
        .sort((a, b) => {
          const wa = typeof a.zIndex === 'number' ? a.zIndex : trackWeight[a.trackId] ?? 100;
          const wb = typeof b.zIndex === 'number' ? b.zIndex : trackWeight[b.trackId] ?? 100;
          return wa - wb;
        });

      const idx = visual.findIndex((c) => c.id === clipId);
      if (idx === -1) return prev;
      const targetIdx = direction === 'up' ? idx + 1 : idx - 1;
      if (targetIdx < 0 || targetIdx >= visual.length) return prev;

      const reordered = [...visual];
      const [moved] = reordered.splice(idx, 1);
      reordered.splice(targetIdx, 0, moved);

      const zMap = new Map<string, number>();
      reordered.forEach((c, i) => zMap.set(c.id, (i + 1) * 10));

      const next = prev.map((c) => (zMap.has(c.id) ? { ...c, zIndex: zMap.get(c.id) } : c));
      pushHistory(next);
      return next;
    });
  };

  const handleBringToFront = (clipId: string) => {
    const trackWeight: Record<string, number> = { v1: 100, v2: 200, text: 300, audio: 0 };
    setClips((prev) => {
      const maxZ = prev.reduce((max, c) => {
        const w = typeof c.zIndex === 'number' ? c.zIndex : trackWeight[c.trackId] ?? 100;
        return Math.max(max, w);
      }, 100);
      const next = prev.map((c) => (c.id === clipId ? { ...c, zIndex: maxZ + 10 } : c));
      pushHistory(next);
      return next;
    });
  };

  const handleSendToBack = (clipId: string) => {
    const trackWeight: Record<string, number> = { v1: 100, v2: 200, text: 300, audio: 0 };
    setClips((prev) => {
      const minZ = prev.reduce((min, c) => {
        if (c.kind === 'audio' || c.kind === 'backdrop') return min;
        const w = typeof c.zIndex === 'number' ? c.zIndex : trackWeight[c.trackId] ?? 100;
        return Math.min(min, w);
      }, 100);
      const next = prev.map((c) => (c.id === clipId ? { ...c, zIndex: minZ - 10 } : c));
      pushHistory(next);
      return next;
    });
  };

  const handleCopyClip = (clipId: string) => {
    const found = clips.find((c) => c.id === clipId);
    if (found) setClipboardClip(found);
  };

  const handlePasteClip = () => {
    if (!clipboardClip) return;
    const newId = `clip-${Date.now()}`;
    const pasted: KromaClip = {
      ...clipboardClip,
      id: newId,
      name: `${clipboardClip.name} (copy)`,
      start: activeApp === 'photo' ? 0 : currentTime,
      transform: {
        ...clipboardClip.transform,
        x: clipboardClip.transform.x + 28,
        y: clipboardClip.transform.y + 28,
      },
      textConfig: clipboardClip.textConfig ? { ...clipboardClip.textConfig } : undefined,
      shapeConfig: clipboardClip.shapeConfig ? { ...clipboardClip.shapeConfig } : undefined,
      backdropConfig: clipboardClip.backdropConfig ? { ...clipboardClip.backdropConfig } : undefined,
      keyframes: clipboardClip.keyframes ? clipboardClip.keyframes.map((k) => ({ ...k })) : undefined,
    };
    setClips((prev) => {
      const next = [...prev, pasted];
      pushHistory(next);
      return next;
    });
    setSelectedClipId(newId);
  };

  const handleResetClipTransform = (clipId: string) => {
    handleUpdateTransform(clipId, {
      x: 0,
      y: 0,
      scale: 1,
      rotation: 0,
      opacity: 1,
      flipX: false,
      flipY: false,
      cropTop: 0,
      cropRight: 0,
      cropBottom: 0,
      cropLeft: 0,
    });
  };

  const handleAddPhotoFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    Array.from(files).forEach((file) => {
      if (!file.type.startsWith('image/')) return;
      const objectUrl = URL.createObjectURL(file);
      const clipName = file.name.replace(/\.[^/.]+$/, '').substring(0, 24) || 'Photo Layer';
      handleAddClip({
        name: clipName,
        kind: 'image',
        trackId: 'v2',
        duration: 12.0,
        mediaUrl: objectUrl,
      });
    });
  };

  const handleAddQuickPhotoLayer = (kind: 'text' | 'shape') => {
    if (kind === 'text') {
      handleAddClip({
        name: 'Text Layer',
        kind: 'text',
        trackId: 'text',
        duration: 12.0,
        textConfig: {
          text: 'TITLE',
          fontFamily: 'Plus Jakarta Sans',
          fontSize: 72,
          fontWeight: '700',
          color: '#FFFFFF',
          strokeColor: '#000000',
          strokeWidth: 0,
          glow: 0,
          glowColor: '#000000',
          shadowBlur: 18,
          shadowColor: 'rgba(0,0,0,0.65)',
          textAlign: 'center',
          animation: 'none',
        },
      });
    } else {
      handleAddClip({
        name: 'Accent Shape',
        kind: 'shape',
        trackId: 'v2',
        duration: 12.0,
        shapeConfig: {
          shape: 'rounded_card',
          width: 420,
          height: 220,
          fillColor: '#FFFFFF',
          fillOpacity: 0.14,
          strokeColor: '#FFFFFF',
          strokeWidth: 2,
          cornerRadius: 24,
        },
      });
    }
  };

  const handleApplyLutToSelected = (lutId: string) => {
    const targetId = getTargetClipId();
    const lut = FILM_LUTS.find((l) => l.id === lutId);
    if (!lut) return;
    if (!targetId) {
      if (isMobileLayout) showToast('Import media first');
      return;
    }
    handleUpdateColorGrade(targetId, lut.settings);
    setSelectedClipId(targetId);
    if (isMobileLayout) showToast(`Filter: ${lut.name}`);
  };

  const handleApplyFxToSelected = (settings: Partial<ColorGrading>) => {
    const targetId = getTargetClipId();
    if (!targetId) {
      if (isMobileLayout) showToast('Import media first');
      return;
    }
    handleUpdateColorGrade(targetId, settings);
    setSelectedClipId(targetId);
    if (isMobileLayout) showToast('Effect applied');
  };

  const handleAddKeyframeAtPlayhead = (clipId: string) => {
    setClips((prev) => {
      const next = prev.map((clip) => {
        if (clip.id !== clipId) return clip;
        const localTime = Number(
          Math.max(0, Math.min(clip.duration, currentTime - clip.start)).toFixed(2)
        );
        const existing = clip.keyframes || [];
        const evaluated = evaluateKeyframes(
          existing,
          localTime,
          clip.duration,
          clip.easing || 'ease-in-out',
          Boolean(clip.animationLoop)
        );

        const baseValues = evaluated || {
          x: clip.transform.x,
          y: clip.transform.y,
          scale: clip.transform.scale,
          rotation: clip.transform.rotation,
          opacity: clip.transform.opacity,
          blur: 0,
        };

        const nearIdx = existing.findIndex((kf) => Math.abs(kf.time - localTime) < 0.06);
        let updatedKeyframes: Keyframe[];
        if (nearIdx >= 0) {
          updatedKeyframes = existing.map((kf, idx) =>
            idx === nearIdx
              ? {
                  ...kf,
                  x: Math.round(baseValues.x),
                  y: Math.round(baseValues.y),
                  scale: Number(baseValues.scale.toFixed(2)),
                  rotation: Math.round(baseValues.rotation),
                  opacity: Number(baseValues.opacity.toFixed(2)),
                  blur: Number((baseValues.blur || 0).toFixed(1)),
                }
              : kf
          );
        } else {
          const newKf: Keyframe = {
            id: `kf-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
            time: localTime,
            x: Math.round(baseValues.x),
            y: Math.round(baseValues.y),
            scale: Number(baseValues.scale.toFixed(2)),
            rotation: Math.round(baseValues.rotation),
            opacity: Number(baseValues.opacity.toFixed(2)),
            blur: Number((baseValues.blur || 0).toFixed(1)),
          };
          updatedKeyframes = [...existing, newKf].sort((a, b) => a.time - b.time);
        }

        return {
          ...clip,
          keyframes: updatedKeyframes,
          easing: clip.easing || 'ease-in-out',
        };
      });
      pushHistory(next);
      return next;
    });
  };

  const handleUpdateKeyframe = (
    clipId: string,
    keyframeId: string,
    patch: Partial<Keyframe>
  ) => {
    setClips((prev) =>
      prev.map((clip) => {
        if (clip.id !== clipId || !clip.keyframes) return clip;
        const nextKfs = clip.keyframes
          .map((kf) => (kf.id === keyframeId ? { ...kf, ...patch } : kf))
          .sort((a, b) => a.time - b.time);
        return { ...clip, keyframes: nextKfs };
      })
    );
  };

  const handleDeleteKeyframe = (clipId: string, keyframeId: string) => {
    setClips((prev) => {
      const next = prev.map((clip) => {
        if (clip.id !== clipId || !clip.keyframes) return clip;
        return {
          ...clip,
          keyframes: clip.keyframes.filter((kf) => kf.id !== keyframeId),
        };
      });
      pushHistory(next);
      return next;
    });
  };

  const handleApplyQuickKeyframePattern = (
    clipId: string,
    pattern: 'slide' | 'zoom' | 'spin' | 'float' | 'clear'
  ) => {
    setClips((prev) => {
      const next = prev.map((clip) => {
        if (clip.id !== clipId) return clip;
        const d = Math.max(0.5, clip.duration);
        const ts = Date.now();
        const baseScale = clip.transform.scale || 1;
        const baseX = clip.transform.x || 0;
        const baseY = clip.transform.y || 0;

        if (pattern === 'clear') {
          return {
            ...clip,
            keyframes: [],
            animationLoop: false,
          };
        }

        if (pattern === 'slide') {
          return {
            ...clip,
            easing: 'ease-out' as const,
            animationLoop: false,
            keyframes: [
              { id: `kf-${ts}-1`, time: 0, x: baseX - 180, y: baseY, scale: baseScale, rotation: 0, opacity: 0, blur: 6 },
              { id: `kf-${ts}-2`, time: Number(Math.min(1.1, d * 0.45).toFixed(2)), x: baseX, y: baseY, scale: baseScale, rotation: 0, opacity: 1, blur: 0 },
            ],
          };
        }

        if (pattern === 'zoom') {
          return {
            ...clip,
            easing: 'spring' as const,
            animationLoop: false,
            keyframes: [
              { id: `kf-${ts}-1`, time: 0, x: baseX, y: baseY, scale: Number((baseScale * 0.5).toFixed(2)), rotation: 0, opacity: 0, blur: 8 },
              { id: `kf-${ts}-2`, time: Number(Math.min(1.0, d * 0.4).toFixed(2)), x: baseX, y: baseY, scale: baseScale, rotation: 0, opacity: 1, blur: 0 },
            ],
          };
        }

        if (pattern === 'spin') {
          return {
            ...clip,
            easing: 'ease-out' as const,
            animationLoop: false,
            keyframes: [
              { id: `kf-${ts}-1`, time: 0, x: baseX, y: baseY, scale: Number((baseScale * 0.45).toFixed(2)), rotation: -180, opacity: 0, blur: 4 },
              { id: `kf-${ts}-2`, time: Number(Math.min(1.2, d * 0.5).toFixed(2)), x: baseX, y: baseY, scale: baseScale, rotation: 0, opacity: 1, blur: 0 },
            ],
          };
        }

        // 'float'
        return {
          ...clip,
          easing: 'ease-in-out' as const,
          animationLoop: true,
          keyframes: [
            { id: `kf-${ts}-1`, time: 0, x: baseX, y: baseY - 16, scale: baseScale, rotation: -1, opacity: 1, blur: 0 },
            { id: `kf-${ts}-2`, time: Number((d * 0.5).toFixed(2)), x: baseX, y: baseY + 16, scale: Number((baseScale * 1.04).toFixed(2)), rotation: 1, opacity: 1, blur: 0 },
          ],
        };
      });
      pushHistory(next);
      return next;
    });
  };

  const handleApplyAnimationPreset = (preset: AnimationPresetItem) => {
    const targetId = getTargetClipId();
    if (!targetId) {
      if (isMobileLayout) showToast('Import media first');
      return;
    }
    setSelectedClipId(targetId);
    if (isMobileLayout) showToast(`Motion: ${preset.name}`);

    setClips((prev) => {
      const next = prev.map((clip) => {
        if (clip.id !== targetId) return clip;
        const ts = Date.now();
        const convertedKeyframes: Keyframe[] | undefined = preset.keyframes
          ? preset.keyframes.map((f, idx) => ({
              id: `kf-${ts}-${idx}`,
              time: Number((f.progress * clip.duration).toFixed(2)),
              x: f.x,
              y: f.y,
              scale: f.scale,
              rotation: f.rotation,
              opacity: f.opacity,
              blur: f.blur || 0,
            }))
          : preset.category === 'Kinetic'
          ? []
          : clip.keyframes;

        return {
          ...clip,
          keyframes: convertedKeyframes,
          easing: preset.easing ?? clip.easing ?? 'ease-in-out',
          animationLoop: preset.loop ?? false,
          transform: {
            ...clip.transform,
            motionEffect: preset.motionEffect ?? clip.transform.motionEffect,
            fadeIn: preset.fadeIn ?? clip.transform.fadeIn,
            fadeOut: preset.fadeOut ?? clip.transform.fadeOut,
          },
          textConfig:
            clip.kind === 'text' && clip.textConfig && preset.textAnimation
              ? { ...clip.textConfig, animation: preset.textAnimation }
              : clip.textConfig,
        };
      });
      pushHistory(next);
      return next;
    });
  };

  const handleApplyCustomAnimation = (preset: CustomAnimationPreset) => {
    const targetId = getTargetClipId();
    if (!targetId) {
      if (isMobileLayout) showToast('Import media first');
      return;
    }
    setSelectedClipId(targetId);
    if (isMobileLayout) showToast(`Motion: ${preset.name}`);

    setClips((prev) => {
      const next = prev.map((clip) => {
        if (clip.id !== targetId) return clip;
        const ts = Date.now();
        const keyframes: Keyframe[] = preset.frames.map((f, idx) => ({
          id: `kf-${ts}-${idx}`,
          time: Number((f.progress * clip.duration).toFixed(2)),
          x: f.x,
          y: f.y,
          scale: f.scale,
          rotation: f.rotation,
          opacity: f.opacity,
          blur: f.blur || 0,
        }));
        return {
          ...clip,
          keyframes,
          easing: preset.easing,
          animationLoop: preset.loop,
        };
      });
      pushHistory(next);
      return next;
    });
  };

  const handleSaveCustomAnimationPreset = (name: string, clip: KromaClip) => {
    if (!clip.keyframes || clip.keyframes.length < 2) return;
    const duration = Math.max(0.5, clip.duration);
    const sorted = [...clip.keyframes].sort((a, b) => a.time - b.time);
    const preset: CustomAnimationPreset = {
      id: `custom-anim-${Date.now()}`,
      name: name.trim() || 'Custom Motion',
      easing: clip.easing || 'ease-in-out',
      loop: Boolean(clip.animationLoop),
      frames: sorted.map((kf) => ({
        progress: Number(Math.max(0, Math.min(1, kf.time / duration)).toFixed(3)),
        x: kf.x,
        y: kf.y,
        scale: kf.scale,
        rotation: kf.rotation,
        opacity: kf.opacity,
        blur: kf.blur || 0,
      })),
    };

    setCustomAnimationPresets((prev) => {
      const next = [preset, ...prev];
      try {
        localStorage.setItem(CUSTOM_ANIMATIONS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  };

  const handleDeleteCustomAnimation = (id: string) => {
    setCustomAnimationPresets((prev) => {
      const next = prev.filter((item) => item.id !== id);
      try {
        localStorage.setItem(CUSTOM_ANIMATIONS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  };

  const handleInitCustomKeyframes = () => {
    const targetId = getTargetClipId();
    if (!targetId) {
      if (isMobileLayout) showToast('Import media first');
      return;
    }
    setSelectedClipId(targetId);
    setShowInspector(true);
    setRequestedInspectorTab('animate');
    if (isMobileLayout) {
      setMobileSheet('inspector');
    }

    const target = clips.find((c) => c.id === targetId);
    if (target && (!target.keyframes || target.keyframes.length === 0)) {
      handleApplyQuickKeyframePattern(targetId, 'slide');
    }
  };

  const configureWorkspaceForApp = (appId: StudioAppId) => {
    setActiveApp(appId);
    setIsPlaying(false);
    kromaAudio.stop();
    setMobileSheet(null);
    if (appId === 'mobile') {
      return;
    }
    setShowInspector(true);
    if (appId === 'photo') {
      setRequestedRailTab('media');
      setRequestedInspectorTab('color');
    } else if (appId === 'effect') {
      setRequestedRailTab('fx');
      setRequestedInspectorTab('animate');
    } else {
      setRequestedRailTab('media');
      setRequestedInspectorTab('color');
    }
  };

  const handleLaunchApp = (appId: StudioAppId) => {
    setIsLauncherOpen(false);
    configureWorkspaceForApp(appId);
    if (appId === 'mobile') {
      setScreen('editor');
      return;
    }
    // Always open the Projects Screen for Kroma Video, Effects, and Photo
    setScreen('projects');
  };

  const handleAddProject = (appId: Exclude<StudioAppId, 'mobile'>) => {
    const newProj = createNewProject(appId, 'Untitled Project');
    setSavedProjects((prev) => upsertProject(prev, newProj));
    setActiveProjectId(newProj.id);
    setProjectTitle(newProj.title);
    setAspectRatio(newProj.aspectRatio);
    setClips([]);
    setDrawingStrokes([]);
    setHistory([[]]);
    setHistoryIndex(0);
    setSelectedClipId(null);
    setCurrentTime(0);
    configureWorkspaceForApp(appId);
    setScreen('editor');
  };

  const handleOpenProject = (project: KromaProject) => {
    setActiveProjectId(project.id);
    setProjectTitle(project.title);
    setAspectRatio(project.aspectRatio);
    setClips(project.clips);
    setDrawingStrokes(project.drawingStrokes || []);
    setHistory([project.clips]);
    setHistoryIndex(0);
    setSelectedClipId(project.clips.find((c) => c.kind !== 'audio')?.id || null);
    setCurrentTime(0);
    configureWorkspaceForApp(project.appId);
    setScreen('editor');
  };

  const handleDeleteProject = (projectId: string) => {
    setSavedProjects((prev) => removeProject(prev, projectId));
    if (activeProjectId === projectId) {
      setActiveProjectId(null);
    }
  };

  const handleAddDrawingPoint = (x: number, y: number, isNewStroke: boolean) => {
    if (isNewStroke) {
      const newStroke: DrawingStroke = {
        id: `stroke-${Date.now()}`,
        points: [{ x, y }],
        color: brushColor,
        size: brushSize,
        opacity: 0.9,
      };
      setDrawingStrokes((prev) => [...prev, newStroke]);
    } else {
      setDrawingStrokes((prev) => {
        if (prev.length === 0) return prev;
        const last = prev[prev.length - 1];
        const updated = {
          ...last,
          points: [...last.points, { x, y }],
        };
        return [...prev.slice(0, prev.length - 1), updated];
      });
    }
  };

  const visibleClips =
    activeApp === 'photo'
      ? clips.filter((c) => c.kind !== 'audio' && c.kind !== 'video')
      : clips;

  const canvasPreviewClips = compareClipId
    ? visibleClips.map((c) =>
        c.id === compareClipId && c.originalMediaUrl
          ? { ...c, mediaUrl: c.originalMediaUrl, backgroundRemoved: false }
          : c
      )
    : visibleClips;

  const selectedClip = visibleClips.find((c) => c.id === selectedClipId) || null;
  const touchUpClip = touchUpClipId ? clips.find((c) => c.id === touchUpClipId) || null : null;

  const commandItems: CommandItem[] = [
    {
      id: 'aspect-16-9',
      title: '16:9 Widescreen',
      subtitle: 'Standard horizontal video format',
      category: 'Format',
      icon: <RectangleHorizontal className="w-4 h-4" />,
      action: () => setAspectRatio('16:9'),
    },
    {
      id: 'aspect-9-16',
      title: '9:16 Vertical',
      subtitle: 'Reels, Shorts & mobile vertical canvas',
      category: 'Format',
      icon: <RectangleVertical className="w-4 h-4" />,
      action: () => setAspectRatio('9:16'),
    },
    {
      id: 'aspect-1-1',
      title: '1:1 Square',
      subtitle: 'Square social canvas',
      category: 'Format',
      icon: <Square className="w-4 h-4" />,
      action: () => setAspectRatio('1:1'),
    },
    {
      id: 'aspect-4-5',
      title: '4:5 Portrait',
      subtitle: 'Vertical editorial portrait ratio',
      category: 'Format',
      icon: <RectangleVertical className="w-4 h-4" />,
      action: () => setAspectRatio('4:5'),
    },
    {
      id: 'lut-portra',
      title: 'Kodak Portra 400',
      subtitle: 'Warm analog film tones',
      category: 'LUTs',
      icon: <Film className="w-4 h-4" />,
      action: () => handleApplyLutToSelected('portra'),
    },
    {
      id: 'lut-teal-orange',
      title: 'Blockbuster Teal & Orange',
      subtitle: 'Cool cyan shadows and warm highlights',
      category: 'LUTs',
      icon: <Film className="w-4 h-4" />,
      action: () => handleApplyLutToSelected('teal_orange'),
    },
    {
      id: 'lut-noir',
      title: 'Film Noir 1940',
      subtitle: 'High-contrast monochrome grade',
      category: 'LUTs',
      icon: <Film className="w-4 h-4" />,
      action: () => handleApplyLutToSelected('noir'),
    },
    {
      id: 'anim-custom',
      title: 'Open Keyframe Animation Studio',
      subtitle: 'Create or edit custom keyframes on the selected layer',
      category: 'Animate',
      icon: <Wand2 className="w-4 h-4" />,
      action: () => handleInitCustomKeyframes(),
    },
    {
      id: 'action-split',
      title: 'Split Clip (C)',
      subtitle: 'Split selected clip at the playhead position',
      category: 'Edit',
      icon: <Scissors className="w-4 h-4" />,
      action: () => selectedClipId && handleSplitClip(selectedClipId, currentTime),
    },
    {
      id: 'action-export',
      title: 'Export Project',
      subtitle: 'Render video or download high-res frame',
      category: 'Export',
      icon: <Download className="w-4 h-4" />,
      action: () => setIsExportOpen(true),
    },
    {
      id: 'action-launcher',
      title: 'Open App Launcher & Downloads',
      subtitle: 'Open workspaces or grab app downloads',
      category: 'View',
      icon: <Layers className="w-4 h-4" />,
      action: () => setIsLauncherOpen(true),
    },
  ];

  if (screen === 'launcher') {
    return (
      <>
        <KromaUpdateModal />
        <KromaLauncherModal
          isOpen={true}
          standalone={true}
          onClose={() => setScreen('projects')}
          onLaunchApp={handleLaunchApp}
        />
      </>
    );
  }

  if (screen === 'projects' && activeApp !== 'mobile') {
    return (
      <>
        <KromaUpdateModal />
        <KromaProjectsScreen
          appId={activeApp}
          projects={savedProjects}
          onBackToHome={() => setScreen('launcher')}
          onAddProject={() => handleAddProject(activeApp)}
          onOpenProject={handleOpenProject}
          onDeleteProject={handleDeleteProject}
        />
      </>
    );
  }

  return (
    <div className="w-screen h-[100dvh] flex flex-col bg-[#141414] text-[#EBEBEB] overflow-hidden select-none font-sans">
      <KromaUpdateModal />
      <KromaCommandPalette
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        commands={commandItems}
      />

      <KromaExportModal
        activeApp={activeApp}
        isOpen={isExportOpen}
        onClose={() => setIsExportOpen(false)}
        aspectRatio={aspectRatio}
        clips={visibleClips}
        currentTime={currentTime}
        duration={sequenceDuration}
        drawingStrokes={drawingStrokes}
      />

      <KromaLauncherModal
        isOpen={isLauncherOpen}
        onClose={() => setIsLauncherOpen(false)}
        onLaunchApp={handleLaunchApp}
      />

      {touchUpClip && (
        <KromaCutoutBrushModal
          isOpen={true}
          clipName={touchUpClip.name}
          originalUrl={touchUpClip.originalMediaUrl || touchUpClip.mediaUrl}
          cutoutUrl={touchUpClip.mediaUrl}
          onClose={() => setTouchUpClipId(null)}
          onSave={(newUrl) => handleSaveCutoutTouchUp(touchUpClip.id, newUrl)}
        />
      )}

      {contextMenu && (
        <KromaContextMenu
          menu={contextMenu}
          clip={
            contextMenu.clipId
              ? visibleClips.find((c) => c.id === contextMenu.clipId) || null
              : null
          }
          hasClipboard={Boolean(clipboardClip)}
          onClose={() => setContextMenu(null)}
          onDuplicate={handleDuplicateClip}
          onCopy={handleCopyClip}
          onPaste={handlePasteClip}
          onBringToFront={handleBringToFront}
          onSendToBack={handleSendToBack}
          onMoveLayer={handleReorderLayer}
          onCenterH={(id) => handleUpdateTransform(id, { x: 0 })}
          onCenterV={(id) => handleUpdateTransform(id, { y: 0 })}
          onFlipX={(id) => {
            const target = clips.find((c) => c.id === id);
            if (target) handleUpdateTransform(id, { flipX: !target.transform.flipX });
          }}
          onFlipY={(id) => {
            const target = clips.find((c) => c.id === id);
            if (target) handleUpdateTransform(id, { flipY: !target.transform.flipY });
          }}
          onToggleHidden={handleToggleLayerHidden}
          onResetTransform={handleResetClipTransform}
          onDelete={handleDeleteClip}
          onRemoveBg={(id) =>
            handleRemoveBackground(id, {
              mode: 'smart',
              globalMatch: false,
              fillHoles: true,
            })
          }
          onRestoreBg={handleRestoreBackground}
          onTouchUpBg={(id) => setTouchUpClipId(id)}
          onAddText={() => handleAddQuickPhotoLayer('text')}
          onOpenElements={() => {
            if (isMobileLayout) setMobileSheet('elements');
            else setRequestedRailTab('elements');
          }}
          onImportImage={() => {
            if (isMobileLayout) setMobileSheet('media');
            else setRequestedRailTab('media');
          }}
          onDeselect={() => setSelectedClipId(null)}
        />
      )}

      {isMobileLayout ? (
        <div className="flex-1 flex flex-col h-[100dvh] overflow-hidden bg-[#111111] relative">
          <KromaHeader
            activeApp={activeApp}
            projectTitle={projectTitle}
            onUpdateTitle={setProjectTitle}
            aspectRatio={aspectRatio}
            onChangeAspectRatio={setAspectRatio}
            mobile={true}
            onUndo={handleUndo}
            onRedo={handleRedo}
            canUndo={historyIndex > 0}
            canRedo={historyIndex < history.length - 1}
            onOpenExport={() => setIsExportOpen(true)}
            onOpenLauncher={() => setIsLauncherOpen(true)}
            onOpenProjects={() => {
              if (activeProjectId && activeApp !== 'mobile') {
                setSavedProjects((prev) => {
                  const existing = prev.find((p) => p.id === activeProjectId);
                  const now = Date.now();
                  return upsertProject(prev, {
                    id: activeProjectId,
                    appId: activeApp,
                    title: projectTitle.trim() || 'Untitled Project',
                    aspectRatio,
                    clips,
                    drawingStrokes,
                    createdAt: existing?.createdAt || now,
                    updatedAt: now,
                  });
                });
              }
              setIsPlaying(false);
              kromaAudio.stop();
              setScreen('projects');
            }}
            onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
            showInspector={mobileSheet === 'inspector'}
            onToggleInspector={() =>
              setMobileSheet((prev) => (prev === 'inspector' ? null : 'inspector'))
            }
            masterVolume={masterVolume}
            onChangeMasterVolume={handleMasterVolumeChange}
          />

          {/* Full Interactive Preview Canvas */}
          <KromaCanvas
            activeApp={activeApp}
            aspectRatio={aspectRatio}
            zoomLevel={zoomLevel}
            onChangeZoom={setZoomLevel}
            clips={canvasPreviewClips}
            currentTime={currentTime}
            duration={sequenceDuration}
            isPlaying={activeApp === 'photo' ? false : isPlaying}
            onTogglePlay={togglePlay}
            onSeek={setCurrentTime}
            selectedClipId={selectedClipId}
            onSelectClip={setSelectedClipId}
            onOpenContextMenu={(x, y, clipId) => setContextMenu({ x, y, clipId })}
            onUpdateClipTransform={handleUpdateClipTransformDelta}
            onUpdateTransform={handleUpdateTransform}
            onUpdateShapeConfig={handleUpdateShapeConfigLive}
            drawingStrokes={drawingStrokes}
            onAddDrawingPoint={handleAddDrawingPoint}
            activeTool={activeTool}
            onChangeTool={setActiveTool}
            mobile={true}
          />

          {/* Floating Brush Active pill when drawing directly on mobile canvas */}
          {activeTool === 'brush' && !mobileSheet && (
            <div className="absolute top-[52px] left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#181818]/95 border border-[#1473E6] shadow-lg text-[11px] text-white">
              <span
                className="w-2.5 h-2.5 rounded-full border border-white/60"
                style={{ backgroundColor: brushColor }}
              />
              <span>Draw with finger</span>
              <button
                type="button"
                onClick={() => setMobileSheet('brush')}
                className="px-2 py-0.5 rounded-full bg-[#2C2C2C] text-[10.5px] font-medium text-[#EBEBEB]"
              >
                Size
              </button>
              <button
                type="button"
                onClick={() => setActiveTool('select')}
                className="px-2 py-0.5 rounded-full bg-[#1473E6] text-[10.5px] font-semibold text-white"
              >
                Done
              </button>
            </div>
          )}

          {/* Crisp feedback toast for mobile actions */}
          {mobileToast && (
            <div className="absolute top-[52px] left-1/2 -translate-x-1/2 z-[70] pointer-events-none px-3 py-1.5 rounded-full bg-[#1F1F1F]/95 border border-[#3E3E3E] shadow-xl text-[11.5px] font-medium text-white whitespace-nowrap">
              {mobileToast}
            </div>
          )}

          {/* Full-Featured Slide-Up Sheet (ALL Desktop Tools & Inspector) */}
          {mobileSheet && (
            <div className="absolute left-0 right-0 bottom-[56px] h-[52dvh] max-h-[460px] bg-[#1C1C1C] border-t border-[#3E3E3E] shadow-[0_-12px_32px_rgba(0,0,0,0.65)] z-40 flex flex-col overflow-hidden">
              {mobileSheet === 'inspector' ? (
                <KromaInspector
                  selectedClip={selectedClip}
                  currentTime={currentTime}
                  onSeek={setCurrentTime}
                  requestedTab={requestedInspectorTab}
                  onClearRequestedTab={() => setRequestedInspectorTab(null)}
                  onUpdateColorGrade={handleUpdateColorGrade}
                  onUpdateTransform={handleUpdateTransform}
                  onUpdateTextConfig={handleUpdateTextConfig}
                  onUpdateShapeConfig={handleUpdateShapeConfig}
                  onUpdateBackdropConfig={handleUpdateBackdropConfig}
                  onUpdateClipMeta={handleUpdateClipMeta}
                  onAddKeyframeAtPlayhead={handleAddKeyframeAtPlayhead}
                  onUpdateKeyframe={handleUpdateKeyframe}
                  onDeleteKeyframe={handleDeleteKeyframe}
                  onApplyQuickKeyframePattern={handleApplyQuickKeyframePattern}
                  onSaveCustomAnimationPreset={handleSaveCustomAnimationPreset}
                  onRemoveBackground={handleRemoveBackground}
                  onRestoreBackground={handleRestoreBackground}
                  onOpenTouchUp={(clipId) => setTouchUpClipId(clipId)}
                  onCompareOriginal={(clipId) => setCompareClipId(clipId)}
                  bgProcessingClipId={bgProcessingClipId}
                  bgProgress={bgProgress}
                  bgError={bgError}
                  aspectRatio={aspectRatio}
                  onDuplicateClip={handleDuplicateClip}
                  onDeleteClip={handleDeleteClip}
                  onBringToFront={handleBringToFront}
                  onSendToBack={handleSendToBack}
                  onReorderLayer={handleReorderLayer}
                  mobile={true}
                  onCloseMobile={() => setMobileSheet(null)}
                />
              ) : mobileSheet === 'layers' ? (
                <KromaLayersPanel
                  clips={visibleClips}
                  selectedClipId={selectedClipId}
                  onSelectClip={(id) => setSelectedClipId(id)}
                  onToggleHidden={handleToggleLayerHidden}
                  onReorderLayer={handleReorderLayer}
                  onDuplicateClip={handleDuplicateClip}
                  onDeleteClip={handleDeleteClip}
                  onUpdateTransform={handleUpdateTransform}
                  onAddImageFile={handleAddPhotoFiles}
                  onAddQuickLayer={handleAddQuickPhotoLayer}
                  onRemoveBackground={(id) =>
                    handleRemoveBackground(id, {
                      mode: 'smart',
                      globalMatch: false,
                      fillHoles: true,
                    })
                  }
                  onRestoreBackground={handleRestoreBackground}
                  bgProcessingClipId={bgProcessingClipId}
                  bgProgress={bgProgress}
                  fullHeight={true}
                  onCloseMobile={() => setMobileSheet(null)}
                />
              ) : (
                <KromaAssetBin
                  key={mobileSheet}
                  activeApp={activeApp}
                  requestedTab={mobileSheet}
                  onClearRequestedTab={() => setRequestedRailTab(null)}
                  onAddClip={handleAddClip}
                  onApplyLutToSelected={handleApplyLutToSelected}
                  onApplyFxToSelected={handleApplyFxToSelected}
                  onApplyAnimationPreset={handleApplyAnimationPreset}
                  onApplyCustomAnimation={handleApplyCustomAnimation}
                  customAnimationPresets={customAnimationPresets}
                  onDeleteCustomAnimation={handleDeleteCustomAnimation}
                  onInitCustomKeyframes={handleInitCustomKeyframes}
                  selectedClip={selectedClip}
                  brushColor={brushColor}
                  onChangeBrushColor={setBrushColor}
                  brushSize={brushSize}
                  onChangeBrushSize={setBrushSize}
                  onClearDrawing={() => {
                    setDrawingStrokes([]);
                    showToast('Drawings cleared');
                  }}
                  hasDrawingStrokes={drawingStrokes.length > 0}
                  onChangeTool={setActiveTool}
                  mobile={true}
                  onCloseMobile={() => setMobileSheet(null)}
                />
              )}
            </div>
          )}

          {/* Sleek Touch-Friendly Bottom Timeline / Layers */}
          <div className="shrink-0">
            {activeApp === 'photo' ? (
              <KromaLayersPanel
                clips={visibleClips}
                selectedClipId={selectedClipId}
                onSelectClip={(id) => setSelectedClipId(id)}
                onToggleHidden={handleToggleLayerHidden}
                onReorderLayer={handleReorderLayer}
                onDuplicateClip={handleDuplicateClip}
                onDeleteClip={handleDeleteClip}
                onUpdateTransform={handleUpdateTransform}
                onAddImageFile={handleAddPhotoFiles}
                onAddQuickLayer={handleAddQuickPhotoLayer}
                onRemoveBackground={(id) =>
                  handleRemoveBackground(id, {
                    mode: 'smart',
                    globalMatch: false,
                    fillHoles: true,
                  })
                }
                onRestoreBackground={handleRestoreBackground}
                bgProcessingClipId={bgProcessingClipId}
                bgProgress={bgProgress}
                compact={true}
              />
            ) : (
              <KromaTimeline
                activeApp={activeApp}
                clips={clips}
                currentTime={currentTime}
                duration={sequenceDuration}
                isPlaying={isPlaying}
                onSeek={setCurrentTime}
                selectedClipId={selectedClipId}
                onSelectClip={setSelectedClipId}
                onSplitClip={handleSplitClip}
                onDuplicateClip={handleDuplicateClip}
                onDeleteClip={handleDeleteClip}
                onSetClipSpeed={handleSetClipSpeed}
                onMoveClip={handleMoveClip}
                onTrimClip={handleTrimClip}
                onAddKeyframeAtPlayhead={handleAddKeyframeAtPlayhead}
                mobile={true}
              />
            )}
          </div>

          {/* Mobile Bottom Tool Dock (Every Desktop Feature) */}
          <nav
            className="min-h-[56px] bg-[#141414] border-t border-[#2E2E2E] flex items-center overflow-x-auto px-1 shrink-0 z-30"
            style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
          >
            {(
              [
                { id: 'inspector', label: 'Edit', icon: <Sliders className="w-[18px] h-[18px]" /> },
                { id: 'media', label: 'Media', icon: <ImageIcon className="w-[18px] h-[18px]" /> },
                { id: 'elements', label: 'Elements', icon: <Shapes className="w-[18px] h-[18px]" /> },
                { id: 'text', label: 'Text', icon: <Type className="w-[18px] h-[18px]" /> },
                { id: 'luts', label: 'Filters', icon: <Film className="w-[18px] h-[18px]" /> },
                { id: 'fx', label: 'Effects', icon: <Wand2 className="w-[18px] h-[18px]" /> },
                ...(activeApp === 'photo'
                  ? [{ id: 'layers', label: 'Layers', icon: <Layers className="w-[18px] h-[18px]" /> }]
                  : [
                      { id: 'animate', label: 'Animate', icon: <Play className="w-[18px] h-[18px]" /> },
                      { id: 'audio', label: 'Audio', icon: <Music className="w-[18px] h-[18px]" /> },
                    ]),
                { id: 'brush', label: 'Draw', icon: <Brush className="w-[18px] h-[18px]" /> },
              ] as { id: Exclude<MobileSheet, null>; label: string; icon: React.ReactNode }[]
            ).map((item) => {
              const isActive = mobileSheet === item.id || (item.id === 'brush' && activeTool === 'brush');
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (mobileSheet === item.id) {
                      setMobileSheet(null);
                    } else {
                      if (
                        (item.id === 'inspector' ||
                          item.id === 'luts' ||
                          item.id === 'fx' ||
                          item.id === 'animate') &&
                        !selectedClipId
                      ) {
                        const targetId = getTargetClipId();
                        if (targetId) setSelectedClipId(targetId);
                      }
                      setActiveTool(item.id === 'brush' ? 'brush' : 'select');
                      setMobileSheet(item.id);
                    }
                  }}
                  className={`flex-1 min-w-[56px] flex flex-col items-center justify-center py-1.5 gap-1 text-[10px] font-medium transition-colors rounded-[4px] ${
                    isActive ? 'text-[#378EF0] bg-[#1473E6]/10' : 'text-[#A0A0A0] active:text-white'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      ) : (
        <div className="flex-1 flex flex-col h-full overflow-hidden bg-[#141414] gap-[3px] pb-[3px]">
          <KromaHeader
            activeApp={activeApp}
            projectTitle={projectTitle}
            onUpdateTitle={setProjectTitle}
            aspectRatio={aspectRatio}
            onChangeAspectRatio={setAspectRatio}
            onUndo={handleUndo}
            onRedo={handleRedo}
            canUndo={historyIndex > 0}
            canRedo={historyIndex < history.length - 1}
            onOpenExport={() => setIsExportOpen(true)}
            onOpenLauncher={() => setIsLauncherOpen(true)}
            onOpenProjects={() => {
              if (activeProjectId && activeApp !== 'mobile') {
                setSavedProjects((prev) => {
                  const existing = prev.find((p) => p.id === activeProjectId);
                  const now = Date.now();
                  return upsertProject(prev, {
                    id: activeProjectId,
                    appId: activeApp,
                    title: projectTitle.trim() || 'Untitled Project',
                    aspectRatio,
                    clips,
                    drawingStrokes,
                    createdAt: existing?.createdAt || now,
                    updatedAt: now,
                  });
                });
              }
              setIsPlaying(false);
              kromaAudio.stop();
              setScreen('projects');
            }}
            onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
            showInspector={showInspector}
            onToggleInspector={() => setShowInspector((s) => !s)}
            masterVolume={masterVolume}
            onChangeMasterVolume={handleMasterVolumeChange}
          />

          <div className="flex-1 flex min-h-0 overflow-hidden gap-[3px] px-[3px]">
            <KromaAssetBin
              activeApp={activeApp}
              requestedTab={requestedRailTab}
              onClearRequestedTab={() => setRequestedRailTab(null)}
              onAddClip={handleAddClip}
              onApplyLutToSelected={handleApplyLutToSelected}
              onApplyFxToSelected={handleApplyFxToSelected}
              onApplyAnimationPreset={handleApplyAnimationPreset}
              onApplyCustomAnimation={handleApplyCustomAnimation}
              customAnimationPresets={customAnimationPresets}
              onDeleteCustomAnimation={handleDeleteCustomAnimation}
              onInitCustomKeyframes={handleInitCustomKeyframes}
              selectedClip={selectedClip}
              brushColor={brushColor}
              onChangeBrushColor={setBrushColor}
              brushSize={brushSize}
              onChangeBrushSize={setBrushSize}
              onClearDrawing={() => setDrawingStrokes([])}
              hasDrawingStrokes={drawingStrokes.length > 0}
              onChangeTool={setActiveTool}
            />

            <KromaCanvas
              activeApp={activeApp}
              aspectRatio={aspectRatio}
              zoomLevel={zoomLevel}
              onChangeZoom={setZoomLevel}
              clips={canvasPreviewClips}
              currentTime={currentTime}
              duration={sequenceDuration}
              isPlaying={activeApp === 'photo' ? false : isPlaying}
              onTogglePlay={togglePlay}
              onSeek={setCurrentTime}
              selectedClipId={selectedClipId}
              onSelectClip={setSelectedClipId}
              onOpenContextMenu={(x, y, clipId) => setContextMenu({ x, y, clipId })}
              onUpdateClipTransform={handleUpdateClipTransformDelta}
              onUpdateTransform={handleUpdateTransform}
              onUpdateShapeConfig={handleUpdateShapeConfigLive}
              drawingStrokes={drawingStrokes}
              onAddDrawingPoint={handleAddDrawingPoint}
              activeTool={activeTool}
              onChangeTool={setActiveTool}
            />

            {showInspector && (
              <KromaInspector
                selectedClip={selectedClip}
                currentTime={currentTime}
                onSeek={setCurrentTime}
                requestedTab={requestedInspectorTab}
                onClearRequestedTab={() => setRequestedInspectorTab(null)}
                onUpdateColorGrade={handleUpdateColorGrade}
                onUpdateTransform={handleUpdateTransform}
                onUpdateTextConfig={handleUpdateTextConfig}
                onUpdateShapeConfig={handleUpdateShapeConfig}
                onUpdateBackdropConfig={handleUpdateBackdropConfig}
                onUpdateClipMeta={handleUpdateClipMeta}
                onAddKeyframeAtPlayhead={handleAddKeyframeAtPlayhead}
                onUpdateKeyframe={handleUpdateKeyframe}
                onDeleteKeyframe={handleDeleteKeyframe}
                onApplyQuickKeyframePattern={handleApplyQuickKeyframePattern}
                onSaveCustomAnimationPreset={handleSaveCustomAnimationPreset}
                onRemoveBackground={handleRemoveBackground}
                onRestoreBackground={handleRestoreBackground}
                onOpenTouchUp={(clipId) => setTouchUpClipId(clipId)}
                onCompareOriginal={(clipId) => setCompareClipId(clipId)}
                bgProcessingClipId={bgProcessingClipId}
                bgProgress={bgProgress}
                bgError={bgError}
                aspectRatio={aspectRatio}
                onDuplicateClip={handleDuplicateClip}
                onDeleteClip={handleDeleteClip}
                onBringToFront={handleBringToFront}
                onSendToBack={handleSendToBack}
                onReorderLayer={handleReorderLayer}
              />
            )}
          </div>

          <div className="px-[3px] shrink-0">
            {activeApp === 'photo' ? (
              <KromaLayersPanel
                clips={visibleClips}
                selectedClipId={selectedClipId}
                onSelectClip={(id) => setSelectedClipId(id)}
                onToggleHidden={handleToggleLayerHidden}
                onReorderLayer={handleReorderLayer}
                onDuplicateClip={handleDuplicateClip}
                onDeleteClip={handleDeleteClip}
                onUpdateTransform={handleUpdateTransform}
                onAddImageFile={handleAddPhotoFiles}
                onAddQuickLayer={handleAddQuickPhotoLayer}
                onRemoveBackground={(id) =>
                  handleRemoveBackground(id, {
                    mode: 'smart',
                    globalMatch: false,
                    fillHoles: true,
                  })
                }
                onRestoreBackground={handleRestoreBackground}
                bgProcessingClipId={bgProcessingClipId}
                bgProgress={bgProgress}
              />
            ) : (
              <KromaTimeline
                activeApp={activeApp}
                clips={clips}
                currentTime={currentTime}
                duration={sequenceDuration}
                isPlaying={isPlaying}
                onSeek={setCurrentTime}
                selectedClipId={selectedClipId}
                onSelectClip={setSelectedClipId}
                onSplitClip={handleSplitClip}
                onDuplicateClip={handleDuplicateClip}
                onDeleteClip={handleDeleteClip}
                onSetClipSpeed={handleSetClipSpeed}
                onMoveClip={handleMoveClip}
                onTrimClip={handleTrimClip}
                onAddKeyframeAtPlayhead={handleAddKeyframeAtPlayhead}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
};
