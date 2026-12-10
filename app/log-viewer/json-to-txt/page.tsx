'use client';

import { AppShell } from '@/components/organisms/AppShell';
import { useAccess } from '@/lib/contexts/AccessContext';
import { JsonToTxt } from './_components/JsonToTxt';

export default function JsonToTxtPage() {
    const access = useAccess();
    return <AppShell pageTitle="JSON to TXT"><JsonToTxt key={access?.userId} /></AppShell>;
}
