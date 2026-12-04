import type { Lang, TKey } from '@/lib/i18n';
import { toLocalInput } from '@/components/kit/shared';

export const fieldTypes = ['text', 'long_text', 'number', 'money', 'date', 'datetime', 'boolean', 'select', 'multi_select', 'email', 'phone', 'url', 'user'] as const;
export type FieldType = (typeof fieldTypes)[number];

/** Modules that carry custom fields; each is also the path of its API collection. */
export const customModules = ['contacts', 'companies', 'deals', 'products', 'quotes', 'invoices', 'activities'] as const;
export type CustomModule = (typeof customModules)[number];

export type FieldOption = { value: string; label_en: string; label_ar: string };

export type FieldDef = {
    id: number;
    module: CustomModule;
    key: string;
    label_en: string;
    label_ar: string;
    type: FieldType;
    required: boolean;
    default_value: unknown;
    options: FieldOption[] | null;
    position: number;
    active: boolean;
    show_in_list: boolean;
    show_in_detail: boolean;
    show_in_filter: boolean;
};

/** What a record's `custom` object holds, keyed by field key, in the API's own value shapes. */
export type CustomValues = Record<string, unknown>;

/** What a form control holds. Booleans are 'true' or 'false' so an empty choice stays distinct. */
export type FormValue = string | string[];

export const moduleOf = (endpoint: string): CustomModule | null => {
    const name = endpoint.replace(/^\//, '');
    return (customModules as readonly string[]).includes(name) ? (name as CustomModule) : null;
};

export const defLabel = (def: Pick<FieldDef, 'label_en' | 'label_ar'>, lang: Lang) => (lang === 'ar' ? def.label_ar : def.label_en);

export const optionLabel = (def: FieldDef, value: string, lang: Lang) => {
    const option = def.options?.find((o) => o.value === value);

    return option ? (lang === 'ar' ? option.label_ar : option.label_en) : value;
};

const textual: FieldType[] = ['text', 'long_text', 'email', 'phone', 'url'];
export const isTextual = (type: FieldType) => textual.includes(type);
export const hasOptions = (type: FieldType) => type === 'select' || type === 'multi_select';

/** The API's own limits, so a form refuses what the server would. */
const limit = (type: FieldType) => (type === 'long_text' ? 5000 : 255);
const emailShape = /^[^\s@]+@[^\s@]+$/;

export const isEmpty = (value: FormValue | undefined) => value === undefined || value === '' || (Array.isArray(value) && value.length === 0);

/** A stored value (or a definition's default) as a form control holds it. */
export function toForm(def: FieldDef, stored: unknown): FormValue {
    if (stored === null || stored === undefined) return def.type === 'multi_select' ? [] : '';
    switch (def.type) {
        case 'multi_select':
            return Array.isArray(stored) ? (stored as string[]) : [];
        case 'money':
            return String(Number(stored) / 100);
        case 'datetime':
            return toLocalInput(String(stored), true);
        default:
            return String(stored);
    }
}

/** A form value as the API takes it. An empty value clears the field. */
export function toWire(def: FieldDef, value: FormValue | undefined): unknown {
    if (value === undefined || isEmpty(value)) return null;
    switch (def.type) {
        case 'number':
            return Number(value);
        case 'money':
            return Math.round(Number(value) * 100);
        case 'user':
            return Number(value);
        case 'boolean':
            return value === 'true';
        case 'datetime':
            return new Date(String(value)).toISOString();
        case 'multi_select':
            return value;
        default:
            return String(value).trim();
    }
}

/** Starting values: the record's own, or for a new record each definition's default. */
export function initialValues(defs: FieldDef[], record: { custom?: CustomValues } | null | undefined): Record<string, FormValue> {
    return Object.fromEntries(defs.map((d) => [d.key, toForm(d, record ? record.custom?.[d.key] : d.default_value)]));
}

export type Problem = { key: 'common.required' | 'custom.err.max' | 'custom.err.email' | 'custom.err.number' | 'custom.err.option'; n?: number };

/** The same rules the API enforces for one value, or null when it passes. */
export function problemWith(def: FieldDef, value: FormValue | undefined): Problem | null {
    if (isEmpty(value)) return def.required ? { key: 'common.required' } : null;
    const text = Array.isArray(value) ? '' : String(value).trim();
    if (isTextual(def.type)) {
        if (text === '') return def.required ? { key: 'common.required' } : null;
        if ([...text].length > limit(def.type)) return { key: 'custom.err.max', n: limit(def.type) };
        if (def.type === 'email' && !emailShape.test(text)) return { key: 'custom.err.email' };
    }
    if ((def.type === 'number' || def.type === 'money') && !Number.isFinite(Number(text))) return { key: 'custom.err.number' };
    const allowed = def.options?.map((o) => o.value) ?? [];
    if (def.type === 'select' && !allowed.includes(text)) return { key: 'custom.err.option' };
    if (def.type === 'multi_select' && Array.isArray(value) && value.some((v) => !allowed.includes(v))) return { key: 'custom.err.option' };

    return null;
}

/** Turns a label into a key candidate the way the API does: lowercase words joined by underscores. */
export function slug(label: string): string {
    const key = label
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '');

    return /^\d/.test(key) ? `f_${key}` : key;
}

export type Conversion = { level: 'same' | 'safe' | 'check' | 'blocked'; note: TKey | null };

/**
 * What changing a field's type does to the values already stored, mirroring the API's conversion rules.
 * 'blocked' conversions are refused by the API whenever any record holds a value.
 */
export function conversion(from: FieldType, to: FieldType): Conversion {
    if (from === to) return { level: 'same', note: null };
    const text = isTextual(from);
    const toText = isTextual(to);
    if (from === 'multi_select' && toText) return { level: 'blocked', note: 'custom.conv.multiToText' };
    if (from === 'user' && (to === 'number' || to === 'money')) return { level: 'blocked', note: 'custom.conv.userToNumber' };
    if (from === 'number' && to === 'money') return { level: 'safe', note: 'custom.conv.numberToMoney' };
    if (from === 'money' && to === 'number') return { level: 'safe', note: 'custom.conv.moneyToNumber' };
    if (from === 'date' && to === 'datetime') return { level: 'safe', note: 'custom.conv.dateToTime' };
    if (from === 'datetime' && to === 'date') return { level: 'safe', note: 'custom.conv.timeToDate' };
    if (from === 'select' && to === 'multi_select') return { level: 'safe', note: 'custom.conv.selectToMulti' };
    if (from === 'multi_select' && to === 'select') return { level: 'check', note: 'custom.conv.multiToSelect' };
    if ((text || from === 'select') && toText) return { level: 'check', note: 'custom.conv.fits' };
    if (toText) return { level: 'safe', note: 'custom.conv.asText' };
    if (hasOptions(to)) return { level: 'check', note: 'custom.conv.toOptions' };
    return { level: 'check', note: 'custom.conv.readable' };
}
