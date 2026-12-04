import { AnimatePresence, motion } from 'motion/react';
import { Plus, SlidersHorizontal, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { Button } from '@/components/ui';
import { useApi } from '@/lib/api';
import { defLabel, optionLabel, type FieldDef } from '@/lib/customFields';
import { useI18n, type TKey } from '@/lib/i18n';
import { UserSelect } from '@/components/UserSelect';
import { useFieldDefs } from './customfields';
import { DatePicker, fromISODate, toISODate } from './extras';
import { SelectInput, TextInput } from './fields';
import { ease, useDismiss } from './shared';
import type { ActiveFilter } from './navigation';
import { SavedViews, useSavedViews, type ViewState } from './views';

export type FieldMeta = { field: string; kind: 'string' | 'number' | 'integer' | 'boolean' | 'date' | 'datetime' | 'multi_select'; operators: string[] };
/** A filterable field as the builder shows it: the API's meta, a label, and the custom definition it came from. */
export type FilterField = FieldMeta & { label: string; def?: FieldDef };
export type Rule = { id: string; field: string; op: string; value: string };

/** The API serves money as integer cents; people type major units. */
const scaleOf = (fields: FilterField[], name: string) => (name.endsWith('_cents') || fields.find((f) => f.field === name)?.def?.type === 'money' ? 100 : 1);
const mapParts = (value: string, fn: (v: string) => string) => value.split(',').map((p) => fn(p.trim())).join(',');
const toWire = (scale: number, value: string) => (scale === 1 ? value : mapParts(value, (p) => (p === '' ? p : String(Math.round(Number(p) * scale)))));
const fromWire = (scale: number, value: string) => (scale === 1 ? value : mapParts(value, (p) => String(Number(p) / scale)));

const complete = (r: Rule) => (r.op === 'between' ? r.value.split(',').filter(Boolean).length === 2 : r.value.trim() !== '');
const keyOf = (r: Rule) => (r.op === 'eq' ? r.field : `${r.field}[${r.op}]`);

/** Rules as list-endpoint query parameters: `name=value` or `name[op]=value`. Unfinished rules are left out. */
export function ruleParams(rules: Rule[], fields: FilterField[]): Record<string, string> {
    return Object.fromEntries(rules.filter(complete).map((r) => [keyOf(r), toWire(scaleOf(fields, r.field), r.value)]));
}

/** The reverse of ruleParams for the keys a view stores that are not search or fixed list filters. */
export function paramRules(params: Record<string, string | number>, skip: string[], fields: FilterField[]): Rule[] {
    return Object.entries(params)
        .filter(([key]) => !skip.includes(key))
        .map(([key, value]) => {
            const [, field, op] = /^([^[]+)(?:\[(\w+)\])?$/.exec(key) ?? [];
            return { id: crypto.randomUUID(), field, op: op ?? 'eq', value: fromWire(scaleOf(fields, field), String(value)) };
        });
}

/** The filters the API offers for a list, labelled, with each custom field joined to its definition. */
export function useFilterFields(endpoint: string, enabled: boolean): FilterField[] {
    const { t, lang } = useI18n();
    const { data } = useApi<{ data: FieldMeta[] }>(enabled ? `${endpoint}/filters` : null);
    const defs = useFieldDefs(enabled ? endpoint : null);

    return (data?.data ?? []).map((f) => {
        const def = defs.find((d) => d.key === f.field);

        return { ...f, def, label: def ? defLabel(def, lang) : t(`field.${f.field}` as TKey) };
    });
}

export function useOperatorLabel() {
    const { t } = useI18n();

    return (op: string, kind: FieldMeta['kind']) => t((kind === 'date' || kind === 'datetime') && op !== 'eq' && op !== 'between' ? (`op.date.${op}` as TKey) : (`op.${op}` as TKey));
}

/** What a rule's value reads as in a chip: a date in the user's format, a choice by its label. */
function shown(field: FilterField | undefined, value: string, ui: ReturnType<typeof useI18n>) {
    if (field?.kind === 'date' || field?.kind === 'datetime') return ui.date(fromISODate(value).toISOString());
    if (field?.def?.type === 'select' || field?.def?.type === 'multi_select') return optionLabel(field.def, value, ui.lang);
    if (field?.kind === 'boolean') return ui.t(value === 'true' ? 'custom.yes' : 'custom.no');

    return value;
}

export function ruleChips(rules: Rule[], fields: FilterField[], ui: ReturnType<typeof useI18n>, op: ReturnType<typeof useOperatorLabel>, remove: (id: string) => void): ActiveFilter[] {
    return rules.filter(complete).map((r) => {
        const field = fields.find((f) => f.field === r.field);
        const value = r.value.split(',').map((v) => shown(field, v, ui)).join(' – ');

        return { key: r.id, label: `${field?.label ?? r.field} ${op(r.op, field?.kind ?? 'string')} ${value}`, onRemove: () => remove(r.id) };
    });
}

/** Fields whose value is one of a fixed set: a custom select, a yes/no, or a person. Null when the value is free text or a number. */
function choicesOf(field: FilterField, op: string, ui: ReturnType<typeof useI18n>): Array<{ value: string; label: string }> | 'user' | null {
    const single = op === 'eq' || (field.kind === 'multi_select' && op === 'contains');
    if (!single) return null;
    if (field.kind === 'boolean') return [{ value: 'true', label: ui.t('custom.yes') }, { value: 'false', label: ui.t('custom.no') }];
    if (field.def?.type === 'user') return 'user';

    return field.def?.options ? field.def.options.map((o) => ({ value: o.value, label: ui.lang === 'ar' ? o.label_ar : o.label_en })) : null;
}

function ValueInput({ rule, field, label, onChange }: { rule: Rule; field: FilterField; label: string; onChange: (v: string) => void }) {
    const ui = useI18n();
    const { t } = ui;
    const { kind } = field;
    const choices = choicesOf(field, rule.op, ui);
    if (choices === 'user') return <div className="min-w-0 flex-1"><UserSelect label={label} className="!h-9 w-full" value={rule.value || null} onChange={onChange} empty="—" /></div>;
    if (choices) return <div className="min-w-0 flex-1"><SelectInput aria-label={label} className="!h-9" value={rule.value} onChange={(e) => onChange(e.target.value)} options={[{ value: '', label: '—' }, ...choices]} /></div>;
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
export function FilterBuilder({ fields, rules, onChange }: { fields: FilterField[]; rules: Rule[]; onChange: (r: Rule[]) => void }) {
    const { t } = useI18n();
    const opLabel = useOperatorLabel();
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
                                                options={fields.map((f) => ({ value: f.field, label: f.label }))}
                                            />
                                        </div>
                                        <div className="w-[calc(50%-1.5rem)] sm:w-36">
                                            <SelectInput aria-label={t('filters.operator')} className="!h-9" value={r.op} onChange={(e) => patch(r.id, { op: e.target.value, value: '' })} options={m.operators.map((op) => ({ value: op, label: opLabel(op, m.kind) }))} />
                                        </div>
                                        <button aria-label={t('common.delete')} onClick={() => onChange(rules.filter((x) => x.id !== r.id))} className="focus-ring grid size-8 shrink-0 place-items-center rounded-lg text-muted hover:bg-clay/10 hover:text-clay">
                                            <X size={15} />
                                        </button>
                                        <div className="flex w-full min-w-0 sm:w-auto sm:flex-1">
                                            <ValueInput rule={r} field={m} label={t('filters.value')} onChange={(value) => patch(r.id, { value })} />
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
    const opLabel = useOperatorLabel();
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
        params: ruleParams(rules, fields),
        chips: ruleChips(rules, fields, ui, opLabel, (id) => setRules((r) => r.filter((x) => x.id !== id))),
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
                    lf.setRules(paramRules(v.filters, lf.fixed, lf.fields));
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
