import React, { useState } from 'react';
import {
  Brush,
  Check,
  ChevronLeft,
  ChevronRight,
  Crop,
  Download,
  GraduationCap,
  Layers,
  Move,
  Sliders,
  Sparkles,
  Type,
  X,
} from 'lucide-react';
import { ToolId } from '../types/photoshop';

interface PhotoshopCoachProps {
  activeTool: ToolId;
  onSelectTool: (tool: ToolId) => void;
  onAddTextLayer: () => void;
  onAddRasterLayer: () => void;
  onOpenCameraRaw: () => void;
  onOpenExport: () => void;
  onClose: () => void;
}

interface CoachStep {
  id: number;
  title: string;
  goal: string;
  explanation: string;
  actionLabel: string;
  hint: string;
  icon: React.ReactNode;
  runAction: () => void;
}

export const PhotoshopCoach: React.FC<PhotoshopCoachProps> = ({
  activeTool,
  onSelectTool,
  onAddTextLayer,
  onAddRasterLayer,
  onOpenCameraRaw,
  onOpenExport,
  onClose,
}) => {
  const [stepIndex, setStepIndex] = useState(0);
  const [completed, setCompleted] = useState<number[]>([]);

  const markDone = (idx: number) => {
    setCompleted((prev) => (prev.includes(idx) ? prev : [...prev, idx]));
  };

  const steps: CoachStep[] = [
    {
      id: 0,
      title: '1. Kako izgleda Photoshop ekran',
      goal: 'Upoznaj 4 glavna dela ekrana',
      explanation:
        'Gore su meniji (File, Edit, Image, Layer, Filter). Levo je traka sa alatima. U sredini je fotografija koju uređuješ, a desno je panel Slojevi (Layers) — zamisli ga kao providne listove papira jedan preko drugog.',
      actionLabel: 'Izaberi Move Tool (V) za pomeranje',
      hint: 'Klikni na sliku ili dodaj novi sloj i probaj da ga pomeriš.',
      icon: <Move className="w-4 h-4 text-[#31A8FF]" />,
      runAction: () => {
        onSelectTool('move');
        markDone(0);
      },
    },
    {
      id: 1,
      title: '2. Isecanje fotografije (Crop)',
      goal: 'Ukloni nepotrebne ivice slike',
      explanation:
        'Alat Crop (prečica C) služi da isečeš fotografiju na tačnu dimenziju ili ukloniš višak sa ivica. Prevlačenjem po slici praviš okvir, a zatim klikneš Enter ili zelenu kvačicu gore.',
      actionLabel: 'Aktiviraj Crop alat (C)',
      hint: 'Prevuci mišem preko slike da obeležiš šta ostaje, pa pritisni Enter.',
      icon: <Crop className="w-4 h-4 text-[#31A8FF]" />,
      runAction: () => {
        onSelectTool('crop');
        markDone(1);
      },
    },
    {
      id: 2,
      title: '3. Crtanje četkicom (Brush) i novi sloj',
      goal: 'Crtaj bez uništavanja originalne slike',
      explanation:
        'Najbolje pravilo u Photoshopu: uvek napravi novi prazan sloj pre nego što crtaš! Tako možeš lako da obrišeš ili sakriješ poteze četkicom kad god poželiš.',
      actionLabel: 'Napravi prazan sloj i uzmi Četkicu (B)',
      hint: 'Pritisni dugme iznad pa prevuci mišem po slici. Boju menjaš levo dole.',
      icon: <Brush className="w-4 h-4 text-[#31A8FF]" />,
      runAction: () => {
        onAddRasterLayer();
        onSelectTool('brush');
        markDone(2);
      },
    },
    {
      id: 3,
      title: '4. Pisanje teksta preko slike (Type)',
      goal: 'Dodaj naslov koji se lako pomera',
      explanation:
        'Alat za tekst (T) pravi poseban tekstualni sloj. U gornjoj traci menjaš veličinu slova i font, a sa Move Tool (V) možeš tekst da pomeriš gde god želiš.',
      actionLabel: 'Dodaj tekstualni sloj na sliku',
      hint: 'Dvoklik na tekst sloj desno ili na platnu menja sam tekst.',
      icon: <Type className="w-4 h-4 text-[#31A8FF]" />,
      runAction: () => {
        onAddTextLayer();
        onSelectTool('move');
        markDone(3);
      },
    },
    {
      id: 4,
      title: '5. Filteri boja i čuvanje slike (Export)',
      goal: 'Ulepšaj boje i sačuvaj gotov rad',
      explanation:
        'Camera Raw Filter ti daje klizače za svetlinu, kontrast, toplinu i oštrinu slike. Kada završiš, klikni Export As da sačuvaš fotografiju kao PNG ili JPG na računar.',
      actionLabel: 'Otvori Camera Raw podešavanje boja',
      hint: 'Posle toga klikni plavo dugme „Share / Export“ u gornjem desnom uglu.',
      icon: <Sliders className="w-4 h-4 text-[#31A8FF]" />,
      runAction: () => {
        onOpenCameraRaw();
        markDone(4);
      },
    },
  ];

  const current = steps[stepIndex];
  const isStepDone = completed.includes(stepIndex);

  return (
    <div className="fixed bottom-9 left-14 z-40 w-[360px] bg-[#242424] border border-[#31A8FF]/70 rounded-lg shadow-2xl overflow-hidden text-[#E8E8E8]">
      {/* Header */}
      <div className="bg-[#1C1C1C] border-b border-[#333333] px-3.5 py-2.5 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <GraduationCap className="w-4 h-4 text-[#31A8FF]" />
          <span className="text-[12px] font-semibold text-white">
            Nauči Photoshop — Vodič ({stepIndex + 1}/{steps.length})
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          title="Zatvori vodič"
          className="text-[#9A9A9A] hover:text-white p-0.5 rounded"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Progress dots */}
      <div className="px-3.5 pt-2.5 flex items-center gap-1.5">
        {steps.map((s, idx) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setStepIndex(idx)}
            className={`h-1.5 flex-1 rounded-full transition-colors ${
              idx === stepIndex
                ? 'bg-[#31A8FF]'
                : completed.includes(idx)
                ? 'bg-emerald-500'
                : 'bg-[#3A3A3A]'
            }`}
            title={s.title}
          />
        ))}
      </div>

      {/* Step Content */}
      <div className="p-3.5 space-y-3">
        <div className="flex items-start gap-2.5">
          <div className="w-7 h-7 rounded bg-[#001E36] border border-[#31A8FF]/50 flex items-center justify-center shrink-0 mt-0.5">
            {current.icon}
          </div>
          <div>
            <h3 className="text-[13px] font-semibold text-white leading-snug">{current.title}</h3>
            <div className="text-[11px] text-[#31A8FF] font-medium">{current.goal}</div>
          </div>
        </div>

        <p className="text-[11.5px] text-[#C8C8C8] leading-relaxed">{current.explanation}</p>

        <div className="bg-[#1B1B1B] border border-[#333333] rounded p-2.5 text-[11px] text-[#A8A8A8] flex items-start gap-2">
          <Sparkles className="w-3.5 h-3.5 text-[#31A8FF] shrink-0 mt-0.5" />
          <span>{current.hint}</span>
        </div>

        <div className="flex flex-col gap-1.5">
          <button
            type="button"
            onClick={current.runAction}
            className="w-full py-2 px-3 rounded bg-[#1473E6] hover:bg-[#0D66D0] text-white text-[12px] font-semibold flex items-center justify-center gap-2 transition-colors"
          >
            {isStepDone ? <Check className="w-3.5 h-3.5" /> : <Layers className="w-3.5 h-3.5" />}
            <span>{current.actionLabel}</span>
          </button>

          {stepIndex === steps.length - 1 && (
            <button
              type="button"
              onClick={() => {
                markDone(4);
                onOpenExport();
              }}
              className="w-full py-1.5 px-3 rounded bg-[#2F2F2F] hover:bg-[#3A3A3A] text-[#E5E5E5] text-[11.5px] font-medium flex items-center justify-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5 text-emerald-400" />
              <span>Sačuvaj sliku (Export As)</span>
            </button>
          )}
        </div>

        {/* Footer Navigation */}
        <div className="pt-2 border-t border-[#323232] flex items-center justify-between text-[11px]">
          <span className="text-[#8E8E8E]">
            Aktivni alat: <strong className="text-[#E0E0E0]">{activeTool}</strong>
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={stepIndex === 0}
              onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
              className="px-2 py-1 rounded bg-[#2E2E2E] hover:bg-[#3A3A3A] disabled:opacity-40 text-white flex items-center gap-0.5"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Nazad</span>
            </button>
            <button
              type="button"
              onClick={() => {
                markDone(stepIndex);
                if (stepIndex < steps.length - 1) setStepIndex((i) => i + 1);
                else onClose();
              }}
              className="px-2.5 py-1 rounded bg-[#363636] hover:bg-[#444444] text-white flex items-center gap-0.5 font-medium"
            >
              <span>{stepIndex === steps.length - 1 ? 'Završi' : 'Sledeće'}</span>
              {stepIndex < steps.length - 1 && <ChevronRight className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
