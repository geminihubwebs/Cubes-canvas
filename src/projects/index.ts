import type { PlayableItem, ProjectSpec } from '../types/studio';
import { getTemplateById } from '../templates';
import { godzillaProject } from './godzilla';
import { ukFlagProject } from './uk-flag';
import { tajMahalProject } from './taj-mahal';
import { yellowLamborghiniProject } from './yellow-lamborghini';
import { mexicoFlagProject } from './mexico-flag';
import { youtubeIconProject } from './youtube-icon';
import { championsLeagueProject } from './champions-league';
import { africanLionProject } from './african-lion';
import { pubgHelmetProject } from './pubg-helmet';
import { planetSaturnProject } from './planet-saturn';

/**
 * Standalone project registry.
 * Rolling rule: when adding a new batch of projects, remove the previous batch's `.ts` files and images first.
 * See `PROJECT_WORKFLOW.md` for the full checklist.
 */
export const PROJECTS: ProjectSpec[] = [
  godzillaProject,
  ukFlagProject,
  tajMahalProject,
  yellowLamborghiniProject,
  mexicoFlagProject,
  youtubeIconProject,
  championsLeagueProject,
  africanLionProject,
  pubgHelmetProject,
  planetSaturnProject,
];

export function getProjectById(id: string): ProjectSpec | undefined {
  return PROJECTS.find((p) => p.id === id);
}

export function projectToPlayable(project: ProjectSpec): PlayableItem {
  const tpl = getTemplateById(project.templateId);
  return {
    kind: 'project',
    format: project.format ?? tpl.format,
    id: project.id,
    title: project.title,
    subtitle: `${tpl.name} · ${project.imageLabel}`,
    templateId: project.templateId,
    imageUrl: project.imageUrl,
    imageLabel: project.imageLabel,
    backdrop: project.backdrop,
    seed: project.seed,
    duration: project.duration,
    fps: project.fps,
    width: project.width,
    height: project.height,
    endingStyle: tpl.endingStyle,
    cameraBehavior: tpl.cameraBehavior,
    phases: tpl.phases,
    usedSfxFiles: tpl.usedSfxFiles,
    accentHex: tpl.accentHex,
    createdAt: project.createdAt,
    socialCopy: project.socialCopy,
    bgm: project.bgm ?? tpl.bgm,
  };
}

export function resolvePlayableById(id: string): PlayableItem | null {
  const project = getProjectById(id);
  if (project) return projectToPlayable(project);
  // Allow exporting/previewing permanent templates via template-everest / template-prism / template-atlas / etc.
  if (id.startsWith('template-')) {
    const rawId = id.replace('template-', '') as 'everest' | 'prism' | 'swiss' | 'neon' | 'atlas';
    const tpl = getTemplateById(rawId);
    if (tpl && tpl.exportId === id) {
      return {
        kind: 'template',
        format: tpl.format,
        id: tpl.exportId,
        title: tpl.name,
        subtitle: tpl.tagline,
        templateId: tpl.id,
        imageUrl: tpl.mockupImage,
        imageLabel: tpl.mockupLabel,
        backdrop: tpl.backdrop,
        seed: tpl.defaultSeed,
        duration: tpl.duration,
        fps: tpl.fps,
        width: tpl.width,
        height: tpl.height,
        endingStyle: tpl.endingStyle,
        cameraBehavior: tpl.cameraBehavior,
        phases: tpl.phases,
        usedSfxFiles: tpl.usedSfxFiles,
        accentHex: tpl.accentHex,
        bgm: tpl.bgm,
      };
    }
  }
  return null;
}
