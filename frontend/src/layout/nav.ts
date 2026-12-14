import type { IconName } from '../components/Icon'

export type AreaId = 'overview' | 'home' | 'inbox' | 'apps' | 'projects' | 'tasks' | 'learning' | 'activity' | 'search' | 'settings'

export type Area = {
  id: AreaId
  label: string
  path: string
  icon: IconName
  /** Build step that brings this area (1 = already here). */
  step: number
  /** One plain line on what lives here. */
  blurb: string
}

export const AREAS: Record<AreaId, Area> = {
  overview: { id: 'overview', label: 'Overview', path: '/overview', icon: 'overview', step: 1, blurb: 'Your whole workspace at a glance.' },
  home: { id: 'home', label: 'Home', path: '/home', icon: 'home', step: 2, blurb: 'Your working dashboard: number cards, active projects, today’s tasks, this week’s chart and pinned apps.' },
  inbox: { id: 'inbox', label: 'Inbox', path: '/inbox', icon: 'inbox', step: 2, blurb: 'Quick capture: type, paste or drop anything now and sort it later.' },
  apps: { id: 'apps', label: 'Apps & sites', path: '/apps', icon: 'apps', step: 2, blurb: 'Your websites and laptop software in folders, most-used first, with a note on each.' },
  projects: { id: 'projects', label: 'Projects', path: '/projects', icon: 'projects', step: 3, blurb: 'Each project’s status, progress, tech, links, files and milestones.' },
  tasks: { id: 'tasks', label: 'Tasks', path: '/tasks', icon: 'tasks', step: 3, blurb: 'A board and a list with deadlines, reminders, repeating tasks and a calendar.' },
  learning: { id: 'learning', label: 'Learning', path: '/learning', icon: 'learning', step: 4, blurb: 'Words, concepts, notes, videos, articles, screenshots, documents and code, with flashcards.' },
  activity: { id: 'activity', label: 'Activity', path: '/activity', icon: 'activity', step: 5, blurb: 'Tasks done, time on projects, most-opened apps and your learning streak.' },
  search: { id: 'search', label: 'Search', path: '/search', icon: 'search', step: 5, blurb: 'One box that finds titles, notes, tags and text inside your PDFs and documents.' },
  settings: { id: 'settings', label: 'Settings', path: '/settings', icon: 'settings', step: 1, blurb: 'Theme, palette, account and backup.' },
}

/** The newest build step that is finished. Areas from later steps show a chip. */
export const BUILT_STEP = 2

export const MENU: AreaId[] = ['overview', 'home', 'inbox', 'apps', 'projects', 'tasks', 'learning', 'activity']

export function areaForPath(pathname: string): Area | undefined {
  return Object.values(AREAS).find((a) => pathname === a.path || pathname.startsWith(a.path + '/'))
}
