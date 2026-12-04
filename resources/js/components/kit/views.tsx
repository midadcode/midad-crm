import { AnimatePresence, motion } from 'motion/react';
import { usePage } from '@inertiajs/react';
import { Bookmark, Check, Trash2, Users } from 'lucide-react';
import { useRef, useState } from 'react';
import { Button, cx } from '@/components/ui';
import { useToast } from '@/components/Toast';
import { ApiError, api, qs, useApi } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { ease, useDismiss } from './shared';

export type ViewState = { q: string; filters: Record<string, string> };
export type SavedView = { id: number; user_id: number; name: string; shared: boolean; filters: Record<string, string | number>; owner?: { name: string } | null };

/** Named searches and filters for one list, stored by the API so they follow the user across devices. Shared views are visible to the whole team. */
export function useSavedViews(module: string, enabled: boolean) {
    const { data, reload } = useApi<{ data: SavedView[] }>(enabled ? `/views${qs({ module })}` : null);
    const userId = (usePage().props as { user?: { id: number } }).user?.id;

    return {
        views: data?.data ?? [],
        isOwn: (v: SavedView) => v.user_id === userId,
        save: async (name: string, state: ViewState, shared: boolean) => {
            await api('POST', '/views', { module, name, shared, filters: { ...Object.fromEntries(Object.entries(state.filters).filter(([, v]) => v !== '')), ...(state.q ? { q: state.q } : {}) } });
            await reload();
        },
        setShared: async (v: SavedView, shared: boolean) => {
            await api('PUT', `/views/${v.id}`, { shared });
            await reload();
        },
        remove: async (v: SavedView) => {
            await api('DELETE', `/views/${v.id}`);
            await reload();
        },
    };
}

/** What a stored view holds, split back into the search text and the filter parameters. */
export const viewState = ({ filters }: SavedView): ViewState => {
    const { q, ...rest } = filters;
    return { q: String(q ?? ''), filters: Object.fromEntries(Object.entries(rest).map(([k, v]) => [k, String(v)])) };
};

const isEmpty = (s: ViewState) => !s.q && Object.values(s.filters).every((v) => !v);
const same = (a: ViewState, b: ViewState) => a.q === b.q && JSON.stringify(Object.entries(a.filters).filter(([, v]) => v).sort()) === JSON.stringify(Object.entries(b.filters).filter(([, v]) => v).sort());

export function SavedViews({ store, current, onApply }: { store: ReturnType<typeof useSavedViews>; current: ViewState; onApply: (s: ViewState) => void }) {
    const { t } = useI18n();
    const toast = useToast();
    const [open, setOpen] = useState(false);
    const [name, setName] = useState('');
    const [shared, setShared] = useState(false);
    const box = useRef<HTMLDivElement>(null);
    useDismiss(box, open, () => setOpen(false));

    const applied = store.views.find((v) => same(viewState(v), current));
    const attempt = async (job: () => Promise<void>, onDone?: () => void) => {
        try {
            await job();
            onDone?.();
        } catch (e) {
            toast(e instanceof ApiError && e.errors.name ? t('views.nameTaken') : t('views.failed'), 'bad');
        }
    };
    const submit = () => {
        const clean = name.trim();
        if (!clean) return;
        void attempt(
            () => store.save(clean, current, shared),
            () => {
                setName('');
                setShared(false);
            },
        );
    };

    return (
        <div ref={box} className="relative">
            <Button variant="soft" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(!open)} className="!h-10">
                <Bookmark size={15} className={applied ? 'fill-ink' : undefined} />
                {applied?.name ?? t('views.title')}
            </Button>
            <AnimatePresence>
                {open && (
                    <motion.div
                        role="dialog"
                        aria-label={t('views.title')}
                        initial={{ opacity: 0, y: -6, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.97 }}
                        transition={{ duration: 0.16, ease }}
                        className="absolute start-0 top-full z-40 mt-1.5 w-80 max-w-[calc(100vw-2rem)] max-sm:fixed max-sm:inset-x-4 max-sm:top-auto max-sm:w-auto rounded-xl border border-line-strong bg-card p-2 shadow-[0_12px_32px_-12px_rgb(28_27_25/0.3)]"
                    >
                        {store.views.length === 0 ? (
                            <p className="px-3 py-4 text-center text-sm text-muted">{t('views.none')}</p>
                        ) : (
                            <ul className="mb-2 max-h-56 overflow-y-auto">
                                {store.views.map((v) => {
                                    const own = store.isOwn(v);
                                    return (
                                        <li key={v.id} className="group flex items-center">
                                            <button
                                                onClick={() => {
                                                    onApply(viewState(v));
                                                    setOpen(false);
                                                }}
                                                className={cx('focus-ring flex min-w-0 flex-1 items-center gap-2 rounded-lg px-3 py-2 text-start text-sm hover:bg-ink/[0.06]', v.id === applied?.id && 'font-medium')}
                                            >
                                                <span className="truncate">{v.name}</span>
                                                {v.shared && (
                                                    <span className="inline-flex shrink-0 items-center gap-1 text-xs text-muted">
                                                        <Users size={12} />
                                                        {own ? t('views.shared') : `${t('views.by')} ${v.owner?.name ?? ''}`}
                                                    </span>
                                                )}
                                                {v.id === applied?.id && <Check size={14} className="ms-auto shrink-0" />}
                                            </button>
                                            {own && (
                                                <>
                                                    <button
                                                        aria-label={`${v.shared ? t('views.unshare') : t('views.share')}: ${v.name}`}
                                                        aria-pressed={v.shared}
                                                        title={v.shared ? t('views.unshare') : t('views.share')}
                                                        onClick={() => void attempt(() => store.setShared(v, !v.shared))}
                                                        className={cx('focus-ring grid h-8 w-8 shrink-0 place-items-center rounded-lg hover:bg-ink/[0.06]', v.shared ? 'text-ink' : 'text-muted')}
                                                    >
                                                        <Users size={14} />
                                                    </button>
                                                    <button aria-label={`${t('common.delete')}: ${v.name}`} onClick={() => void attempt(() => store.remove(v))} className="focus-ring grid h-8 w-8 shrink-0 place-items-center rounded-lg text-muted hover:bg-clay/10 hover:text-clay">
                                                        <Trash2 size={14} />
                                                    </button>
                                                </>
                                            )}
                                        </li>
                                    );
                                })}
                            </ul>
                        )}
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                submit();
                            }}
                            className="grid gap-2 border-t border-line pt-2"
                        >
                            <div className="flex gap-2">
                                <input
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    placeholder={t('views.name')}
                                    aria-label={t('views.name')}
                                    disabled={isEmpty(current)}
                                    className="focus-ring h-9 min-w-0 flex-1 rounded-lg border border-line-strong bg-paper px-3 text-sm placeholder:text-faint disabled:opacity-50"
                                />
                                <Button size="sm" type="submit" disabled={isEmpty(current) || !name.trim()}>
                                    {t('common.save')}
                                </Button>
                            </div>
                            <label className="flex items-center gap-2 px-1 text-sm text-muted">
                                <input type="checkbox" checked={shared} onChange={(e) => setShared(e.target.checked)} disabled={isEmpty(current)} className="size-4 accent-[var(--color-ink)]" />
                                {t('views.share')}
                            </label>
                        </form>
                        {isEmpty(current) && <p className="px-1 pt-2 text-xs text-muted">{t('views.hint')}</p>}
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
