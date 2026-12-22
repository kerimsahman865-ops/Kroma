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
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-[80] select-none">
      <div className="w-full max-w-md bg-[#232323] border border-[#424242] rounded-[3px] shadow-2xl overflow-hidden flex flex-col">
        <div className="h-10 px-4 bg-[#1C1C1C] border-b border-[#353535] flex items-center justify-between">
          <h3 className="text-[12.5px] font-semibold text-[#EBEBEB]">Export Settings</h3>
          <button
            onClick={onClose}
            disabled={isExporting}
            className="p-1 rounded-[2px] text-[#9E9E9E] hover:text-white hover:bg-[#323232] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3.5">
          {!isPhotoMode && (
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setExportType('video')}
                disabled={isExporting}
                className={`p-3 rounded-[3px] border text-left transition-colors cursor-pointer ${
                  exportType === 'video'
                    ? 'border-[#1473E6] bg-[#1473E6]/15'
                    : 'border-[#383838] hover:border-[#525252] bg-[#1C1C1C]'
                }`}
              >
                <Video className={`w-4 h-4 mb-1.5 ${exportType === 'video' ? 'text-[#378EF0]' : 'text-[#8C8C8C]'}`} />
                <div className="font-medium text-[12px] text-[#EBEBEB]">Video Sequence</div>
                <div className="text-[10.5px] text-[#9E9E9E] mt-0.5 font-mono">WebM ({duration.toFixed(1)}s)</div>
              </button>

              <button
                onClick={() => setExportType('image')}
                disabled={isExporting}
                className={`p-3 rounded-[3px] border text-left transition-colors cursor-pointer ${
                  exportType === 'image'
                    ? 'border-[#1473E6] bg-[#1473E6]/15'
                    : 'border-[#383838] hover:border-[#525252] bg-[#1C1C1C]'
                }`}
              >
                <FileImage className={`w-4 h-4 mb-1.5 ${exportType === 'image' ? 'text-[#378EF0]' : 'text-[#8C8C8C]'}`} />
                <div className="font-medium text-[12px] text-[#EBEBEB]">Single Frame</div>
                <div className="text-[10.5px] text-[#9E9E9E] mt-0.5 font-mono">PNG / JPEG</div>
              </button>
            </div>
          )}

          {isPhotoMode && (
            <div className="bg-[#1C1C1C] border border-[#353535] rounded-[2px] p-2.5 text-[11.5px] flex items-center justify-between">
              <span className="text-[#9E9E9E]">Image Export ({aspectRatio})</span>
              <span className="font-mono text-[#378EF0] uppercase">{imageFormat}</span>
            </div>
          )}

          {exportType === 'video' && (
            <div className="bg-[#1C1C1C] border border-[#353535] rounded-[2px] p-3 text-[11.5px] space-y-1.5">
              <div className="flex justify-between">
                <span className="text-[#8E8E8E]">Format</span>
                <span className="font-mono text-[#EBEBEB]">WebM VP9</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#8E8E8E]">Aspect Ratio</span>
                <span className="font-mono text-[#EBEBEB]">{aspectRatio}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#8E8E8E]">Duration</span>
                <span className="font-mono text-[#EBEBEB]">{duration.toFixed(1)}s · 30 fps</span>
              </div>
            </div>
          )}

          {exportType === 'image' && (
            <div className="space-y-2">
              <div className="flex gap-2">
                <button
                  onClick={() => setImageFormat('png')}
                  className={`flex-1 py-1.5 rounded-[3px] border text-[11.5px] font-medium transition-colors cursor-pointer ${
                    imageFormat === 'png'
                      ? 'border-[#1473E6] text-white bg-[#1473E6]/20'
                      : 'border-[#3A3A3A] text-[#A8A8A8] bg-[#1C1C1C] hover:text-white'
                  }`}
                >
                  PNG
                </button>
                <button
                  onClick={() => setImageFormat('jpeg')}
                  className={`flex-1 py-1.5 rounded-[3px] border text-[11.5px] font-medium transition-colors cursor-pointer ${
                    imageFormat === 'jpeg'
                      ? 'border-[#1473E6] text-white bg-[#1473E6]/20'
                      : 'border-[#3A3A3A] text-[#A8A8A8] bg-[#1C1C1C] hover:text-white'
                  }`}
                >
                  JPEG
                </button>
              </div>

              {imageFormat === 'png' && (
                <label className="flex items-center justify-between px-3 py-2 rounded-[2px] bg-[#1C1C1C] border border-[#353535] cursor-pointer">
                  <span className="text-[11.5px] text-[#D4D4D4]">Transparent background</span>
                  <input
                    type="checkbox"
                    checked={transparentPng}
                    onChange={(e) => setTransparentPng(e.target.checked)}
                    className="accent-[#1473E6] w-3.5 h-3.5 cursor-pointer"
                  />
                </label>
              )}
            </div>
          )}

          {isExporting && (
            <div className="space-y-1.5 py-1">
              <div className="flex justify-between text-[11.5px]">
                <span className="text-[#EBEBEB] flex items-center gap-1.5">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#1473E6]" />
                  Rendering export...
                </span>
                <span className="font-mono text-[#378EF0] tabular-nums">{exportProgress}%</span>
              </div>
              <div className="w-full h-1.5 bg-[#353535] overflow-hidden">
                <div
                  className="h-full bg-[#1473E6] transition-all duration-100"
                  style={{ width: `${exportProgress}%` }}
                />
              </div>
            </div>
          )}

          {isDone && (
            <div className="flex items-center gap-2 p-2.5 bg-[#2A5847]/40 border border-[#3E7D65] rounded-[2px] text-[#9BE0C4] text-[11.5px] font-medium">
              <CheckCircle className="w-4 h-4 shrink-0" />
              <span>File downloaded successfully.</span>
            </div>
          )}
        </div>

        <div className="px-4 py-2.5 bg-[#1C1C1C] border-t border-[#353535] flex justify-end gap-2">
          <button
            onClick={onClose}
            disabled={isExporting}
            className="px-3 py-1 text-[11.5px] font-medium text-[#D4D4D4] hover:text-white bg-[#2C2C2C] hover:bg-[#383838] border border-[#424242] rounded-[3px] transition-colors cursor-pointer"
          >
            Cancel
          </button>

          <button
            onClick={exportType === 'video' ? handleExportVideo : handleExportImage}
            disabled={isExporting}
            className="flex items-center gap-1.5 px-3.5 py-1 bg-[#1473E6] hover:bg-[#0D66D0] text-white font-medium text-[11.5px] rounded-[3px] transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{exportType === 'video' ? 'Export Video' : 'Download Image'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
