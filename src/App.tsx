import { useEffect, useState } from 'react';
import { Clapperboard, Film, Layers } from 'lucide-react';
import type { MainTab, PlayableItem, QualityMode, VaultTab } from './types/studio';
import { ActiveView } from './components/ActiveView';
import { ProjectsView } from './components/ProjectsView';
import { VaultView } from './components/VaultView';
import { ExportStage } from './components/ExportStage';
import { LegalPage, type LegalDocKind } from './components/LegalPage';
import { PROJECTS, projectToPlayable } from './projects';

function getLegalKindForPath(pathname: string): LegalDocKind | null {
  const clean = pathname.replace(/\/+$/, '').toLowerCase();
  if (clean === '/vault/privacy-policy' || clean === '/privacy-policy' || clean === '/privacy') {
    return 'privacy';
  }
  if (clean === '/vault/terms-of-service' || clean === '/terms-of-service' || clean === '/terms') {
    return 'terms';
  }
  return null;
}

function getInitialMainTab(pathname: string): MainTab {
  const clean = pathname.replace(/\/+$/, '').toLowerCase();
  if (clean === '/vault') return 'vault';
  if (clean === '/projects') return 'projects';
  return 'active';
}

function getMostRecentPlayable(): PlayableItem | null {
  if (PROJECTS.length === 0) return null;
  let best = PROJECTS[0];
  let bestTime = Date.parse(best.createdAt) || 0;
  for (let i = 1; i < PROJECTS.length; i++) {
    const candidate = PROJECTS[i];
    const t = Date.parse(candidate.createdAt) || 0;
    if (t >= bestTime) {
      best = candidate;
      bestTime = t;
    }
  }
  return projectToPlayable(best);
}

export default function App() {
  const [pathname, setPathname] = useState<string>(() =>
    typeof window !== 'undefined' ? window.location.pathname : '/'
  );

  useEffect(() => {
    const handlePopState = () => setPathname(window.location.pathname);
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = (nextPath: string) => {
    if (typeof window !== 'undefined' && window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    setPathname(nextPath);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Check hidden bare export stage route (?export=<projectId>)
  const exportProjectId =
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('export')
      : null;

  if (exportProjectId) {
    return <ExportStage projectId={exportProjectId} />;
  }

  const legalKind = getLegalKindForPath(pathname);
  if (legalKind) {
    return <LegalPage kind={legalKind} onNavigate={navigate} />;
  }

  return <StudioShell pathname={pathname} onNavigate={navigate} />;
}

const QUALITY_STORAGE_KEY = 'cube-canvas-quality-mode';

function StudioShell({
  pathname,
  onNavigate,
}: {
  pathname: string;
  onNavigate: (path: string) => void;
}) {
  const [mainTab, setMainTab] = useState<MainTab>(() => getInitialMainTab(pathname));
  const [vaultTab, setVaultTab] = useState<VaultTab>('home');
  const [activeItem, setActiveItem] = useState<PlayableItem | null>(() => getMostRecentPlayable());
  const [qualityMode, setQualityMode] = useState<QualityMode>(() => {
    try {
      const saved = window.localStorage.getItem(QUALITY_STORAGE_KEY);
      if (saved === 'ultra-smooth' || saved === 'live-3d') return saved;
    } catch {
      // Ignore storage access errors
    }
    return 'live-3d';
  });

  useEffect(() => {
    setMainTab(getInitialMainTab(pathname));
  }, [pathname]);

  useEffect(() => {
    try {
      window.localStorage.setItem(QUALITY_STORAGE_KEY, qualityMode);
    } catch {
      // Ignore storage access errors
    }
  }, [qualityMode]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [mainTab]);

  const handleOpenInActive = (item: PlayableItem) => {
    setActiveItem(item);
    setMainTab('active');
    if (pathname !== '/') onNavigate('/');
  };

  const handleJumpToVaultTemplates = () => {
    setVaultTab('templates');
    setMainTab('vault');
    if (pathname !== '/vault') onNavigate('/vault');
  };

  const handleSelectMainTab = (tab: MainTab) => {
    setMainTab(tab);
    const nextPath = tab === 'vault' ? '/vault' : tab === 'projects' ? '/projects' : '/';
    if (pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
  };

  const headerRightLabel =
    mainTab === 'projects'
      ? `${PROJECTS.length} ${PROJECTS.length === 1 ? 'project' : 'projects'}`
      : mainTab === 'vault'
        ? 'Vault'
        : activeItem
          ? activeItem.title
          : 'Active';

  return (
    <div className="studio-ambient-bg min-h-screen text-[#F1F5F9]">
      {/* Sleek single-row header matching Greduz Studio screenshots */}
      <header className="sticky top-0 z-30 border-b border-white/8 bg-[#07090F]/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 w-full max-w-4xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            {/* Cube Canvas Paris Rubik's mosaic brand mark */}
            <img
              src="/cube-canvas-logo-hd.png"
              alt="Cube Canvas"
              className="h-9 w-9 shrink-0 rounded-xl object-cover ring-1 ring-white/15 shadow-[0_4px_14px_rgba(250,204,21,0.2)]"
            />
            <span className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap">
              Cube Canvas
            </span>
          </div>

          <span className="text-sm font-medium text-slate-400 truncate max-w-[45%]">
            {headerRightLabel}
          </span>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10">
        {mainTab === 'active' && (
          <ActiveView
            item={activeItem}
            qualityMode={qualityMode}
            onQualityModeChange={setQualityMode}
            onOpenVaultTemplates={handleJumpToVaultTemplates}
          />
        )}

        {mainTab === 'projects' && (
          <ProjectsView
            onSelectProject={handleOpenInActive}
            onOpenVaultTemplates={handleJumpToVaultTemplates}
          />
        )}

        {mainTab === 'vault' && (
          <VaultView
            activeVaultTab={vaultTab}
            onVaultTabChange={setVaultTab}
            qualityMode={qualityMode}
            onOpenInActive={handleOpenInActive}
            onNavigate={onNavigate}
          />
        )}
      </main>

      {/* Floating Bottom Pill Navigation Bar (Exact Greduz Studio signature) */}
      <nav
        aria-label="Primary Navigation"
        className="fixed bottom-4 left-1/2 z-40 w-[calc(100%-2rem)] max-w-md -translate-x-1/2"
      >
        <div className="glass-nav flex items-center justify-between gap-1 rounded-full p-1.5">
          {[
            { id: 'active' as MainTab, label: 'Active', icon: Clapperboard },
            { id: 'projects' as MainTab, label: 'Projects', icon: Film },
            { id: 'vault' as MainTab, label: 'Vault', icon: Layers },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = mainTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleSelectMainTab(tab.id)}
                className={`flex flex-1 items-center justify-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-white text-[#07090F] shadow-[0_4px_16px_rgba(255,255,255,0.2)]'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Icon className={`h-4 w-4 ${active ? 'text-[#2563EB]' : ''}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
