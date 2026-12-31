'use client';

import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { FieldShell } from '@/components/atoms/FieldShell';

interface DatePickerProps {
    id?: string;
    ariaDescribedBy?: string;
    error?: boolean;
    errorMessage?: string;
    label?: ReactNode;
    required?: boolean;
    clearable?: boolean;
    yearNavigation?: boolean;
    initialMonth?: string;
    max?: string;
    today?: string;
    'data-finance-field'?: string;
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    className?: string;
    buttonClassName?: string;
    ariaLabel?: string;
    disabled?: boolean;
}

function getTodayInputDate() {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function parseInputDate(value: string) {
    const [year, month, day] = value.split('-').map(Number);
    if (!year || !month || !day) return null;
    return new Date(year, month - 1, day);
}

function formatInputDate(date: Date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function formatDisplayDate(value: string) {
    const date = parseInputDate(value);
    if (!date) return '';
    return new Intl.DateTimeFormat('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
    }).format(date);
}

export function DatePicker({
    id,
    ariaDescribedBy,
    error,
    errorMessage,
    label,
    required,
    clearable = false,
    yearNavigation = false,
    initialMonth,
    max,
    today: todayInput = getTodayInputDate(),
    'data-finance-field': financeField,
    value,
    onChange,
    placeholder = 'Select date',
    className,
    buttonClassName,
    ariaLabel,
    disabled,
}: DatePickerProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const buttonRef = useRef<HTMLButtonElement>(null);
    const menuRef = useRef<HTMLDivElement>(null);
    const [isOpen, setIsOpen] = useState(false);
    const [menuPosition, setMenuPosition] = useState({ left: 0, top: 0, width: 0 });
    const selectedDate = parseInputDate(value);
    const [viewDate, setViewDate] = useState(() => selectedDate ?? parseInputDate(todayInput) ?? new Date());
    const dialogId = `date-picker-${useId()}`;
    const controlId = id ?? `${dialogId}-trigger`;

    const closePicker = () => {
        setIsOpen(false);
        requestAnimationFrame(() => buttonRef.current?.focus());
    };

    useEffect(() => {
        const nextSelectedDate = parseInputDate(value || initialMonth || '');
        if (nextSelectedDate) setViewDate(nextSelectedDate);
    }, [value, initialMonth]);

    useEffect(() => {
        if (!isOpen) return;

        const focusableSelector = 'button:not([disabled]), [tabindex]:not([tabindex="-1"])';
        const focusFirst = () => menuRef.current?.querySelector<HTMLElement>(focusableSelector)?.focus();
        requestAnimationFrame(focusFirst);

        const handleKeyDown = (event: globalThis.KeyboardEvent) => {
            if (event.key === 'Escape') {
                event.preventDefault();
                closePicker();
                return;
            }
            if (event.key !== 'Tab' || !menuRef.current) return;
            const focusable = Array.from(menuRef.current.querySelectorAll<HTMLElement>(focusableSelector));
            if (focusable.length === 0) return;
            const first = focusable[0];
            const last = focusable[focusable.length - 1];
            if (event.shiftKey && document.activeElement === first) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first.focus();
            }
        };
        document.addEventListener('keydown', handleKeyDown);
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, [isOpen]);

    useEffect(() => {
        if (!isOpen) return;

        function updateMenuPosition() {
            const rect = buttonRef.current?.getBoundingClientRect();
            if (!rect) return;

            const viewportPadding = 8;
            const menuWidth = Math.min(Math.max(rect.width, 260), window.innerWidth - viewportPadding * 2);
            const menuHeight = menuRef.current?.offsetHeight ?? 320;
            const left = Math.min(
                Math.max(viewportPadding, rect.left),
                Math.max(viewportPadding, window.innerWidth - menuWidth - viewportPadding)
            );
            const top = Math.min(
                rect.bottom + 4,
                Math.max(viewportPadding, window.innerHeight - menuHeight - viewportPadding)
            );

            setMenuPosition({
                left,
                top,
                width: menuWidth,
            });
        }

        updateMenuPosition();
        window.addEventListener('resize', updateMenuPosition);
        window.addEventListener('scroll', updateMenuPosition, true);

        return () => {
            window.removeEventListener('resize', updateMenuPosition);
            window.removeEventListener('scroll', updateMenuPosition, true);
        };
    }, [isOpen]);

    useEffect(() => {
        if (!isOpen) return;

        function handlePointerDown(event: PointerEvent) {
            const target = event.target as Node;
            const isInsideTrigger = containerRef.current?.contains(target);
            const isInsideMenu = menuRef.current?.contains(target);

            if (!isInsideTrigger && !isInsideMenu) {
                closePicker();
            }
        }

        document.addEventListener('pointerdown', handlePointerDown);
        return () => document.removeEventListener('pointerdown', handlePointerDown);
    }, [isOpen]);

    const weeks = useMemo(() => {
        const year = viewDate.getFullYear();
        const month = viewDate.getMonth();
        const firstOfMonth = new Date(year, month, 1);
        const start = new Date(firstOfMonth);
        start.setDate(firstOfMonth.getDate() - firstOfMonth.getDay());

        return Array.from({ length: 42 }, (_, index) => {
            const date = new Date(start);
            date.setDate(start.getDate() + index);
            return date;
        });
    }, [viewDate]);

    const chooseDate = (date: Date) => {
        if (max && formatInputDate(date) > max) return;
        onChange(formatInputDate(date));
        closePicker();
    };

    const changeMonth = (offset: number) => {
        setViewDate((current) => new Date(current.getFullYear(), current.getMonth() + offset, 1));
    };

    const jumpToToday = () => {
        const today = parseInputDate(todayInput) ?? new Date();
        setViewDate(today);
        chooseDate(today);
    };

    const monthLabel = new Intl.DateTimeFormat('en-US', {
        month: 'long',
        year: 'numeric',
    }).format(viewDate);

    return (
        <FieldShell id={controlId} label={label} required={required} errorMessage={errorMessage} ariaDescribedBy={ariaDescribedBy} className={className}>
        {({ describedBy, hasError }) => <div ref={containerRef} className="relative">
            <button
                ref={buttonRef}
                id={controlId}
                aria-describedby={describedBy}
                data-finance-field={financeField}
                type="button"
                disabled={disabled}
                aria-haspopup="dialog"
                aria-expanded={isOpen}
                aria-controls={dialogId}
                aria-label={`${ariaLabel ?? 'Date'}${value ? `, ${formatDisplayDate(value)}` : ', no date selected'}`}
                onClick={() => (isOpen ? closePicker() : setIsOpen(true))}
                className={cn(
                    'input flex h-10 items-center justify-between gap-2 pr-10 text-left',
                    disabled && 'cursor-not-allowed opacity-60',
                    (error || hasError) && 'border-error',
                    buttonClassName
                )}
            >
                <span className={cn('truncate', !value && 'text-text-muted')}>
                    {value ? formatDisplayDate(value) : placeholder}
                </span>
                <Calendar
                    size={16}
                    className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-text-muted"
                />
            </button>

            {isOpen && createPortal(
                <div
                    ref={menuRef}
                    id={dialogId}
                    role="dialog"
                    aria-modal="true"
                    aria-label={`Choose ${ariaLabel ?? 'date'}${value ? `, currently ${formatDisplayDate(value)}` : ''}`}
                    tabIndex={-1}
                    style={{
                        left: menuPosition.left,
                        top: menuPosition.top,
                        width: menuPosition.width,
                    }}
                    className="fixed z-50 rounded-lg border border-border-default bg-bg-elevated p-2 text-xs shadow-subtle"
                >
                    <div className="mb-2 flex items-center justify-between gap-1">
                        {yearNavigation && (
                            <button type="button" className="btn-ghost h-8 min-h-8 px-1" onClick={() => changeMonth(-12)} aria-label="Previous year">
                                <ChevronsLeft size={16} />
                            </button>
                        )}
                        <button type="button" className="btn-ghost h-7 min-h-7 px-2" onClick={() => changeMonth(-1)} aria-label="Previous month">
                            <ChevronLeft size={14} />
                        </button>
                        <p aria-live="polite" className="font-semibold text-text-primary">{monthLabel}</p>
                        <button type="button" className="btn-ghost h-7 min-h-7 px-2" onClick={() => changeMonth(1)} aria-label="Next month">
                            <ChevronRight size={14} />
                        </button>
                        {yearNavigation && (
                            <button type="button" className="btn-ghost h-8 min-h-8 px-1" onClick={() => changeMonth(12)} aria-label="Next year">
                                <ChevronsRight size={16} />
                            </button>
                        )}
                    </div>

                    <div className="grid grid-cols-7 gap-0.5 text-center text-[10px] font-semibold uppercase tracking-wide text-text-muted">
                        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
                            <span key={day} className="py-0.5">{day}</span>
                        ))}
                    </div>

                    <div className="mt-1 grid grid-cols-7 gap-0.5">
                        {weeks.map((date) => {
                            const inputDate = formatInputDate(date);
                            const isSelected = value === inputDate;
                            const isOutsideMonth = date.getMonth() !== viewDate.getMonth();
                            const isToday = inputDate === todayInput;

                            return (
                                <button
                                    key={inputDate}
                                    type="button"
                                    disabled={Boolean(max && inputDate > max)}
                                    onClick={() => chooseDate(date)}
                                    aria-label={new Intl.DateTimeFormat('en-GB', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }).format(date)}
                                    aria-pressed={isSelected}
                                    className={cn(
                                        'grid size-7 place-items-center rounded-full text-xs transition-colors',
                                        isSelected
                                            ? 'bg-action-primary text-action-primary-text'
                                            : 'text-text-secondary enabled:hover:bg-bg-hover enabled:hover:text-text-primary',
                                        max && inputDate > max && 'cursor-not-allowed opacity-40',
                                        isOutsideMonth && !isSelected && 'text-text-muted/50',
                                        isToday && !isSelected && 'ring-1 ring-border-strong'
                                    )}
                                >
                                    {date.getDate()}
                                </button>
                            );
                        })}
                    </div>

                    <div className="mt-2 flex justify-end border-t border-border-subtle pt-2">
                        {clearable && value && <button type="button" className="btn-ghost mr-auto h-7 min-h-7 px-3"
                            aria-label={`Clear ${ariaLabel ?? 'date'}`} onClick={() => { onChange(''); closePicker(); }}>Clear</button>}
                        <button type="button" className="btn-ghost h-7 min-h-7 px-3" disabled={Boolean(max && todayInput > max)} onClick={jumpToToday}>
                            Today
                        </button>
                    </div>
                </div>,
                document.body
            )}
        </div>}
        </FieldShell>
    );
}
