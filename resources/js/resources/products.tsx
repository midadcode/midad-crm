import { defineResource } from '@/components/kit';
import { Badge } from '@/components/ui';
import type { Product } from '@/lib/types';

export const products = defineResource<Product>({
    key: 'products',
    filterable: true,
    endpoint: '/products',
    title: 'products.title',
    subtitle: 'products.subtitle',
    navLabel: 'nav.products',
    newLabel: 'products.new',
    editLabel: 'products.edit',
    searchPlaceholder: 'products.search',
    deleteConfirm: 'products.confirmDelete',
    emptyText: 'doc.empty',
    href: (p) => `/products/${p.id}`,
    detail: {
        title: (p) => p.name,
        subtitle: (p) => p.sku,
        facts: (p, { t, money }) => [
            { label: t('products.sku'), value: <span dir="ltr">{p.sku}</span> },
            { label: t('products.price'), value: <span className="font-medium tabular-nums">{money(p.price_cents, p.currency)}</span> },
            { label: t('doc.currency'), value: p.currency },
            { label: t('products.status'), value: <Badge tone={p.active ? 'moss' : 'neutral'}>{t(p.active ? 'products.active' : 'products.inactive')}</Badge> },
            { label: t('products.description'), value: p.description },
        ],
    },
    filters: [
        {
            kind: 'segmented',
            param: 'active',
            options: [
                { value: '', label: 'products.all' },
                { value: 'yes', label: 'products.active' },
            ],
            query: (v) => (v === 'yes' ? true : null),
        },
    ],
    columns: ({ t, money }) => [
        { header: t('products.name'), cell: (p) => <span className="font-medium">{p.name}</span> },
        { header: t('products.sku'), desktopOnly: true, cell: (p) => <span className="text-muted" dir="ltr">{p.sku}</span> },
        { header: t('products.price'), align: 'end', sortValue: (p) => p.price_cents, cell: (p) => <span className="font-medium tabular-nums">{money(p.price_cents, p.currency)}</span> },
        { header: t('products.status'), align: 'end', cell: (p) => <Badge tone={p.active ? 'moss' : 'neutral'}>{t(p.active ? 'products.active' : 'products.inactive')}</Badge> },
    ],
    fields: ({ t }) => [
        { name: 'sku', label: 'products.sku', type: 'text', required: true, half: true, dir: 'ltr' },
        { name: 'name', label: 'products.name', type: 'text', required: true, half: true },
        { name: 'price', label: 'products.price', type: 'money', required: true, half: true },
        { name: 'currency', label: 'doc.currency', type: 'select', half: true, options: ['EGP', 'USD', 'EUR', 'SAR', 'AED'].map((c) => ({ value: c, label: c })) },
        {
            name: 'active',
            label: 'products.status',
            type: 'select',
            required: true,
            options: [
                { value: 'yes', label: t('products.active') },
                { value: 'no', label: t('products.inactive') },
            ],
        },
        { name: 'description', label: 'products.description', type: 'textarea' },
    ],
    initial: { currency: 'EGP', active: 'yes' },
    transformIn: (r) => ({
        sku: r.sku as string,
        name: r.name as string,
        price: (r.price_cents as number) / 100,
        currency: r.currency as string,
        active: r.active ? 'yes' : 'no',
        description: (r.description as string | null) ?? '',
    }),
    transformOut: (v) => ({
        sku: v.sku,
        name: v.name,
        price_cents: Math.round(Number(v.price) * 100),
        currency: v.currency,
        active: v.active === 'yes',
        description: v.description,
    }),
});
