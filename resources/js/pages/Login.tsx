import { Head, useForm } from '@inertiajs/react';
import { motion } from 'motion/react';
import { PencilMark } from '@/components/Logo';
import { Button } from '@/components/ui';
import { useI18n } from '@/lib/i18n';

function Sketch() {
    return (
        <svg viewBox="0 0 520 420" className="absolute inset-0 size-full" fill="none" aria-hidden preserveAspectRatio="xMidYMid slice">
            <g stroke="var(--color-pencil)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" pathLength={1}>
                <path className="draw" pathLength={1} d="M40 330 C 120 330, 120 250, 200 250 S 300 300, 360 200 S 450 120, 490 90" />
                <path className="draw" pathLength={1} style={{ animationDelay: '0.6s' }} d="M40 370 C 140 370, 170 320, 250 320 S 380 340, 490 250" opacity=".45" />
            </g>
            <g fill="var(--color-pencil)">
                {[
                    [200, 250],
                    [360, 200],
                    [490, 90],
                ].map(([x, y], i) => (
                    <motion.circle
                        key={i}
                        cx={x}
                        cy={y}
                        r={6}
                        initial={{ scale: 0, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ delay: 0.9 + i * 0.25, type: 'spring', stiffness: 300, damping: 14 }}
                    />
                ))}
            </g>
        </svg>
    );
}

export default function Login() {
    const { t, lang, setLang } = useI18n();
    const form = useForm({ email: '', password: '', remember: false });

    return (
        <div className="grid min-h-screen md:grid-cols-[1.05fr_1fr]">
            <Head title={t('login.title')} />
            <section className="relative hidden overflow-hidden bg-graphite p-12 text-cream md:flex md:flex-col md:justify-between">
                <Sketch />
                <div className="relative flex items-center gap-2.5">
                    <PencilMark size={34} />
                    <span className="text-xl font-semibold">
                        مداد <span className="ms-1.5 text-xs tracking-[0.2em] text-night-faint">CRM</span>
                    </span>
                </div>
                <motion.div
                    className="relative max-w-md"
                    initial={{ opacity: 0, y: 18 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
                >
                    <p className="font-display text-5xl leading-[1.08] [html[lang=ar]_&]:font-sans [html[lang=ar]_&]:text-4xl [html[lang=ar]_&]:font-semibold [html[lang=ar]_&]:leading-snug">
                        {t('tagline')}
                    </p>
                    <p className="mt-4 text-[15px] text-night-faint">{t('login.pitch')}</p>
                </motion.div>
            </section>

            <section className="paper-grid relative flex items-center justify-center px-6 py-12">
                <button
                    onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}
                    className="focus-ring absolute end-5 top-5 h-9 rounded-lg px-3 text-[13px] font-medium text-muted transition hover:bg-ink/[0.06] hover:text-ink"
                >
                    {t('nav.language')}
                </button>
                <motion.form
                    onSubmit={(e) => {
                        e.preventDefault();
                        form.post('/login');
                    }}
                    className="w-full max-w-sm"
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
                >
                    <div className="mb-8 md:hidden">
                        <PencilMark size={40} />
                    </div>
                    <h1 className="text-[28px] font-semibold tracking-tight">{t('login.title')}</h1>
                    <p className="mt-2 text-sm text-muted">{t('login.subtitle')}</p>

                    <label className="mt-8 block">
                        <span className="mb-1.5 block text-[13px] font-medium text-ink/80">{t('login.email')}</span>
                        <input
                            type="email"
                            autoComplete="username"
                            dir="ltr"
                            value={form.data.email}
                            onChange={(e) => form.setData('email', e.target.value)}
                            className={`focus-ring h-11 w-full rounded-lg border bg-card px-3 text-sm transition hover:border-ink/40 focus:border-ink ${form.errors.email ? 'border-clay' : 'border-control'}`}
                        />
                        {form.errors.email && <span className="mt-1.5 block text-xs text-clay">{form.errors.email}</span>}
                    </label>
                    <label className="mt-5 block">
                        <span className="mb-1.5 block text-[13px] font-medium text-ink/80">{t('login.password')}</span>
                        <input
                            type="password"
                            autoComplete="current-password"
                            dir="ltr"
                            value={form.data.password}
                            onChange={(e) => form.setData('password', e.target.value)}
                            className={`focus-ring h-11 w-full rounded-lg border bg-card px-3 text-sm transition hover:border-ink/40 focus:border-ink ${form.errors.password ? 'border-clay' : 'border-control'}`}
                        />
                        {form.errors.password && <span className="mt-1.5 block text-xs text-clay">{form.errors.password}</span>}
                    </label>
                    <label className="mt-5 flex cursor-pointer items-center gap-2.5 text-sm text-muted">
                        <input
                            type="checkbox"
                            checked={form.data.remember}
                            onChange={(e) => form.setData('remember', e.target.checked)}
                            className="size-4 accent-ink"
                        />
                        {t('login.remember')}
                    </label>
                    <Button type="submit" busy={form.processing} className="mt-7 h-11 w-full">
                        {t('login.submit')}
                    </Button>
                </motion.form>
            </section>
        </div>
    );
}
