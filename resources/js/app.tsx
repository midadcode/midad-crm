import '../css/app.css';
import { createInertiaApp } from '@inertiajs/react';
import { MotionConfig } from 'motion/react';
import type { ReactElement } from 'react';
import { I18nProvider } from '@/lib/i18n';
import { ToastProvider } from '@/components/Toast';

void createInertiaApp({
    serverHead: true,
    progress: { color: 'var(--color-pencil)', delay: 150 },
    withApp(app: ReactElement) {
        return (
            <MotionConfig reducedMotion="user">
                <I18nProvider>
                    <ToastProvider>{app}</ToastProvider>
                </I18nProvider>
            </MotionConfig>
        );
    },
});
