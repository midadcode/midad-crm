import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

export type Lang = 'ar' | 'en';

const en = {
    appName: 'Midad CRM',
    tagline: 'Every deal, written down.',
    'nav.dashboard': 'Dashboard',
    'nav.pipeline': 'Pipeline',
    'nav.deals': 'Deals',
    'nav.contacts': 'Contacts',
    'nav.companies': 'Companies',
    'nav.activities': 'Activities',
    'nav.tasks': 'My tasks',
    'common.owner': 'Owner',
    'common.assignee': 'Assigned to',
    'common.unassigned': 'Unassigned',
    'common.allOwners': 'All owners',
    'tasks.title': 'My tasks',
    'tasks.subtitle': 'What needs doing, soonest first.',
    'tasks.mine': 'Mine',
    'tasks.everyone': 'Everyone',
    'tasks.any': 'Any date',
    'tasks.overdue': 'Overdue',
    'tasks.today': 'Today',
    'tasks.week': 'This week',
    'tasks.showDone': 'Show completed',
    'tasks.empty': 'Nothing on your list. Enjoy it.',
    'tasks.overdueCount': 'overdue',
    'nav.signOut': 'Sign out',
    'nav.menu': 'Menu',
    'nav.language': 'العربية',
    'login.title': 'Welcome back',
    'login.subtitle': 'Sign in to pick up where the team left off.',
    'login.email': 'Email',
    'login.password': 'Password',
    'login.remember': 'Keep me signed in',
    'login.submit': 'Sign in',
    'login.pitch': 'A quiet place to keep every customer, deal and follow-up.',
    'dash.greeting': 'Good to see you',
    'dash.subtitle': 'Here is where the pipeline stands today.',
    'dash.openValue': 'Open pipeline',
    'dash.weighted': 'Weighted forecast',
    'dash.wonValue': 'Won to date',
    'dash.winRate': 'Win rate',
    'dash.openDeals': 'open deals',
    'dash.wonDeals': 'deals won',
    'dash.lostDeals': 'deals lost',
    'dash.byStage': 'Pipeline by stage',
    'dash.byStageHint': 'Value of the deals sitting in each stage',
    'dash.attention': 'Needs attention',
    'dash.overdue': 'overdue',
    'dash.nothingOverdue': 'Nothing is overdue. Nicely done.',
    'dash.upcoming': 'Next up',
    'dash.nothingUpcoming': 'No open activities. Log a call or a task to start.',
    'dash.recentDeals': 'Latest deals',
    'dash.viewAll': 'View all',
    'dash.contacts': 'Contacts',
    'dash.companies': 'Companies',
    'pipeline.title': 'Pipeline',
    'pipeline.subtitle': 'Drag a deal to the next stage. Won and Lost close it.',
    'pipeline.empty': 'Drop a deal here',
    'pipeline.moveTo': 'Move to',
    'pipeline.moved': 'Moved to',
    'pipeline.moveFailed': 'Could not move the deal. It is back where it was.',
    'deals.title': 'Deals',
    'deals.subtitle': 'Everything in the pipeline, open or closed.',
    'deals.new': 'New deal',
    'deals.edit': 'Edit deal',
    'deals.search': 'Search deals',
    'deals.all': 'All',
    'deals.open': 'Open',
    'deals.won': 'Won',
    'deals.lost': 'Lost',
    'deals.title.field': 'Title',
    'deals.amount': 'Amount',
    'deals.currency': 'Currency',
    'deals.stage': 'Stage',
    'deals.company': 'Company',
    'deals.contact': 'Contact',
    'deals.expectedClose': 'Expected close',
    'deals.closedOn': 'Closed',
    'deals.notes': 'Notes',
    'deals.timeline': 'Timeline',
    'deals.noTimeline': 'Nothing logged on this deal yet.',
    'deals.deleteConfirm': 'Delete this deal? This cannot be undone.',
    'contacts.title': 'Contacts',
    'contacts.subtitle': 'The people behind the deals.',
    'contacts.new': 'New contact',
    'contacts.edit': 'Edit contact',
    'contacts.search': 'Search by name or email',
    'contacts.firstName': 'First name',
    'contacts.lastName': 'Last name',
    'contacts.email': 'Email',
    'contacts.phone': 'Phone',
    'contacts.jobTitle': 'Job title',
    'contacts.leadSource': 'Lead source',
    'contacts.status': 'Status',
    'contacts.company': 'Company',
    'contacts.deleteConfirm': 'Delete this contact? Their activities stay on the deal.',
    'status.lead': 'Lead',
    'status.prospect': 'Prospect',
    'status.customer': 'Customer',
    'status.churned': 'Churned',
    'companies.title': 'Companies',
    'companies.subtitle': 'Accounts you sell to.',
    'companies.new': 'New company',
    'companies.edit': 'Edit company',
    'companies.search': 'Search companies',
    'companies.name': 'Name',
    'companies.domain': 'Website',
    'companies.industry': 'Industry',
    'companies.employees': 'Employees',
    'companies.phone': 'Phone',
    'companies.city': 'City',
    'companies.country': 'Country',
    'companies.people': 'People',
    'companies.deals': 'Deals',
    'companies.deleteConfirm': 'Delete this company? Its contacts and deals stay.',
    'activities.title': 'Activities',
    'activities.subtitle': 'Calls, meetings and tasks across every deal.',
    'activities.new': 'Log activity',
    'activities.edit': 'Edit activity',
    'activities.kind': 'Type',
    'activities.subject': 'Subject',
    'activities.body': 'Details',
    'activities.due': 'Due',
    'activities.open': 'Open',
    'activities.done': 'Done',
    'activities.allKinds': 'All types',
    'activities.markDone': 'Mark done',
    'activities.reopen': 'Reopen',
    'activities.empty': 'No activities match.',
    'activities.dueOn': 'Due',
    'activities.completedOn': 'Done',
    'activities.attach': 'Attach to a deal, contact or company',
    'kind.note': 'Note',
    'kind.call': 'Call',
    'kind.email': 'Email',
    'kind.meeting': 'Meeting',
    'kind.task': 'Task',
    'kind.stage_change': 'Stage change',
    'common.save': 'Save',
    'common.saving': 'Saving',
    'common.cancel': 'Cancel',
    'common.edit': 'Edit',
    'common.delete': 'Delete',
    'common.none': 'None',
    'common.choose': 'Choose',
    'common.search': 'Search',
    'common.loading': 'Loading',
    'common.noResults': 'No results',
    'common.noRecords': 'Nothing here yet.',
    'common.error': 'Something went wrong. Try again.',
    'common.saved': 'Saved',
    'common.deleted': 'Deleted',
    'common.back': 'Back',
    'common.page': 'Page',
    'common.of': 'of',
    'common.total': 'total',
    'common.prev': 'Previous',
    'common.next': 'Next',
    'common.optional': 'optional',
    'common.close': 'Close',
    'common.created': 'Added',
    'common.updated': 'Updated',
    'common.today': 'Today',
    'common.details': 'Details',
    'common.overview': 'Overview',
    'common.notes': 'Notes',
    'common.stageChange': 'Moved',
    'common.at': 'at',
    'common.probability': 'chance',
    'common.deal': 'Deal',
    'common.contact': 'Contact',
    'common.company': 'Company',
};

type Key = keyof typeof en;

const ar: Record<Key, string> = {
    appName: 'مداد CRM',
    tagline: 'كل صفقة، متسجلة.',
    'nav.dashboard': 'لوحة التحكم',
    'nav.pipeline': 'مسار المبيعات',
    'nav.deals': 'الصفقات',
    'nav.contacts': 'جهات الاتصال',
    'nav.companies': 'الشركات',
    'nav.activities': 'الأنشطة',
    'nav.tasks': 'مهامي',
    'common.owner': 'المسؤول',
    'common.assignee': 'مسند إلى',
    'common.unassigned': 'غير مسند',
    'common.allOwners': 'كل المسؤولين',
    'tasks.title': 'مهامي',
    'tasks.subtitle': 'اللي لازم يتعمل، الأقرب موعدًا الأول.',
    'tasks.mine': 'بتاعتي',
    'tasks.everyone': 'الكل',
    'tasks.any': 'أي موعد',
    'tasks.overdue': 'متأخرة',
    'tasks.today': 'النهاردة',
    'tasks.week': 'الأسبوع ده',
    'tasks.showDone': 'إظهار المكتملة',
    'tasks.empty': 'مفيش حاجة في قايمتك. استمتع.',
    'tasks.overdueCount': 'متأخرة',
    'nav.signOut': 'تسجيل الخروج',
    'nav.menu': 'القائمة',
    'nav.language': 'English',
    'login.title': 'أهلاً بعودتك',
    'login.subtitle': 'سجّل دخولك وكمّل من حيث وقف الفريق.',
    'login.email': 'البريد الإلكتروني',
    'login.password': 'كلمة المرور',
    'login.remember': 'خليني مسجّل دخول',
    'login.submit': 'دخول',
    'login.pitch': 'مكان هادي تحتفظ فيه بكل عميل وصفقة ومتابعة.',
    'dash.greeting': 'سعداء بوجودك',
    'dash.subtitle': 'ده وضع مسار المبيعات النهاردة.',
    'dash.openValue': 'قيمة الصفقات المفتوحة',
    'dash.weighted': 'التوقع المرجّح',
    'dash.wonValue': 'المكسوب لحد دلوقتي',
    'dash.winRate': 'نسبة الفوز',
    'dash.openDeals': 'صفقة مفتوحة',
    'dash.wonDeals': 'صفقة مكسوبة',
    'dash.lostDeals': 'صفقة خاسرة',
    'dash.byStage': 'المسار حسب المرحلة',
    'dash.byStageHint': 'قيمة الصفقات الموجودة في كل مرحلة',
    'dash.attention': 'محتاج انتباه',
    'dash.overdue': 'متأخر',
    'dash.nothingOverdue': 'مفيش حاجة متأخرة. شغل ممتاز.',
    'dash.upcoming': 'الجاي',
    'dash.nothingUpcoming': 'مفيش أنشطة مفتوحة. سجّل مكالمة أو مهمة عشان تبدأ.',
    'dash.recentDeals': 'آخر الصفقات',
    'dash.viewAll': 'عرض الكل',
    'dash.contacts': 'جهات الاتصال',
    'dash.companies': 'الشركات',
    'pipeline.title': 'مسار المبيعات',
    'pipeline.subtitle': 'اسحب الصفقة للمرحلة الجاية. المكسوبة والخاسرة بتقفلها.',
    'pipeline.empty': 'سيب صفقة هنا',
    'pipeline.moveTo': 'انقل إلى',
    'pipeline.moved': 'اتنقلت إلى',
    'pipeline.moveFailed': 'مقدرناش ننقل الصفقة. رجعت مكانها.',
    'deals.title': 'الصفقات',
    'deals.subtitle': 'كل اللي في المسار، مفتوح أو مقفول.',
    'deals.new': 'صفقة جديدة',
    'deals.edit': 'تعديل الصفقة',
    'deals.search': 'ابحث في الصفقات',
    'deals.all': 'الكل',
    'deals.open': 'مفتوحة',
    'deals.won': 'مكسوبة',
    'deals.lost': 'خاسرة',
    'deals.title.field': 'العنوان',
    'deals.amount': 'المبلغ',
    'deals.currency': 'العملة',
    'deals.stage': 'المرحلة',
    'deals.company': 'الشركة',
    'deals.contact': 'جهة الاتصال',
    'deals.expectedClose': 'موعد الإغلاق المتوقع',
    'deals.closedOn': 'اتقفلت',
    'deals.notes': 'ملاحظات',
    'deals.timeline': 'السجل الزمني',
    'deals.noTimeline': 'لسه مفيش حاجة متسجلة على الصفقة دي.',
    'deals.deleteConfirm': 'تحذف الصفقة دي؟ مفيش رجوع.',
    'contacts.title': 'جهات الاتصال',
    'contacts.subtitle': 'الناس اللي ورا الصفقات.',
    'contacts.new': 'جهة اتصال جديدة',
    'contacts.edit': 'تعديل جهة الاتصال',
    'contacts.search': 'ابحث بالاسم أو البريد',
    'contacts.firstName': 'الاسم الأول',
    'contacts.lastName': 'اسم العائلة',
    'contacts.email': 'البريد الإلكتروني',
    'contacts.phone': 'الموبايل',
    'contacts.jobTitle': 'المسمى الوظيفي',
    'contacts.leadSource': 'مصدر العميل',
    'contacts.status': 'الحالة',
    'contacts.company': 'الشركة',
    'contacts.deleteConfirm': 'تحذف جهة الاتصال دي؟ الأنشطة هتفضل على الصفقة.',
    'status.lead': 'محتمل',
    'status.prospect': 'مهتم',
    'status.customer': 'عميل',
    'status.churned': 'مفقود',
    'companies.title': 'الشركات',
    'companies.subtitle': 'الحسابات اللي بتبيعلها.',
    'companies.new': 'شركة جديدة',
    'companies.edit': 'تعديل الشركة',
    'companies.search': 'ابحث في الشركات',
    'companies.name': 'الاسم',
    'companies.domain': 'الموقع',
    'companies.industry': 'المجال',
    'companies.employees': 'عدد الموظفين',
    'companies.phone': 'التليفون',
    'companies.city': 'المدينة',
    'companies.country': 'الدولة',
    'companies.people': 'الأشخاص',
    'companies.deals': 'الصفقات',
    'companies.deleteConfirm': 'تحذف الشركة دي؟ جهات الاتصال والصفقات هتفضل.',
    'activities.title': 'الأنشطة',
    'activities.subtitle': 'مكالمات واجتماعات ومهام على كل الصفقات.',
    'activities.new': 'سجّل نشاط',
    'activities.edit': 'تعديل النشاط',
    'activities.kind': 'النوع',
    'activities.subject': 'الموضوع',
    'activities.body': 'التفاصيل',
    'activities.due': 'الموعد',
    'activities.open': 'مفتوحة',
    'activities.done': 'خلصانة',
    'activities.allKinds': 'كل الأنواع',
    'activities.markDone': 'تم',
    'activities.reopen': 'إعادة فتح',
    'activities.empty': 'مفيش أنشطة مطابقة.',
    'activities.dueOn': 'الموعد',
    'activities.completedOn': 'خلصت',
    'activities.attach': 'اربطه بصفقة أو جهة اتصال أو شركة',
    'kind.note': 'ملاحظة',
    'kind.call': 'مكالمة',
    'kind.email': 'إيميل',
    'kind.meeting': 'اجتماع',
    'kind.task': 'مهمة',
    'kind.stage_change': 'تغيير مرحلة',
    'common.save': 'حفظ',
    'common.saving': 'جاري الحفظ',
    'common.cancel': 'إلغاء',
    'common.edit': 'تعديل',
    'common.delete': 'حذف',
    'common.none': 'بدون',
    'common.choose': 'اختر',
    'common.search': 'بحث',
    'common.loading': 'جاري التحميل',
    'common.noResults': 'مفيش نتايج',
    'common.noRecords': 'مفيش حاجة هنا لسه.',
    'common.error': 'حصلت مشكلة. جرّب تاني.',
    'common.saved': 'اتحفظ',
    'common.deleted': 'اتحذف',
    'common.back': 'رجوع',
    'common.page': 'صفحة',
    'common.of': 'من',
    'common.total': 'إجمالي',
    'common.prev': 'السابق',
    'common.next': 'التالي',
    'common.optional': 'اختياري',
    'common.close': 'إغلاق',
    'common.created': 'اتضافت',
    'common.updated': 'اتحدّثت',
    'common.today': 'النهاردة',
    'common.details': 'التفاصيل',
    'common.overview': 'نظرة عامة',
    'common.notes': 'ملاحظات',
    'common.stageChange': 'اتنقلت',
    'common.at': 'الساعة',
    'common.probability': 'احتمال',
    'common.deal': 'صفقة',
    'common.contact': 'جهة اتصال',
    'common.company': 'شركة',
};

const stageNames: Record<string, string> = {
    Lead: 'عميل محتمل',
    Qualified: 'مؤهَّل',
    Proposal: 'عرض سعر',
    Negotiation: 'تفاوض',
    Won: 'مكسوبة',
    Lost: 'خاسرة',
};

const dictionaries = { en, ar } as const;

type I18n = {
    lang: Lang;
    dir: 'rtl' | 'ltr';
    t: (key: Key) => string;
    stage: (name: string) => string;
    setLang: (lang: Lang) => void;
    number: (value: number) => string;
    money: (cents: number, currency?: string) => string;
    compactMoney: (cents: number, currency?: string) => string;
    date: (value: string | null | undefined, withTime?: boolean) => string;
    relative: (value: string | null | undefined) => string;
};

const Context = createContext<I18n | null>(null);

function initialLang(): Lang {
    if (typeof document !== 'undefined') {
        return document.documentElement.lang === 'en' ? 'en' : 'ar';
    }

    return 'ar';
}

export function I18nProvider({ children }: { children: ReactNode }) {
    const [lang, setLangState] = useState<Lang>(initialLang);

    const setLang = useCallback((next: Lang) => {
        setLangState(next);
        try {
            localStorage.setItem('midad.lang', next);
        } catch {
            // storage can be blocked; the choice then lasts for this tab only
        }
    }, []);

    useEffect(() => {
        document.documentElement.lang = lang;
        document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    }, [lang]);

    const value = useMemo<I18n>(() => {
        const locale = lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB';
        const numberFormat = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });
        const money = (cents: number, currency = 'EGP') =>
            new Intl.NumberFormat(locale, { style: 'currency', currency, maximumFractionDigits: 0 }).format(cents / 100);
        const compactMoney = (cents: number, currency = 'EGP') =>
            new Intl.NumberFormat(locale, {
                style: 'currency',
                currency,
                notation: 'compact',
                maximumFractionDigits: 1,
            }).format(cents / 100);
        const dateFormat = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric' });
        const dateTimeFormat = new Intl.DateTimeFormat(locale, {
            day: 'numeric',
            month: 'short',
            hour: 'numeric',
            minute: '2-digit',
        });
        const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });

        return {
            lang,
            dir: lang === 'ar' ? 'rtl' : 'ltr',
            t: (key) => dictionaries[lang][key] ?? en[key],
            stage: (name) => (lang === 'ar' ? (stageNames[name] ?? name) : name),
            setLang,
            number: (v) => numberFormat.format(v),
            money,
            compactMoney,
            date: (v, withTime = false) => {
                if (!v) return '';
                const d = new Date(v);
                return (withTime ? dateTimeFormat : dateFormat).format(d);
            },
            relative: (v) => {
                if (!v) return '';
                const days = Math.round((new Date(v).getTime() - Date.now()) / 86_400_000);
                if (Math.abs(days) >= 30) return dateFormat.format(new Date(v));
                return rtf.format(days, 'day');
            },
        };
    }, [lang, setLang]);

    return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useI18n(): I18n {
    const value = useContext(Context);
    if (!value) throw new Error('useI18n needs an I18nProvider');

    return value;
}

export type TKey = Key;
