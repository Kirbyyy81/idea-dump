import type { KeyboardEvent } from 'react';

export function submitFinanceFormOnEnter(event: KeyboardEvent<HTMLFormElement>) {
    const field = event.target;
    if (!(field instanceof HTMLTextAreaElement) || field.form !== event.currentTarget
        || event.key !== 'Enter' || event.defaultPrevented || event.nativeEvent.isComposing
        || event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return;

    event.preventDefault();
    const form = event.currentTarget;
    const submitter = form.querySelector<HTMLButtonElement>('button[type="submit"]');
    if (!event.repeat && submitter && !submitter.disabled) form.requestSubmit(submitter);
}
