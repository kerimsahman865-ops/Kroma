import React from 'react';
import { KromaProject, formatProjectDate } from '../../utils/kromaProjects';
import { StudioAppId } from './KromaLauncherModal';
import kromaIconUrl from '../../assets/kroma-icon.png';
import {
  ArrowLeft,
  Film,
  Image,
  Plus,
  Trash2,
  Wand2,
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
  { name: string; label: string; icon: React.ReactNode }
> = {
  video: {
    name: 'Kroma Video',
    label: 'Video',
    icon: <Film className="w-3.5 h-3.5 text-[#B9B9B9]" />,
  },
  effect: {
    name: 'Kroma Effects',
    label: 'Effects',
    icon: <Wand2 className="w-3.5 h-3.5 text-[#B9B9B9]" />,
  },
  photo: {
    name: 'Kroma Photo',
    label: 'Photo',
    icon: <Image className="w-3.5 h-3.5 text-[#B9B9B9]" />,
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
    <div className="w-screen h-[100dvh] bg-[#232323] text-[#EBEBEB] flex flex-col overflow-hidden select-none">
      {/* Flat Premiere Pro Project Manager Header */}
      <header className="h-11 bg-[#1C1C1C] border-b border-[#353535] px-3 sm:px-4 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onBackToHome}
            className="flex items-center gap-1.5 px-2 py-1 rounded-[3px] text-[12px] text-[#B0B0B0] hover:text-white hover:bg-[#2C2C2C] transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Home</span>
          </button>

          <span className="text-[#4A4A4A] text-xs hidden sm:inline">/</span>

          <div className="flex items-center gap-2 min-w-0">
            <img src={kromaIconUrl} alt="Kroma" className="w-4 h-4 rounded-[2px] shrink-0" />
            <span className="hidden sm:inline shrink-0">{meta.icon}</span>
            <span className="font-semibold text-[#EBEBEB] text-[13px] truncate">{meta.name}</span>
          </div>
        </div>

        <button
          type="button"
          onClick={onAddProject}
          className="flex items-center gap-1.5 px-3 py-1 rounded-[3px] bg-[#1473E6] hover:bg-[#0D66D0] text-white text-[12px] font-medium transition-colors cursor-pointer shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Project</span>
        </button>
      </header>

      {/* Main Content */}
      {appProjects.length === 0 ? (
        <main className="flex-1 flex flex-col items-center justify-center p-6 gap-4 bg-[#232323]">
          <div className="text-center space-y-1">
            <h1 className="text-[15px] font-semibold text-[#EBEBEB]">No {meta.label} projects yet</h1>
            <p className="text-[12px] text-[#9E9E9E]">
              Create a project to open the {meta.name} workstation.
            </p>
          </div>
          <button
            type="button"
            onClick={onAddProject}
            className="flex items-center gap-1.5 px-4 py-2 rounded-[3px] bg-[#1473E6] hover:bg-[#0D66D0] text-white font-medium text-[12.5px] transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New Project</span>
          </button>
        </main>
      ) : (
        <main className="flex-1 overflow-y-auto p-3 sm:p-6 bg-[#232323]">
          <div className="max-w-5xl mx-auto space-y-4">
            <div className="flex items-center justify-between border-b border-[#353535] pb-2.5">
              <h1 className="text-[14px] font-semibold text-[#EBEBEB]">Recent Projects</h1>
              <span className="text-[11px] font-mono text-[#8A8A8A]">
                {appProjects.length} {appProjects.length === 1 ? 'PROJECT' : 'PROJECTS'}
              </span>
            </div>

            {/* Clean Responsive Project Table */}
            <div className="border border-[#353535] rounded-[2px] bg-[#1D1D1D] overflow-hidden">
              <div className="grid grid-cols-[1fr_54px_40px] sm:grid-cols-[1fr_90px_80px_140px_68px] gap-2 px-3 py-1.5 bg-[#191919] border-b border-[#353535] text-[10.5px] font-medium uppercase tracking-wide text-[#8A8A8A]">
                <span>Name</span>
                <span>Format</span>
                <span className="hidden sm:inline">Layers</span>
                <span className="hidden sm:inline">Modified</span>
                <span className="text-right">Action</span>
              </div>

              <div className="divide-y divide-[#2B2B2B]">
                {appProjects.map((project) => {
                  const layerCount = project.clips.filter((c) => c.kind !== 'audio').length;
                  const previewImage = project.clips.find(
                    (c) => c.kind === 'image' && c.mediaUrl && !c.mediaUrl.startsWith('blob:')
                  )?.mediaUrl;

                  return (
                    <div
                      key={project.id}
                      onClick={() => onOpenProject(project)}
                      className="group grid grid-cols-[1fr_54px_40px] sm:grid-cols-[1fr_90px_80px_140px_68px] gap-2 px-3 py-2.5 sm:py-2 items-center hover:bg-[#2A2A2A] cursor-pointer transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-11 h-7 bg-[#141414] border border-[#353535] rounded-[2px] overflow-hidden flex items-center justify-center shrink-0">
                          {previewImage ? (
                            <img
                              src={previewImage}
                              alt=""
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            meta.icon
                          )}
                        </div>
                        <span className="text-[12.5px] font-medium text-[#EBEBEB] truncate">
                          {project.title}
                        </span>
                      </div>

                      <span className="text-[11px] font-mono text-[#B0B0B0] tabular-nums">
                        {project.aspectRatio}
                      </span>

                      <span className="hidden sm:inline text-[11px] font-mono text-[#B0B0B0] tabular-nums">
                        {layerCount}
                      </span>

                      <span className="hidden sm:inline text-[11px] text-[#9E9E9E] truncate">
                        {formatProjectDate(project.updatedAt)}
                      </span>

                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteProject(project.id);
                          }}
                          className="p-1.5 sm:p-1 rounded-[2px] text-[#7E7E7E] hover:text-[#F05A5A] hover:bg-[#383838] transition-colors cursor-pointer"
                          title="Delete project"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </main>
      )}
    </div>
  );
};
