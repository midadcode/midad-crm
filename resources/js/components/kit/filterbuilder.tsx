import { AnimatePresence, motion } from 'motion/react';
import { Plus, SlidersHorizontal, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { Button } from '@/components/ui';
import { useApi } from '@/lib/api';
import { useI18n, type TKey } from '@/lib/i18n';
import { DatePicker, fromISODate, toISODate } from './extras';
import { SelectInput, TextInput } from './fields';
import { ease, useDismiss } from './shared';
import type { ActiveFilter } from './navigation';
import { SavedViews, useSavedViews, type ViewState } from './views';

export type FieldMeta = { field: string; kind: 'string' | 'integer' | 'date' | 'datetime'; operators: string[] };
export type Rule = { id: string; field: string; op: string; value: string };

/** The API serves money as integer cents; people type major units. */
const scale = (field: string) => (field.endsWith('_cents') ? 100 : 1);
const mapParts = (value: string, fn: (v: string) => string) => value.split(',').map((p) => fn(p.trim())).join(',');
const toWire = (field: string, value: string) => (scale(field) === 1 ? value : mapParts(value, (p) => (p === '' ? p : String(Math.round(Number(p) * scale(field))))));
const fromWire = (field: string, value: string) => (scale(field) === 1 ? value : mapParts(value, (p) => String(Number(p) / scale(field))));

const complete = (r: Rule) => (r.op === 'between' ? r.value.split(',').filter(Boolean).length === 2 : r.value.trim() !== '');
const keyOf = (r: Rule) => (r.op === 'eq' ? r.field : `${r.field}[${r.op}]`);

/** Rules as list-endpoint query parameters: `name=value` or `name[op]=value`. Unfinished rules are left out. */
export function ruleParams(rules: Rule[]): Record<string, string> {
    return Object.fromEntries(rules.filter(complete).map((r) => [keyOf(r), toWire(r.field, r.value)]));
}

/** The reverse of ruleParams for the keys a view stores that are not search or fixed list filters. */
export function paramRules(params: Record<string, string | number>, skip: string[]): Rule[] {
    return Object.entries(params)
        .filter(([key]) => !skip.includes(key))
        .map(([key, value]) => {
            const [, field, op] = /^([^[]+)(?:\[(\w+)\])?$/.exec(key) ?? [];
            return { id: crypto.randomUUID(), field, op: op ?? 'eq', value: fromWire(field, String(value)) };
        });
}

export function useFilterFields(endpoint: string, enabled: boolean) {
    const { data } = useApi<{ data: FieldMeta[] }>(enabled ? `${endpoint}/filters` : null);
    return data?.data ?? [];
}

export function useRuleLabels() {
    const { t } = useI18n();
    return {
        field: (name: string) => t(`field.${name}` as TKey),
        op: (op: string, kind: FieldMeta['kind']) => t((kind === 'date' || kind === 'datetime') && op !== 'eq' && op !== 'between' ? (`op.date.${op}` as TKey) : (`op.${op}` as TKey)),
    };
}

export function ruleChips(rules: Rule[], fields: FieldMeta[], ui: ReturnType<typeof useI18n> & ReturnType<typeof useRuleLabels>, remove: (id: string) => void): ActiveFilter[] {
    return rules.filter(complete).map((r) => {
        const kind = fields.find((f) => f.field === r.field)?.kind ?? 'string';
        const show = (v: string) => (kind === 'date' || kind === 'datetime' ? ui.date(fromISODate(v).toISOString()) : v);
        const value = r.value.split(',').map(show).join(' – ');
        return { key: r.id, label: `${ui.field(r.field)} ${ui.op(r.op, kind)} ${value}`, onRemove: () => remove(r.id) };
    });
}

function ValueInput({ rule, kind, label, onChange }: { rule: Rule; kind: FieldMeta['kind']; label: string; onChange: (v: string) => void }) {
    const { t } = useI18n();
    if (kind === 'date' || kind === 'datetime') {
        const picker = (value: string, set: (v: string) => void, name: string) => (
            <DatePicker compact label={`${label}: ${name}`} placeholder={name} value={value ? fromISODate(value) : null} onChange={(d) => set(d ? toISODate(d) : '')} />
        );
        if (rule.op !== 'between') return <div className="min-w-0 flex-1">{picker(rule.value, onChange, t('filters.value'))}</div>;
        const [low = '', high = ''] = rule.value.split(',');
        return (
            <div className="flex min-w-0 flex-1 items-center gap-2">
                <div className="min-w-0 flex-1">{picker(low, (v) => onChange(`${v},${high}`), t('filters.from'))}</div>
                <span className="text-muted">–</span>
                <div className="min-w-0 flex-1">{picker(high, (v) => onChange(`${low},${v}`), t('filters.to'))}</div>
            </div>
        );
    }
    if (rule.op === 'between') {
        const [low = '', high = ''] = rule.value.split(',');
        return (
            <div className="flex min-w-0 flex-1 items-center gap-2">
                <TextInput type="number" dir="ltr" aria-label={`${label}: ${t('filters.from')}`} placeholder={t('filters.from')} className="!h-9" value={low} onChange={(e) => onChange(`${e.target.value},${high}`)} />
                <span className="text-muted">–</span>
                <TextInput type="number" dir="ltr" aria-label={`${label}: ${t('filters.to')}`} placeholder={t('filters.to')} className="!h-9" value={high} onChange={(e) => onChange(`${low},${e.target.value}`)} />
            </div>
        );
    }
    return (
        <div className="min-w-0 flex-1">
            <TextInput type={kind === 'integer' && rule.op !== 'in' ? 'number' : 'text'} dir={kind === 'integer' ? 'ltr' : undefined} aria-label={label} placeholder={rule.op === 'in' ? 'a, b, c' : undefined} className="!h-9" value={rule.value} onChange={(e) => onChange(e.target.value)} />
        </div>
    );
}

/** Operator filters built from the fields and operators the API reports for a list. */
export function FilterBuilder({ fields, rules, onChange }: { fields: FieldMeta[]; rules: Rule[]; onChange: (r: Rule[]) => void }) {
    const { t } = useI18n();
    const labels = useRuleLabels();
    const [open, setOpen] = useState(false);
    const box = useRef<HTMLDivElement>(null);
    useDismiss(box, open, () => setOpen(false));
    const meta = (field: string) => fields.find((f) => f.field === field);
    const patch = (id: string, next: Partial<Rule>) => onChange(rules.map((r) => (r.id === id ? { ...r, ...next } : r)));
    const add = () => {
        const first = fields[0];
        onChange([...rules, { id: crypto.randomUUID(), field: first.field, op: first.operators[1] ?? 'eq', value: '' }]);
    };
    const count = rules.filter(complete).length;

    return (
        <div ref={box} className="relative">
            <Button variant="soft" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(!open)} className="!h-10" disabled={fields.length === 0}>
                <SlidersHorizontal size={15} />
                {t('filters.title')}
                {count > 0 && <span className="grid min-w-5 place-items-center rounded-full bg-ink px-1.5 text-[11px] font-semibold leading-5 text-paper">{count}</span>}
            </Button>
            <AnimatePresence>
                {open && (
                    <motion.div
                        role="dialog"
                        aria-label={t('filters.title')}
                        initial={{ opacity: 0, y: -6, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.97 }}
                        transition={{ duration: 0.16, ease }}
                        className="absolute start-0 top-full z-40 mt-1.5 w-[40rem] max-w-[calc(100vw-2rem)] max-sm:fixed max-sm:inset-x-4 max-sm:top-auto max-sm:w-auto rounded-xl border border-line-strong bg-card p-3 shadow-[0_12px_32px_-12px_rgb(28_27_25/0.3)]"
                    >
                        {rules.length === 0 && <p className="px-1 pb-3 pt-1 text-sm text-muted">{t('filters.none')}</p>}
                        <ul className="grid gap-2.5">
                            {rules.map((r) => {
                                const m = meta(r.field) ?? fields[0];
                                return (
                                    <li key={r.id} className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
                                        <div className="w-[calc(50%-1.5rem)] sm:w-32">
                                            <SelectInput
                                                aria-label={t('filters.field')}
                                                className="!h-9"
                                                value={r.field}
                                                onChange={(e) => {
                                                    const next = meta(e.target.value)!;
                                                    patch(r.id, { field: next.field, op: next.operators[1] ?? 'eq', value: '' });
                                                }}
                                                options={fields.map((f) => ({ value: f.field, label: labels.field(f.field) }))}
                                            />
                                        </div>
                                        <div className="w-[calc(50%-1.5rem)] sm:w-36">
                                            <SelectInput aria-label={t('filters.operator')} className="!h-9" value={r.op} onChange={(e) => patch(r.id, { op: e.target.value, value: '' })} options={m.operators.map((op) => ({ value: op, label: labels.op(op, m.kind) }))} />
                                        </div>
                                        <button aria-label={t('common.delete')} onClick={() => onChange(rules.filter((x) => x.id !== r.id))} className="focus-ring grid size-8 shrink-0 place-items-center rounded-lg text-muted hover:bg-clay/10 hover:text-clay">
                                            <X size={15} />
                                        </button>
                                        <div className="flex w-full min-w-0 sm:w-auto sm:flex-1">
                                            <ValueInput rule={r} kind={m.kind} label={t('filters.value')} onChange={(value) => patch(r.id, { value })} />
                                        </div>
                                    </li>
                                );
                            })}
                        </ul>
                        <div className="mt-3 flex items-center justify-between border-t border-line pt-3">
                            <Button size="sm" variant="soft" onClick={add}>
                                <Plus size={14} />
                                {t('filters.add')}
                            </Button>
                            {rules.length > 0 && (
                                <Button size="sm" variant="ghost" onClick={() => onChange([])}>
                                    {t('common.clearFilters')}
                                </Button>
                            )}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}

/** Operator rules, saved views and the chips for one list. `fixed` names the parameters the page filters on itself. */
export function useListFilters(key: string, endpoint: string, fixed: string[], enabled: boolean) {
    const ui = useI18n();
    const labels = useRuleLabels();
    const [rules, setRules] = useState<Rule[]>([]);
    const views = useSavedViews(key, enabled);
    const available = useFilterFields(endpoint, enabled);
    const fields = available.filter((f) => !f.field.endsWith('_id') && !fixed.includes(f.field));

    return {
        rules,
        setRules,
        views,
        fields,
        fixed,
        params: ruleParams(rules),
        chips: ruleChips(rules, fields, { ...ui, ...labels }, (id) => setRules((r) => r.filter((x) => x.id !== id))),
    };
}

/** The saved-views and filter buttons for a list. `fixedValues` are the page's own filters, stored with the view. */
export function FilterTools({ lf, q, fixedValues, onApply, onChange }: { lf: ReturnType<typeof useListFilters>; q: string; fixedValues: Record<string, string>; onApply: (state: ViewState) => void; onChange: () => void }) {
    return (
        <>
            <SavedViews
                store={lf.views}
                current={{ q, filters: { ...fixedValues, ...lf.params } }}
                onApply={(v) => {
                    lf.setRules(paramRules(v.filters, lf.fixed));
                    onApply({ q: v.q, filters: Object.fromEntries(Object.entries(v.filters).filter(([k]) => lf.fixed.includes(k))) });
                }}
            />
            <FilterBuilder
                fields={lf.fields}
                rules={lf.rules}
                onChange={(r) => {
                    lf.setRules(r);
                    onChange();
                }}
            />
        </>
    );
}
