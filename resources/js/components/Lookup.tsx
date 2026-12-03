import { AnimatePresence, motion } from 'motion/react';
import { ChevronsUpDown, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { api, qs, useDebounced, type Paginator } from '@/lib/api';
import { useI18n } from '@/lib/i18n';

type Option = { id: number; label: string };

const labelOf: Record<string, (r: Record<string, unknown>) => string> = {
    companies: (r) => String(r.name),
    contacts: (r) => `${r.first_name} ${r.last_name}`.trim(),
    deals: (r) => String(r.title),
};

/** Search-as-you-type picker over a list endpoint. */
export function Lookup({
    resource,
    value,
    initial,
    onChange,
    invalid,
}: {
    resource: 'companies' | 'contacts' | 'deals';
    value: number | null;
    initial?: string | null;
    onChange: (id: number | null) => void;
    invalid?: boolean;
}) {
    const { t } = useI18n();
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const [options, setOptions] = useState<Option[]>([]);
    const [label, setLabel] = useState<string | null>(initial ?? null);
    const debounced = useDebounced(query, 200);
    const box = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!open) return;
        let live = true;
        api<Paginator<Record<string, unknown>>>('GET', `/${resource}${qs({ q: debounced })}`)
            .then((page) => {
                if (live) setOptions(page.data.map((r) => ({ id: Number(r.id), label: labelOf[resource](r) })));
            })
            .catch(() => {});
        return () => {
            live = false;
        };
    }, [open, debounced, resource]);

    useEffect(() => {
        const close = (e: MouseEvent) => box.current && !box.current.contains(e.target as Node) && setOpen(false);
        document.addEventListener('mousedown', close);
        return () => document.removeEventListener('mousedown', close);
    }, []);

    useEffect(() => {
        if (value === null) setLabel(null);
    }, [value]);

    return (
        <div ref={box} className="relative">
            <button
                type="button"
                onClick={() => setOpen((o) => !o)}
                className={`focus-ring flex h-11 w-full items-center justify-between rounded-lg border bg-card px-3 text-start text-sm transition ${invalid ? 'border-clay' : 'border-line-strong hover:border-ink/40'}`}
            >
                <span className={value === null ? 'text-faint' : ''}>{value === null ? t('common.choose') : (label ?? `#${value}`)}</span>
                <span className="flex items-center gap-1 text-faint">
                    {value !== null && (
                        <span
                            role="button"
                            aria-label={t('common.none')}
                            onClick={(e) => {
                                e.stopPropagation();
                                onChange(null);
                            }}
                            className="grid size-6 place-items-center rounded hover:bg-ink/[0.06] hover:text-ink"
                        >
                            <X size={14} />
                        </span>
                    )}
                    <ChevronsUpDown size={15} />
                </span>
            </button>
            <AnimatePresence>
                {open && (
                    <motion.div
                        initial={{ opacity: 0, y: -6, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.14 }}
                        className="absolute inset-x-0 top-[calc(100%+6px)] z-30 overflow-hidden rounded-xl border border-line-strong bg-card shadow-[0_18px_40px_-12px_rgb(0_0_0/0.3)]"
                    >
                        <input
                            autoFocus
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            placeholder={t('common.search')}
                            className="h-10 w-full border-b border-line bg-transparent px-3 text-sm outline-none placeholder:text-faint"
                        />
                        <ul className="scroll-thin max-h-56 overflow-y-auto p-1">
                            {options.length === 0 && <li className="px-3 py-3 text-sm text-faint">{t('common.noResults')}</li>}
                            {options.map((o) => (
                                <li key={o.id}>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            onChange(o.id);
                                            setLabel(o.label);
                                            setOpen(false);
                                            setQuery('');
                                        }}
                                        className={`w-full rounded-lg px-3 py-2 text-start text-sm transition hover:bg-pencil/20 ${o.id === value ? 'bg-pencil/25 font-medium' : ''}`}
                                    >
                                        {o.label}
                                    </button>
                                </li>
                            ))}
                        </ul>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
