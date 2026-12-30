import { createRoot } from 'react-dom/client';
import { InventoryClient } from '@/app/inventory/_components/InventoryClient';
import { InventoryEntry } from '@/app/inventory/_components/InventoryEntry';
import { Sidebar } from '@/components/organisms/Sidebar';
import { AccessProvider } from '@/lib/contexts/AccessContext';
import { AlertProvider } from '@/lib/contexts/AlertContext';
import { inventoryRequest } from '@/lib/inventory/core/client';
import type { InventoryData } from '@/lib/types';

async function render() {
    const data = await inventoryRequest<InventoryData>('/api/inventory');
    const path = window.location.pathname.split('/').at(-1);
    const view = path === 'price-check' || path === 'purchases' || path === 'usage' || path === 'quick-action' ? path : 'shelf';
    createRoot(document.getElementById('root')!).render(<AccessProvider access={{
        allowedModules: ['inventory'], canManageAccess: false, overrides: {}, role: 'owner', userId: 'fixture-owner',
        modules: [{ slug: 'inventory', label: 'Inventory', path: '/inventory', icon: 'Package', description: null, enabled: true, isAlwaysAllowed: false, isManaged: true, sortOrder: 86 }],
    }}><AlertProvider><style>{'aside.nav-shell { position: static; height: auto; max-height: none; }'}</style><Sidebar projects={[]} />
        {path === 'add-stock' || path === 'add-product' ? <InventoryEntry initialData={data} mode={path} />
            : <InventoryClient initialData={data} canLinkFinance view={view} />}
    </AlertProvider></AccessProvider>);
}
void render();
