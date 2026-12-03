import { router } from '@inertiajs/react';
import { AnimatePresence, motion } from 'motion/react';
import { CornerDownLeft, Languages, Search } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { api, qs, useDebounced, type Paginator } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { cx } from '@/components/ui';
import { useDialog } from './overlays';

export type PaletteItem = { id: string; label: string; icon?: ReactNode; group: 'pages' | 'records' | 'actions'; hint?: string; run: () => void };

type Hit = { id: string; label: string; hint: string; href: string };

const sources: Array<{ resource: string; path: (id: number) => string; label: (r: Record<string, unknown>) => string; hint: (r: Record<string, unknown>) => string; tKey: 'nav.contacts' | 'nav.companies' | 'nav.deals' }> = [
    { resource: 'contacts', path: (id) => `/contacts/${id}`, label: (r) => `${r.first_name} ${r.last_name}`.trim(), hint: (r) => String(r.email ?? ''), tKey: 'nav.contacts' },
    { resource: 'companies', path: (id) => `/companies/${id}`, label: (r) => String(r.name), hint: (r) => String(r.industry ?? ''), tKey: 'nav.companies' },
    { resource: 'deals', path: (id) => `/deals/${id}`, label: (r) => String(r.title), hint: () => '', tKey: 'nav.deals' },
];

/** Cmd/Ctrl+K palette: jump to pages, search records, run quick actions. */
export function CommandPalette({ pages }: { pages: Array<{ href: string; label: string; icon: ReactNode }> }) {
    const { t, lang, setLang } = useI18n();
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const [hits, setHits] = useState<Hit[]>([]);
    const [index, setIndex] = useState(0);
    const debounced = useDebounced(query, 200);
    const ref = useDialog(open, () => setOpen(false));
    const list = useRef<HTMLUListElement>(null);

    useEffect(() => {
        const key = (e: KeyboardEvent) => {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                setOpen((o) => !o);
            }
        };
        const custom = () => setOpen(true);
        window.addEventListener('keydown', key);
        window.addEventListener('open-command-palette', custom);
        return () => {
            window.removeEventListener('keydown', key);
            window.removeEventListener('open-command-palette', custom);
        };
    }, []);

    useEffect(() => {
        if (!open) {
            setQuery('');
            setHits([]);
            setIndex(0);
        }
    }, [open]);

    useEffect(() => {
        if (!open || debounced.trim().length < 2) {
            setHits([]);
            return;
        }
        let live = true;
        Promise.all(
            sources.map((s) =>
                api<Paginator<Record<string, unknown>>>('GET', `/${s.resource}${qs({ q: debounced })}`)
                    .then((p) => p.data.slice(0, 4).map((r) => ({ id: `${s.resource}-${r.id}`, label: s.label(r), hint: [t(s.tKey), s.hint(r)].filter(Boolean).join(' · '), href: s.path(Number(r.id)) })))
                    .catch(() => [] as Hit[]),
            ),
        ).then((all) => live && setHits(all.flat()));
        return () => {
            live = false;
        };
    }, [debounced, open, t]);

    const items = useMemo<PaletteItem[]>(() => {
        const q = query.trim().toLowerCase();
        const go = (href: string) => () => router.visit(href);
        const pageItems: PaletteItem[] = pages
            .filter((p) => !q || p.label.toLowerCase().includes(q))
            .map((p) => ({ id: p.href, label: p.label, icon: p.icon, group: 'pages', run: go(p.href) }));
        const recordItems: PaletteItem[] = hits.map((h) => ({ id: h.id, label: h.label, hint: h.hint, group: 'records', run: go(h.href) }));
        const actions: PaletteItem[] = ([{ id: 'lang', label: lang === 'ar' ? 'English' : 'العربية', icon: <Languages size={16} />, group: 'actions', run: () => setLang(lang === 'ar' ? 'en' : 'ar') }] as PaletteItem[]).filter((a) => !q || a.label.toLowerCase().includes(q));
        return [...pageItems, ...recordItems, ...actions];
    }, [pages, hits, query, lang, setLang]);

    useEffect(() => setIndex(0), [items.length]);
    useEffect(() => {
        list.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' });
    }, [index]);

    const run = (item?: PaletteItem) => {
        if (!item) return;
        setOpen(false);
        item.run();
    };

    const onKey = (e: React.KeyboardEvent) => {
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            setIndex((i) => Math.min(i + 1, items.length - 1));
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setIndex((i) => Math.max(i - 1, 0));
        } else if (e.key === 'Enter') {
            e.preventDefault();
            run(items[index]);
        }
    };

    const groups: Array<['pages' | 'records' | 'actions', string]> = [['pages', t('cmd.pages')], ['records', t('cmd.records')], ['actions', t('cmd.actions')]];

    return (
        <AnimatePresence>
            {open && (
                <div className="fixed inset-0 z-[90] grid place-items-start justify-items-center p-4 pt-[10vh]">
                    <motion.div className="absolute inset-0 bg-ink/45 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} />
                    <motion.div
                        ref={ref}
                        role="dialog"
                        aria-modal="true"
                        aria-label={t('cmd.open')}
                        tabIndex={-1}
                        onKeyDown={onKey}
                        className="relative w-full max-w-xl overflow-hidden rounded-2xl bg-card shadow-2xl outline-none"
                        initial={{ opacity: 0, y: -12, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -8 }}
                        transition={{ type: 'spring', stiffness: 480, damping: 36 }}
                    >
                        <div className="flex items-center gap-3 border-b border-line px-4">
                            <Search size={18} className="text-faint" />
                            <input
                                data-autofocus
                                value={query}
                                onChange={(e) => setQuery(e.target.value)}
                                placeholder={t('cmd.placeholder')}
                                aria-label={t('cmd.placeholder')}
                                className="h-14 w-full bg-transparent text-[15px] outline-none placeholder:text-faint"
                            />
                            <kbd className="hidden shrink-0 rounded-md border border-line-strong px-1.5 py-0.5 text-[11px] text-muted sm:block">Esc</kbd>
                        </div>
                        <ul ref={list} role="listbox" className="scroll-thin max-h-[50vh] overflow-y-auto p-2">
                            {items.length === 0 && <li className="px-4 py-8 text-center text-sm text-muted">{t('cmd.empty')}</li>}
                            {groups.map(([g, title]) => {
                                const rows = items.filter((i) => i.group === g);
                                if (rows.length === 0) return null;
                                return (
                                    <li key={g} role="presentation">
                                        <p className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-faint">{title}</p>
                                        <ul role="presentation">
                                            {rows.map((item) => {
                                                const at = items.indexOf(item);
                                                const on = at === index;
                                                return (
                                                    <li key={item.id} role="option" aria-selected={on} data-active={on}>
                                                        <button
                                                            onMouseMove={() => setIndex(at)}
                                                            onClick={() => run(item)}
                                                            className={cx('flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-start text-sm', on ? 'bg-pencil/25' : '')}
                                                        >
                                                            <span className="grid h-5 w-5 place-items-center text-muted">{item.icon}</span>
                                                            <span className="min-w-0 flex-1 truncate font-medium">{item.label}</span>
                                                            {item.hint && <span className="truncate text-xs text-muted">{item.hint}</span>}
                                                            {on && <CornerDownLeft size={14} className="shrink-0 text-muted rtl:-scale-x-100" />}
                                                        </button>
                                                    </li>
                                                );
                                            })}
                                        </ul>
                                    </li>
                                );
                            })}
                        </ul>
                        <p className="hidden border-t border-line px-4 py-2 text-xs text-faint sm:block">{t('cmd.hint')}</p>
                    </motion.div>
                </div>
            )}
        </AnimatePresence>
    );
}
