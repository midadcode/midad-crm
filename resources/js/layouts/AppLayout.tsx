import { Link, router, usePage } from '@inertiajs/react';
import { LayoutGroup, MotionConfig, motion } from 'motion/react';
import {
    BarChart3,
    Building2,
    CalendarCheck2,
    ChevronsLeft,
    Contact as ContactIcon,
    Handshake,
    Kanban,
    Moon,
    LayoutDashboard,
    ListPlus,
    LogOut,
    ListTodo,
    Package,
    FileText,
    Receipt,
    Search,
    Sun,
    type LucideIcon,
} from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { PencilMark, Wordmark } from '@/components/Logo';
import { NotificationsButton, NotificationsProvider } from '@/components/Notifications';
import { CommandPalette } from '@/components/kit/CommandPalette';
import { Avatar, cx } from '@/components/ui';
import { useI18n, type TKey } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';

type Shared = { user: { id: number; name: string; email: string; role: string } | null };

const items: Array<{ href: string; key: TKey; icon: LucideIcon; match: (p: string) => boolean; admin?: boolean }> = [
    { href: '/', key: 'nav.dashboard', icon: LayoutDashboard, match: (p) => p === '/' },
    { href: '/pipeline', key: 'nav.pipeline', icon: Kanban, match: (p) => p.startsWith('/pipeline') },
    { href: '/deals', key: 'nav.deals', icon: Handshake, match: (p) => p.startsWith('/deals') },
    { href: '/contacts', key: 'nav.contacts', icon: ContactIcon, match: (p) => p.startsWith('/contacts') },
    { href: '/companies', key: 'nav.companies', icon: Building2, match: (p) => p.startsWith('/companies') },
    { href: '/products', key: 'nav.products', icon: Package, match: (p) => p.startsWith('/products') },
    { href: '/quotes', key: 'nav.quotes', icon: FileText, match: (p) => p.startsWith('/quotes') },
    { href: '/invoices', key: 'nav.invoices', icon: Receipt, match: (p) => p.startsWith('/invoices') },
    { href: '/tasks', key: 'nav.tasks', icon: ListTodo, match: (p) => p.startsWith('/tasks') },
    { href: '/reports', key: 'nav.reports', icon: BarChart3, match: (p) => p.startsWith('/reports') },
    { href: '/activities', key: 'nav.activities', icon: CalendarCheck2, match: (p) => p.startsWith('/activities') },
    { href: '/settings/fields', key: 'nav.fields', icon: ListPlus, match: (p) => p.startsWith('/settings/fields'), admin: true },
];

const openPalette = () => window.dispatchEvent(new Event('open-command-palette'));

function LanguageToggle({ className, compact }: { className?: string; compact?: boolean }) {
    const { lang, setLang, t } = useI18n();

    return (
        <button
            onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}
            aria-label={t('nav.language')}
            className={cx('focus-ring h-9 rounded-lg text-[13px] font-medium transition hover:bg-white/10', compact ? 'size-9' : 'px-3', className)}
        >
            {compact ? (lang === 'ar' ? 'EN' : 'ع') : t('nav.language')}
        </button>
    );
}

function ThemeToggle({ className }: { className?: string }) {
    const { theme, toggle } = useTheme();
    const { t } = useI18n();
    const Icon = theme === 'dark' ? Sun : Moon;

    return (
        <button onClick={toggle} aria-label={t(theme === 'dark' ? 'nav.lightMode' : 'nav.darkMode')} className={cx('focus-ring grid size-9 place-items-center rounded-lg transition hover:bg-white/10', className)}>
            <Icon size={16} />
        </button>
    );
}

const SIDEBAR_KEY = 'midad.sidebar';

function useCollapsed() {
    const [collapsed, set] = useState(() => localStorage.getItem(SIDEBAR_KEY) === 'collapsed');
    const toggle = () => {
        set(!collapsed);
        localStorage.setItem(SIDEBAR_KEY, collapsed ? 'expanded' : 'collapsed');
    };
    return { collapsed, toggle };
}

export default function AppLayout({ children }: { children: ReactNode }) {
    const { url, props } = usePage<Shared & Record<string, unknown>>();
    const { t } = useI18n();
    const path = url.split('?')[0];

    useEffect(() => {
        document.querySelector('nav [data-active]')?.scrollIntoView({ inline: 'center', block: 'nearest' });
    }, [path]);
    const user = props.user;
    const visible = items.filter((i) => !i.admin || user?.role === 'admin');
    const { collapsed, toggle: toggleSidebar } = useCollapsed();

    const signOut = () => router.post('/logout');

    return (
        <MotionConfig reducedMotion="user">
        <NotificationsProvider>
        <div className="paper-grid min-h-screen">
            {/* desktop sidebar */}
            <aside className={cx('fixed inset-y-0 start-0 z-40 hidden flex-col overflow-y-auto bg-graphite py-6 text-cream transition-[width] duration-300 ease-out md:flex', collapsed ? 'w-[76px] px-3' : 'w-[248px] px-4')}>
                <div className={cx('flex items-center', collapsed ? 'mb-5 flex-col gap-3' : 'mb-9 justify-between ps-2')}>
                    <Link href="/" className="focus-ring rounded-lg" aria-label="مداد">
                        {collapsed ? <PencilMark size={32} /> : <Wordmark light />}
                    </Link>
                    <div className={cx('flex items-center', collapsed && 'flex-col gap-1')}>
                        <NotificationsButton className="text-night-faint hover:text-cream" />
                        <button
                            onClick={toggleSidebar}
                            aria-label={t(collapsed ? 'nav.expand' : 'nav.collapse')}
                            aria-expanded={!collapsed}
                            className="focus-ring grid size-8 place-items-center rounded-lg text-night-faint transition hover:bg-white/10 hover:text-cream"
                        >
                            <ChevronsLeft size={16} className={cx('transition-transform duration-300 rtl:-scale-x-100', collapsed && 'rotate-180')} />
                        </button>
                    </div>
                </div>
                <button
                    onClick={openPalette}
                    aria-label={t('cmd.open')}
                    className={cx('focus-ring mb-4 flex h-10 items-center rounded-xl bg-white/[0.07] text-[13px] text-night-faint transition hover:bg-white/[0.12] hover:text-cream', collapsed ? 'justify-center' : 'gap-2.5 px-3.5')}
                >
                    <Search size={15} />
                    {!collapsed && (
                        <>
                            <span className="flex-1 text-start">{t('cmd.open')}</span>
                            <kbd className="rounded border border-white/15 px-1.5 text-[10px]" dir="ltr">Ctrl K</kbd>
                        </>
                    )}
                </button>
                <LayoutGroup id="nav">
                    <nav className="flex flex-1 flex-col gap-1">
                        {visible.map(({ href, key, icon: Icon, match }) => {
                            const active = match(path);
                            return (
                                <Link
                                    key={href}
                                    href={href}
                                    prefetch="hover"
                                    title={collapsed ? t(key) : undefined}
                                    aria-label={t(key)}
                                    className={cx(
                                        'focus-ring relative flex items-center rounded-xl text-[14px] font-medium transition-colors',
                                        collapsed ? 'h-10 justify-center' : 'h-11 gap-3 px-3.5',
                                        active ? 'text-night' : 'text-night-faint hover:bg-white/[0.06] hover:text-cream',
                                    )}
                                >
                                    {active && (
                                        <motion.span
                                            layoutId="nav-pill"
                                            className="absolute inset-0 rounded-xl bg-pencil"
                                            transition={{ type: 'spring', stiffness: 460, damping: 38 }}
                                        />
                                    )}
                                    <Icon size={18} className="relative" strokeWidth={active ? 2.2 : 1.8} />
                                    {!collapsed && <span className="relative">{t(key)}</span>}
                                </Link>
                            );
                        })}
                    </nav>
                </LayoutGroup>
                <div className="mt-4 border-t border-white/10 pt-3">
                    {user && (
                        <div className={cx('mb-3 flex items-center gap-3', collapsed ? 'justify-center' : 'px-1')} title={collapsed ? user.name : undefined}>
                            <Avatar name={user.name} size={36} />
                            {!collapsed && (
                                <div className="min-w-0">
                                    <p className="truncate text-[13px] font-medium">{user.name}</p>
                                    <p className="truncate text-xs text-night-faint" dir="ltr">
                                        {user.email}
                                    </p>
                                </div>
                            )}
                        </div>
                    )}
                    <div className={cx('flex items-center', collapsed ? 'flex-col gap-1' : 'justify-between')}>
                        <button
                            onClick={signOut}
                            aria-label={t('nav.signOut')}
                            className="focus-ring flex h-9 items-center gap-2 whitespace-nowrap rounded-lg px-2 text-[13px] text-night-faint transition hover:bg-white/10 hover:text-cream"
                        >
                            <LogOut size={15} className="rtl:-scale-x-100" />
                            {!collapsed && t('nav.signOut')}
                        </button>
                        <div className={cx('flex items-center', collapsed && 'flex-col')}>
                            <ThemeToggle className="text-night-faint hover:text-cream" />
                            <LanguageToggle compact={collapsed} className="text-night-faint hover:text-cream" />
                        </div>
                    </div>
                </div>
            </aside>

            {/* mobile top bar */}
            <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-line bg-paper/85 px-4 backdrop-blur-md md:hidden">
                <Link href="/" className="focus-ring rounded-lg">
                    <Wordmark />
                </Link>
                <div className="flex items-center gap-1">
                    <button
                        onClick={openPalette}
                        aria-label={t('cmd.open')}
                        className="focus-ring grid size-9 place-items-center rounded-lg text-muted hover:bg-ink/[0.06]"
                    >
                        <Search size={17} />
                    </button>
                    <NotificationsButton className="text-muted hover:!bg-ink/[0.06]" />
                    <ThemeToggle className="text-muted hover:!bg-ink/[0.06]" />
                    <LanguageToggle className="text-muted hover:!bg-ink/[0.06]" />
                    <button
                        onClick={signOut}
                        aria-label={t('nav.signOut')}
                        className="focus-ring grid size-9 place-items-center rounded-lg text-muted hover:bg-ink/[0.06]"
                    >
                        <LogOut size={17} className="rtl:-scale-x-100" />
                    </button>
                </div>
            </header>

            <main className={cx('px-4 pb-28 pt-6 transition-[padding] duration-300 md:pb-16 md:pt-0', collapsed ? 'md:ps-[76px]' : 'md:ps-[248px]')}>
                <div className="mx-auto max-w-[1180px] md:px-10 md:pt-12">
                    <motion.div key={url.split('?')[0]} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}>
                        {children}
                    </motion.div>
                </div>
            </main>

            <CommandPalette pages={visible.map(({ href, key, icon: Icon }) => ({ href, label: t(key), icon: <Icon size={16} /> }))} />

            {/* mobile bottom bar */}
            <nav className="fixed inset-x-3 bottom-3 z-40 flex items-center gap-0.5 overflow-x-auto rounded-2xl bg-graphite p-1.5 [scrollbar-width:none] shadow-[0_12px_32px_-8px_rgb(0_0_0/0.45)] md:hidden">
                <LayoutGroup id="tabs">
                    {visible.map(({ href, key, icon: Icon, match }) => {
                        const active = match(path);
                        return (
                            <Link
                                key={href}
                                href={href}
                                aria-label={t(key)}
                                data-active={active || undefined}
                                className={cx(
                                    'focus-ring relative flex h-12 w-[62px] flex-none flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-medium',
                                    active ? 'text-night' : 'text-night-faint',
                                )}
                            >
                                {active && (
                                    <motion.span
                                        layoutId="tab-pill"
                                        className="absolute inset-0 rounded-xl bg-pencil"
                                        transition={{ type: 'spring', stiffness: 460, damping: 38 }}
                                    />
                                )}
                                <Icon size={18} className="relative" strokeWidth={active ? 2.3 : 1.8} />
                                <span className="relative max-w-full truncate px-0.5">{t(key)}</span>
                            </Link>
                        );
                    })}
                </LayoutGroup>
            </nav>
        </div>
        </NotificationsProvider>
        </MotionConfig>
    );
}

export const withLayout = (page: ReactNode) => <AppLayout>{page}</AppLayout>;
