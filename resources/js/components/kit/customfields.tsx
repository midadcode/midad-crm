import { Check } from 'lucide-react';
import { useEffect, useMemo, useReducer, useState, type ReactNode } from 'react';
import type { Column } from '@/components/DataTable';
import { useUsers, UserSelect } from '@/components/UserSelect';
import { Badge } from '@/components/ui';
import { api } from '@/lib/api';
import {
    defLabel,
    initialValues,
    moduleOf,
    type CustomModule,
    optionLabel,
    problemWith,
    toWire,
    type CustomValues,
    type FieldDef,
    type FormValue,
} from '@/lib/customFields';
import { useI18n, type Lang } from '@/lib/i18n';
import { KeyFields } from './record';
import { Field, FormSection, MoneyInput, MultiSelect, SelectInput, TextArea, TextInput } from './fields';

const cache = new Map<CustomModule, FieldDef[]>();
const inflight = new Set<CustomModule>();
const listeners = new Set<() => void>();
const none: FieldDef[] = [];

function load(module: CustomModule) {
    if (inflight.has(module)) return;
    inflight.add(module);
    api<{ data: FieldDef[] }>('GET', `/${module}/fields`)
        .then((res) => cache.set(module, res.data))
        .catch(() => undefined)
        .finally(() => {
            inflight.delete(module);
            listeners.forEach((notify) => notify());
        });
}

/** Fetches a module's definitions again, for screens that just changed them. */
export const refreshFieldDefs = (module: CustomModule) => load(module);

/**
 * A module's active custom fields in display order, shared by every component that asks, so a list of rows
 * costs one request. Empty for a path that carries none, and until the first answer arrives.
 */
export function useFieldDefs(endpoint: string | null): FieldDef[] {
    const module = endpoint === null ? null : moduleOf(endpoint);
    const [, rerender] = useReducer((n: number) => n + 1, 0);

    useEffect(() => {
        listeners.add(rerender);
        if (module && !cache.has(module)) load(module);

        return () => void listeners.delete(rerender);
    }, [module]);

    return (module && cache.get(module)) || none;
}

/** `id` and the aria props are what Field wires onto its control. */
type Control = { def: FieldDef; value: FormValue; invalid: boolean; onChange: (v: FormValue) => void; id?: string; 'aria-describedby'?: string };

export function CustomControl({ def, value, invalid, onChange, ...wired }: Control) {
    const { t, lang } = useI18n();
    const text = Array.isArray(value) ? '' : value;
    const options = (def.options ?? []).map((o) => ({ value: o.value, label: lang === 'ar' ? o.label_ar : o.label_en }));
    const input = (type: string, ltr = false) => <TextInput {...wired} type={type} dir={ltr ? 'ltr' : undefined} value={text} invalid={invalid} onChange={(e) => onChange(e.target.value)} />;

    switch (def.type) {
        case 'long_text':
            return <TextArea {...wired} value={text} invalid={invalid} onChange={(e) => onChange(e.target.value)} />;
        case 'number':
            return <TextInput {...wired} type="number" step="any" dir="ltr" value={text} invalid={invalid} onChange={(e) => onChange(e.target.value)} />;
        case 'money':
            return <MoneyInput {...wired} value={text} invalid={invalid} onChange={(e) => onChange(e.target.value)} />;
        case 'date':
            return input('date');
        case 'datetime':
            return input('datetime-local');
        case 'email':
            return input('email', true);
        case 'phone':
            return input('tel', true);
        case 'url':
            return input('url', true);
        case 'boolean':
            return (
                <SelectInput
                    {...wired}
                    invalid={invalid}
                    value={text}
                    onChange={(e) => onChange(e.target.value)}
                    options={[
                        { value: '', label: '—' },
                        { value: 'true', label: t('custom.yes') },
                        { value: 'false', label: t('custom.no') },
                    ]}
                />
            );
        case 'select':
            return <SelectInput {...wired} invalid={invalid} value={text} onChange={(e) => onChange(e.target.value)} options={[{ value: '', label: '—' }, ...options]} />;
        case 'multi_select':
            return <MultiSelect id={wired.id} value={Array.isArray(value) ? value : []} onChange={onChange} options={options} placeholder={t('custom.chooseOptions')} invalid={invalid} />;
        case 'user':
            return <UserSelect label={defLabel(def, lang)} value={text || null} onChange={onChange} empty={t('common.unassigned')} invalid={invalid} />;
        default:
            return input('text');
    }
}

/**
 * The custom fields of one form: the section to render, and the payload to send with it.
 * `collect` checks every value against the API's rules and returns the `custom` object, or null when something is wrong.
 */
export function useCustomForm(endpoint: string, record: { custom?: CustomValues } | null | undefined) {
    const { t, lang } = useI18n();
    const defs = useFieldDefs(endpoint);
    const [edited, setEdited] = useState<Record<string, FormValue>>({});
    const [errors, setErrors] = useState<Record<string, string>>({});
    const start = useMemo(() => initialValues(defs, record), [defs, record]);
    const valueOf = (key: string) => edited[key] ?? start[key] ?? '';

    const messageFor = (def: FieldDef, value: FormValue) => {
        const problem = problemWith(def, value);

        return problem ? t(problem.key).replace('{n}', String(problem.n ?? '')) : null;
    };

    const collect = (): { custom: CustomValues } | null => {
        const found: Record<string, string> = {};
        for (const def of defs) {
            const message = messageFor(def, valueOf(def.key));
            if (message) found[def.key] = message;
        }
        setErrors(found);
        if (Object.keys(found).length) return null;

        return { custom: Object.fromEntries(defs.map((d) => [d.key, toWire(d, valueOf(d.key))])) };
    };

    /** Keeps the server's message for each `custom.key` it rejected. */
    const showServerErrors = (server: Record<string, string[]>) => {
        setErrors(Object.fromEntries(Object.entries(server).filter(([k]) => k.startsWith('custom.')).map(([k, v]) => [k.slice('custom.'.length), v[0]])));
    };

    const section: ReactNode =
        defs.length === 0 ? null : (
            <FormSection title={t('custom.section')}>
                {defs.map((def) => (
                    <Field key={def.key} label={defLabel(def, lang)} error={errors[def.key]} optional={!def.required} optionalLabel={t('common.optional')} className={def.type === 'long_text' || def.type === 'multi_select' ? 'col-span-2' : 'col-span-1'}>
                        <CustomControl
                            def={def}
                            value={valueOf(def.key)}
                            invalid={!!errors[def.key]}
                            onChange={(v) => {
                                setEdited((s) => ({ ...s, [def.key]: v }));
                                setErrors((s) => {
                                    const { [def.key]: _gone, ...rest } = s;
                                    return rest;
                                });
                            }}
                        />
                    </Field>
                ))}
            </FormSection>
        );

    return { section, collect, showServerErrors };
}

const isEmptyValue = (value: unknown) => value === null || value === undefined || value === '' || (Array.isArray(value) && value.length === 0);

const dash = <span className="text-faint">—</span>;

/** One stored value, shown the way its type reads best. */
export function CustomValue({ def, value }: { def: FieldDef; value: unknown }) {
    const { lang, number, money, date, t } = useI18n();
    const users = useUsers();
    if (isEmptyValue(value)) return dash;

    switch (def.type) {
        case 'number':
            return <span dir="ltr">{number(Number(value))}</span>;
        case 'money':
            return <span dir="ltr">{money(Number(value))}</span>;
        case 'date':
            return <>{date(String(value))}</>;
        case 'datetime':
            return <>{date(String(value), true)}</>;
        case 'boolean':
            return value ? (
                <span className="inline-flex items-center gap-1.5">
                    <Check size={14} className="text-moss" />
                    {t('custom.yes')}
                </span>
            ) : (
                <>{t('custom.no')}</>
            );
        case 'select':
            return <Badge>{optionLabel(def, String(value), lang)}</Badge>;
        case 'multi_select':
            return (
                <span className="flex flex-wrap gap-1.5">
                    {(value as string[]).map((v) => (
                        <Badge key={v}>{optionLabel(def, v, lang)}</Badge>
                    ))}
                </span>
            );
        case 'user':
            return <>{users.find((u) => u.id === Number(value))?.name ?? dash}</>;
        case 'email':
            return (
                <a className="focus-ring rounded underline-offset-2 hover:underline" dir="ltr" href={`mailto:${value}`}>
                    {String(value)}
                </a>
            );
        case 'phone':
            return (
                <a className="focus-ring rounded underline-offset-2 hover:underline" dir="ltr" href={`tel:${value}`}>
                    {String(value)}
                </a>
            );
        case 'url':
            return /^https?:\/\//i.test(String(value)) ? (
                <a className="focus-ring break-all rounded underline-offset-2 hover:underline" dir="ltr" href={String(value)} target="_blank" rel="noreferrer">
                    {String(value)}
                </a>
            ) : (
                <span dir="ltr">{String(value)}</span>
            );
        case 'long_text':
            return <span className="whitespace-pre-line">{String(value)}</span>;
        default:
            return <>{String(value)}</>;
    }
}

/** Facts for a detail page: every custom field flagged for it, with this record's value. */
export function useCustomFacts(endpoint: string, record: { custom?: CustomValues } | null | undefined) {
    const { lang } = useI18n();
    const defs = useFieldDefs(endpoint);

    return defs.filter((d) => d.show_in_detail).map((d) => ({ label: defLabel(d, lang), value: <CustomValue def={d} value={record?.custom?.[d.key]} /> }));
}

/** The custom facts of a record as a block for a detail card, or nothing when the module has none flagged. */
export function CustomDetails({ endpoint, record }: { endpoint: string; record: { custom?: CustomValues } }) {
    const facts = useCustomFacts(endpoint, record);
    if (facts.length === 0) return null;

    return (
        <div className="mt-6 border-t border-line pt-5">
            <KeyFields items={facts} />
        </div>
    );
}

/** The list-flagged custom fields of a record as one line of "label: value" pairs, for rows that are not table rows. */
export function CustomInline({ endpoint, record }: { endpoint: string; record: { custom?: CustomValues } }) {
    const { lang } = useI18n();
    const defs = useFieldDefs(endpoint).filter((d) => d.show_in_list && !isEmptyValue(record.custom?.[d.key]));
    if (defs.length === 0) return null;

    return (
        <dl className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs">
            {defs.map((d) => (
                <div key={d.key} className="flex items-center gap-1.5">
                    <dt className="text-muted">{defLabel(d, lang)}</dt>
                    <dd>
                        <CustomValue def={d} value={record.custom?.[d.key]} />
                    </dd>
                </div>
            ))}
        </dl>
    );
}

/** Table columns for the custom fields flagged for lists. Sorts and exports the loaded page like the built-in columns. */
export function customColumns<T extends object>(defs: FieldDef[], lang: Lang): Column<T>[] {
    return defs
        .filter((d) => d.show_in_list)
        .map((def) => {
            const raw = (row: T) => (row as { custom?: CustomValues }).custom?.[def.key];
            const plain = (row: T) => {
                const v = raw(row);
                if (v === null || v === undefined) return null;
                if (Array.isArray(v)) return v.map((x) => optionLabel(def, String(x), lang)).join(', ');
                if (def.type === 'select') return optionLabel(def, String(v), lang);

                return typeof v === 'number' || typeof v === 'string' ? v : String(v);
            };

            return {
                header: defLabel(def, lang),
                desktopOnly: true,
                sortValue: plain,
                exportValue: plain,
                cell: (row: T) => <CustomValue def={def} value={raw(row)} />,
            };
        });
}
