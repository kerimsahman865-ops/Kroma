import React, { useEffect, useState } from 'react';
import { AspectRatio, DrawingStroke, KromaClip } from '../../types/kroma';
import { exportSnapshot, renderKromaFrame } from '../../utils/kromaEngine';
import { StudioAppId } from './KromaLauncherModal';
import {
  Download,
  X,
  FileImage,
  Video,
  CheckCircle,
  Loader2,
} from 'lucide-react';

interface KromaExportModalProps {
  activeApp?: StudioAppId;
  isOpen: boolean;
  onClose: () => void;
  aspectRatio: AspectRatio;
  clips: KromaClip[];
  currentTime?: number;
  duration: number;
  drawingStrokes: DrawingStroke[];
}

export const KromaExportModal: React.FC<KromaExportModalProps> = ({
  activeApp = 'video',
  isOpen,
  onClose,
  aspectRatio,
  clips,
  currentTime = 0,
  duration,
  drawingStrokes,
}) => {
  const isPhotoMode = activeApp === 'photo';
  const hasRemovedBg = clips.some((c) => c.backgroundRemoved && !c.hidden);
  const [exportType, setExportType] = useState<'image' | 'video'>(isPhotoMode ? 'image' : 'video');
  const [imageFormat, setImageFormat] = useState<'png' | 'jpeg'>('png');
  const [transparentPng, setTransparentPng] = useState<boolean>(hasRemovedBg);
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [isDone, setIsDone] = useState(false);

  useEffect(() => {
    if (isPhotoMode) {
      setExportType('image');
    } else if (isOpen) {
      setExportType('video');
    }
    if (isOpen) {
      setTransparentPng(hasRemovedBg);
    }
  }, [isPhotoMode, isOpen, hasRemovedBg]);

  if (!isOpen) return null;

  const handleExportImage = () => {
    const mainCanvas = document.querySelector('canvas');
    if (imageFormat === 'png' && transparentPng && mainCanvas) {
      const offscreen = document.createElement('canvas');
      offscreen.width = mainCanvas.width || 1920;
      offscreen.height = mainCanvas.height || 1080;
      const ctx = offscreen.getContext('2d');
      if (ctx) {
        renderKromaFrame(
          ctx,
          offscreen.width,
          offscreen.height,
          clips,
          currentTime,
          drawingStrokes,
          null,
          false,
          true
        );
        exportSnapshot(offscreen, 'png');
      } else {
        exportSnapshot(mainCanvas, 'png');
      }
    } else if (mainCanvas) {
      const offscreen = document.createElement('canvas');
      offscreen.width = mainCanvas.width || 1920;
      offscreen.height = mainCanvas.height || 1080;
      const ctx = offscreen.getContext('2d');
      if (ctx) {
        renderKromaFrame(
          ctx,
          offscreen.width,
          offscreen.height,
          clips,
          currentTime,
          drawingStrokes,
          null,
          false,
          false
        );
        exportSnapshot(offscreen, imageFormat);
      } else {
        exportSnapshot(mainCanvas, imageFormat);
      }
    } else {
      return;
    }
    setIsDone(true);
    setTimeout(() => {
      setIsDone(false);
      onClose();
    }, 1200);
  };

  const handleExportVideo = async () => {
    setIsExporting(true);
    setExportProgress(0);
    setIsDone(false);

    try {
      const offscreen = document.createElement('canvas');
      const w = aspectRatio === '9:16' ? 1080 : 1920;
      const h = aspectRatio === '9:16' ? 1920 : 1080;
      offscreen.width = w;
      offscreen.height = h;
      const ctx = offscreen.getContext('2d');
      if (!ctx) throw new Error('Cannot get canvas context');

      const fps = 30;
      const totalFrames = Math.floor(duration * fps);
      const stream = offscreen.captureStream(fps);

      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : 'video/webm';

      const recorder = new MediaRecorder(stream, {
        mimeType,
        videoBitsPerSecond: 8000000,
      });

      const recordedChunks: Blob[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          recordedChunks.push(e.data);
        }
      };

      recorder.onstop = () => {
        const blob = new Blob(recordedChunks, { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `kroma_video_${Date.now()}.webm`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        setIsExporting(false);
        setIsDone(true);
        setTimeout(() => {
          setIsDone(false);
          onClose();
        }, 1400);
      };

      recorder.start();

      for (let frame = 0; frame <= totalFrames; frame++) {
        const t = (frame / totalFrames) * duration;
        renderKromaFrame(ctx, w, h, clips, t, drawingStrokes, null);

        const pct = Math.round((frame / totalFrames) * 100);
        setExportProgress(pct);

        await new Promise((r) => setTimeout(r, 1000 / fps));
      }

      recorder.stop();
    } catch (err) {
      console.error('Video export error:', err);
      const mainCanvas = document.querySelector('canvas');
      if (mainCanvas) {
        exportSnapshot(mainCanvas, 'png');
      }
      setIsExporting(false);
      setIsDone(true);
      setTimeout(() => {
        setIsDone(false);
        onClose();
      }, 1400);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 z-50 select-none">
      <div className="w-full max-w-md bg-[#111113] border border-white/[0.08] rounded-xl shadow-2xl overflow-hidden flex flex-col">
        <div className="px-5 py-3.5 border-b border-white/[0.06] flex items-center justify-between">
          <h3 className="text-sm font-semibold text-white">Export Project</h3>
          <button
            onClick={onClose}
            disabled={isExporting}
            className="p-1 rounded text-zinc-400 hover:text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {!isPhotoMode && (
            <div className="grid grid-cols-2 gap-2.5">
              <button
                onClick={() => setExportType('video')}
                disabled={isExporting}
                className={`p-3 rounded-lg border text-left transition-colors ${
                  exportType === 'video'
                    ? 'border-white/30 bg-white/[0.08]'
                    : 'border-white/[0.06] hover:border-white/15 bg-[#161619]'
                }`}
              >
                <Video className={`w-4 h-4 mb-2 ${exportType === 'video' ? 'text-white' : 'text-zinc-500'}`} />
                <div className="font-semibold text-xs text-white">Video Sequence</div>
                <div className="text-[11px] text-zinc-400 mt-0.5">WebM ({duration.toFixed(1)}s)</div>
              </button>

              <button
                onClick={() => setExportType('image')}
                disabled={isExporting}
                className={`p-3 rounded-lg border text-left transition-colors ${
                  exportType === 'image'
                    ? 'border-white/30 bg-white/[0.08]'
                    : 'border-white/[0.06] hover:border-white/15 bg-[#161619]'
                }`}
              >
                <FileImage className={`w-4 h-4 mb-2 ${exportType === 'image' ? 'text-white' : 'text-zinc-500'}`} />
                <div className="font-semibold text-xs text-white">Single Frame</div>
                <div className="text-[11px] text-zinc-400 mt-0.5">PNG / JPEG</div>
              </button>
            </div>
          )}

          {isPhotoMode && (
            <div className="bg-[#0B0B0D] border border-white/[0.06] rounded-lg p-3 text-xs flex items-center justify-between">
              <span className="text-zinc-400">Image Export ({aspectRatio})</span>
              <span className="font-mono text-amber-400 uppercase">{imageFormat}</span>
            </div>
          )}

          {exportType === 'video' && (
            <div className="bg-[#0B0B0D] border border-white/[0.06] rounded-lg p-3 text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-zinc-500">Format</span>
                <span className="font-mono text-zinc-200">WebM VP9</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Aspect Ratio</span>
                <span className="font-mono text-zinc-200">{aspectRatio}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Duration</span>
                <span className="font-mono text-zinc-200">{duration.toFixed(1)}s · 30 fps</span>
              </div>
            </div>
          )}

          {exportType === 'image' && (
            <div className="space-y-2.5">
              <div className="flex gap-2">
                <button
                  onClick={() => setImageFormat('png')}
                  className={`flex-1 py-2 rounded-lg border text-xs font-medium transition-colors ${
                    imageFormat === 'png'
                      ? 'border-white/30 text-white bg-white/[0.08]'
                      : 'border-white/[0.06] text-zinc-400 bg-[#161619]'
                  }`}
                >
                  PNG
                </button>
                <button
                  onClick={() => setImageFormat('jpeg')}
                  className={`flex-1 py-2 rounded-lg border text-xs font-medium transition-colors ${
                    imageFormat === 'jpeg'
                      ? 'border-white/30 text-white bg-white/[0.08]'
                      : 'border-white/[0.06] text-zinc-400 bg-[#161619]'
                  }`}
                >
                  JPEG
                </button>
              </div>

              {imageFormat === 'png' && (
                <label className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#0B0B0D] border border-white/[0.06] cursor-pointer">
                  <span className="text-xs text-zinc-300">Transparent background</span>
                  <input
                    type="checkbox"
                    checked={transparentPng}
                    onChange={(e) => setTransparentPng(e.target.checked)}
                    className="accent-white w-3.5 h-3.5 cursor-pointer"
                  />
                </label>
              )}
            </div>
          )}

          {isExporting && (
            <div className="space-y-1.5 py-1">
              <div className="flex justify-between text-xs">
                <span className="text-zinc-300 flex items-center gap-1.5">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-white" />
                  Rendering export...
                </span>
                <span className="font-mono text-white tabular-nums">{exportProgress}%</span>
              </div>
              <div className="w-full h-1.5 bg-white/[0.08] rounded-full overflow-hidden">
                <div
                  className="h-full bg-white transition-all duration-100"
                  style={{ width: `${exportProgress}%` }}
                />
              </div>
            </div>
          )}

          {isDone && (
            <div className="flex items-center gap-2 p-2.5 bg-emerald-500/10 border border-emerald-500/25 rounded-lg text-emerald-400 text-xs font-medium">
              <CheckCircle className="w-4 h-4 shrink-0" />
              <span>File downloaded successfully.</span>
            </div>
          )}
        </div>

        <div className="px-5 py-3 bg-[#0B0B0D] border-t border-white/[0.06] flex justify-end gap-2">
          <button
            onClick={onClose}
            disabled={isExporting}
            className="px-3.5 py-1.5 text-xs font-medium text-zinc-400 hover:text-white rounded-md transition-colors"
          >
            Cancel
          </button>

          <button
            onClick={exportType === 'video' ? handleExportVideo : handleExportImage}
            disabled={isExporting}
            className="flex items-center gap-1.5 px-4 py-1.5 bg-white hover:bg-zinc-200 text-zinc-950 font-semibold text-xs rounded-md transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{exportType === 'video' ? 'Export Video' : 'Download Image'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
