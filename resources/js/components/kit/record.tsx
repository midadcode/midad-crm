import { AnimatePresence, motion } from 'motion/react';
import { Check, Pencil, X } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cx } from '@/components/ui';
import { ease } from './shared';
import { Tabs } from './primitives';

/* ---------- StageBar: pipeline position of a record ---------- */

export type Stage = { id: string; label: string };

/** Chevron progress bar. Stages before the current one are filled; click one to move the record. */
export function StageBar({ stages, current, onChange, label }: { stages: Stage[]; current: string; onChange?: (id: string) => void; label: string }) {
    const at = stages.findIndex((s) => s.id === current);
    return (
        <ol aria-label={label} className="flex w-full overflow-x-auto rounded-xl bg-ink/[0.05] p-1 [scrollbar-width:none]">
            {stages.map((s, i) => {
                const done = i < at;
                const on = i === at;
                return (
                    <li key={s.id} className="min-w-[6.5rem] flex-1">
                        <button
                            type="button"
                            disabled={!onChange}
                            aria-current={on ? 'step' : undefined}
                            onClick={() => onChange?.(s.id)}
                            className={cx(
                                'focus-ring relative h-9 w-full overflow-hidden rounded-lg px-3 text-[13px] font-medium transition-colors duration-200',
                                on ? 'text-paper' : done ? 'text-night' : 'text-muted hover:text-ink',
                            )}
                        >
                            {(on || done) && (
                                <motion.span
                                    layoutId={on ? undefined : `done-${s.id}`}
                                    className={cx('absolute inset-0 rounded-lg', on ? 'bg-ink' : 'bg-pencil/75')}
                                    initial={{ opacity: 0, scale: 0.9 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    transition={{ duration: 0.25, ease }}
                                />
                            )}
                            <span className="relative flex items-center justify-center gap-1.5 truncate">
                                {done && <Check size={13} />}
                                {s.label}
                            </span>
                        </button>
                    </li>
                );
            })}
        </ol>
    );
}

/* ---------- Timeline: activity feed on a record ---------- */

export type TimelineItem = { id: string | number; icon?: ReactNode; title: ReactNode; body?: ReactNode; time: string; tone?: 'ink' | 'moss' | 'clay' | 'teal' };

const toneDot = { ink: 'bg-ink text-paper', moss: 'bg-moss text-on-accent', clay: 'bg-clay text-on-accent', teal: 'bg-teal text-on-accent' };

export function Timeline({ items, emptyText }: { items: TimelineItem[]; emptyText: string }) {
    if (items.length === 0) return <p className="py-6 text-center text-sm text-muted">{emptyText}</p>;
    return (
        <ol className="relative grid gap-5">
            <span className="absolute inset-y-2 start-[15px] w-px bg-line" aria-hidden />
            {items.map((it, i) => (
                <motion.li key={it.id} className="relative flex gap-3" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 8) * 0.04, duration: 0.3, ease }}>
                    <span className={cx('relative z-10 grid size-8 shrink-0 place-items-center rounded-full ring-4 ring-card', toneDot[it.tone ?? 'ink'])}>{it.icon}</span>
                    <div className="min-w-0 flex-1 pt-0.5">
                        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                            <p className="text-sm font-medium">{it.title}</p>
                            <time className="text-xs text-muted">{it.time}</time>
                        </div>
                        {it.body && <div className="mt-1 text-sm leading-relaxed text-muted">{it.body}</div>}
                    </div>
                </motion.li>
            ))}
        </ol>
    );
}

/* ---------- InlineEdit ---------- */

/** Shows a value; click or Enter to edit in place. Enter saves, Escape cancels. */
export function InlineEdit({ id, value, onSave, label, saveLabel, cancelLabel, display, ltr }: { id?: string; value: string; onSave: (v: string) => Promise<void> | void; label: string; saveLabel: string; cancelLabel: string; display?: (v: string) => ReactNode;
    /** Keeps phone numbers, emails and codes reading left to right inside Arabic pages. */
    ltr?: boolean;
}) {
    const [editing, setEditing] = useState(false);
    const [draft, setDraft] = useState(value);
    const [busy, setBusy] = useState(false);
    const input = useRef<HTMLInputElement>(null);
    useEffect(() => {
        if (editing) input.current?.select();
        else setDraft(value);
    }, [editing, value]);
    const save = async () => {
        if (draft.trim() === value) return setEditing(false);
        setBusy(true);
        try {
            await onSave(draft.trim());
            setEditing(false);
        } finally {
            setBusy(false);
        }
    };
    return (
        <div className="min-h-9">
            <AnimatePresence mode="wait" initial={false}>
                {editing ? (
                    <motion.div key="edit" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.1 }} className="flex items-center gap-1.5">
                        <input
                            ref={input}
                            id={id}
                            aria-label={label}
                            value={draft}
                            disabled={busy}
                            onChange={(e) => setDraft(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') void save();
                                if (e.key === 'Escape') setEditing(false);
                            }}
                            dir={ltr ? 'ltr' : undefined}
                            className="h-9 min-w-0 flex-1 rounded-lg border border-ink bg-card px-2.5 text-sm outline-none ring-2 ring-pencil/50"
                        />
                        <button type="button" aria-label={saveLabel} disabled={busy} onClick={() => void save()} className="focus-ring grid size-9 place-items-center rounded-lg bg-ink text-paper transition-transform active:scale-90">
                            <Check size={15} />
                        </button>
                        <button type="button" aria-label={cancelLabel} onClick={() => setEditing(false)} className="focus-ring grid size-9 place-items-center rounded-lg text-muted hover:bg-ink/[0.06]">
                            <X size={15} />
                        </button>
                    </motion.div>
                ) : (
                    <motion.button key="view" type="button" id={id} aria-label={`${label}: ${value}`} onClick={() => setEditing(true)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.1 }} className="focus-ring group -mx-2 flex min-h-9 w-[calc(100%+1rem)] items-center justify-between gap-2 rounded-lg px-2 text-start text-sm transition-colors hover:bg-ink/[0.05]">
                        <span dir={ltr ? 'ltr' : undefined} className="min-w-0 truncate">{display ? display(value) : value || '-'}</span>
                        <Pencil size={13} className="shrink-0 text-faint opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" />
                    </motion.button>
                )}
            </AnimatePresence>
        </div>
    );
}

/* ---------- KeyFields: label and value pairs ---------- */

export function KeyFields({ items }: { items: { label: string; value: ReactNode }[] }) {
    return (
        <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
            {items.map((it) => (
                <div key={it.label} className="min-w-0">
                    <dt className="mb-0.5 text-xs text-muted">{it.label}</dt>
                    <dd className="text-sm">{it.value}</dd>
                </div>
            ))}
        </dl>
    );
}

/* ---------- RelatedTabs: related lists on a record ---------- */

export type RelatedTab<T extends string> = { value: T; label: string; count?: number; content: ReactNode };

export function RelatedTabs<T extends string>({ tabs, initial, label }: { tabs: RelatedTab<T>[]; initial?: T; label: string }) {
    const [tab, setTab] = useState<T>(initial ?? tabs[0].value);
    const active = tabs.find((t) => t.value === tab) ?? tabs[0];
    return (
        <div>
            <Tabs label={label} value={tab} onChange={setTab} items={tabs.map(({ value, label: l, count }) => ({ value, label: l, count }))} />
            <AnimatePresence mode="wait" initial={false}>
                <motion.div key={active.value} role="tabpanel" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18, ease }} className="pt-5">
                    {active.content}
                </motion.div>
            </AnimatePresence>
        </div>
    );
}
