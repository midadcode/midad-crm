import { Link, router, usePage } from '@inertiajs/react';
import { LayoutGroup, MotionConfig, motion } from 'motion/react';
import {
    Building2,
    CalendarCheck2,
    Contact as ContactIcon,
    Handshake,
    Kanban,
    Moon,
    LayoutDashboard,
    LogOut,
    ListTodo,
    Package,
    FileText,
    Receipt,
    Search,
    Sun,
    type LucideIcon,
} from 'lucide-react';
import { useEffect, type ReactNode } from 'react';
import { Wordmark } from '@/components/Logo';
import { CommandPalette } from '@/components/kit/CommandPalette';
import { Avatar, cx } from '@/components/ui';
import { useI18n, type TKey } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';

type Shared = { user: { id: number; name: string; email: string } | null };

const items: Array<{ href: string; key: TKey; icon: LucideIcon; match: (p: string) => boolean }> = [
    { href: '/', key: 'nav.dashboard', icon: LayoutDashboard, match: (p) => p === '/' },
    { href: '/pipeline', key: 'nav.pipeline', icon: Kanban, match: (p) => p.startsWith('/pipeline') },
    { href: '/deals', key: 'nav.deals', icon: Handshake, match: (p) => p.startsWith('/deals') },
    { href: '/contacts', key: 'nav.contacts', icon: ContactIcon, match: (p) => p.startsWith('/contacts') },
    { href: '/companies', key: 'nav.companies', icon: Building2, match: (p) => p.startsWith('/companies') },
    { href: '/products', key: 'nav.products', icon: Package, match: (p) => p.startsWith('/products') },
    { href: '/quotes', key: 'nav.quotes', icon: FileText, match: (p) => p.startsWith('/quotes') },
    { href: '/invoices', key: 'nav.invoices', icon: Receipt, match: (p) => p.startsWith('/invoices') },
    { href: '/tasks', key: 'nav.tasks', icon: ListTodo, match: (p) => p.startsWith('/tasks') },
    { href: '/activities', key: 'nav.activities', icon: CalendarCheck2, match: (p) => p.startsWith('/activities') },
];

const openPalette = () => window.dispatchEvent(new Event('open-command-palette'));

function LanguageToggle({ className }: { className?: string }) {
    const { lang, setLang, t } = useI18n();

    return (
        <button
            onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}
            className={cx(
                'focus-ring h-9 rounded-lg px-3 text-[13px] font-medium transition hover:bg-white/10',
                className,
            )}
        >
            {t('nav.language')}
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

export default function AppLayout({ children }: { children: ReactNode }) {
    const { url, props } = usePage<Shared & Record<string, unknown>>();
    const { t } = useI18n();
    const path = url.split('?')[0];

    useEffect(() => {
        document.querySelector('nav [data-active]')?.scrollIntoView({ inline: 'center', block: 'nearest' });
    }, [path]);
    const user = props.user;

    const signOut = () => router.post('/logout');

    return (
        <MotionConfig reducedMotion="user">
        <div className="paper-grid min-h-screen">
            {/* desktop sidebar */}
            <aside className="fixed inset-y-0 start-0 z-40 hidden w-[248px] flex-col bg-graphite px-4 py-6 text-cream md:flex">
                <Link href="/" className="focus-ring mb-9 ms-2 rounded-lg">
                    <Wordmark light />
                </Link>
                <button
                    onClick={openPalette}
                    className="focus-ring mb-4 flex h-10 items-center gap-2.5 rounded-xl bg-white/[0.07] px-3.5 text-[13px] text-faint transition hover:bg-white/[0.12] hover:text-cream"
                >
                    <Search size={15} />
                    <span className="flex-1 text-start">{t('cmd.open')}</span>
                    <kbd className="rounded border border-white/15 px-1.5 text-[10px]" dir="ltr">Ctrl K</kbd>
                </button>
                <LayoutGroup id="nav">
                    <nav className="flex flex-1 flex-col gap-1">
                        {items.map(({ href, key, icon: Icon, match }) => {
                            const active = match(path);
                            return (
                                <Link
                                    key={href}
                                    href={href}
                                    prefetch="hover"
                                    className={cx(
                                        'focus-ring relative flex h-11 items-center gap-3 rounded-xl px-3.5 text-[14px] font-medium transition-colors',
                                        active ? 'text-night' : 'text-faint hover:bg-white/[0.06] hover:text-cream',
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
                                    <span className="relative">{t(key)}</span>
                                </Link>
                            );
                        })}
                    </nav>
                </LayoutGroup>
                <div className="mt-6 border-t border-white/10 pt-4">
                    {user && (
                        <div className="mb-3 flex items-center gap-3 px-1">
                            <Avatar name={user.name} size={36} />
                            <div className="min-w-0">
                                <p className="truncate text-[13px] font-medium">{user.name}</p>
                                <p className="truncate text-xs text-faint" dir="ltr">
                                    {user.email}
                                </p>
                            </div>
                        </div>
                    )}
                    <div className="flex items-center justify-between">
                        <button
                            onClick={signOut}
                            className="focus-ring flex h-9 items-center gap-2 whitespace-nowrap rounded-lg px-2 text-[13px] text-faint transition hover:bg-white/10 hover:text-cream"
                        >
                            <LogOut size={15} className="rtl:-scale-x-100" />
                            {t('nav.signOut')}
                        </button>
                        <div className="flex items-center">
                            <ThemeToggle className="text-faint hover:text-cream" />
                            <LanguageToggle className="text-faint hover:text-cream" />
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

            <main className="px-4 pb-28 pt-6 md:ps-[248px] md:pb-16 md:pt-0">
                <div className="mx-auto max-w-[1180px] md:px-10 md:pt-12">
                    <motion.div key={url.split('?')[0]} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}>
                        {children}
                    </motion.div>
                </div>
            </main>

            <CommandPalette pages={items.map(({ href, key, icon: Icon }) => ({ href, label: t(key), icon: <Icon size={16} /> }))} />

            {/* mobile bottom bar */}
            <nav className="fixed inset-x-3 bottom-3 z-40 flex items-center gap-0.5 overflow-x-auto rounded-2xl bg-graphite p-1.5 [scrollbar-width:none] shadow-[0_12px_32px_-8px_rgb(0_0_0/0.45)] md:hidden">
                <LayoutGroup id="tabs">
                    {items.map(({ href, key, icon: Icon, match }) => {
                        const active = match(path);
                        return (
                            <Link
                                key={href}
                                href={href}
                                aria-label={t(key)}
                                data-active={active || undefined}
                                className={cx(
                                    'focus-ring relative flex h-12 w-[62px] flex-none flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-medium',
                                    active ? 'text-night' : 'text-faint',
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
        </MotionConfig>
    );
}

export const withLayout = (page: ReactNode) => <AppLayout>{page}</AppLayout>;
