import { Plus, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { CustomControl } from '@/components/kit/customfields';
import { Banner, IconButton, Switch } from '@/components/kit/primitives';
import { Field, SelectInput, TextInput } from '@/components/kit/fields';
import { useToast } from '@/components/Toast';
import { Button } from '@/components/ui';
import { ApiError, api } from '@/lib/api';
import {
    conversion,
    fieldTypes,
    hasOptions,
    problemWith,
    slug,
    toForm,
    toWire,
    type CustomModule,
    type FieldDef,
    type FieldOption,
    type FieldType,
    type FormValue,
} from '@/lib/customFields';
import { useI18n, type TKey } from '@/lib/i18n';

const keyShape = /^[a-z][a-z0-9_]*$/;

type Errors = Record<string, string>;

/** The options of a select field, one row each. Values are what the API and CSV carry; labels are what people read. */
function OptionsEditor({ options, onChange }: { options: FieldOption[]; onChange: (o: FieldOption[]) => void }) {
    const { t } = useI18n();
    const patch = (i: number, next: Partial<FieldOption>) => onChange(options.map((o, n) => (n === i ? { ...o, ...next } : o)));

    return (
        <div className="grid gap-2">
            {options.map((o, i) => (
                <div key={i} className="grid grid-cols-[1fr_auto] items-start gap-2 rounded-xl border border-line bg-paper p-2.5">
                    <div className="grid min-w-0 gap-2 sm:grid-cols-3">
                        <TextInput aria-label={t('fields.optionEn')} placeholder={t('fields.optionEn')} value={o.label_en} onChange={(e) => patch(i, { label_en: e.target.value, value: o.value === slug(o.label_en) ? slug(e.target.value) : o.value })} />
                        <TextInput aria-label={t('fields.optionAr')} placeholder={t('fields.optionAr')} value={o.label_ar} onChange={(e) => patch(i, { label_ar: e.target.value })} />
                        <TextInput aria-label={t('fields.optionValue')} placeholder={t('fields.optionValue')} dir="ltr" value={o.value} onChange={(e) => patch(i, { value: e.target.value })} />
                    </div>
                    <IconButton label={t('fields.removeOption')} tone="danger" onClick={() => onChange(options.filter((_, n) => n !== i))}>
                        <Trash2 size={16} />
                    </IconButton>
                </div>
            ))}
            <div>
                <Button type="button" size="sm" variant="soft" onClick={() => onChange([...options, { value: '', label_en: '', label_ar: '' }])}>
                    <Plus size={14} />
                    {t('fields.addOption')}
                </Button>
            </div>
        </div>
    );
}

/** Create or edit one custom field definition. A type change shows what will happen to the values already stored. */
export function FieldEditor({ module, def, onDone, onCancel }: { module: CustomModule; def: FieldDef | null; onDone: () => void; onCancel: () => void }) {
    const { t } = useI18n();
    const toast = useToast();
    const [labelEn, setLabelEn] = useState(def?.label_en ?? '');
    const [labelAr, setLabelAr] = useState(def?.label_ar ?? '');
    const [key, setKey] = useState(def?.key ?? '');
    const [keyTouched, setKeyTouched] = useState(false);
    const [type, setType] = useState<FieldType>(def?.type ?? 'text');
    const [required, setRequired] = useState(def?.required ?? false);
    const [options, setOptions] = useState<FieldOption[]>(def?.options ?? []);
    const [showList, setShowList] = useState(def?.show_in_list ?? true);
    const [showDetail, setShowDetail] = useState(def?.show_in_detail ?? true);
    const [showFilter, setShowFilter] = useState(def?.show_in_filter ?? true);
    const [errors, setErrors] = useState<Errors>({});
    const [busy, setBusy] = useState(false);

    // The definition as the form currently describes it, so the default's control and checks use the live type and options.
    const draft: FieldDef = {
        id: def?.id ?? 0,
        module,
        key,
        label_en: labelEn,
        label_ar: labelAr,
        type,
        required,
        default_value: null,
        options: hasOptions(type) ? options : null,
        position: def?.position ?? 0,
        active: true,
        show_in_list: showList,
        show_in_detail: showDetail,
        show_in_filter: showFilter,
    };
    const [fallback, setFallback] = useState<FormValue>(def ? toForm({ ...draft, type: def.type }, def.default_value) : '');
    const change = def && def.type !== type ? conversion(def.type, type) : null;
    const effectiveKey = key || slug(labelEn);

    const check = (): Errors => {
        const found: Errors = {};
        const need = t('common.required');
        if (!labelEn.trim()) found.label_en = need;
        if (!labelAr.trim()) found.label_ar = need;
        if (effectiveKey && !keyShape.test(effectiveKey)) found.key = t('fields.keyHint');
        if (!effectiveKey) found.key = need;
        if (hasOptions(type)) {
            const values = options.map((o) => o.value.trim());
            if (options.length === 0) found.options = t('fields.optionsNeeded');
            else if (options.some((o, i) => !values[i] || !o.label_en.trim() || !o.label_ar.trim())) found.options = t('fields.optionIncomplete');
            else if (new Set(values).size !== values.length) found.options = t('fields.optionDuplicate');
        }
        const problem = problemWith({ ...draft, required: false }, fallback);
        if (problem) found.default_value = t(problem.key).replace('{n}', String(problem.n ?? ''));

        return found;
    };

    const submit = async (e: FormEvent) => {
        e.preventDefault();
        const found = check();
        setErrors(found);
        if (Object.keys(found).length) return;

        setBusy(true);
        const body = {
            key: effectiveKey,
            label_en: labelEn.trim(),
            label_ar: labelAr.trim(),
            type,
            required,
            default_value: toWire(draft, fallback),
            options: hasOptions(type) ? options.map((o) => ({ ...o, value: o.value.trim() })) : [],
            show_in_list: showList,
            show_in_detail: showDetail,
            show_in_filter: showFilter,
        };
        try {
            if (def) await api('PUT', `/field-definitions/${def.id}`, body);
            else await api('POST', '/field-definitions', { module, ...body });
            toast(t('common.saved'));
            onDone();
        } catch (error) {
            if (error instanceof ApiError && error.status === 422) setErrors(Object.fromEntries(Object.entries(error.errors).map(([k, v]) => [k, v[0]])));
            else toast(t('common.error'), 'bad');
        } finally {
            setBusy(false);
        }
    };

    return (
        <form onSubmit={submit} className="grid gap-5" noValidate>
            <div className="grid gap-4 sm:grid-cols-2">
                <Field label={t('fields.labelEn')} error={errors.label_en}>
                    <TextInput
                        value={labelEn}
                        invalid={!!errors.label_en}
                        onChange={(e) => {
                            setLabelEn(e.target.value);
                            if (!def && !keyTouched) setKey(slug(e.target.value));
                        }}
                    />
                </Field>
                <Field label={t('fields.labelAr')} error={errors.label_ar}>
                    <TextInput value={labelAr} invalid={!!errors.label_ar} onChange={(e) => setLabelAr(e.target.value)} />
                </Field>
            </div>

            <Field label={t('fields.key')} hint={t('fields.keyHint')} error={errors.key}>
                <TextInput
                    dir="ltr"
                    value={key}
                    invalid={!!errors.key}
                    onChange={(e) => {
                        setKey(e.target.value);
                        setKeyTouched(true);
                    }}
                />
            </Field>
            {def && key !== def.key && <Banner tone="warning">{t('fields.keyRename')}</Banner>}

            <Field label={t('fields.type')} error={errors.type}>
                <SelectInput value={type} invalid={!!errors.type} onChange={(e) => {
                    const next = e.target.value as FieldType;
                    setType(next);
                    setFallback(next === 'multi_select' ? [] : '');
                    if (!hasOptions(next)) setOptions([]);
                }} options={fieldTypes.map((v) => ({ value: v, label: t(`fields.type.${v}` as TKey) }))} />
            </Field>

            {change && (
                <Banner tone={change.level === 'blocked' ? 'danger' : 'warning'} title={t('fields.typeChange.title')}>
                    <p>{change.note && t(change.note)}</p>
                    <p className="mt-1.5">{change.level === 'blocked' ? t('fields.typeChange.blocked') : t('fields.typeChange.atomic')}</p>
                </Banner>
            )}

            {hasOptions(type) && (
                <Field label={t('fields.options')} error={errors.options}>
                    <OptionsEditor options={options} onChange={setOptions} />
                </Field>
            )}

            <Field label={t('fields.default')} hint={t('fields.defaultHint')} error={errors.default_value} optional optionalLabel={t('common.optional')}>
                <CustomControl def={draft} value={fallback} invalid={!!errors.default_value} onChange={setFallback} />
            </Field>

            <div className="grid gap-3 rounded-xl border border-line bg-paper p-4">
                <ToggleRow label={t('fields.required')} hint={t('fields.requiredHint')} checked={required} onChange={setRequired} />
                <ToggleRow label={t('fields.showList')} checked={showList} onChange={setShowList} />
                <ToggleRow label={t('fields.showDetail')} checked={showDetail} onChange={setShowDetail} />
                <ToggleRow label={t('fields.showFilter')} checked={showFilter} onChange={setShowFilter} />
            </div>

            <div className="flex justify-end gap-2">
                <Button type="button" variant="ghost" onClick={onCancel}>
                    {t('common.cancel')}
                </Button>
                <Button type="submit" busy={busy}>
                    {busy ? t('common.saving') : t('fields.save')}
                </Button>
            </div>
        </form>
    );
}

function ToggleRow({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
    return (
        <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
                <p className="text-sm font-medium">{label}</p>
                {hint && <p className="mt-0.5 text-xs text-muted">{hint}</p>}
            </div>
            <Switch checked={checked} onChange={onChange} label={label} />
        </div>
    );
}
