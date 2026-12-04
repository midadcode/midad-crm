import { Head } from '@inertiajs/react';
import { Mail, NotebookPen, Pencil, Phone, Plus, Trash2, Users, Wallet } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { DataTable, type Column } from '@/components/DataTable';
import { Drawer } from '@/components/Drawer';
import { useToast } from '@/components/Toast';
import { ResourceList } from '@/components/kit/resource';
import { products } from '@/resources/products';
import {
    Avatar, Badge, Banner, Button, Card, Checkbox, Disclosure, EmptyState, ErrorState, Field, FormSection, IconButton,
    Confirm, FilterBar, Menu, Modal, MoneyInput, MultiSelect, SelectInput, TextArea, TextInput,
    PageHeader, Progress, Breadcrumbs, Stepper, Rating, AvatarGroup, DatePicker, TimePicker, FileUpload, ColorPicker, BarChart, Sparkline, palette, StageBar, Timeline, InlineEdit, KeyFields, RelatedTabs, NumberStepper, Slider, OtpInput, PasswordInput, PhoneInput, DateRangePicker, ColumnsMenu, ExportButton, useVisibleColumns, type DateRange, ContextMenu, Combobox, TagInput, RichText, SortableList, KanbanBoard, SkeletonCard, SkeletonText, type ComboOption, RadioGroup, Skeleton, Spinner, Stat, StatusPill, Switch, Tabs, Tooltip,
} from '@/components/kit';
import { useI18n } from '@/lib/i18n';
import { withLayout } from '@/layouts/AppLayout';

const x = {
    en: { sec: 'Dates, files and navigation', crumbs: ['Home', 'Customers', 'Nile Logistics'], steps: ['Details', 'Items', 'Review', 'Send'], date: 'Due date', datePh: 'Pick a date', time: 'Reminder time', up: 'Drop files here or click to browse', upH: 'PDF, PNG or XLSX up to 5 MB', rating: 'Account health', color: 'Pipeline colour', charts: 'Charts', months: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'], team: 'Account team' },
    ar: { sec: 'التواريخ والملفات والتنقل', crumbs: ['الرئيسية', 'العملاء', 'النيل للوجستيات'], steps: ['البيانات', 'البنود', 'المراجعة', 'الإرسال'], date: 'تاريخ الاستحقاق', datePh: 'اختر تاريخاً', time: 'وقت التذكير', up: 'اسحب الملفات هنا أو اضغط للاختيار', upH: 'PDF أو PNG أو XLSX حتى ٥ ميجا', rating: 'صحة الحساب', color: 'لون المسار', charts: 'الرسوم البيانية', months: ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو'], team: 'فريق الحساب' },
};

const r = {
    en: { sec: 'Record page, stage 10', name: 'Nile Logistics', sub: 'Customer since March 2025', stage: 'Deal stage', stages: ['Lead', 'Qualified', 'Proposal', 'Negotiation', 'Won'], fields: ['Owner', 'Email', 'Phone', 'City', 'Annual value'], vals: ['Sara Hassan', 'billing@nile.example', '+20 100 123 4567', 'Cairo', 'EGP 1,240,000'], edit: 'Edit field', save: 'Save', cancel: 'Cancel', tabs: ['Activity', 'Deals', 'Contacts', 'Quotes'], empty: 'Nothing here yet', tl: [['Call logged', 'Agreed on pilot scope and delivery dates.', '2 h ago'], ['Quote sent', 'QT-0042 for EGP 310,000.', 'Yesterday'], ['Email received', 'Asked about cold storage pricing.', '3 days ago'], ['Note added', 'Decision maker is the operations director.', 'Last week']], deals: ['Fleet service renewal', 'Cold storage pilot'], people: ['Omar Fathy', 'Mona Adel', 'Karim Naguib'], quotes: ['QT-0042', 'QT-0039'] },
    ar: { sec: 'صفحة السجل، المرحلة ١٠', name: 'النيل للوجستيات', sub: 'عميل منذ مارس ٢٠٢٥', stage: 'مرحلة الصفقة', stages: ['عميل محتمل', 'مؤهل', 'عرض', 'تفاوض', 'رابحة'], fields: ['المسؤول', 'البريد', 'الهاتف', 'المدينة', 'القيمة السنوية'], vals: ['سارة حسن', 'billing@nile.example', '+20 100 123 4567', 'القاهرة', '١٬٢٤٠٬٠٠٠ ج.م'], edit: 'تعديل الحقل', save: 'حفظ', cancel: 'إلغاء', tabs: ['النشاط', 'الصفقات', 'جهات الاتصال', 'العروض'], empty: 'لا يوجد شيء بعد', tl: [['تم تسجيل مكالمة', 'اتفقنا على نطاق التجربة ومواعيد التسليم.', 'من ساعتين'], ['تم إرسال عرض', 'QT-0042 بقيمة ٣١٠٬٠٠٠ ج.م.', 'أمس'], ['وصل بريد', 'استفسر عن أسعار التخزين المبرد.', 'من ٣ أيام'], ['تمت إضافة ملاحظة', 'صاحب القرار هو مدير العمليات.', 'الأسبوع الماضي']], deals: ['تجديد صيانة الأسطول', 'تجربة التخزين المبرد'], people: ['عمر فتحي', 'منى عادل', 'كريم نجيب'], quotes: ['QT-0042', 'QT-0039'] },
};

function RecordDemo({ lang }: { lang: 'en' | 'ar' }) {
    const k = r[lang];
    const [stage, setStage] = useState('negotiation');
    const [vals, setVals] = useState(k.vals);
    const ids = ['lead', 'qualified', 'proposal', 'negotiation', 'won'];
    const icons = [<Phone size={14} />, <Pencil size={14} />, <Mail size={14} />, <NotebookPen size={14} />];
    const list = (rows: string[]) => <ul className="grid gap-2">{rows.map((x) => <li key={x} className="flex items-center gap-3 rounded-xl border border-line px-3 py-2.5 text-sm"><Avatar name={x} size={28} />{x}</li>)}</ul>;
    return (
        <Card className="p-5">
            <div className="mb-5 flex items-center gap-3">
                <Avatar name={k.name} size={48} />
                <div className="min-w-0"><h3 className="truncate text-lg font-semibold">{k.name}</h3><p className="text-sm text-muted">{k.sub}</p></div>
            </div>
            <StageBar label={k.stage} stages={ids.map((id, i) => ({ id, label: k.stages[i] }))} current={stage} onChange={setStage} />
            <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
                <KeyFields items={k.fields.map((f, i) => ({ label: f, value: <InlineEdit label={f} ltr={i === 1 || i === 2} value={vals[i]} saveLabel={k.save} cancelLabel={k.cancel} onSave={(v) => setVals(vals.map((x, j) => (j === i ? v : x)))} /> }))} />
                <RelatedTabs
                    label={k.stage}
                    tabs={[
                        { value: 'activity', label: k.tabs[0], count: 4, content: <Timeline emptyText={k.empty} items={k.tl.map((t, i) => ({ id: i, icon: icons[i], title: t[0], body: t[1], time: t[2], tone: (['teal', 'moss', 'ink', 'clay'] as const)[i] }))} /> },
                        { value: 'deals', label: k.tabs[1], count: 2, content: list(k.deals) },
                        { value: 'contacts', label: k.tabs[2], count: 3, content: list(k.people) },
                        { value: 'quotes', label: k.tabs[3], count: 2, content: list(k.quotes) },
                    ]}
                />
            </div>
        </Card>
    );
}

const z = {
    en: { sec: 'Forms, stage 9', phone: 'Mobile number', phoneP: '100 123 4567', qty: 'Quantity', disc: 'Discount', otp: 'Verification code', pass: 'New password', passP: 'At least 8 characters', lv: ['', 'Weak', 'Fair', 'Good', 'Strong'], range: 'Reporting period', rangeP: 'Select a range', wiz: 'Wizard steps', steps: ['Customer', 'Items', 'Review'], next: 'Next', back: 'Back', done: 'Done' },
    ar: { sec: 'النماذج، المرحلة ٩', phone: 'رقم الهاتف', phoneP: '100 123 4567', qty: 'الكمية', disc: 'الخصم', otp: 'رمز التحقق', pass: 'كلمة مرور جديدة', passP: '٨ أحرف على الأقل', lv: ['', 'ضعيفة', 'متوسطة', 'جيدة', 'قوية'], range: 'فترة التقرير', rangeP: 'اختر فترة', wiz: 'خطوات المعالج', steps: ['العميل', 'البنود', 'المراجعة'], next: 'التالي', back: 'السابق', done: 'تم' },
};

function StageNine({ lang }: { lang: 'en' | 'ar' }) {
    const k = z[lang];
    const [phone, setPhone] = useState('+20100');
    const [qty, setQty] = useState(3);
    const [disc, setDisc] = useState(15);
    const [otp, setOtp] = useState('42');
    const [pw, setPw] = useState('Midad#2026x');
    const [range, setRange] = useState<DateRange>({ from: null, to: null });
    const [step, setStep] = useState(0);
    return (
        <div className="grid gap-4 lg:grid-cols-2 [&>*]:min-w-0">
            <Card className="grid grid-cols-[minmax(0,1fr)] content-start gap-4 p-5">
                <Field label={k.phone}><PhoneInput label={k.phone} value={phone} onChange={setPhone} placeholder={k.phoneP} /></Field>
                <div className="grid gap-4 sm:grid-cols-2">
                    <Field label={k.qty}><NumberStepper label={k.qty} value={qty} onChange={setQty} min={1} max={50} /></Field>
                    <Field label={k.range}><DateRangePicker label={k.range} placeholder={k.rangeP} value={range} onChange={setRange} /></Field>
                </div>
                <Field label={k.disc}><Slider label={k.disc} value={disc} onChange={setDisc} max={50} format={(n) => `${n}%`} /></Field>
            </Card>
            <Card className="grid grid-cols-[minmax(0,1fr)] content-start gap-4 p-5">
                <Field label={k.otp}><OtpInput label={k.otp} value={otp} onChange={setOtp} /></Field>
                <Field label={k.pass}><PasswordInput label={k.pass} value={pw} onChange={setPw} placeholder={k.passP} levels={k.lv as [string, string, string, string, string]} /></Field>
                <div>
                    <p className="mb-3 text-[13px] text-muted">{k.wiz}</p>
                    <Stepper steps={k.steps} current={step} onStep={setStep} />
                    <div className="mt-4 flex justify-end gap-2">
                        <Button variant="ghost" disabled={step === 0} onClick={() => setStep(step - 1)}>{k.back}</Button>
                        <Button onClick={() => setStep(Math.min(3, step + 1))}>{step >= 2 ? k.done : k.next}</Button>
                    </div>
                </div>
            </Card>
        </div>
    );
}

const y = {
    en: { sec: 'Advanced inputs and boards', ctx: 'Right click or long press this card', ctxA: 'Nile Logistics', ctxB: 'Last contacted 3 days ago', open: 'Open', dup: 'Duplicate', del: 'Delete', combo: 'Assign owner', comboPh: 'Search people', none: 'No match', tags: 'Tags', tagsPh: 'Type and press Enter', rich: 'Internal note', richPh: 'Write a note for the team', sort: 'Quote line order', drag: 'Drag to reorder', kanban: 'Kanban board', move: 'Move to', emptyCol: 'Drop a card here', drawers: 'Drawer sides', dStart: 'From start', dEnd: 'From end', dBottom: 'Bottom sheet', dTitle: 'Drawer', loaders: 'Skeleton loaders', badges: 'Badge variants', dot: 'With dot', outline: 'Outline', cols: ['New', 'Negotiation', 'Won'], items: ['Site survey', 'Annual contract', 'Fleet service', 'Pilot order'], lines: ['Freight, Cairo to Alexandria', 'Cold storage, 30 days', 'Customs paperwork', 'Insurance cover'], people: ['Sara Hassan', 'Omar Fathy', 'Mona Adel', 'Karim Naguib', 'Hala Samir'] },
    ar: { sec: 'مدخلات متقدمة ولوحات', ctx: 'كليك يمين أو ضغطة مطوّلة على الكارت', ctxA: 'النيل للوجستيات', ctxB: 'آخر تواصل من ٣ أيام', open: 'فتح', dup: 'تكرار', del: 'حذف', combo: 'تعيين المسؤول', comboPh: 'ابحث عن شخص', none: 'مفيش نتائج', tags: 'الوسوم', tagsPh: 'اكتب واضغط Enter', rich: 'ملاحظة داخلية', richPh: 'اكتب ملاحظة للفريق', sort: 'ترتيب بنود العرض', drag: 'اسحب لإعادة الترتيب', kanban: 'لوحة كانبان', move: 'نقل إلى', emptyCol: 'أفلت كارت هنا', drawers: 'جهات فتح الدرج', dStart: 'من البداية', dEnd: 'من النهاية', dBottom: 'ورقة سفلية', dTitle: 'درج', loaders: 'هياكل التحميل', badges: 'أشكال الشارات', dot: 'مع نقطة', outline: 'إطار', cols: ['جديد', 'تفاوض', 'رابحة'], items: ['معاينة الموقع', 'عقد سنوي', 'صيانة الأسطول', 'طلب تجريبي'], lines: ['شحن من القاهرة للإسكندرية', 'تخزين مبرد ٣٠ يوم', 'أوراق الجمارك', 'تغطية التأمين'], people: ['سارة حسن', 'عمر فتحي', 'منى عادل', 'كريم نجيب', 'هالة سمير'] },
};

function AdvancedDemo({ lang }: { lang: 'en' | 'ar' }) {
    const k = y[lang];
    const [owner, setOwner] = useState<ComboOption | null>(null);
    const [tg, setTg] = useState<string[]>(lang === 'ar' ? ['تصدير', 'حكومي'] : ['export', 'priority']);
    const [note, setNote] = useState('');
    const [order, setOrder] = useState(() => k.lines.map((l, i) => ({ id: i, l })));
    const [cards, setCards] = useState(() => k.items.map((l, i) => ({ id: i, l, col: ['new', 'neg', 'won', 'new'][i] })));
    const [side, setSide] = useState<'start' | 'end' | 'bottom' | null>(null);
    const toast = useToast();
    const search = useMemo(() => (q: string) => new Promise<ComboOption[]>((r) => setTimeout(() => r(k.people.filter((p) => p.toLowerCase().includes(q.toLowerCase())).map((p, i) => ({ value: p, label: p, hint: ['CRM', 'Sales', 'Ops'][i % 3] }))), 450)), [k]);
    const cols = [{ id: 'new', title: k.cols[0], tone: 'var(--color-slate)' }, { id: 'neg', title: k.cols[1], tone: 'var(--color-ochre)' }, { id: 'won', title: k.cols[2], tone: 'var(--color-moss)' }];
    return (
        <>
            <div className="grid gap-4 lg:grid-cols-2 [&>*]:min-w-0">
                <Card className="grid grid-cols-[minmax(0,1fr)] content-start gap-4 p-5">
                    <ContextMenu items={[{ label: k.open, icon: <Pencil size={15} />, onSelect: () => toast(k.open) }, { label: k.dup, icon: <Plus size={15} />, onSelect: () => toast(k.dup) }, { label: k.del, icon: <Trash2 size={15} />, danger: true, onSelect: () => toast(k.del) }]}>
                        <div className="rounded-xl border border-dashed border-line-strong p-4 text-sm">
                            <p className="font-semibold">{k.ctxA}</p>
                            <p className="mt-1 text-muted">{k.ctxB}</p>
                            <p className="mt-3 text-xs text-faint">{k.ctx}</p>
                        </div>
                    </ContextMenu>
                    <Field label={k.combo}><Combobox label={k.combo} value={owner} onChange={setOwner} search={search} placeholder={k.comboPh} emptyText={k.none} /></Field>
                    <Field label={k.tags}><TagInput label={k.tags} value={tg} onChange={setTg} placeholder={k.tagsPh} /></Field>
                    <Field label={k.rich}><RichText label={k.rich} value={note} onChange={setNote} placeholder={k.richPh} minHeight={96} /></Field>
                </Card>
                <Card className="grid grid-cols-[minmax(0,1fr)] content-start gap-5 p-5">
                    <div>
                        <p className="mb-2 text-[13px] text-muted">{k.sort}</p>
                        <SortableList items={order} onChange={setOrder} getKey={(o) => String(o.id)} dragLabel={k.drag} render={(o) => <span>{o.l}</span>} />
                    </div>
                    <div>
                        <p className="mb-2 text-[13px] text-muted">{k.drawers}</p>
                        <div className="flex flex-wrap gap-2">
                            <Button variant="soft" onClick={() => setSide('start')}>{k.dStart}</Button>
                            <Button variant="soft" onClick={() => setSide('end')}>{k.dEnd}</Button>
                            <Button variant="soft" onClick={() => setSide('bottom')}>{k.dBottom}</Button>
                        </div>
                    </div>
                    <div>
                        <p className="mb-2 text-[13px] text-muted">{k.badges}</p>
                        <div className="flex flex-wrap gap-2"><Badge tone="moss" dot>{k.dot}</Badge><Badge tone="teal" dot>{k.dot}</Badge><Badge tone="clay" outline>{k.outline}</Badge><Badge tone="slate" outline>{k.outline}</Badge></div>
                    </div>
                    <div>
                        <p className="mb-2 text-[13px] text-muted">{k.loaders}</p>
                        <div className="grid gap-3 sm:grid-cols-2"><SkeletonCard /><SkeletonText lines={4} /></div>
                    </div>
                </Card>
            </div>
            <p className="mb-3 mt-6 text-[13px] text-muted">{k.kanban}</p>
            <KanbanBoard columns={cols} items={cards} columnOf={(c) => c.col} onMove={(c, to) => setCards(cards.map((x) => (x.id === c.id ? { ...x, col: to } : x)))} moveLabel={k.move} emptyText={k.emptyCol} renderCard={(c) => <span className="font-medium">{c.l}</span>} />
            <Drawer open={side !== null} side={side ?? 'end'} title={k.dTitle} onClose={() => setSide(null)}>
                <p className="text-sm text-muted">{k.ctxB}</p>
            </Drawer>
        </>
    );
}

const copy = {
    en: {
        title: 'Component library',
        subtitle: 'Every building block the CRM is composed from, in every state.',
        generated: 'Generated from one config', gDesc: 'This whole list, with its filter, search, create and edit drawer, row menu, delete and bulk delete, is produced by the config on the left. A new module is a config object.', overlays: 'Dialogs, drawers and toasts', oModal: 'Open dialog', oConfirm: 'Delete record', oDrawer: 'Open drawer', oToast: 'Toast', oUndo: 'Toast with undo', oWarn: 'Warning toast', mT: 'Send quote to customer', mD: 'The customer gets a link to review and accept it.', mB: 'We will email Nile Logistics at billing@nile.example. You can still void the quote afterwards.', cT: 'Delete this contact?', cX: 'Sara Hassan and her activity history will be removed. This cannot be undone.', toastOk: 'Quote sent', toastUndo: 'Contact archived', toastWarn: 'Three tasks are overdue', tables: 'Data table, filters and pagination', tSearch: 'Search customers', tName: 'Customer', tCity: 'City', tStatus: 'Status', tTotal: 'Billed', tBulk: 'Archive', tOpen: 'Open', tFilter: 'Status', forms: 'Form fields', fName: 'Company name', fNameH: 'As it appears on invoices.', fEmail: 'Billing email', fEmailE: 'Enter a valid email address.', fAmount: 'Credit limit', fTags: 'Tags', fTagsP: 'Choose tags', fNote: 'Notes', fStatus: 'Status', fSec: 'Billing', fSecD: 'Used on quotes and invoices.', fDis: 'Account ID', buttons: 'Buttons and actions', badges: 'Badges and status', stats: 'Stats', tabs: 'Tabs',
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
        generated: 'مولّدة من إعداد واحد', gDesc: 'القائمة دي كلها، بالفلتر والبحث ودرج الإضافة والتعديل وقائمة الصف والحذف والحذف الجماعي، متولدة من الإعداد اللي على الشمال. أي موديول جديد هو ملف إعداد.', overlays: 'النوافذ والأدراج والإشعارات', oModal: 'فتح نافذة', oConfirm: 'حذف سجل', oDrawer: 'فتح درج', oToast: 'إشعار', oUndo: 'إشعار مع تراجع', oWarn: 'إشعار تحذير', mT: 'إرسال عرض السعر للعميل', mD: 'العميل هيستلم رابط يراجع بيه العرض ويقبله.', mB: 'هنبعت إيميل لـ النيل للوجستيات على billing@nile.example. تقدر تلغي العرض بعد كده.', cT: 'حذف جهة الاتصال دي؟', cX: 'سارة حسن وسجل أنشطتها هيتحذفوا. مفيش رجوع.', toastOk: 'اتبعت عرض السعر', toastUndo: 'اتأرشفت جهة الاتصال', toastWarn: 'فيه ثلاث مهام متأخرة', tables: 'الجداول والفلاتر والتصفح', tSearch: 'ابحث في العملاء', tName: 'العميل', tCity: 'المدينة', tStatus: 'الحالة', tTotal: 'المفوتر', tBulk: 'أرشفة', tOpen: 'فتح', tFilter: 'الحالة', forms: 'حقول النماذج', fName: 'اسم الشركة', fNameH: 'زي ما يظهر في الفواتير.', fEmail: 'بريد الفوترة', fEmailE: 'اكتب بريداً إلكترونياً صحيحاً.', fAmount: 'الحد الائتماني', fTags: 'الوسوم', fTagsP: 'اختر وسوماً', fNote: 'ملاحظات', fStatus: 'الحالة', fSec: 'الفوترة', fSecD: 'تُستخدم في عروض الأسعار والفواتير.', fDis: 'رقم الحساب', buttons: 'الأزرار والإجراءات', badges: 'الشارات والحالات', stats: 'المؤشرات', tabs: 'التبويبات',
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

const snippet = `export const products = defineResource<Product>({
  key: 'products',
  endpoint: '/products',
  title: 'products.title',
  filters: [{ kind: 'segmented', param: 'active', ... }],
  columns: ({ t, money }) => [
    { header: t('products.name'), cell: (p) => p.name },
    { header: t('products.price'), sortValue: (p) => p.price_cents,
      cell: (p) => money(p.price_cents, p.currency) },
  ],
  fields: () => [
    { name: 'sku',   type: 'text',  required: true, half: true },
    { name: 'price', type: 'money', required: true, half: true },
    { name: 'active', type: 'select', options: [...] },
  ],
});`;

type Row = { id: number; name: string; city: string; status: 'customer' | 'prospect' | 'lead'; total: number };
const names: Record<'en' | 'ar', string[]> = {
    en: ['Nile Logistics', 'Delta Foods', 'Cairo Textile Mills', 'Alexandria Pharma', 'Red Sea Resorts', 'Giza Plastics', 'Suez Marine', 'Luxor Travel', 'Aswan Dates', 'Sinai Solar', 'Mansoura Dairy', 'Tanta Cotton'],
    ar: ['النيل للوجستيات', 'دلتا للأغذية', 'مصانع القاهرة للنسيج', 'الإسكندرية للأدوية', 'منتجعات البحر الأحمر', 'الجيزة للبلاستيك', 'السويس البحرية', 'الأقصر للسياحة', 'تمور أسوان', 'سيناء للطاقة الشمسية', 'المنصورة للألبان', 'قطن طنطا'],
};
const cities: Record<'en' | 'ar', string[]> = { en: ['Cairo', 'Mansoura', 'Giza', 'Alexandria', 'Hurghada', 'Suez'], ar: ['القاهرة', 'المنصورة', 'الجيزة', 'الإسكندرية', 'الغردقة', 'السويس'] };

function TableDemo({ c, lang }: { c: (typeof copy)['en']; lang: 'en' | 'ar' }) {
    const { money } = useI18n();
    const [q, setQ] = useState('');
    const [status, setStatus] = useState<string>('');
    const [pageNo, setPageNo] = useState(1);
    const [sel, setSel] = useState<number[]>([]);
    const all: Row[] = useMemo(
        () => names[lang].map((n, i) => ({ id: i + 1, name: n, city: cities[lang][i % 6], status: (['customer', 'prospect', 'lead'] as const)[i % 3], total: (i * 37 + 12) * 1_450_00 })),
        [lang],
    );
    const label = { customer: c.customer, prospect: c.prospect, lead: c.lead };
    const tone = { customer: 'moss', prospect: 'teal', lead: 'slate' } as const;
    const filtered = all.filter((r) => (!q || r.name.toLowerCase().includes(q.toLowerCase())) && (!status || r.status === status));
    const per = 5;
    const last = Math.max(1, Math.ceil(filtered.length / per));
    const cur = Math.min(pageNo, last);
    const columns: Column<Row>[] = [
        { header: c.tName, exportValue: (r) => r.name, sortValue: (r) => r.name, cell: (r) => <span className="flex items-center gap-3 font-medium"><Avatar name={r.name} size={30} />{r.name}</span> },
        { header: c.tCity, exportValue: (r) => r.city, sortValue: (r) => r.city, cell: (r) => r.city },
        { header: c.tStatus, cell: (r) => <Badge tone={tone[r.status]}>{label[r.status]}</Badge> },
        { header: c.tTotal, align: 'end', exportValue: (r) => r.total / 100, sortValue: (r) => r.total, cell: (r) => <span className="tabular-nums">{money(r.total)}</span> },
        { header: '', align: 'end', cell: () => <Menu items={[{ label: c.tOpen, icon: <Pencil size={15} />, onSelect: () => {} }, { label: c.del, icon: <Trash2 size={15} />, danger: true, onSelect: () => {} }]} /> },
    ];
    const cols = useVisibleColumns(columns);
    return (
        <>
            <div className="mb-3 flex flex-wrap justify-end gap-2">
                <ColumnsMenu columns={columns} hidden={cols.hidden} onChange={cols.setHidden} label={lang === 'ar' ? 'الأعمدة' : 'Columns'} />
                <ExportButton label={lang === 'ar' ? 'تصدير CSV' : 'Export CSV'} filename="customers.csv" columns={columns} rows={filtered} />
            </div>
            <FilterBar
                search={q}
                onSearch={(v) => { setQ(v); setPageNo(1); }}
                placeholder={c.tSearch}
                active={status ? [{ key: 's', label: `${c.tFilter}: ${label[status as keyof typeof label]}`, onRemove: () => setStatus('') }] : []}
                onClear={() => { setStatus(''); setQ(''); }}
            >
                <SelectInput aria-label={c.tFilter} className="!h-10 !w-auto" value={status} onChange={(e) => { setStatus(e.target.value); setPageNo(1); }} options={[{ value: '', label: c.tFilter }, { value: 'customer', label: c.customer }, { value: 'prospect', label: c.prospect }, { value: 'lead', label: c.lead }]} />
            </FilterBar>
            <DataTable
                columns={cols.visible}
                loading={false}
                page={{ data: filtered.slice((cur - 1) * per, cur * per), current_page: cur, last_page: last, total: filtered.length }}
                onPage={setPageNo}
                emptyTitle={c.emptyT}
                emptyText={c.emptyX}
                selectable
                selected={sel}
                onSelect={setSel}
                bulkActions={() => <Button size="sm" variant="soft" className="!bg-paper/15 !text-paper hover:!bg-paper/25">{c.tBulk}</Button>}
            />
        </>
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
    const xc = x[lang];
    const [date, setDate] = useState<Date | null>(null);
    const [time, setTime] = useState('09:30');
    const [files, setFiles] = useState<File[]>([]);
    const [rate, setRate] = useState(4);
    const [color, setColor] = useState(palette[2]);
    const [step, setStep] = useState(1);
    const toast = useToast();
    const [modal, setModal] = useState(false);
    const [confirm, setConfirm] = useState(false);
    const [drawer, setDrawer] = useState(false);
    const [tags, setTags] = useState<string[]>(['vip']);
    const tagOptions = [{ value: 'vip', label: 'VIP' }, { value: 'export', label: lang === 'ar' ? 'تصدير' : 'Export' }, { value: 'gov', label: lang === 'ar' ? 'حكومي' : 'Government' }];

    return (
        <>
            <Head title={c.title} />
            <PageHeader title={c.title} subtitle={c.subtitle} />

            <Section title={c.generated}>
                <p className="mb-4 max-w-2xl text-sm text-muted">{c.gDesc}</p>
                <div className="grid gap-5 xl:grid-cols-[430px_1fr]">
                    <pre dir="ltr" className="scroll-thin overflow-x-auto rounded-2xl bg-graphite p-5 text-start text-[11.5px] leading-relaxed text-cream/90">{snippet}</pre>
                    <div className="min-w-0"><ResourceList config={products.config} embedded /></div>
                </div>
            </Section>

            <Section title={c.overlays}>
                <Card className="flex flex-wrap items-center gap-3 p-5">
                    <Button variant="soft" onClick={() => setModal(true)}>{c.oModal}</Button>
                    <Button variant="soft" onClick={() => setConfirm(true)}>{c.oConfirm}</Button>
                    <Button variant="soft" onClick={() => setDrawer(true)}>{c.oDrawer}</Button>
                    <Button variant="ghost" onClick={() => toast(c.toastOk)}>{c.oToast}</Button>
                    <Button variant="ghost" onClick={() => toast(c.toastUndo, 'info', { action: { label: lang === 'ar' ? 'تراجع' : 'Undo', onClick: () => toast(c.ok) } })}>{c.oUndo}</Button>
                    <Button variant="ghost" onClick={() => toast(c.toastWarn, 'warn')}>{c.oWarn}</Button>
                </Card>
                <Modal open={modal} onClose={() => setModal(false)} title={c.mT} description={c.mD} footer={<><Button variant="ghost" onClick={() => setModal(false)}>{c.remove}</Button><Button data-autofocus onClick={() => { setModal(false); toast(c.toastOk); }}>{c.save}</Button></>}>
                    <p className="text-muted">{c.mB}</p>
                </Modal>
                <Confirm open={confirm} title={c.cT} text={c.cX} confirmLabel={c.del} onCancel={() => setConfirm(false)} onConfirm={() => { setConfirm(false); toast(c.toastUndo, 'info'); }} />
                <Drawer open={drawer} title={c.mT} onClose={() => setDrawer(false)} footer={<Button onClick={() => setDrawer(false)}>{c.save}</Button>}>
                    <p className="text-sm text-muted">{c.mB}</p>
                </Drawer>
            </Section>

            <Section title={c.tables}>
                <TableDemo c={c} lang={lang} />
            </Section>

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
                <div className="grid gap-4 lg:grid-cols-2 [&>*]:min-w-0">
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

            <Section title={xc.sec}>
                <div className="grid gap-4 lg:grid-cols-2 [&>*]:min-w-0">
                    <Card className="grid grid-cols-[minmax(0,1fr)] content-start gap-5 p-5">
                        <Breadcrumbs items={[{ label: xc.crumbs[0], href: '/' }, { label: xc.crumbs[1], href: '/companies' }, { label: xc.crumbs[2] }]} />
                        <Stepper steps={xc.steps} current={step} onStep={setStep} />
                        <div className="grid gap-3 sm:grid-cols-2">
                            <Field label={xc.date}><DatePicker label={xc.date} placeholder={xc.datePh} value={date} onChange={setDate} /></Field>
                            <Field label={xc.time}><TimePicker label={xc.time} value={time} onChange={setTime} /></Field>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-4">
                            <div><p className="mb-1.5 text-[13px] text-muted">{xc.rating}</p><Rating label={xc.rating} value={rate} onChange={setRate} /></div>
                            <div><p className="mb-1.5 text-[13px] text-muted">{xc.team}</p><AvatarGroup names={names[lang].slice(0, 6)} max={4} /></div>
                        </div>
                        <div><p className="mb-2 text-[13px] text-muted">{xc.color}</p><ColorPicker label={xc.color} value={color} onChange={setColor} /></div>
                    </Card>
                    <Card className="grid grid-cols-[minmax(0,1fr)] content-start gap-5 p-5">
                        <FileUpload files={files} onChange={setFiles} title={xc.up} hint={xc.upH} maxBytes={5_000_000} />
                        <div>
                            <p className="mb-3 text-[13px] text-muted">{xc.charts}</p>
                            <BarChart data={xc.months.map((label, i) => ({ label, value: [32, 48, 41, 66, 58, 82][i] }))} format={(n) => number(n)} />
                            <div className="mt-4" style={{ color }}><Sparkline data={[4, 7, 5, 9, 8, 12, 11, 15]} width={160} /></div>
                        </div>
                    </Card>
                </div>
            </Section>

            <Section title={r[lang].sec}>
                <RecordDemo lang={lang} />
            </Section>

            <Section title={z[lang].sec}>
                <StageNine lang={lang} />
            </Section>

            <Section title={y[lang].sec}>
                <AdvancedDemo lang={lang} />
            </Section>
        </>
    );
}

Gallery.layout = withLayout;
