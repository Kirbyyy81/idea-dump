import { describe, expect, it } from 'vitest';
import { compactJson, textFilename } from '@/lib/log-viewer/json-to-txt/compact';
import { findModuleRouteRule } from '@/lib/rbac/routes';

describe('JSON to TXT', () => {
    it.each([
        [' { "shop" : "Yes Shop", "id": 9007199254740993 } ', '{"shop":"Yes Shop","id":9007199254740993}'],
        ['{\n "2":1, "1":0, "2": -0, "x":1.00e+03 \r\n}', '{"2":1,"1":0,"2":-0,"x":1.00e+03}'],
        [String.raw`[ "a \" b", "\\", "\u000a", "\t", "a  b" ]`, String.raw`["a \" b","\\","\u000a","\t","a  b"]`],
        [' [true, \t null,\r\n {}] ', '[true,null,{}]'],
        [' "" ', '""'],
        [' 0 ', '0'],
        [' false ', 'false'],
        [' \t\r\n', ''],
    ])('preserves JSON tokens in %s', (source, expected) => {
        expect(compactJson(source)).toEqual({ output: expected, error: '' });
    });

    it.each(['{', '[1,]', '1 2', '\u00a0{}', '"bad\nstring"'])('rejects invalid input before compaction', input => {
        expect(compactJson(input)).toEqual({ output: '', error: expect.anything() });
        expect(compactJson(input).error).toBeTruthy();
    });

    it('uses the file base name or the text default and inherits Log Viewer access', () => {
        expect(textFilename('yes_shop.scan_type_config.JSON')).toBe('yes_shop.scan_type_config.txt');
        expect(textFilename('')).toBe('config.txt');
        expect(findModuleRouteRule('/log-viewer/json-to-txt')?.module).toBe('log_viewer');
    });
});
