import { useEffect, type RefObject } from 'react';

/** Shared easing for entrances. */
export const ease = [0.16, 1, 0.3, 1] as const;

/** Shell shared by composite inputs (phone, tags, stepper, combobox). Matches the plain input look. */
export const fieldShell = 'rounded-lg border border-line bg-card text-sm transition-colors focus-within:border-ink hover:border-line-strong';

/** Closes a popup on an outside press or Escape while it is open. */
export function useDismiss(ref: RefObject<HTMLElement | null>, open: boolean, onClose: () => void) {
    useEffect(() => {
        if (!open) return;
        const down = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && onClose();
        const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
        document.addEventListener('mousedown', down);
        document.addEventListener('keydown', key);
        return () => {
            document.removeEventListener('mousedown', down);
            document.removeEventListener('keydown', key);
        };
    }, [ref, open, onClose]);
}

/** Turns Arabic-Indic digits into Latin ones so typed or pasted numbers parse. */
export const toLatinDigits = (v: string) => v.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));

/** An ISO timestamp as the value of a date or datetime-local input, in local time. */
export function toLocalInput(iso: string | null | undefined, withTime: boolean): string {
    if (!iso) return '';
    const d = new Date(iso);
    const pad = (n: number) => String(n).padStart(2, '0');
    const day = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

    return withTime ? `${day}T${pad(d.getHours())}:${pad(d.getMinutes())}` : day;
}
