import { redirect } from 'next/navigation';
import { canAccessModule, getSessionUserAppAccess } from '@/lib/rbac/access';
import { getInventory } from '@/lib/inventory/core/service';
import { InventoryClient } from './InventoryClient';
import { InventoryEntry } from './InventoryEntry';

export async function InventoryPageContent({ view = 'shelf' }: { view?: 'shelf' | 'purchases' | 'usage' | 'price-check' | 'add-stock' | 'add-product' }) {
    const session = await getSessionUserAppAccess();
    if (!session) redirect('/login');
    if (!canAccessModule(session.access, 'inventory')) redirect('/dashboard');
    const data = await getInventory(session.user.id);
    if (view === 'add-stock' || view === 'add-product') return <InventoryEntry mode={view} initialData={data} />;
    return <InventoryClient view={view} initialData={data} canLinkFinance={canAccessModule(session.access, 'finance')} />;
}
