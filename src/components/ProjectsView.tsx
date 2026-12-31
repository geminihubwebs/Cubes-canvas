import { useMemo, useState } from 'react';
import { ArrowDownWideNarrow, ChevronRight, FolderOpen, Layers, Search, Upload } from 'lucide-react';
import { PROJECTS, projectToPlayable } from '../projects';
import { TEMPLATES, getTemplateById } from '../templates';
import type { PlayableItem, TemplateId } from '../types/studio';
import { ExportingTab } from './ExportingTab';

interface ProjectsViewProps {
  onSelectProject: (item: PlayableItem) => void;
  onOpenVaultTemplates: () => void;
}

type ProjectsSubTab = 'all' | 'exporting';

export function ProjectsView({ onSelectProject, onOpenVaultTemplates }: ProjectsViewProps) {
  const [subTab, setSubTab] = useState<ProjectsSubTab>('all');
  const [query, setQuery] = useState('');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');
  const [templateFilter, setTemplateFilter] = useState<'all' | TemplateId>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = PROJECTS.filter((p) => {
      if (templateFilter !== 'all' && p.templateId !== templateFilter) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q) ||
        p.templateId.toLowerCase().includes(q) ||
        p.imageLabel.toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      const aTime = Date.parse(a.createdAt) || 0;
      const bTime = Date.parse(b.createdAt) || 0;
      return sortOrder === 'newest' ? bTime - aTime : aTime - bTime;
    });
  }, [query, templateFilter, sortOrder]);

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 px-4 pb-32 pt-4">
      {/* Top rounded tab switcher: All Projects | Exporting */}
      <div className="flex w-full items-center gap-1 rounded-full border border-white/12 bg-[#0B0F19]/90 p-1.5">
        <button
          type="button"
          onClick={() => setSubTab('all')}
          className={`flex flex-1 items-center justify-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
            subTab === 'all'
              ? 'bg-white text-[#07090F] shadow-sm'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Layers className="h-4 w-4" />
          <span>All Projects</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('exporting')}
          className={`flex flex-1 items-center justify-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
            subTab === 'exporting'
              ? 'bg-white text-[#07090F] shadow-sm'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <Upload className="h-4 w-4" />
          <span>Exporting</span>
        </button>
      </div>

      {subTab === 'exporting' ? (
        <ExportingTab />
      ) : (
        <>
          {/* Search bar */}
          <div className="relative">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search projects by title, template, or ID..."
              className="w-full rounded-full border border-white/12 bg-[#0B0F19]/85 py-3.5 pl-11 pr-5 text-sm text-white placeholder:text-slate-500 outline-none transition-colors focus:border-[#38BDF8]"
            />
          </div>

          {/* Wide Newest First / Oldest First sorting control */}
          <div className="flex w-full items-center gap-1 rounded-full border border-white/12 bg-[#0B0F19]/85 p-1">
            <button
              type="button"
              onClick={() => setSortOrder('newest')}
              className={`flex flex-1 items-center justify-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                sortOrder === 'newest'
                  ? 'bg-[#2563EB] text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <ArrowDownWideNarrow className="h-3.5 w-3.5" />
              <span>Newest First</span>
            </button>
            <button
              type="button"
              onClick={() => setSortOrder('oldest')}
              className={`flex flex-1 items-center justify-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                sortOrder === 'oldest'
                  ? 'bg-[#2563EB] text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <ArrowDownWideNarrow className="h-3.5 w-3.5 rotate-180" />
              <span>Oldest First</span>
            </button>
          </div>

          {/* Horizontally scrollable template chooser */}
          <div className="flex w-full items-center gap-2 overflow-x-auto pb-1 no-scrollbar flex-nowrap">
            <button
              type="button"
              onClick={() => setTemplateFilter('all')}
              className={`rounded-full px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                templateFilter === 'all'
                  ? 'bg-white text-[#07090F]'
                  : 'border border-white/12 bg-white/[0.03] text-slate-300 hover:bg-white/[0.08]'
              }`}
            >
              All
            </button>
            {TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => setTemplateFilter(tpl.id)}
                className={`rounded-full px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  templateFilter === tpl.id
                    ? 'bg-[#FACC15] text-[#07090F]'
                    : 'border border-white/12 bg-white/[0.03] text-slate-300 hover:bg-white/[0.08]'
                }`}
              >
                {tpl.name}
              </button>
            ))}
          </div>

          {/* Empty state on first boot (0 demo projects) */}
          {filtered.length === 0 ? (
            <div className="glass-card rounded-[28px] p-8 text-center sm:p-10">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-white/12 bg-white/[0.04] text-[#FACC15]">
                <FolderOpen className="h-6 w-6" />
              </div>
              <h2 className="mt-4 font-display text-xl font-bold text-white">
                {PROJECTS.length === 0 ? 'No projects created yet' : 'No matching projects'}
              </h2>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-400">
                {PROJECTS.length === 0
                  ? 'This studio starts completely clean with 0 demo projects. Add standalone project files under src/projects/ using PROJECT_WORKFLOW.md, or preview the four permanent templates in the Vault.'
                  : 'Try adjusting your search query or clearing the template filter.'}
              </p>
              <button
                type="button"
                onClick={onOpenVaultTemplates}
                className="mt-6 inline-flex items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] px-7 py-3 text-sm font-semibold text-white transition-transform hover:brightness-110 active:scale-95 cursor-pointer"
              >
                <span>Explore Templates</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {filtered.map((project) => {
                const tpl = getTemplateById(project.templateId);
                return (
                  <article key={project.id} className="glass-card rounded-[28px] p-5 sm:p-6">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <div className="font-mono text-xs text-[#38BDF8]">{project.id}</div>
                        <h3 className="mt-1 font-display text-xl font-bold text-white truncate">
                          {project.title}
                        </h3>
                        <p className="mt-1 text-sm text-slate-400">{project.imageLabel}</p>
                      </div>
                      <img
                        src={project.imageUrl}
                        alt={project.imageLabel}
                        className="h-14 w-14 shrink-0 rounded-xl border border-white/15 object-cover"
                      />
                    </div>

                    <div className="mt-4 grid grid-cols-4 gap-3 border-t border-white/8 pt-4 text-xs">
                      <div>
                        <div className="text-slate-500">Template</div>
                        <div className="mt-0.5 font-semibold text-white">{tpl.name}</div>
                      </div>
                      <div>
                        <div className="text-slate-500">Ratio</div>
                        <div className="mt-0.5 font-semibold text-white">9:16</div>
                      </div>
                      <div>
                        <div className="text-slate-500">Length</div>
                        <div className="mt-0.5 font-mono font-semibold tabular-nums text-white">
                          {project.duration.toFixed(1)}s
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500">Rate</div>
                        <div className="mt-0.5 font-mono font-semibold tabular-nums text-white">
                          {project.fps} fps
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onSelectProject(projectToPlayable(project))}
                      className="mt-4 w-full rounded-full bg-white py-3 text-sm font-semibold text-[#07090F] transition-colors hover:bg-[#FACC15] cursor-pointer"
                    >
                      View Project
                    </button>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
