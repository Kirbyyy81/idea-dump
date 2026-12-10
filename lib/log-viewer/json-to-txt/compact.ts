// Validate the grammar, but keep the original tokens for the backend config.
export function compactJson(source: string) {
    if (!/[^ \t\r\n]/.test(source)) return { output: '', error: '' };
    try {
        JSON.parse(source);
    } catch {
        return { output: '', error: 'Invalid JSON. Check the syntax and try again.' };
    }

    const parts: string[] = [];
    let quoted = false;
    let start = 0;
    for (let i = 0; i < source.length; i++) {
        const char = source[i];
        if (quoted && char === '\\') {
            i++;
        } else if (char === '"') {
            quoted = !quoted;
        } else if (!quoted && (char === ' ' || char === '\t' || char === '\r' || char === '\n')) {
            if (i > start) parts.push(source.slice(start, i));
            start = i + 1;
        }
    }
    parts.push(source.slice(start));
    return { output: parts.join(''), error: '' };
}

export function textFilename(name: string) {
    return (name.replace(/\.json$/i, '') || 'config') + '.txt';
}
