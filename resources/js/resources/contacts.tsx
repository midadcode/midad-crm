import { defineResource } from '@/components/kit';
import { ContactForm } from '@/components/forms';
import { Avatar, Badge } from '@/components/ui';
import { fullName, type Contact } from '@/lib/types';

export const statusTone = { lead: 'slate', prospect: 'ochre', customer: 'moss', churned: 'neutral' } as const;

export const contacts = defineResource<Contact>({
    key: 'contacts',
    endpoint: '/contacts',
    title: 'contacts.title',
    subtitle: 'contacts.subtitle',
    navLabel: 'nav.contacts',
    newLabel: 'contacts.new',
    editLabel: 'contacts.edit',
    searchPlaceholder: 'contacts.search',
    deleteConfirm: 'contacts.deleteConfirm',
    csv: 'contacts',
    href: (c) => `/contacts/${c.id}`,
    form: ContactForm,
    filters: [
        {
            kind: 'segmented',
            param: 'status',
            options: [
                { value: '', label: 'deals.all' },
                { value: 'lead', label: 'status.lead' },
                { value: 'prospect', label: 'status.prospect' },
                { value: 'customer', label: 'status.customer' },
                { value: 'churned', label: 'status.churned' },
            ],
        },
        { kind: 'owner', param: 'owner_id' },
    ],
    columns: ({ t }) => [
        {
            header: t('contacts.title'),
            sortValue: (c) => fullName(c),
            cell: (c) => (
                <div className="flex items-center gap-3">
                    <Avatar name={fullName(c)} />
                    <div className="min-w-0">
                        <p className="font-medium">{fullName(c)}</p>
                        <p className="mt-0.5 truncate text-xs text-muted" dir="ltr">{c.email}</p>
                    </div>
                </div>
            ),
        },
        { header: t('contacts.company'), desktopOnly: true, sortValue: (c) => c.company?.name ?? null, cell: (c) => c.company?.name ?? <span className="text-faint">—</span> },
        { header: t('common.owner'), desktopOnly: true, cell: (c) => c.owner?.name ?? <span className="text-faint">—</span> },
        { header: t('contacts.jobTitle'), desktopOnly: true, cell: (c) => c.job_title ?? <span className="text-faint">—</span> },
        { header: t('contacts.status'), align: 'end', cell: (c) => <Badge tone={statusTone[c.status]}>{t(`status.${c.status}`)}</Badge> },
    ],
});
