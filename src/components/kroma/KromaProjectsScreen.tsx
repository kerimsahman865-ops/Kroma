import React from 'react';
import { KromaProject, formatProjectDate } from '../../utils/kromaProjects';
import { StudioAppId } from './KromaLauncherModal';
import {
  ArrowLeft,
  Film,
  Layers,
  Plus,
  Sliders,
  Sparkles,
  Trash2,
} from 'lucide-react';

interface KromaProjectsScreenProps {
  appId: Exclude<StudioAppId, 'mobile'>;
  projects: KromaProject[];
  onBackToHome: () => void;
  onAddProject: () => void;
  onOpenProject: (project: KromaProject) => void;
  onDeleteProject: (projectId: string) => void;
}

const APP_META: Record<
  Exclude<StudioAppId, 'mobile'>,
  {
    name: string;
    label: string;
    accentText: string;
    accentBadge: string;
    accentHoverBorder: string;
    accentButton: string;
    icon: React.ReactNode;
  }
> = {
  video: {
    name: 'Kroma Video',
    label: 'Video',
    accentText: 'text-sky-400',
    accentBadge: 'text-sky-300 bg-sky-500/10 border-sky-500/25',
    accentHoverBorder: 'hover:border-sky-400/45',
    accentButton: 'bg-white hover:bg-zinc-200 text-zinc-950',
    icon: <Film className="w-4 h-4" />,
  },
  effect: {
    name: 'Kroma Effects',
    label: 'Effects',
    accentText: 'text-violet-400',
    accentBadge: 'text-violet-300 bg-violet-500/10 border-violet-500/25',
    accentHoverBorder: 'hover:border-violet-400/45',
    accentButton: 'bg-white hover:bg-zinc-200 text-zinc-950',
    icon: <Sparkles className="w-4 h-4" />,
  },
  photo: {
    name: 'Kroma Photo',
    label: 'Photo',
    accentText: 'text-amber-400',
    accentBadge: 'text-amber-300 bg-amber-500/10 border-amber-500/25',
    accentHoverBorder: 'hover:border-amber-400/45',
    accentButton: 'bg-white hover:bg-zinc-200 text-zinc-950',
    icon: <Sliders className="w-4 h-4" />,
  },
};

export const KromaProjectsScreen: React.FC<KromaProjectsScreenProps> = ({
  appId,
  projects,
  onBackToHome,
  onAddProject,
  onOpenProject,
  onDeleteProject,
}) => {
  const meta = APP_META[appId];
  const appProjects = projects.filter((p) => p.appId === appId);

  return (
    <div className="w-screen h-screen bg-[#070709] text-zinc-100 flex flex-col overflow-hidden select-none">
      {/* Top Bar */}
      <header className="h-14 bg-[#09090B]/90 backdrop-blur-md border-b border-white/[0.07] px-5 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBackToHome}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium text-zinc-400 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Home</span>
          </button>

          <div className="h-4 w-px bg-white/[0.1]" />

          <div className="flex items-center gap-2">
            <div className={`w-7 h-7 rounded-md border flex items-center justify-center ${meta.accentBadge}`}>
              {meta.icon}
            </div>
            <span className="font-semibold tracking-tight text-white text-sm">{meta.name}</span>
          </div>
        </div>

        {appProjects.length > 0 && (
          <button
            type="button"
            onClick={onAddProject}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${meta.accentButton}`}
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>Add Project</span>
          </button>
        )}
      </header>

      {/* Main Content */}
      {appProjects.length === 0 ? (
        <main className="flex-1 flex items-center justify-center p-6">
          <button
            type="button"
            onClick={onAddProject}
            className="flex items-center gap-2 px-6 py-3 rounded-xl bg-white hover:bg-zinc-200 text-zinc-950 font-semibold text-sm shadow-xl transition-transform active:scale-[0.98] cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>Add Project</span>
          </button>
        </main>
      ) : (
        <main className="flex-1 overflow-y-auto p-6 sm:p-8">
          <div className="max-w-5xl mx-auto space-y-5">
            <div className="flex items-center justify-between">
              <h1 className="text-lg font-semibold text-white">Your Projects</h1>
              <span className="text-xs font-mono text-zinc-500">
                {appProjects.length} {appProjects.length === 1 ? 'project' : 'projects'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {/* Quick Add Project Card */}
              <button
                type="button"
                onClick={onAddProject}
                className="min-h-[172px] rounded-2xl border border-dashed border-white/[0.15] hover:border-white/40 bg-[#0D0D10] hover:bg-[#121216] flex flex-col items-center justify-center gap-2 text-zinc-300 hover:text-white transition-colors cursor-pointer"
              >
                <div className="w-10 h-10 rounded-full bg-white/[0.08] flex items-center justify-center">
                  <Plus className="w-5 h-5" />
                </div>
                <span className="text-xs font-semibold">Add Project</span>
              </button>

              {/* Saved Project Cards */}
              {appProjects.map((project) => {
                const layerCount = project.clips.filter((c) => c.kind !== 'audio').length;
                const previewImage = project.clips.find(
                  (c) => c.kind === 'image' && c.mediaUrl && !c.mediaUrl.startsWith('blob:')
                )?.mediaUrl;

                return (
                  <div
                    key={project.id}
                    onClick={() => onOpenProject(project)}
                    className={`group rounded-2xl bg-[#111114] border border-white/[0.08] ${meta.accentHoverBorder} overflow-hidden flex flex-col cursor-pointer transition-all`}
                  >
                    <div className="relative h-28 bg-[#08080A] border-b border-white/[0.06] flex items-center justify-center overflow-hidden">
                      {previewImage ? (
                        <img
                          src={previewImage}
                          alt={project.title}
                          className="w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity"
                        />
                      ) : (
                        <div className="flex flex-col items-center gap-1.5 text-zinc-600">
                          <Layers className="w-6 h-6" />
                          <span className="text-[10px] font-mono">{project.aspectRatio}</span>
                        </div>
                      )}

                      <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-black/75 border border-white/10 text-[9.5px] font-mono text-zinc-300">
                        {project.aspectRatio}
                      </span>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteProject(project.id);
                        }}
                        className="absolute top-2 right-2 p-1.5 rounded-md bg-black/70 border border-white/10 text-zinc-400 hover:text-red-400 hover:border-red-500/40 opacity-0 group-hover:opacity-100 transition-all cursor-pointer"
                        title="Delete project"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="p-3.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="text-[13px] font-semibold text-white truncate">
                          {project.title}
                        </h3>
                        <p className="text-[10.5px] text-zinc-500 mt-0.5 truncate">
                          {layerCount} {layerCount === 1 ? 'layer' : 'layers'} ·{' '}
                          {formatProjectDate(project.updatedAt)}
                        </p>
                      </div>
                      <span className={`text-[10px] font-mono shrink-0 ${meta.accentText}`}>
                        {meta.label}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </main>
      )}
    </div>
  );
};
