import { AnimatePresence, motion } from 'motion/react';
import { Bookmark, Check, Trash2 } from 'lucide-react';
import { useCallback, useRef, useState } from 'react';
import { Button, cx } from '@/components/ui';
import { useI18n } from '@/lib/i18n';
import { ease, useDismiss } from './shared';

export type ViewState = { q: string; filters: Record<string, string> };
export type SavedView = ViewState & { id: string; name: string };

/** Named searches and filters, kept in this browser per list. The API has no saved-view endpoint. */
export function useSavedViews(key: string) {
    const storeKey = `midad.views.${key}`;
    const read = () => {
        try {
            return JSON.parse(localStorage.getItem(storeKey) ?? '[]') as SavedView[];
        } catch {
            return [];
        }
    };
    const [views, setViews] = useState<SavedView[]>(read);

    const write = useCallback(
        (next: SavedView[]) => {
            setViews(next);
            localStorage.setItem(storeKey, JSON.stringify(next));
        },
        [storeKey],
    );

    return {
        views,
        save: (name: string, state: ViewState) => write([...views, { id: crypto.randomUUID(), name, ...state }]),
        remove: (id: string) => write(views.filter((v) => v.id !== id)),
    };
}

const isEmpty = (s: ViewState) => !s.q && Object.values(s.filters).every((v) => !v);
const same = (a: ViewState, b: ViewState) => a.q === b.q && JSON.stringify(Object.entries(a.filters).filter(([, v]) => v).sort()) === JSON.stringify(Object.entries(b.filters).filter(([, v]) => v).sort());

export function SavedViews({ store, current, onApply }: { store: ReturnType<typeof useSavedViews>; current: ViewState; onApply: (s: ViewState) => void }) {
    const { t } = useI18n();
    const [open, setOpen] = useState(false);
    const [name, setName] = useState('');
    const box = useRef<HTMLDivElement>(null);
    useDismiss(box, open, () => setOpen(false));

    const applied = store.views.find((v) => same(v, current));
    const submit = () => {
        const clean = name.trim();
        if (!clean) return;
        store.save(clean, current);
        setName('');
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
                        className="absolute start-0 top-full z-40 mt-1.5 w-72 max-w-[calc(100vw-2rem)] rounded-xl border border-line-strong bg-card p-2 shadow-[0_12px_32px_-12px_rgb(28_27_25/0.3)]"
                    >
                        {store.views.length === 0 ? (
                            <p className="px-3 py-4 text-center text-sm text-muted">{t('views.none')}</p>
                        ) : (
                            <ul className="mb-2 max-h-56 overflow-y-auto">
                                {store.views.map((v) => (
                                    <li key={v.id} className="group flex items-center">
                                        <button
                                            onClick={() => {
                                                onApply(v);
                                                setOpen(false);
                                            }}
                                            className={cx('focus-ring flex min-w-0 flex-1 items-center gap-2 rounded-lg px-3 py-2 text-start text-sm hover:bg-ink/[0.06]', v.id === applied?.id && 'font-medium')}
                                        >
                                            <span className="truncate">{v.name}</span>
                                            {v.id === applied?.id && <Check size={14} className="shrink-0" />}
                                        </button>
                                        <button aria-label={`${t('common.delete')}: ${v.name}`} onClick={() => store.remove(v.id)} className="focus-ring grid h-8 w-8 shrink-0 place-items-center rounded-lg text-muted hover:bg-clay/10 hover:text-clay">
                                            <Trash2 size={14} />
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        )}
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                submit();
                            }}
                            className="flex gap-2 border-t border-line pt-2"
                        >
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
                        </form>
                        {isEmpty(current) && <p className="px-1 pt-2 text-xs text-muted">{t('views.hint')}</p>}
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
