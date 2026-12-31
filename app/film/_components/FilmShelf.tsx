'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { type FilmRollSummary as FilmRoll, filmRollStatusConfig } from '@/lib/types';
import { DisposableCameraImage } from './DisposableCameraImage';
import { AddRollLink } from './AddRollLink';
import { FilmCanister, FILM_ROLL_EXPANDED_WIDTH, FILM_ROLL_WIDTH } from './FilmCanister';

const CAMERA_WIDTH = 248;
const GAP = 12;
const ADD_ROLL_WIDTH = 48;
const SHADOW_SPACE = 16;

function DisposableCamera({ roll, scale }: { roll: FilmRoll; scale: number }) {
    const frames = roll.exposures ? `${roll.frames_taken} / ${roll.exposures}` : roll.frames_taken;
    return (
        <Link
            href={`/film/rolls/${roll.id}`}
            aria-label={`Open ${roll.brand} ${roll.film_name} disposable camera`}
            className="action-link group flex shrink-0 flex-col items-center justify-center gap-2 rounded-xl text-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-border-dark"
            style={{ width: CAMERA_WIDTH * scale, minHeight: 230 * scale }}
        >
            <div className="flex w-full items-center justify-center px-1 transition-transform group-hover:-translate-y-1 motion-reduce:transition-none">
                <DisposableCameraImage brand={roll.brand} model={roll.film_name} cover={roll.cover_image_url} />
            </div>
            <div className="w-full px-2 text-text-primary">
                <h3 className="text-sm font-bold [overflow-wrap:anywhere]">{roll.brand} {roll.film_name}</h3>
                <p className="mt-0.5 text-xs">{filmRollStatusConfig[roll.status].label} · {frames} frames</p>
            </div>
        </Link>
    );
}

export function FilmShelf({ rolls }: { rolls: FilmRoll[] }) {
    const shelfRef = useRef<HTMLDivElement>(null);
    const hoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const pendingId = useRef<string | null>(null);
    const [width, setWidth] = useState(0);
    const [hoveredId, setHoveredId] = useState<string | null>(null);
    const [focusedId, setFocusedId] = useState<string | null>(null);
    const activeId = hoveredId ?? focusedId;

    useLayoutEffect(() => {
        const shelf = shelfRef.current;
        if (!shelf) return;
        setWidth(shelf.getBoundingClientRect().width);
        const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
        observer.observe(shelf);
        return () => observer.disconnect();
    }, []);

    useEffect(() => () => {
        if (hoverTimer.current !== null) clearTimeout(hoverTimer.current);
    }, []);

    function cancelHover() {
        if (hoverTimer.current !== null) clearTimeout(hoverTimer.current);
        hoverTimer.current = null;
        pendingId.current = null;
    }

    function previewRoll(id: string, pointerType: string) {
        if (pointerType === 'touch') return;
        if (id === activeId) {
            cancelHover();
            return;
        }
        if (id === pendingId.current) return;
        cancelHover();
        pendingId.current = id;
        // Pointer movement, rather than enter events, prevents layout motion from opening another roll.
        hoverTimer.current = setTimeout(() => {
            setHoveredId(id);
            pendingId.current = null;
            hoverTimer.current = null;
        }, 100);
    }

    const availableWidth = Math.max(1, width - SHADOW_SPACE);
    const scale = width ? Math.min(1, availableWidth / FILM_ROLL_EXPANDED_WIDTH) : 1;
    const expansionSpace = (FILM_ROLL_EXPANDED_WIDTH - FILM_ROLL_WIDTH) * scale;
    const rows: { roll: FilmRoll; index: number }[][] = [];
    let remaining = 0;

    function addRows(items: FilmRoll[], itemWidth: number, reserve: number) {
        for (const [index, roll] of items.entries()) {
            if (index === 0 || remaining < itemWidth + GAP) {
                rows.push([]);
                remaining = availableWidth - reserve;
            } else {
                remaining -= GAP;
            }
            rows[rows.length - 1].push({ roll, index });
            remaining -= itemWidth;
        }
    }

    // Each group starts a new row. Only film rolls need room for an expanded canister.
    addRows(rolls.filter(roll => roll.product_type !== 'DISPOSABLE'), FILM_ROLL_WIDTH * scale, expansionSpace);
    addRows(rolls.filter(roll => roll.product_type === 'DISPOSABLE'), CAMERA_WIDTH * scale, 0);
    const addFits = remaining >= GAP + ADD_ROLL_WIDTH;

    return (
        <div className="bg-surface-film-shelf px-3 py-4 sm:px-5">
            <div
                ref={shelfRef}
                className="space-y-3"
                onPointerLeave={() => { cancelHover(); setHoveredId(null); }}
            >
                {rows.map((row, rowIndex) => (
                    <div key={row[0].roll.id} data-film-row className="flex items-center gap-3">
                        {row.map(({ roll, index }) => roll.product_type === 'DISPOSABLE' ? (
                            <DisposableCamera key={roll.id} roll={roll} scale={scale} />
                        ) : (
                            <FilmCanister
                                key={roll.id}
                                roll={roll}
                                index={index}
                                scale={scale}
                                expanded={activeId === roll.id}
                                onHover={previewRoll}
                                onFocus={(id) => { cancelHover(); setHoveredId(null); setFocusedId(id); }}
                                onBlur={() => setFocusedId(null)}
                            />
                        ))}
                        {rowIndex === rows.length - 1 && addFits && <AddRollLink />}
                    </div>
                ))}
                {!addFits && <div className="py-2"><AddRollLink /></div>}
            </div>
        </div>
    );
}
