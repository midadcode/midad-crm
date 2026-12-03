import { useCallback, useState } from 'react';

export type Theme = 'light' | 'dark';

/** The theme is set on <html> by the page script before first paint; this hook reads and changes it. */
export function useTheme() {
    const [theme, setThemeState] = useState<Theme>(() => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'));

    const toggle = useCallback(() => {
        const next: Theme = theme === 'dark' ? 'light' : 'dark';
        document.documentElement.dataset.theme = next;
        setThemeState(next);
        try {
            localStorage.setItem('midad.theme', next);
        } catch {
            // storage can be blocked; the choice then lasts for this tab only
        }
    }, [theme]);

    return { theme, toggle };
}
