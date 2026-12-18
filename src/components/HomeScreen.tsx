import React from 'react';
import { FolderOpen, Image as ImageIcon, Plus } from 'lucide-react';
import { PsDocument } from '../types/photoshop';

interface HomeScreenProps {
  documents: PsDocument[];
  onOpenDocument: (id: string) => void;
  onNewDocument: () => void;
  onOpenFromDisk: () => void;
  onCreatePreset: (name: string, width: number, height: number, bg: 'white' | 'black' | 'transparent') => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  documents,
  onOpenDocument,
  onNewDocument,
  onOpenFromDisk,
  onCreatePreset,
}) => {
  const presets = [
    { name: 'Instagram_Objava.psd', label: 'Square Social', dims: '1080 × 1080 px', w: 1080, h: 1080, bg: 'white' as const },
    { name: 'HD_Baner.psd', label: 'HD Widescreen', dims: '1280 × 720 px', w: 1280, h: 720, bg: 'black' as const },
    { name: 'Plakat_Portret.psd', label: 'Editorial Poster', dims: '900 × 1200 px', w: 900, h: 1200, bg: 'white' as const },
    { name: 'Providna_Grafika.psd', label: 'Transparent PNG', dims: '1000 × 1000 px', w: 1000, h: 1000, bg: 'transparent' as const },
  ];

  return (
    <div className="flex-1 flex bg-[#1F1F1F] text-[#E8E8E8] overflow-hidden select-none">
      {/* Left Photoshop Home Sidebar */}
      <aside className="w-56 bg-[#262626] border-r border-[#171717] p-4 flex flex-col gap-2 shrink-0">
        <div className="flex items-center gap-2.5 pb-4 mb-2 border-b border-[#343434]">
          <div className="w-8 h-8 rounded-md bg-[#001E36] border border-[#31A8FF] flex items-center justify-center">
            <span className="text-[14px] font-bold text-[#31A8FF]">Ps</span>
          </div>
          <div>
            <div className="text-[13px] font-semibold text-white">Photoshop Studio</div>
            <div className="text-[11px] text-[#9A9A9A]">Desktop Web Edition</div>
          </div>
        </div>

        <button
          type="button"
          onClick={onNewDocument}
          className="w-full py-2 px-3 rounded-full bg-[#1473E6] hover:bg-[#0D66D0] text-white text-[12px] font-semibold flex items-center justify-center gap-2 transition-colors"
        >
          <Plus className="w-4 h-4" />
          New file
        </button>

        <button
          type="button"
          onClick={onOpenFromDisk}
          className="w-full py-2 px-3 rounded-full bg-[#343434] hover:bg-[#404040] border border-[#4A4A4A] text-white text-[12px] font-medium flex items-center justify-center gap-2 transition-colors"
        >
          <FolderOpen className="w-4 h-4" />
          Open...
        </button>

        <div className="mt-6 space-y-1 text-[12px]">
          <div className="px-2.5 py-1.5 rounded bg-[#363636] text-white font-medium">
            Home
          </div>
          <div className="px-2.5 py-1.5 text-[#9E9E9E]">
            Recent files ({documents.length})
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto p-8 space-y-8">
        <div className="max-w-5xl space-y-6">
          <div>
            <h1 className="text-xl font-semibold text-white mb-1">
              Dobrodošli u Photoshop radni prostor
            </h1>
            <p className="text-[13px] text-[#A0A0A0]">
              Izaberite nedavni dokument ili započnite novi projekat sa slojevima, četkicama i filterima.
            </p>
          </div>

          {/* Quick Presets */}
          <div>
            <h2 className="text-[12px] font-semibold text-[#B5B5B5] mb-3">
              Brzi šabloni (Quick Start)
            </h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {presets.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => onCreatePreset(p.name, p.w, p.h, p.bg)}
                  className="bg-[#282828] hover:bg-[#323232] border border-[#3B3B3B] rounded-md p-3.5 text-left transition-colors"
                >
                  <div className="text-[12px] font-semibold text-white">{p.label}</div>
                  <div className="text-[11px] font-mono tabular-nums text-[#9A9A9A] mt-1">
                    {p.dims}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Recent Documents */}
          <div>
            <h2 className="text-[12px] font-semibold text-[#B5B5B5] mb-3">
              Nedavni dokumenti (Recent)
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {documents.map((doc) => {
                const thumb = doc.layers.find((l) => l.thumbnailUrl)?.thumbnailUrl;
                return (
                  <button
                    key={doc.id}
                    type="button"
                    onClick={() => onOpenDocument(doc.id)}
                    className="group bg-[#272727] hover:bg-[#313131] border border-[#3B3B3B] hover:border-[#31A8FF] rounded-md overflow-hidden text-left transition-colors"
                  >
                    <div className="h-36 bg-[#1A1A1A] ps-checkerboard flex items-center justify-center overflow-hidden p-2">
                      {thumb ? (
                        <img
                          src={thumb}
                          alt={doc.name}
                          className="max-w-full max-h-full object-contain shadow-lg"
                        />
                      ) : (
                        <ImageIcon className="w-8 h-8 text-[#555555]" />
                      )}
                    </div>
                    <div className="p-3">
                      <div className="text-[12px] font-semibold text-white truncate group-hover:text-[#31A8FF]">
                        {doc.name}
                      </div>
                      <div className="text-[11px] font-mono tabular-nums text-[#949494] mt-0.5">
                        {doc.width} × {doc.height} px · {doc.layers.length} sl.
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
