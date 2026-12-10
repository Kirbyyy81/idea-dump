'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@/components/atoms/Button';
import { Card } from '@/components/atoms/Card';
import { Textarea } from '@/components/atoms/Textarea';
import { compactJson, textFilename } from '@/lib/log-viewer/json-to-txt/compact';

export function JsonToTxt() {
    const picker = useRef<HTMLInputElement>(null);
    const editor = useRef<HTMLTextAreaElement>(null);
    const revision = useRef(0);
    const [source, setSource] = useState('');
    const [name, setName] = useState('');
    const [fileError, setFileError] = useState('');
    const [status, setStatus] = useState('');
    const { output, error } = useMemo(() => compactJson(source), [source]);

    const editText = useCallback((text: string) => {
        revision.current++;
        setSource(text);
        setName('');
        setFileError('');
        setStatus('');
    }, []);

    const readFile = useCallback(async (files: FileList) => {
        const file = files[0];
        editText('');
        const current = revision.current;
        if (files.length !== 1 || !file || !/\.json$/i.test(file.name)) {
            setFileError('Choose one .json file.');
            return;
        }
        setStatus('Reading file…');
        try {
            const text = await file.text();
            if (revision.current !== current) return;
            setName(file.name);
            setSource(text);
            setStatus('');
        } catch {
            if (revision.current !== current) return;
            setFileError('Could not read the file. Choose it again.');
            setStatus('');
        }
    }, [editText]);

    useEffect(() => {
        const paste = (event: ClipboardEvent) => {
            const data = event.clipboardData;
            if (!data || event.defaultPrevented) return;
            if (data.files.length) {
                event.preventDefault();
                void readFile(data.files);
                return;
            }
            // Preserve native selection, undo and insertion when editing the source.
            if (event.target === editor.current) return;
            if (event.target instanceof Element && event.target.closest('input,textarea,[contenteditable=true]')) return;
            const text = data.getData('text/plain');
            if (!text) return;
            event.preventDefault();
            editText(text);
            editor.current?.focus();
        };
        document.addEventListener('paste', paste);
        return () => document.removeEventListener('paste', paste);
    }, [editText, readFile]);

    async function copy() {
        const current = revision.current;
        try {
            await navigator.clipboard.writeText(output);
            if (current === revision.current) setStatus('Copied.');
        } catch {
            if (current === revision.current) setStatus('Copy unavailable. Select the preview to copy it manually.');
        }
    }

    function download() {
        const url = URL.createObjectURL(new Blob([output], { type: 'text/plain;charset=utf-8' }));
        const link = document.createElement('a');
        link.href = url;
        link.download = textFilename(name);
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    return <Card className="min-w-0 space-y-5 p-5"
        onDragOver={event => { if (event.dataTransfer.types.includes('Files')) event.preventDefault(); }}
        onDrop={event => {
            if (!event.dataTransfer.files.length) return;
            event.preventDefault();
            void readFile(event.dataTransfer.files);
        }}>
        <div className="flex flex-wrap items-center gap-3">
            <input ref={picker} type="file" accept=".json,application/json" hidden aria-label="JSON file"
                onChange={event => {
                    const files = event.currentTarget.files;
                    if (files?.length) void readFile(files);
                    event.currentTarget.value = '';
                }} />
            <Button variant="secondary" onClick={() => picker.current?.click()}>Choose JSON file</Button>
            <span className="text-sm text-text-secondary">Drop a .json file here or paste from your clipboard.</span>
        </div>
        <Textarea ref={editor} label="JSON input" value={source} spellCheck={false} rows={6}
            className="font-mono" errorMessage={fileError || error || undefined}
            onChange={event => editText(event.target.value)} />
        <Textarea label="Single-line preview" readOnly value={output} spellCheck={false}
            wrap="off" rows={2} className="min-h-0 font-mono" />
        <div className="flex flex-wrap items-center gap-3">
            <Button disabled={!output} onClick={copy}>Copy</Button>
            <Button variant="secondary" disabled={!output} onClick={download}>Download .txt</Button>
            {output && <span className="break-all text-sm text-text-secondary">{textFilename(name)}</span>}
        </div>
        <p role="status" className="text-sm text-text-secondary empty:hidden">{status}</p>
    </Card>;
}
