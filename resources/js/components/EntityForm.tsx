import { useState, type FormEvent, type ReactNode } from 'react';
import { ApiError, api } from '@/lib/api';
import { useI18n, type TKey } from '@/lib/i18n';
import { Button, cx } from '@/components/ui';
import { Lookup } from '@/components/Lookup';
import { useToast } from '@/components/Toast';
import { UserSelect } from '@/components/UserSelect';

export type FieldSpec = {
    name: string;
    label: TKey;
    type: 'text' | 'email' | 'tel' | 'number' | 'textarea' | 'select' | 'lookup' | 'user' | 'date' | 'datetime';
    required?: boolean;
    options?: Array<{ value: string; label: string }>;
    lookup?: 'companies' | 'contacts' | 'deals';
    /** Name of the related object on the record, used to show the current label of a lookup. */
    lookupLabel?: (record: Record<string, unknown>) => string | null;
    half?: boolean;
    dir?: 'ltr';
    step?: string;
};

type Values = Record<string, string | number | null>;

const inputClass =
    'focus-ring h-11 w-full rounded-lg border bg-card px-3 text-sm transition placeholder:text-faint hover:border-ink/40 focus:border-ink';

function toLocalInput(iso: string | null | undefined, withTime: boolean): string {
    if (!iso) return '';
    const d = new Date(iso);
    const pad = (n: number) => String(n).padStart(2, '0');
    const day = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

    return withTime ? `${day}T${pad(d.getHours())}:${pad(d.getMinutes())}` : day;
}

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
        setBusy(true);
        setErrors({});

        const body: Record<string, unknown> = {};
        for (const f of fields) {
            const v = values[f.name];
            if (f.type === 'number') body[f.name] = v === '' || v === null ? null : Number(v);
            else if (f.type === 'lookup') body[f.name] = v;
            else if (f.type === 'user') body[f.name] = v === '' || v === null ? null : Number(v);
            else if (f.type === 'datetime') body[f.name] = v ? new Date(String(v)).toISOString() : null;
            else if (f.type === 'date') body[f.name] = v ? String(v) : null;
            else body[f.name] = v === '' ? (f.required ? '' : null) : v;
        }

        try {
            const payload = transformOut ? transformOut(body as Values) : body;
            const saved = await api<{ data: Record<string, unknown> }>(
                id ? 'PATCH' : 'POST',
                id ? `${endpoint}/${id}` : endpoint,
                payload,
            );
            toast(t('common.saved'));
            onDone(saved.data);
        } catch (error) {
            if (error instanceof ApiError && error.status === 422) setErrors(error.errors);
            else toast(t('common.error'), 'bad');
        } finally {
            setBusy(false);
        }
    };

    const messageFor = (name: string) => errors[name]?.[0] ?? errors[`${name}_cents`]?.[0];

    return (
        <form onSubmit={submit} className="grid grid-cols-2 gap-x-4 gap-y-5" noValidate>
            {fields.map((f) => {
                const error = messageFor(f.name);
                return (
                    <label key={f.name} className={cx('block', f.half ? 'col-span-1' : 'col-span-2')}>
                        <span className="mb-1.5 flex items-center justify-between text-[13px] font-medium text-ink/80">
                            {t(f.label)}
                            {!f.required && <span className="text-xs font-normal text-faint">{t('common.optional')}</span>}
                        </span>
                        {f.type === 'textarea' ? (
                            <textarea
                                rows={4}
                                value={String(values[f.name] ?? '')}
                                onChange={(e) => set(f.name, e.target.value)}
                                className={cx(inputClass, 'h-auto py-2.5', error ? 'border-clay' : 'border-line-strong')}
                            />
                        ) : f.type === 'select' ? (
                            <select
                                value={String(values[f.name] ?? '')}
                                onChange={(e) => set(f.name, e.target.value)}
                                className={cx(inputClass, error ? 'border-clay' : 'border-line-strong')}
                            >
                                {f.options?.map((o) => (
                                    <option key={o.value} value={o.value}>
                                        {o.label}
                                    </option>
                                ))}
                            </select>
                        ) : f.type === 'user' ? (
                            <UserSelect
                                value={values[f.name]}
                                onChange={(v) => set(f.name, v)}
                                empty={t('common.unassigned')}
                                invalid={!!error}
                            />
                        ) : f.type === 'lookup' ? (
                            <Lookup
                                resource={f.lookup!}
                                value={values[f.name] as number | null}
                                initial={record && f.lookupLabel ? f.lookupLabel(record) : null}
                                onChange={(v) => set(f.name, v)}
                                invalid={!!error}
                            />
                        ) : (
                            <input
                                type={f.type === 'datetime' ? 'datetime-local' : f.type}
                                step={f.step}
                                dir={f.dir}
                                value={String(values[f.name] ?? '')}
                                onChange={(e) => set(f.name, e.target.value)}
                                className={cx(inputClass, error ? 'border-clay' : 'border-line-strong')}
                            />
                        )}
                        {error && <span className="mt-1.5 block text-xs text-clay">{error}</span>}
                    </label>
                );
            })}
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
