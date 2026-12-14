import type { App, Folder } from '../api/apps'
import type { HomeSummary } from '../api/home'
import type { InboxItem } from '../api/inbox'

export function inboxItem(over: Partial<InboxItem> = {}): InboxItem {
  return {
    id: 1,
    kind: 'note',
    text: 'buy milk',
    url: '',
    title: '',
    status: 'new',
    file_url: null,
    file_name: '',
    file_size: 0,
    file_type: '',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    ...over,
  }
}

export function app(over: Partial<App> = {}): App {
  return {
    id: 1,
    kind: 'website',
    name: 'Claude',
    url: 'https://claude.ai',
    download_url: '',
    usage: 'Thinking partner',
    note: '',
    folder: null,
    pinned: false,
    open_count: 3,
    last_opened_at: null,
    created_at: new Date().toISOString(),
    ...over,
  }
}

export function folder(over: Partial<Folder> = {}): Folder {
  return { id: 7, name: 'AI tools', position: 0, app_count: 1, ...over }
}

export function home(over: Partial<HomeSummary> = {}): HomeSummary {
  const monday = new Date()
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7))
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday)
    d.setDate(monday.getDate() + i)
    return { date: d.toLocaleDateString('en-CA'), captured: 0, opens: 0, done: 0 }
  })
  return {
    inbox_new: 0,
    captured_this_week: 0,
    apps_saved: 0,
    app_opens_this_week: 0,
    tasks_due_today: 0,
    tasks_done_this_week: 0,
    active_projects: 0,
    learning_items: 0,
    learning_streak: 0,
    cards_due: 0,
    projects: [],
    today_tasks: [],
    week,
    pinned_apps: [],
    recent_inbox: [],
    ...over,
  }
}

export function task(over: Partial<import('../api/work').Task> = {}): import('../api/work').Task {
  return {
    id: 1,
    title: 'Write tests',
    notes: '',
    status: 'todo',
    priority: 'medium',
    project: null,
    project_name: null,
    due_date: null,
    due_time: null,
    remind_at: null,
    repeat: '',
    completed_at: null,
    position: 0,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    ...over,
  }
}

export function project(over: Partial<import('../api/work').Project> = {}): import('../api/work').Project {
  return {
    id: 4,
    name: 'MyDeck',
    description: 'Personal workspace',
    notes: '',
    status: 'active',
    progress: 40,
    tech: 'React, Django',
    links: [],
    milestones: [],
    open_tasks: 1,
    total_tasks: 2,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    ...over,
  }
}
