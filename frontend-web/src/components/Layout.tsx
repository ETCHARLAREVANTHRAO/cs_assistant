import { isAxiosError } from 'axios';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useUnreadMessages } from '../services/messages';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { isUserAdmin } from '../utils/admin';
import {
  notificationsList,
  notificationsMarkAllRead,
  notificationsMarkRead,
  type NotificationItem,
} from '../services/api';

export type PageKey =
  | 'home'
  | 'messages'
  | 'chat'
  | 'documents'
  | 'learning'
  | 'doubts'
  | 'revision-planner'
  | 'resources'
  | 'ai'
  | 'community'
  | 'exam-info'
  | 'motivation'
  | 'revision'
  | 'quiz'
  | 'pyq'
  | 'progress'
  | 'downloads'
  | 'settings'
  | 'account'
  | 'usage'
  | 'billing'
  | 'research'
  | 'resume'
  | 'interview'
  | 'algorithms'
  | 'flashcards'
  | 'battle'
  | 'predictor'
  | 'offline-ai'
  | 'calculator'
  | 'automata'
  | 'knowledge-graph'
  | 'sandbox'
  | 'audio-study'
  | 'notes-scanner'
  | 'github-analyzer'
  | 'projects'
  | 'technology-workbench';

interface NavItem {
  label: string;
  icon: string;
  to: string;
  badge?: string;
  admin?: boolean;
}

interface NavSection {
  title: string;
  icon: string;
  items: NavItem[];
}

const MAIN_LINKS: NavItem[] = [
  { label: 'Home', icon: 'home', to: '/home' },
  { label: 'Chat', icon: 'smart_toy', to: '/chat' },
];

const NAV_SECTIONS: NavSection[] = [
  {
    title: 'AI Assistant',
    icon: 'smart_toy',
    items: [
      { label: 'AI Study Tools', icon: 'auto_awesome', to: '/ai' },
      { label: 'Doubt Solver', icon: 'psychology_alt', to: '/doubts' },
      { label: 'Document Library', icon: 'folder_open', to: '/documents' },
      { label: 'Offline Edge AI', icon: 'terminal', to: '/offline-ai', badge: 'Local' },
    ],
  },
  {
    title: 'Learning & Revision',
    icon: 'menu_book',
    items: [
      { label: 'Curriculum & Concepts', icon: 'menu_book', to: '/learning' },
      { label: 'Study & Revision Planner', icon: 'event_note', to: '/revision-planner' },
      { label: 'High-Yield Revision', icon: 'history_edu', to: '/revision' },
      { label: 'Flashcards', icon: 'psychology', to: '/flashcards' },
      { label: 'Audio & Podcasts', icon: 'podcasts', to: '/audio-study' },
      { label: 'CS Knowledge Base', icon: 'auto_stories', to: '/resources' },
    ],
  },
  {
    title: 'Practice & Exams',
    icon: 'school',
    items: [
      { label: 'Previous-Year Questions', icon: 'history_edu', to: '/pyq' },
      { label: 'Adaptive Skills Quiz', icon: 'quiz', to: '/quiz' },
      { label: 'Mock Tests', icon: 'assignment', to: '/mock-test' },
      { label: 'Scientific & Exam Calculator', icon: 'calculate', to: '/calculator' },
      { label: 'Exam Information', icon: 'campaign', to: '/exam-info' },
    ],
  },
  {
    title: 'Labs & Research',
    icon: 'science',
    items: [
      { label: 'GitHub Analyzer', icon: 'account_tree', to: '/github-analyzer' },
      { label: 'Project Studio', icon: 'construction', to: '/projects' },
      { label: 'Technology Workbench', icon: 'terminal', to: '/technology-workbench' },
      { label: 'Systems Visualizer', icon: 'hub', to: '/algorithms' },
      { label: 'Automata & State Machines', icon: 'schema', to: '/automata' },
      { label: 'C Memory & Pointers', icon: 'memory', to: '/sandbox' },
      { label: 'Notes to LaTeX', icon: 'document_scanner', to: '/notes-scanner', badge: 'OCR' },
      { label: 'Skill & Competency Radar', icon: 'radar', to: '/knowledge-graph' },
      { label: 'Research Paper Hub', icon: 'biotech', to: '/research', badge: 'arXiv' },
      { label: 'Admin Dashboard', icon: 'admin_panel_settings', to: '/admin/dashboard', admin: true },
      { label: 'Manage Content', icon: 'edit_note', to: '/admin/content', admin: true },
      { label: 'Drive Sync', icon: 'sync', to: '/admin/drive-sync', admin: true },
    ],
  },
  {
    title: 'Career & Admissions',
    icon: 'work',
    items: [
      { label: 'AI Resume Builder', icon: 'assignment_ind', to: '/resume' },
      { label: 'AI Technical Interview', icon: 'record_voice_over', to: '/interview' },
      { label: 'Admissions & PSU Predictor', icon: 'analytics', to: '/predictor' },
    ],
  },
  {
    title: 'Community',
    icon: 'groups',
    items: [
      { label: 'Engineers Community', icon: 'groups', to: '/community' },
      { label: 'Messages', icon: 'forum', to: '/messages' },
      { label: 'Speed Duel', icon: 'swords', to: '/battle' },
      { label: 'Daily Motivation', icon: 'bolt', to: '/motivation' },
    ],
  },
];

const PROFILE_ITEMS: NavItem[] = [
  { label: 'Account Details', icon: 'person', to: '/account' },
  { label: 'My Progress & Analytics', icon: 'analytics', to: '/progress' },
  { label: 'Plans, Billing & Payment', icon: 'payments', to: '/billing' },
  { label: 'Settings & Preferences', icon: 'tune', to: '/settings' },
  { label: 'Downloads & Offline Assets', icon: 'download', to: '/downloads' },
  { label: 'Usage Dashboard', icon: 'monitoring', to: '/usage' },
];

const headerButtonClass = 'inline-flex items-center gap-2 rounded-xl p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800';
const railStorageKey = 'navigationIconRail';
const notificationRefreshMs = 5 * 60 * 1000;

interface LayoutProps {
  activePage?: PageKey;
  children: ReactNode;
  title?: string;
  searchPlaceholder?: string;
}

export default function Layout({ activePage = 'chat', children, title, searchPlaceholder }: LayoutProps) {
  const { currentUser, signOutUser } = useAuth();
  const navigate = useNavigate();
  const unreadMessages = useUnreadMessages();
  const { pathname } = useLocation();
  const drawerRef = useRef<HTMLDialogElement>(null);
  const collapseRef = useRef<HTMLButtonElement>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerView, setDrawerView] = useState<'menu' | 'profile'>('menu');
  const [showIconRail, setShowIconRail] = useState(() => sessionStorage.getItem(railStorageKey) === 'true');
  const activePath = pathname === '/feed' ? '/home' : pathname === '/resume-builder' ? '/resume' : pathname;
  const isActive = (path: string) => activePath === path || activePath.startsWith(path + '/');
  const [section, setSection] = useState(() =>
    NAV_SECTIONS.find((category) => category.items.some((item) => isActive(item.to)))?.title ?? NAV_SECTIONS[0].title,
  );
  const isAdmin = isUserAdmin(currentUser?.email);
  const bellRef = useRef<HTMLDivElement>(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notificationError, setNotificationError] = useState('');
  const notificationRefresh = useRef({ userId: currentUser?.uid, inProgress: false, retryAfter: 0 });
  const [isDarkMode, setIsDarkMode] = useState(() => {
    return localStorage.getItem('darkMode') === 'true' || document.documentElement.classList.contains('dark');
  });

  const avatarLetter = (currentUser?.displayName || currentUser?.email || 'A')
    .charAt(0)
    .toUpperCase();

  const toggleDarkMode = () => {
    const next = !isDarkMode;
    setIsDarkMode(next);
    localStorage.setItem('darkMode', String(next));
    if (next) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  };

  async function refreshNotifications() {
    const refresh = notificationRefresh.current;
    if (!currentUser || refresh.inProgress || Date.now() < refresh.retryAfter) return;
    refresh.inProgress = true;
    try {
      const data = await notificationsList();
      if (notificationRefresh.current !== refresh) return;
      setNotifications(data.notifications);
      setUnreadCount(data.unread_count);
      setNotificationError('');
    } catch (error) {
      if (notificationRefresh.current !== refresh) return;
      if (isAxiosError(error) && [429, 503].includes(error.response?.status ?? 0)) {
        refresh.retryAfter = Date.now() + notificationRefreshMs;
      }
      setNotificationError('Notifications are temporarily unavailable.');
    } finally {
      refresh.inProgress = false;
    }
  }

  useEffect(() => {
    if (notificationRefresh.current.userId !== currentUser?.uid) {
      notificationRefresh.current = { userId: currentUser?.uid, inProgress: false, retryAfter: 0 };
      setNotifications([]);
      setUnreadCount(0);
      setNotificationError('');
    }
    refreshNotifications();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') refreshNotifications();
    }, notificationRefreshMs);
    return () => window.clearInterval(timer);
  }, [currentUser?.uid]);

  useEffect(() => {
    function onPointerDown(event: MouseEvent) {
      if (!bellRef.current?.contains(event.target as Node)) setPanelOpen(false);
    }
    window.addEventListener('mousedown', onPointerDown);
    return () => window.removeEventListener('mousedown', onPointerDown);
  }, []);

  async function openNotification(item: NotificationItem) {
    try {
      if (!item.read) {
        const data = await notificationsMarkRead(item.notification_id);
        setNotifications(data.notifications);
        setUnreadCount(data.unread_count);
      }
    } catch {}
    setPanelOpen(false);
    if (item.action_route) navigate(item.action_route);
  }

  async function markAllRead() {
    try {
      const data = await notificationsMarkAllRead();
      setNotifications(data.notifications);
      setUnreadCount(data.unread_count);
    } catch {}
  }

  useEffect(() => {
    const drawer = drawerRef.current;
    if (drawerOpen && drawer && !drawer.open) drawer.showModal();
    if (!drawerOpen && drawer?.open) drawer.close();
  }, [drawerOpen]);

  useEffect(() => {
    if (drawerOpen) collapseRef.current?.focus();
  }, [drawerOpen, drawerView]);

  useEffect(() => {
    setDrawerOpen(false);
    setSection(NAV_SECTIONS.find((category) =>
      category.items.some((item) => activePath === item.to || activePath.startsWith(item.to + '/')),
    )?.title ?? NAV_SECTIONS[0].title);
  }, [activePath]);

  function openDrawer(view: 'menu' | 'profile') {
    setPanelOpen(false);
    setDrawerView(view);
    setDrawerOpen(true);
  }

  function collapseToIcons() {
    sessionStorage.setItem(railStorageKey, 'true');
    setShowIconRail(true);
    setDrawerOpen(false);
  }

  function renderLink(item: NavItem) {
    const active = isActive(item.to) || (activePath === '/' && item.to === `/${activePage}`);
    return (
      <Link
        key={item.to}
        to={item.to}
        onClick={() => setDrawerOpen(false)}
        aria-current={active ? 'page' : undefined}
        className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium ${
          active
            ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300'
            : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
        }`}
      >
        <span className="material-symbols-outlined text-[19px]" aria-hidden="true">{item.icon}</span>
        <span className="min-w-0 flex-1">{item.label}</span>
        {item.to === '/messages' && unreadMessages > 0 && (
          <span className="rounded-full bg-indigo-600 px-2 py-0.5 text-xs text-white">{unreadMessages}</span>
        )}
        {item.badge && <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] dark:bg-slate-800">{item.badge}</span>}
      </Link>
    );
  }

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#f8fafc] font-sans text-slate-800 antialiased dark:bg-[#07080e] dark:text-slate-100">
      <dialog
        ref={drawerRef}
        id="workspace-drawer"
        aria-labelledby="workspace-drawer-title"
        className="workspace-drawer border-r border-slate-200 bg-white text-slate-900 shadow-2xl dark:border-slate-800 dark:bg-[#0d0f1b] dark:text-white"
        onClose={() => setDrawerOpen(false)}
        onClick={(event) => {
          if (event.target === event.currentTarget) setDrawerOpen(false);
        }}
      >
        <div className="flex h-full flex-col">
          <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
            <h2 id="workspace-drawer-title" className="text-lg font-bold">
              {drawerView === 'menu' ? 'Explore' : 'Profile'}
            </h2>
            <button ref={collapseRef} type="button" aria-label="Collapse to icons" title="Collapse to icons" className={headerButtonClass} onClick={collapseToIcons}>
              <span className="material-symbols-outlined" aria-hidden="true">chevron_left</span>
            </button>
          </div>
          {drawerView === 'menu' ? (
            <>
              <nav aria-label="Main categories" className="flex-1 space-y-2 overflow-y-auto px-4 py-4">
                <div className="space-y-1 pb-1">{MAIN_LINKS.map(renderLink)}</div>
                {NAV_SECTIONS.map((category, index) => {
                  const expanded = section === category.title;
                  const items = category.items.filter((item) => !item.admin || isAdmin);
                  return (
                    <div key={category.title} className="rounded-2xl border border-slate-200 dark:border-slate-800">
                      <button
                        type="button"
                        aria-expanded={expanded}
                        aria-controls={`category-${index}`}
                        onClick={() => setSection(expanded ? '' : category.title)}
                        className="flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800/60"
                      >
                        <span className="material-symbols-outlined text-[20px] text-indigo-500" aria-hidden="true">{category.icon}</span>
                        <span className="flex-1">{category.title}</span>
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">{items.length}</span>
                        <span className={`material-symbols-outlined text-[18px] transition-transform motion-reduce:transition-none ${expanded ? 'rotate-180' : ''}`} aria-hidden="true">expand_more</span>
                      </button>
                      <div id={`category-${index}`} inert={!expanded} className={`grid transition-[grid-template-rows] duration-200 motion-reduce:transition-none ${expanded ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
                        <div className="min-h-0 overflow-hidden">
                          <div className="space-y-0.5 px-2 pb-2">{items.map(renderLink)}</div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </nav>
              <div className="shrink-0 border-t border-slate-200 p-4 dark:border-slate-800">
                <button type="button" onClick={() => openDrawer('profile')} className={`${headerButtonClass} w-full text-left text-sm font-semibold`}>
                  <span className="grid h-8 w-8 place-items-center rounded-lg bg-indigo-600 text-white" aria-hidden="true">{avatarLetter}</span>
                  Profile
                  <span className="material-symbols-outlined ml-auto text-[18px]" aria-hidden="true">chevron_right</span>
                </button>
              </div>
            </>
          ) : (
            <div className="flex-1 overflow-y-auto px-4 py-4">
              <div className="mb-4 rounded-2xl bg-slate-50 p-4 dark:bg-slate-900">
                <p className="break-words text-sm font-semibold">{currentUser?.displayName || currentUser?.email || 'Account'}</p>
                {currentUser?.displayName && <p className="break-words text-xs text-slate-500 dark:text-slate-400">{currentUser.email}</p>}
                <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">{currentUser?.emailVerified ? 'Email verified' : 'Email verification pending'}</p>
              </div>
              <nav aria-label="Profile links" className="space-y-1">{PROFILE_ITEMS.map(renderLink)}</nav>
              <div className="mt-4 space-y-1 border-t border-slate-200 pt-3 dark:border-slate-800">
                <button type="button" onClick={toggleDarkMode} className={`${headerButtonClass} w-full px-3 text-sm`}>
                  <span className="material-symbols-outlined text-[19px]" aria-hidden="true">{isDarkMode ? 'light_mode' : 'dark_mode'}</span>
                  {isDarkMode ? 'Switch to light mode' : 'Switch to dark mode'}
                </button>
                {currentUser && (
                  <button type="button" onClick={() => signOutUser()} className={`${headerButtonClass} w-full px-3 text-sm`}>
                    <span className="material-symbols-outlined text-[19px]" aria-hidden="true">logout</span>
                    Sign Out
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </dialog>

      {showIconRail && (
        <nav aria-label="Category shortcuts" className="flex w-12 shrink-0 flex-col items-center gap-1.5 overflow-y-auto border-r border-slate-200 bg-white px-1 py-3 dark:border-slate-800 dark:bg-[#0d0f1b] sm:w-16">
          {MAIN_LINKS.map(item => (
            <Link key={item.to} to={item.to} title={item.label} aria-label={item.label}
              aria-current={isActive(item.to) ? 'page' : undefined}
              className={`${headerButtonClass} justify-center aria-[current=page]:bg-indigo-100 aria-[current=page]:text-indigo-700 dark:aria-[current=page]:bg-indigo-950`}>
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">{item.icon}</span>
            </Link>
          ))}
          {NAV_SECTIONS.map((category) => {
            const active = category.items.some((item) => isActive(item.to));
            return (
              <button
                key={category.title}
                type="button"
                aria-label={category.title}
                title={category.title}
                aria-haspopup="dialog"
                aria-controls="workspace-drawer"
                onClick={() => {
                  setSection(category.title);
                  openDrawer('menu');
                }}
                className={`${headerButtonClass} justify-center ${active ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300' : ''}`}
              >
                <span className="material-symbols-outlined text-[22px]" aria-hidden="true">{category.icon}</span>
              </button>
            );
          })}
          <button
            type="button"
            aria-label="Profile"
            title="Profile"
            aria-haspopup="dialog"
            aria-controls="workspace-drawer"
            onClick={() => openDrawer('profile')}
            className={`${headerButtonClass} mt-auto justify-center`}
          >
            <span className="grid h-7 w-7 place-items-center rounded-lg bg-indigo-600 text-xs font-bold text-white" aria-hidden="true">{avatarLetter}</span>
          </button>
        </nav>
      )}

      <div className="relative flex h-full min-w-0 flex-1 flex-col overflow-hidden">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-slate-200/80 bg-white/80 px-4 py-3.5 backdrop-blur-xl dark:border-slate-800/80 dark:bg-[#0d0f1b]/80 md:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => openDrawer('menu')}
              aria-label="Open navigation"
              aria-haspopup="dialog"
              aria-expanded={drawerOpen && drawerView === 'menu'}
              aria-controls="workspace-drawer"
              className={headerButtonClass}
            >
              <span className="material-symbols-outlined text-[24px]" aria-hidden="true">menu</span>
            </button>
            <Link to="/home" aria-label="Home" title="Home" className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-tr from-indigo-600 to-purple-600 text-white">
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">home</span>
            </Link>
            <h1 className="text-sm font-bold leading-tight text-slate-900 dark:text-white sm:text-lg">
              {title || 'My Assistant · GATE CS'}
            </h1>
          </div>

          {/* Center: Search Box (Desktop) */}
          {searchPlaceholder && (
            <div className="hidden lg:flex flex-1 max-w-md mx-6 items-center">
              <div className="relative w-full">
                <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-[18px]">
                  search
                </span>
                <input
                  type="text"
                  placeholder={searchPlaceholder}
                  className="w-full pl-10 pr-10 py-1.5 bg-slate-100/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800/80 rounded-xl text-[13px] text-slate-800 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 transition-all"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                  ⌘K
                </span>
              </div>
            </div>
          )}

          {/* Right: Quick Actions, Notifications, User */}
          <div className="flex items-center gap-2.5 ml-auto">
            <Link to="/messages" aria-label={`Messages, ${unreadMessages} unread`} title="Messages" className={`relative ${headerButtonClass}`}>
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">forum</span>
              {unreadMessages > 0 && <span className="absolute -right-1 -top-1 rounded-full bg-indigo-600 px-1.5 text-[10px] font-bold text-white">{unreadMessages}</span>}
            </Link>
            {/* Notifications Bell */}
            <div className="relative" ref={bellRef}>
              <button
                aria-label="Notifications"
                onClick={() => {
                  setPanelOpen((open) => !open);
                  if (!panelOpen) refreshNotifications();
                }}
                className="relative p-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-all"
              >
                <span className="material-symbols-outlined text-[20px]">notifications</span>
                {unreadCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 min-w-[17px] h-[17px] px-1 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center border-2 border-white dark:border-[#0d0f1b]">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {/* Notification Popover Dropdown */}
              {panelOpen && (
                <div className="absolute right-0 mt-2 w-[min(21rem,calc(100vw-1.5rem))] sm:w-96 max-w-[calc(100vw-1.5rem)] rounded-2xl bg-white dark:bg-[#111322] border border-slate-200 dark:border-slate-800 shadow-2xl shadow-indigo-950/20 z-50 overflow-hidden">
                  <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 dark:border-slate-800/70 bg-slate-50/70 dark:bg-[#0c0e1a]/70">
                    <div className="flex items-center gap-2">
                      <span className="material-symbols-outlined text-indigo-500 text-[18px]">notifications_active</span>
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
                        Notifications
                      </span>
                    </div>
                    {unreadCount > 0 && (
                      <button
                        onClick={markAllRead}
                        className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  {notificationError && (
                    <p role="status" className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                      {notificationError}
                    </p>
                  )}
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/50">
                    {notifications.length === 0 ? (
                      !notificationError && <div className="py-8 text-center text-xs text-slate-400">
                        No notifications yet. You're all caught up!
                      </div>
                    ) : (
                      notifications.map((item) => (
                        <div
                          key={item.notification_id}
                          onClick={() => openNotification(item)}
                          className={`p-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer transition-colors ${
                            !item.read ? 'bg-indigo-50/40 dark:bg-indigo-950/20' : ''
                          }`}
                        >
                          <div className="flex items-start gap-2.5">
                            <span className="material-symbols-outlined text-[17px] text-indigo-500 mt-0.5">
                              {item.type === 'community' ? 'forum' : item.type === 'alert' ? 'warning' : item.type === 'success' ? 'check_circle' : 'info'}
                            </span>
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                                {item.title}
                              </p>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5">
                                {item.message}
                              </p>
                            </div>
                            {!item.read && (
                              <span className="w-2 h-2 rounded-full bg-indigo-500 shrink-0 mt-1.5" />
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => openDrawer('profile')}
              aria-label="Open profile"
              aria-haspopup="dialog"
              aria-expanded={drawerOpen && drawerView === 'profile'}
              aria-controls="workspace-drawer"
              className={headerButtonClass}
            >
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-gradient-to-tr from-indigo-600 to-purple-600 text-xs font-bold text-white" aria-hidden="true">
                {avatarLetter}
              </span>
            </button>
          </div>
        </header>

        {/* Content Body */}
        <main className="flex-1 overflow-y-auto relative min-h-0">
          {children}
        </main>

      </div>
    </div>
  );
}
