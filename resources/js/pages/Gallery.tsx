import { Head } from '@inertiajs/react';
import { Plus, Trash2, Pencil, Wallet, Users } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import {
    Avatar, Badge, Banner, Button, Card, Checkbox, Disclosure, EmptyState, ErrorState, Field, FormSection, IconButton,
    MoneyInput, MultiSelect, SelectInput, TextArea, TextInput,
    PageHeader, Progress, RadioGroup, Skeleton, Spinner, Stat, StatusPill, Switch, Tabs, Tooltip,
} from '@/components/kit';
import { useI18n } from '@/lib/i18n';
import { withLayout } from '@/layouts/AppLayout';

const copy = {
    en: {
        title: 'Component library',
        subtitle: 'Every building block the CRM is composed from, in every state.',
        forms: 'Form fields', fName: 'Company name', fNameH: 'As it appears on invoices.', fEmail: 'Billing email', fEmailE: 'Enter a valid email address.', fAmount: 'Credit limit', fTags: 'Tags', fTagsP: 'Choose tags', fNote: 'Notes', fStatus: 'Status', fSec: 'Billing', fSecD: 'Used on quotes and invoices.', fDis: 'Account ID', buttons: 'Buttons and actions', badges: 'Badges and status', stats: 'Stats', tabs: 'Tabs',
        feedback: 'Banners and feedback', states: 'Empty, error and loading', controls: 'Selection controls',
        save: 'Save', soft: 'Soft', ghost: 'Ghost', del: 'Delete', busy: 'Saving', add: 'New record', edit: 'Edit', remove: 'Remove',
        revenue: 'Revenue this month', open: 'Open deals', paid: 'paid vs last month', all: 'All', mine: 'Mine', won: 'Won',
        info: 'Heads up', infoText: 'Quotes that are not accepted within 14 days expire automatically.',
        ok: 'Invoice paid', okText: 'INV-0002 was marked as paid.', warn: 'Overdue tasks', warnText: 'Three tasks are past their due date.',
        bad: 'Could not save', badText: 'The server rejected the change. Check the highlighted fields.', retry: 'Try again',
        emptyT: 'No quotes yet', emptyX: 'Create the first quote and send it to a customer.', errT: 'Could not load deals', errX: 'Check your connection and try again.',
        notify: 'Email notifications', plan: 'Billing cycle', monthly: 'Monthly', monthlyH: 'Pay as you go', yearly: 'Yearly', yearlyH: 'Two months free',
        agree: 'Send a copy to the owner', more: 'Advanced options', moreText: 'Rounding, tax rules and numbering can be changed per document.',
        lead: 'Lead', prospect: 'Prospect', customer: 'Customer', lost: 'Lost', progress: 'Collected',
    },
    ar: {
        title: 'مكتبة المكوّنات',
        subtitle: 'كل اللبنات اللي بيتكوّن منها النظام، بكل حالاتها.',
        forms: 'حقول النماذج', fName: 'اسم الشركة', fNameH: 'زي ما يظهر في الفواتير.', fEmail: 'بريد الفوترة', fEmailE: 'اكتب بريداً إلكترونياً صحيحاً.', fAmount: 'الحد الائتماني', fTags: 'الوسوم', fTagsP: 'اختر وسوماً', fNote: 'ملاحظات', fStatus: 'الحالة', fSec: 'الفوترة', fSecD: 'تُستخدم في عروض الأسعار والفواتير.', fDis: 'رقم الحساب', buttons: 'الأزرار والإجراءات', badges: 'الشارات والحالات', stats: 'المؤشرات', tabs: 'التبويبات',
        feedback: 'التنبيهات والرسائل', states: 'الفارغ والخطأ والتحميل', controls: 'عناصر الاختيار',
        save: 'حفظ', soft: 'ثانوي', ghost: 'شفاف', del: 'حذف', busy: 'جارٍ الحفظ', add: 'سجل جديد', edit: 'تعديل', remove: 'إزالة',
        revenue: 'إيراد هذا الشهر', open: 'صفقات مفتوحة', paid: 'مقارنة بالشهر الماضي', all: 'الكل', mine: 'الخاصة بي', won: 'رابحة',
        info: 'تنبيه', infoText: 'عروض الأسعار غير المقبولة خلال ١٤ يوماً تنتهي تلقائياً.',
        ok: 'تم دفع الفاتورة', okText: 'تم تسجيل INV-0002 كمدفوعة.', warn: 'مهام متأخرة', warnText: 'ثلاث مهام تجاوزت موعد استحقاقها.',
        bad: 'تعذّر الحفظ', badText: 'رفض الخادم التعديل. راجع الحقول المظللة.', retry: 'حاول مرة أخرى',
        emptyT: 'لا توجد عروض أسعار بعد', emptyX: 'أنشئ أول عرض سعر وأرسله لعميل.', errT: 'تعذّر تحميل الصفقات', errX: 'تحقق من الاتصال وحاول مجدداً.',
        notify: 'إشعارات البريد', plan: 'دورة الفوترة', monthly: 'شهري', monthlyH: 'ادفع بحسب الاستخدام', yearly: 'سنوي', yearlyH: 'شهران مجاناً',
        agree: 'إرسال نسخة للمسؤول', more: 'خيارات متقدمة', moreText: 'يمكن تغيير التقريب والضريبة والترقيم لكل مستند.',
        lead: 'عميل محتمل', prospect: 'مهتم', customer: 'عميل', lost: 'خسارة', progress: 'المحصّل',
    },
};

function Section({ title, children }: { title: string; children: ReactNode }) {
    return (
        <section className="mb-10">
            <h2 className="mb-4 text-xs font-semibold uppercase tracking-[0.08em] text-muted">{title}</h2>
            {children}
        </section>
    );
}

export default function Gallery() {
    const { lang, money, number } = useI18n();
    const c = copy[lang];
    const [tab, setTab] = useState<'all' | 'mine' | 'won'>('all');
    const [on, setOn] = useState(true);
    const [check, setCheck] = useState(true);
    const [plan, setPlan] = useState<'monthly' | 'yearly'>('yearly');
    const [banner, setBanner] = useState(true);
    const [tags, setTags] = useState<string[]>(['vip']);
    const tagOptions = [{ value: 'vip', label: 'VIP' }, { value: 'export', label: lang === 'ar' ? 'تصدير' : 'Export' }, { value: 'gov', label: lang === 'ar' ? 'حكومي' : 'Government' }];

    return (
        <>
            <Head title={c.title} />
            <PageHeader title={c.title} subtitle={c.subtitle} />

            <Section title={c.forms}>
                <Card className="p-5">
                    <div className="grid grid-cols-2 gap-x-4 gap-y-5">
                        <FormSection title={c.fSec} description={c.fSecD}>
                            <Field label={c.fName} hint={c.fNameH} className="col-span-2 sm:col-span-1"><TextInput defaultValue="Nile Logistics" /></Field>
                            <Field label={c.fEmail} error={c.fEmailE} className="col-span-2 sm:col-span-1"><TextInput dir="ltr" defaultValue="billing@nile" invalid /></Field>
                            <Field label={c.fAmount} className="col-span-2 sm:col-span-1"><MoneyInput defaultValue="250000" /></Field>
                            <Field label={c.fStatus} className="col-span-2 sm:col-span-1"><SelectInput options={[{ value: 'a', label: c.customer }, { value: 'b', label: c.prospect }]} /></Field>
                            <Field label={c.fTags} className="col-span-2 sm:col-span-1"><MultiSelect value={tags} onChange={setTags} options={tagOptions} placeholder={c.fTagsP} /></Field>
                            <Field label={c.fDis} optional className="col-span-2 sm:col-span-1"><TextInput disabled defaultValue="ACC-00041" dir="ltr" /></Field>
                            <Field label={c.fNote} optional className="col-span-2"><TextArea rows={3} /></Field>
                        </FormSection>
                    </div>
                </Card>
            </Section>

            <Section title={c.buttons}>
                <Card className="flex flex-wrap items-center gap-3 p-5">
                    <Button><Plus size={16} />{c.add}</Button>
                    <Button variant="soft">{c.soft}</Button>
                    <Button variant="ghost">{c.ghost}</Button>
                    <Button variant="danger">{c.del}</Button>
                    <Button busy>{c.busy}</Button>
                    <Button size="sm">{c.save}</Button>
                    <Tooltip text={c.edit}><IconButton label={c.edit}><Pencil size={16} /></IconButton></Tooltip>
                    <Tooltip text={c.remove}><IconButton label={c.remove} tone="danger"><Trash2 size={16} /></IconButton></Tooltip>
                </Card>
            </Section>

            <Section title={c.badges}>
                <Card className="flex flex-wrap items-center gap-x-6 gap-y-4 p-5">
                    <Badge tone="slate">{c.lead}</Badge>
                    <Badge tone="teal">{c.prospect}</Badge>
                    <Badge tone="moss">{c.customer}</Badge>
                    <Badge tone="clay">{c.lost}</Badge>
                    <Badge tone="ochre">{c.warn}</Badge>
                    <span className="hidden h-5 w-px bg-line sm:block" />
                    <StatusPill tone="moss">{c.won}</StatusPill>
                    <StatusPill tone="ochre">{c.prospect}</StatusPill>
                    <StatusPill tone="clay">{c.lost}</StatusPill>
                    <span className="hidden h-5 w-px bg-line sm:block" />
                    <div className="flex -space-x-2 rtl:space-x-reverse">
                        {['Sara Hassan', 'Omar Farouk', 'منى عادل'].map((n) => <span key={n} className="rounded-full ring-2 ring-card"><Avatar name={n} size={32} /></span>)}
                    </div>
                </Card>
            </Section>

            <Section title={c.stats}>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    <Stat label={c.revenue} value={money(48250000)} delta={{ value: '12.4%', up: true }} hint={c.paid} icon={<Wallet size={18} />} />
                    <Stat label={c.open} value={number(24)} delta={{ value: '3', up: false }} icon={<Users size={18} />} />
                    <Card className="p-5">
                        <p className="text-[13px] text-muted">{c.progress}</p>
                        <p className="mb-4 mt-3 text-2xl font-semibold tabular-nums">72%</p>
                        <Progress value={72} label={c.progress} tone="moss" />
                    </Card>
                </div>
            </Section>

            <Section title={c.tabs}>
                <Tabs value={tab} onChange={setTab} items={[{ value: 'all', label: c.all, count: 24 }, { value: 'mine', label: c.mine, count: 9 }, { value: 'won', label: c.won, count: 5 }]} />
            </Section>

            <Section title={c.feedback}>
                <div className="grid gap-3 lg:grid-cols-2">
                    {banner && <Banner title={c.info} onDismiss={() => setBanner(false)}>{c.infoText}</Banner>}
                    <Banner tone="success" title={c.ok}>{c.okText}</Banner>
                    <Banner tone="warning" title={c.warn}>{c.warnText}</Banner>
                    <Banner tone="danger" title={c.bad} action={<Button size="sm" variant="soft">{c.retry}</Button>}>{c.badText}</Banner>
                </div>
            </Section>

            <Section title={c.states}>
                <div className="grid gap-4 lg:grid-cols-3">
                    <Card><EmptyState title={c.emptyT} text={c.emptyX} action={<Button size="sm"><Plus size={15} />{c.add}</Button>} /></Card>
                    <Card><ErrorState title={c.errT} text={c.errX} action={<Button size="sm" variant="soft">{c.retry}</Button>} /></Card>
                    <Card className="grid gap-3 p-5">
                        <div className="flex items-center gap-3"><Skeleton className="h-9 w-9 rounded-full" /><div className="grid flex-1 gap-2"><Skeleton className="h-3 w-2/3" /><Skeleton className="h-3 w-1/3" /></div></div>
                        <Skeleton className="h-3 w-full" /><Skeleton className="h-3 w-5/6" />
                        <div className="flex items-center gap-2 text-xs text-muted"><Spinner />{c.busy}</div>
                    </Card>
                </div>
            </Section>

            <Section title={c.controls}>
                <div className="grid gap-4 lg:grid-cols-2">
                    <Card className="grid gap-4 p-5">
                        <div className="flex items-center justify-between gap-4"><span className="text-sm">{c.notify}</span><Switch checked={on} onChange={setOn} label={c.notify} /></div>
                        <Checkbox checked={check} onChange={setCheck} label={c.agree} />
                        <Disclosure title={c.more}>{c.moreText}</Disclosure>
                    </Card>
                    <Card className="p-5">
                        <RadioGroup label={c.plan} value={plan} onChange={setPlan} options={[{ value: 'monthly', label: c.monthly, hint: c.monthlyH }, { value: 'yearly', label: c.yearly, hint: c.yearlyH }]} />
                    </Card>
                </div>
            </Section>
        </>
    );
}

Gallery.layout = withLayout;
