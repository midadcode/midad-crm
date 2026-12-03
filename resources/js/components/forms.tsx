import { useMemo } from 'react';
import { EntityForm, type FieldSpec } from '@/components/EntityForm';
import { useApi } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import type { Stage } from '@/lib/types';

type Common = {
    record?: Record<string, unknown> | null;
    onDone: (saved: Record<string, unknown>) => void;
    onCancel: () => void;
};

const nested = (key: string, pick: (o: Record<string, unknown>) => string) => (r: Record<string, unknown>) => {
    const o = r[key] as Record<string, unknown> | null | undefined;
    return o ? pick(o) : null;
};

export function CompanyForm(props: Common) {
    const fields: FieldSpec[] = [
        { name: 'name', label: 'companies.name', type: 'text', required: true },
        { name: 'domain', label: 'companies.domain', type: 'text', half: true, dir: 'ltr' },
        { name: 'industry', label: 'companies.industry', type: 'text', half: true },
        { name: 'employees', label: 'companies.employees', type: 'number', half: true },
        { name: 'phone', label: 'companies.phone', type: 'tel', half: true, dir: 'ltr' },
        { name: 'city', label: 'companies.city', type: 'text', half: true },
        { name: 'country', label: 'companies.country', type: 'text', half: true },
        { name: 'owner_id', label: 'common.owner', type: 'user' },
        { name: 'notes', label: 'common.notes', type: 'textarea' },
    ];

    return <EntityForm endpoint="/companies" id={props.record?.id as number | undefined} fields={fields} {...props} />;
}

export function ContactForm(props: Common & { initial?: Record<string, string | number | null> }) {
    const { t } = useI18n();
    const fields: FieldSpec[] = [
        { name: 'first_name', label: 'contacts.firstName', type: 'text', required: true, half: true },
        { name: 'last_name', label: 'contacts.lastName', type: 'text', required: true, half: true },
        { name: 'email', label: 'contacts.email', type: 'email', required: true, dir: 'ltr' },
        { name: 'phone', label: 'contacts.phone', type: 'tel', half: true, dir: 'ltr' },
        { name: 'job_title', label: 'contacts.jobTitle', type: 'text', half: true },
        {
            name: 'company_id',
            label: 'contacts.company',
            type: 'lookup',
            lookup: 'companies',
            lookupLabel: nested('company', (o) => String(o.name)),
        },
        {
            name: 'status',
            label: 'contacts.status',
            type: 'select',
            half: true,
            required: true,
            options: (['lead', 'prospect', 'customer', 'churned'] as const).map((s) => ({
                value: s,
                label: t(`status.${s}`),
            })),
        },
        { name: 'lead_source', label: 'contacts.leadSource', type: 'text', half: true },
        { name: 'owner_id', label: 'common.owner', type: 'user' },
        { name: 'notes', label: 'common.notes', type: 'textarea' },
    ];

    return (
        <EntityForm
            endpoint="/contacts"
            id={props.record?.id as number | undefined}
            {...props}
            fields={fields}
            initial={{ status: 'lead', ...props.initial }}
        />
    );
}

const currencies = ['EGP', 'USD', 'EUR', 'SAR', 'AED'];

export function DealForm(props: Common & { initial?: Record<string, string | number | null> }) {
    const { t, stage } = useI18n();
    const { data } = useApi<{ data: Stage[] }>('/pipeline-stages');
    const editing = !!props.record;

    const fields = useMemo<FieldSpec[]>(() => {
        const list: FieldSpec[] = [
            { name: 'title', label: 'deals.title.field', type: 'text', required: true },
            { name: 'amount', label: 'deals.amount', type: 'number', half: true, step: '0.01', required: true },
            {
                name: 'currency',
                label: 'deals.currency',
                type: 'select',
                half: true,
                required: true,
                options: currencies.map((c) => ({ value: c, label: c })),
            },
            {
                name: 'company_id',
                label: 'deals.company',
                type: 'lookup',
                lookup: 'companies',
                lookupLabel: nested('company', (o) => String(o.name)),
            },
            {
                name: 'contact_id',
                label: 'deals.contact',
                type: 'lookup',
                lookup: 'contacts',
                lookupLabel: nested('contact', (o) => `${o.first_name} ${o.last_name}`.trim()),
            },
        ];
        if (!editing) {
            list.push({
                name: 'pipeline_stage_id',
                label: 'deals.stage',
                type: 'select',
                half: true,
                options: [
                    { value: '', label: '—' },
                    ...(data?.data ?? []).map((s) => ({ value: String(s.id), label: stage(s.name) })),
                ],
            });
        }
        list.push(
            { name: 'expected_close_on', label: 'deals.expectedClose', type: 'date', half: !editing },
            { name: 'notes', label: 'deals.notes', type: 'textarea' },
        );
        return list;
    }, [data, editing, stage]);

    return (
        <EntityForm
            key={data ? 'ready' : 'loading'}
            endpoint="/deals"
            id={props.record?.id as number | undefined}
            {...props}
            fields={fields}
            initial={{ currency: 'EGP', ...props.initial }}
            transformIn={(r) => ({ ...(r as Record<string, never>), amount: (r.amount_cents as number) / 100 })}
            transformOut={(v) => {
                const { amount, pipeline_stage_id, ...rest } = v as Record<string, unknown>;
                return {
                    ...rest,
                    amount_cents: Math.round(Number(amount || 0) * 100),
                    ...(pipeline_stage_id ? { pipeline_stage_id: Number(pipeline_stage_id) } : {}),
                };
            }}
        />
    );
}

export function ActivityForm(props: Common & { initial?: Record<string, string | number | null> }) {
    const { t } = useI18n();
    const editing = !!props.record;
    const fields: FieldSpec[] = [
        {
            name: 'kind',
            label: 'activities.kind',
            type: 'select',
            required: true,
            half: true,
            options: (['call', 'meeting', 'task', 'email', 'note'] as const).map((k) => ({
                value: k,
                label: t(`kind.${k}`),
            })),
        },
        { name: 'due_at', label: 'activities.due', type: 'datetime', half: true },
        { name: 'subject', label: 'activities.subject', type: 'text', required: true },
        { name: 'assigned_to_id', label: 'common.assignee', type: 'user' },
        { name: 'body', label: 'activities.body', type: 'textarea' },
    ];
    if (!editing) {
        fields.push(
            { name: 'deal_id', label: 'common.deal', type: 'lookup', lookup: 'deals' },
            { name: 'contact_id', label: 'common.contact', type: 'lookup', lookup: 'contacts' },
            { name: 'company_id', label: 'common.company', type: 'lookup', lookup: 'companies' },
        );
    }

    return (
        <EntityForm
            endpoint="/activities"
            id={props.record?.id as number | undefined}
            {...props}
            fields={fields}
            initial={{ kind: 'call', ...props.initial }}
        />
    );
}
