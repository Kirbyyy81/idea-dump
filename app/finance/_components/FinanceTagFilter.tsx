'use client';

import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { parseFinanceTagFilter, type FinanceTagFilter } from '@/lib/finance/tagValues';
import { FinanceTagPicker } from './FinanceTagPicker';

export function FinanceTagFilter({ onChangeFilter }: { onChangeFilter: (filter: FinanceTagFilter) => void }) {
    const params = useSearchParams();
    const queryString = params.toString();
    const [filter, setFilter] = useState(() => parseFinanceTagFilter(params));

    useEffect(() => {
        setFilter(parseFinanceTagFilter(new URLSearchParams(queryString)));
    }, [queryString]);

    const change = (next: FinanceTagFilter) => {
        setFilter(next);
        onChangeFilter(next);
    };

    return (
        <FinanceTagPicker
            label="Filter tags"
            value={filter.tagIds ?? []}
            includeArchived
            filterMode={{
                mode: filter.tagMode ?? 'include',
                onChange: tagMode => change({ ...filter, tagMode }),
            }}
            onChange={tagIds => change({ tagIds, tagMode: tagIds.length ? filter.tagMode : 'include' })}
        />
    );
}
