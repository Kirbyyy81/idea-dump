import { ReactNode, SVGProps } from 'react';

export type DoodleIconProps = SVGProps<SVGSVGElement> & {
    size?: number | string;
};

const sharedProps = {
    fill: 'none',
    stroke: 'currentColor',
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    strokeWidth: 1.9,
    viewBox: '0 0 24 24',
};

function DoodleIcon({ children, size = 20, ...props }: DoodleIconProps & { children: ReactNode }) {
    return (
        <svg
            aria-hidden="true"
            focusable="false"
            width={size}
            height={size}
            {...sharedProps}
            {...props}
        >
            {children}
        </svg>
    );
}

export function SourceDoodleIcon(props: DoodleIconProps) {
    return (
        <DoodleIcon {...props}>
            <path d="M4.2 7.6c.2-1.5 1.4-2.4 3-2.3l11.1.8c1 .1 1.7.8 1.6 1.8l-.8 9.1c-.1 1.1-.9 1.7-2 1.7H6.4c-1.4 0-2.3-.9-2.2-2.2Z" />
            <path d="M4.6 9.2h13.8c1.1 0 1.7.6 1.7 1.6v3.3h-4.6c-1.2 0-2-.8-2-1.9s.8-1.9 2-1.9h4.3" />
            <path d="M15.8 12.2h.1" />
        </DoodleIcon>
    );
}

export function CategoryDoodleIcon(props: DoodleIconProps) {
    return (
        <DoodleIcon {...props}>
            <path d="M4.1 5.2c0-.7.5-1.2 1.2-1.2h6.1l8.4 8.3c.5.5.5 1.3 0 1.8l-5.7 5.7c-.5.5-1.3.5-1.8 0L4 11.4Z" />
            <path d="M8 8.1h.1" />
        </DoodleIcon>
    );
}

export function HashtagDoodleIcon(props: DoodleIconProps) {
    return (
        <DoodleIcon {...props}>
            <path d="M10 4.5c-1.2 5-2.1 10-3.2 15M17 4.5c-1.2 5-2.1 10-3.3 15M5 9.2c4.6-.1 9.4-.2 14-.1M4 15c4.6-.2 9.4-.1 14-.2" />
        </DoodleIcon>
    );
}

export function ChevronDownDoodleIcon(props: DoodleIconProps) {
    return (
        <DoodleIcon {...props}>
            <path d="M6.2 9.1c1.8 1.7 3.8 3.7 5.8 5.8 2.1-1.9 3.9-3.8 5.8-5.9" />
        </DoodleIcon>
    );
}

export function BackDoodleIcon(props: DoodleIconProps) {
    return (
        <DoodleIcon {...props}>
            <path d="M10.1 5.2 3.8 11.7l6.1 6.5" />
            <path d="M4.3 11.7c4.2-.4 8.2-.2 15.3.3" />
        </DoodleIcon>
    );
}

export function PreviousDoodleIcon(props: DoodleIconProps) {
    return (
        <DoodleIcon {...props}>
            <path d="m14.8 4.7-7 7.1 7.3 7.4" />
        </DoodleIcon>
    );
}

export function NextDoodleIcon(props: DoodleIconProps) {
    return (
        <DoodleIcon {...props}>
            <path d="m9.1 4.8 7.2 7-7 7.3" />
        </DoodleIcon>
    );
}

export function AddDoodleIcon(props: DoodleIconProps) {
    return (
        <DoodleIcon {...props}>
            <path d="M12.2 4.1c-.2 4.8-.2 10.3.1 15.7" />
            <path d="M4.4 12.3c5.3-.4 10.1-.3 15.4 0" />
        </DoodleIcon>
    );
}

export function IncomeDoodleIcon(props: DoodleIconProps) {
    return (
        <DoodleIcon {...props}>
            <path d="M5 5.2c4.1 4.2 8.1 8.1 13.9 13.4" />
            <path d="m11.8 18.6 7.2.2-.1-7.2" />
        </DoodleIcon>
    );
}

export function ExpenseDoodleIcon(props: DoodleIconProps) {
    return (
        <DoodleIcon {...props}>
            <path d="M5.1 18.7c4.1-4.4 8.3-8.6 13.7-13.5" />
            <path d="m11.7 5.2 7.2-.1-.2 7.3" />
        </DoodleIcon>
    );
}

export function SplitDoodleIcon(props: DoodleIconProps) {
    return (
        <DoodleIcon {...props}>
            <path d="M12.1 20c-.2-2.2-.1-4.5.1-6.7C11 10.2 8.4 7.6 5 5.1" />
            <path d="m5.2 10.4-.4-5.6 5.6.2" />
            <path d="M12.2 13.3c1.3-3.2 3.8-5.7 7-8.2m-5.3-.1 5.6-.2-.2 5.5" />
        </DoodleIcon>
    );
}

export function DocumentDoodleIcon(props: DoodleIconProps) {
    return (
        <DoodleIcon {...props}>
            <path d="M6 3.8c2.9-.2 6.1-.1 9 .2l3 3.2c.3 4.6.2 8.8-.2 12.8-3.8.3-7.7.2-11.8-.1-.3-5.2-.3-10.8 0-16.1Z" />
            <path d="M14.8 4.2c0 1.4 0 2.5.2 3.5 1 .1 1.9 0 2.8-.1M8.6 11.2c2.3-.2 4.5-.1 6.8.1M8.7 14.7c1.8-.2 3.9-.1 6 .1" />
        </DoodleIcon>
    );
}

export function CopyDoodleIcon(props: DoodleIconProps) {
    return (
        <DoodleIcon {...props}>
            <path d="M9.7 8.2c2.9-.2 5.7-.2 8.6.1.9.1 1.5.7 1.5 1.6l-.1 8.5c0 .9-.7 1.6-1.6 1.6l-8.6-.1c-.9 0-1.6-.7-1.6-1.6l.1-8.5c0-.9.7-1.6 1.7-1.6Z" />
            <path d="M5.1 15.8c-.7-.1-1.1-.7-1.1-1.4l.1-8.7c0-.9.7-1.6 1.6-1.6l8.5.1c.8 0 1.4.5 1.5 1.2" />
        </DoodleIcon>
    );
}

export function ScanDoodleIcon(props: DoodleIconProps) {
    return (
        <DoodleIcon {...props}>
            <path d="M8.1 4H5.5C4.6 4 4 4.6 4 5.5v2.7M15.9 4h2.6c.9 0 1.5.6 1.5 1.5v2.7M20 15.7v2.8c0 .9-.6 1.5-1.5 1.5h-2.7M8.2 20H5.5c-.9 0-1.5-.6-1.5-1.5v-2.7" />
            <path d="M7.4 12.1c3-.3 6.1-.3 9.3 0M9.2 8.6c1.8-.2 3.8-.2 5.7 0M9.1 15.5c1.9-.2 3.8-.2 5.7 0" />
        </DoodleIcon>
    );
}

export function CheckDoodleIcon(props: DoodleIconProps) {
    return (
        <DoodleIcon {...props}>
            <path d="M4.5 12.3c1.8 2 3.5 3.7 5.2 5.1 3.1-4.3 6.1-8.1 9.9-11.3" />
        </DoodleIcon>
    );
}

export function RulesDoodleIcon(props: DoodleIconProps) {
    return (
        <DoodleIcon {...props}>
            <path d="M4 6.2c4.7-.3 9.9-.3 16 0M4 12.1c5.3-.2 10.6-.2 16 .1M4 18c4.8-.3 10.1-.2 16 .1" />
            <path d="M8.2 3.9c.8 1.3.7 3.1-.1 4.5M15.6 9.8c-.8 1.4-.8 3 .1 4.7M10.4 15.8c.8 1.4.7 2.9-.1 4.5" />
        </DoodleIcon>
    );
}

export function SparkleDoodleIcon(props: DoodleIconProps) {
    return (
        <DoodleIcon {...props}>
            <path d="M11.2 3.7c.5 3.9 2.2 6 5.5 7.3-3.5.7-5.4 2.7-6.2 6.1-.6-3.4-2.3-5.4-5.6-6.6 3.5-.7 5.5-2.7 6.3-6.8Z" />
            <path d="M18.5 4.5h.1M18.9 17.7c.2 1 .7 1.6 1.5 2-.9.2-1.5.7-1.8 1.5-.2-.8-.7-1.4-1.5-1.7.9-.2 1.5-.7 1.8-1.8Z" />
        </DoodleIcon>
    );
}

export function DeleteDoodleIcon(props: DoodleIconProps) {
    return (
        <DoodleIcon {...props}>
            <path d="M5.2 7.2c4.7-.3 9.2-.3 13.7.1M9 6.8l.4-2.4c1.7-.3 3.4-.3 5.2 0l.5 2.5" />
            <path d="m7.2 8.2.8 11c2.7.5 5.2.5 8-.1l.8-10.9M10.3 10.5l.3 5.8M13.8 10.4l-.2 6" />
        </DoodleIcon>
    );
}

export function CloseDoodleIcon(props: DoodleIconProps) {
    return (
        <DoodleIcon {...props}>
            <path d="M5.4 5.1c4.1 4.5 8.5 8.9 13.3 13.7M18.8 5.3C14.2 9.8 9.9 14.2 5.2 18.8" />
        </DoodleIcon>
    );
}

export function FoodDoodleIcon(props: DoodleIconProps) {
    return (
        <DoodleIcon {...props}>
            <path d="M5.2 4.1v5.4c0 1.5 1 2.5 2.4 2.5s2.5-1 2.5-2.5V4.2M7.7 4.1v15.7" />
            <path d="M15.8 4.1c-2 0-3.2 1.7-3.2 4.1s1.2 4 3.2 4 3.1-1.6 3.1-4-1.2-4.1-3.1-4.1ZM15.8 12.2v7.6" />
        </DoodleIcon>
    );
}

export function SportsDoodleIcon(props: DoodleIconProps) {
    return (
        <DoodleIcon {...props}>
            <g transform="rotate(45 12 12)">
                <path d="M12 .3C8.8.3 6.7 3.2 6.7 6.7c0 3.9 2.5 7.1 5.3 7.1s5.3-3.3 5.3-7.1C17.3 3.1 15.1.3 12 .3Z" />
                <path strokeWidth={1.2} d="M10.2.9v12.2M13.8.9v12.2M7 4.9h10M7.1 9h9.8" />
                <path d="M12 13.8v6" />
                <path strokeWidth={3.3} d="M12 19.6v4.6" />
            </g>
        </DoodleIcon>
    );
}

export function TransportDoodleIcon(props: DoodleIconProps) {
    return (
        <DoodleIcon {...props}>
            <path d="m4.1 10.1 2-4.2c.3-.7.9-1.1 1.7-1.1h8.5c.8 0 1.4.4 1.8 1.1l2 4.2" />
            <path d="M4.6 9.9h14.8c.8 0 1.4.6 1.4 1.4v4.9H3.2v-4.9c0-.8.6-1.4 1.4-1.4Z" />
            <path d="M6 16.4v2.1M18 16.4v2.1M6.5 13h.1M17.4 13h.1" />
        </DoodleIcon>
    );
}

export function ShoppingDoodleIcon(props: DoodleIconProps) {
    return (
        <DoodleIcon {...props}>
            <path d="m5.2 8.3 13.5-.2.9 11.5H4.3Z" />
            <path d="M8.4 9V6.5c0-1.6 1.4-2.8 3.4-2.8s3.7 1.2 3.7 2.8v2.1" />
        </DoodleIcon>
    );
}

export function HomeDoodleIcon(props: DoodleIconProps) {
    return (
        <DoodleIcon {...props}>
            <path d="m3.7 11.1 8.1-7.2 8.5 7.3" />
            <path d="M5.6 9.8v9.8h12.8v-9.5M10 19.4v-5.8h4.2v5.8" />
        </DoodleIcon>
    );
}

export function HealthDoodleIcon(props: DoodleIconProps) {
    return (
        <DoodleIcon {...props}>
            <path d="M12 19.7S4.2 15.3 4.2 9.2c0-2.7 1.8-4.4 4-4.4 1.6 0 3 1 3.8 2.3.8-1.3 2.2-2.3 3.8-2.3 2.2 0 4 1.7 4 4.4 0 6.1-7.8 10.5-7.8 10.5Z" />
            <path d="M8.4 12h7.2M12 8.4v7.2" />
        </DoodleIcon>
    );
}

export function MoneyDoodleIcon(props: DoodleIconProps) {
    return (
        <DoodleIcon {...props}>
            <path d="M4.1 6.1c4.8-.5 10.5-.4 15.8.1v11.7c-5.2.4-10.6.4-15.8-.1Z" />
            <path d="M7.2 9.1c-.4 1-1.1 1.6-2.1 1.8M16.8 9.1c.4 1 1.1 1.6 2.1 1.8M7.2 14.9c-.4-1-1.1-1.6-2.1-1.8M16.8 14.9c.4-1 1.1-1.6 2.1-1.8" />
            <path d="M12 9.2c1.4 0 2.2 1 2.2 2.8s-.8 2.8-2.2 2.8-2.2-1-2.2-2.8.8-2.8 2.2-2.8Z" />
        </DoodleIcon>
    );
}

export function MoreDoodleIcon(props: DoodleIconProps) {
    return (
        <DoodleIcon {...props}>
            <circle cx="5.1" cy="12.1" r="1.15" fill="currentColor" stroke="none" />
            <circle cx="12" cy="11.8" r="1.2" fill="currentColor" stroke="none" />
            <circle cx="18.9" cy="12.2" r="1.1" fill="currentColor" stroke="none" />
        </DoodleIcon>
    );
}

export function FilterDoodleIcon(props: DoodleIconProps) {
    return (
        <DoodleIcon {...props}>
            <path d="M4 5.2c4.8-.2 10.2-.2 16 .1M6.7 11.9c3.5-.2 7-.2 10.6.1M9.5 18.7c1.7-.2 3.4-.2 5.1 0" />
            <path d="M7.2 3.6c-.7 1-.7 2.4 0 3.5M15.8 10.2c-.7 1-.7 2.4 0 3.5M11.1 17c-.7 1-.7 2.4 0 3.4" />
        </DoodleIcon>
    );
}

export function WarningDoodleIcon(props: DoodleIconProps) {
    return (
        <DoodleIcon {...props}>
            <path d="M11.2 3.9c.4-.7 1.3-.7 1.7 0l7.1 13c.5.9-.1 1.8-1 1.8H5c-1 0-1.6-1-1.1-1.8Z" />
            <path d="M12 8.2c-.1 2.1-.1 4.1.1 6.1M12 16.7h.1" />
        </DoodleIcon>
    );
}

export function RefreshDoodleIcon(props: DoodleIconProps) {
    return (
        <DoodleIcon {...props}>
            <path d="M18.5 7.8c-1.6-2.6-4.7-4-7.8-3.3-3 .7-5.1 3-5.5 5.9" />
            <path d="m16 4.3 2.8 3.8 1.5-4.3M5.4 16.1c1.8 2.6 4.9 3.9 8 3.1 2.9-.7 4.9-3 5.3-5.8" />
            <path d="m7.9 19.6-2.8-3.8-1.4 4.3" />
        </DoodleIcon>
    );
}

export function OcrDoodleIcon(props: DoodleIconProps) {
    return (
        <DoodleIcon {...props}>
            <path d="M7.1 3.8H4.8c-.6 0-1 .4-1 1v2.5M16.9 3.8h2.3c.6 0 1 .4 1 1v2.5M20.2 16.8v2.4c0 .6-.4 1-1 1h-2.4M7.2 20.2H4.8c-.6 0-1-.4-1-1v-2.4" />
            <path d="M7.7 8.1c2.9-.3 5.7-.2 8.6.1M7.6 11.9c2.8-.2 5.8-.1 8.7.1M7.8 15.7c2-.2 4.2-.1 6.5.1" />
        </DoodleIcon>
    );
}

export function EditDoodleIcon(props: DoodleIconProps) {
    return (
        <DoodleIcon {...props}>
            <path d="m5.1 15.6-1 4.3 4.4-1.1L19 8.1c.8-.8.8-1.7 0-2.5l-.7-.7c-.8-.8-1.7-.7-2.5.1Z" />
            <path d="m13.9 6.9 3.2 3.1M5.5 15.4l3.1 3" />
        </DoodleIcon>
    );
}
