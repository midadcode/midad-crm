import { useState, type FormEvent, type ReactNode } from 'react';
import { ApiError, api } from '@/lib/api';
import { useI18n, type TKey } from '@/lib/i18n';
import { Button } from '@/components/ui';
import { Lookup } from '@/components/Lookup';
import { useCustomForm } from '@/components/kit/customfields';
import { Field, FormSection, MoneyInput, SelectInput, TextArea, TextInput } from '@/components/kit/fields';
import { toLocalInput } from '@/components/kit/shared';
import { useToast } from '@/components/Toast';
import { UserSelect } from '@/components/UserSelect';

export type FieldSpec = {
    name: string;
    label: TKey;
    type: 'text' | 'money' | 'email' | 'tel' | 'number' | 'textarea' | 'select' | 'lookup' | 'user' | 'date' | 'datetime';
    required?: boolean;
    options?: Array<{ value: string; label: string }>;
    lookup?: 'companies' | 'contacts' | 'deals';
    /** Name of the related object on the record, used to show the current label of a lookup. */
    lookupLabel?: (record: Record<string, unknown>) => string | null;
    half?: boolean;
    dir?: 'ltr';
    step?: string;
    hint?: TKey;
    /** Starts a titled group of fields. */
    section?: TKey;
    currency?: string;
};

type Values = Record<string, string | number | null>;

export function EntityForm({
    endpoint,
    id,
    record,
    fields,
    initial,
    transformIn,
    transformOut,
    onDone,
    onCancel,
    extra,
}: {
    endpoint: string;
    id?: number;
    record?: Record<string, unknown> | null;
    fields: FieldSpec[];
    initial?: Values;
    transformIn?: (record: Record<string, unknown>) => Values;
    transformOut?: (values: Values) => Record<string, unknown>;
    onDone: (saved: Record<string, unknown>) => void;
    onCancel: () => void;
    extra?: ReactNode;
}) {
    const { t } = useI18n();
    const toast = useToast();
    const custom = useCustomForm(endpoint, record);
    const [values, setValues] = useState<Values>(() => {
        const base: Values = {};
        for (const f of fields) base[f.name] = f.type === 'lookup' ? null : '';
        if (record) {
            const mapped = transformIn ? transformIn(record) : (record as Values);
            for (const f of fields) {
                const raw = mapped[f.name];
                base[f.name] =
                    f.type === 'date' || f.type === 'datetime'
                        ? toLocalInput(raw as string, f.type === 'datetime')
                        : (raw ?? (f.type === 'lookup' ? null : ''));
            }
        }
        return { ...base, ...(record ? {} : initial) };
    });
    const [errors, setErrors] = useState<Record<string, string[]>>({});
    const [busy, setBusy] = useState(false);

    const set = (name: string, value: string | number | null) => setValues((v) => ({ ...v, [name]: value }));

    const submit = async (e: FormEvent) => {
        e.preventDefault();
        const missing: Record<string, string[]> = {};
        for (const f of fields) {
            if (f.required && (values[f.name] === '' || values[f.name] === null)) missing[f.name] = [t('common.required')];
        }
        const customPayload = custom.collect();
        if (Object.keys(missing).length || !customPayload) {
            setErrors(missing);
            return;
        }
        setBusy(true);
        setErrors({});

        const body: Record<string, unknown> = {};
        for (const f of fields) {
            const v = values[f.name];
            if (f.type === 'number' || f.type === 'money') body[f.name] = v === '' || v === null ? null : Number(v);
            else if (f.type === 'lookup') body[f.name] = v;
            else if (f.type === 'user') body[f.name] = v === '' || v === null ? null : Number(v);
            else if (f.type === 'datetime') body[f.name] = v ? new Date(String(v)).toISOString() : null;
            else if (f.type === 'date') body[f.name] = v ? String(v) : null;
            else body[f.name] = v === '' ? (f.required ? '' : null) : v;
        }

        try {
            const payload = { ...(transformOut ? transformOut(body as Values) : body), ...customPayload };
            const saved = await api<{ data: Record<string, unknown> }>(
                id ? 'PATCH' : 'POST',
                id ? `${endpoint}/${id}` : endpoint,
                payload,
            );
            toast(t('common.saved'));
            onDone(saved.data);
        } catch (error) {
            if (error instanceof ApiError && error.status === 422) {
                setErrors(error.errors);
                custom.showServerErrors(error.errors);
            }
            else toast(t('common.error'), 'bad');
        } finally {
            setBusy(false);
        }
    };

    const messageFor = (name: string) => errors[name]?.[0] ?? errors[`${name}_cents`]?.[0];

    const control = (f: FieldSpec, error: string | undefined) => {
        const value = String(values[f.name] ?? '');
        switch (f.type) {
            case 'textarea':
                return <TextArea value={value} invalid={!!error} onChange={(e) => set(f.name, e.target.value)} />;
            case 'select':
                return <SelectInput options={f.options ?? []} value={value} invalid={!!error} onChange={(e) => set(f.name, e.target.value)} />;
            case 'money':
                return <MoneyInput currency={f.currency} value={value} invalid={!!error} onChange={(e) => set(f.name, e.target.value)} />;
            case 'user':
                return <UserSelect value={values[f.name]} onChange={(v) => set(f.name, v)} empty={t('common.unassigned')} invalid={!!error} />;
            case 'lookup':
                return (
                    <Lookup
                        resource={f.lookup!}
                        value={values[f.name] as number | null}
                        initial={record && f.lookupLabel ? f.lookupLabel(record) : null}
                        onChange={(v) => set(f.name, v)}
                        invalid={!!error}
                    />
                );
            default:
                return (
                    <TextInput
                        type={f.type === 'datetime' ? 'datetime-local' : f.type}
                        step={f.step}
                        dir={f.dir}
                        value={value}
                        invalid={!!error}
                        onChange={(e) => set(f.name, e.target.value)}
                    />
                );
        }
    };

    const rows: ReactNode[] = [];
    let group: ReactNode[] | null = null;
    let groupTitle: TKey | null = null;
    const flush = () => {
        if (group && groupTitle) rows.push(<FormSection key={`s-${groupTitle}`} title={t(groupTitle)}>{group}</FormSection>);
        group = null;
    };
    for (const f of fields) {
        if (f.section) {
            flush();
            group = [];
            groupTitle = f.section;
        }
        const error = messageFor(f.name);
        const node = (
            <Field
                key={f.name}
                label={t(f.label)}
                hint={f.hint ? t(f.hint) : undefined}
                error={error}
                optional={!f.required}
                optionalLabel={t('common.optional')}
                className={f.half ? 'col-span-1' : 'col-span-2'}
            >
                {control(f, error)}
            </Field>
        );
        (group ?? rows).push(node);
    }
    flush();

    return (
        <form onSubmit={submit} className="grid grid-cols-2 gap-x-4 gap-y-5" noValidate>
            {rows}
            {custom.section}
            {extra}
            <div className="col-span-2 mt-2 flex justify-end gap-2">
                <Button type="button" variant="ghost" onClick={onCancel}>
                    {t('common.cancel')}
                </Button>
                <Button type="submit" busy={busy}>
                    {busy ? t('common.saving') : t('common.save')}
                </Button>
            </div>
        </form>
    );
}
