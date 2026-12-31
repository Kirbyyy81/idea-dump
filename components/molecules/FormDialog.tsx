'use client';

import { ReactNode, useEffect, useId, useRef } from 'react';
import { Button } from '@/components/atoms/Button';
import { ArrowLeft, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export function FormDialog({ title, children, onClose, busy = false, mobileSheet = false, onBack }: {
    title: string; children: ReactNode; onClose: () => void; busy?: boolean;
    mobileSheet?: boolean; onBack?: () => void;
}) {
    const panel = useRef<HTMLElement>(null);
    const closeRef = useRef(onClose);
    const busyRef = useRef(busy);
    closeRef.current = onClose;
    busyRef.current = busy;
    const titleId = useId();
    useEffect(() => {
        const previous = document.activeElement as HTMLElement | null;
        const overflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        const frame = requestAnimationFrame(() => {
            const target = mobileSheet ? panel.current
                : panel.current?.querySelector<HTMLElement>('input:not([disabled]),button:not([disabled])') ?? panel.current;
            target?.focus();
        });
        const keydown = (event: KeyboardEvent) => {
            if (event.defaultPrevented) return;
            const active = document.activeElement as HTMLElement | null;
            const portal = active?.closest('[role="listbox"], [role="dialog"]');
            if (portal && portal !== panel.current) return;
            if (event.key === 'Escape' && !busyRef.current) { event.preventDefault(); closeRef.current(); }
            if (event.key !== 'Tab' || !panel.current) return;
            const controls = Array.from(panel.current.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input:not([disabled]),[tabindex="0"]'));
            const first = controls[0];
            const last = controls[controls.length - 1];
            if (!first) { event.preventDefault(); panel.current.focus(); }
            else if (event.shiftKey && (active === first || active === panel.current || !panel.current.contains(active))) { event.preventDefault(); last.focus(); }
            else if (!event.shiftKey && active === last) { event.preventDefault(); first.focus(); }
        };
        document.addEventListener('keydown', keydown);
        return () => {
            cancelAnimationFrame(frame);
            document.removeEventListener('keydown', keydown);
            document.body.style.overflow = overflow;
            previous?.focus();
        };
    }, [mobileSheet]);
    return <div className={cn('fixed inset-0 z-40 flex justify-center bg-overlay-backdrop',
        mobileSheet ? 'items-end md:items-center md:p-6' : 'items-center p-3 sm:p-6')}>
        {mobileSheet && <button type="button" tabIndex={-1} aria-label="Dismiss dialog"
            className="absolute inset-0 -z-10 bg-transparent" disabled={busy} onClick={onClose} />}
        <section ref={panel} role="dialog" aria-modal="true" aria-labelledby={titleId} aria-busy={busy} tabIndex={-1}
            className={cn('min-w-0 w-full overflow-y-auto border border-border-default bg-bg-surface shadow-subtle',
                mobileSheet ? 'max-h-[90dvh] rounded-t-lg p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] focus:outline-none md:max-w-md md:rounded-lg md:p-6'
                    : 'max-h-full max-w-2xl rounded-lg p-5 sm:p-6')}>
            <div className="mb-5 flex items-center gap-3">
                {onBack && <Button type="button" variant="ghost" aria-label="Back" className="size-11 p-0" onClick={onBack} disabled={busy}>
                    <ArrowLeft size={20} aria-hidden="true" />
                </Button>}
                <h2 id={titleId} className="flex-1 text-lg font-bold">{title}</h2>
                <Button type="button" variant="ghost" aria-label="Close" className={mobileSheet ? 'size-11 p-0' : undefined} onClick={onClose} disabled={busy}>
                    {mobileSheet ? <X size={20} aria-hidden="true" /> : 'Close'}
                </Button>
            </div>
            {children}
        </section>
    </div>;
}
