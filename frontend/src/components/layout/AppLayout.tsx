import { ReactNode, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { AppSidebar } from './AppSidebar';
import { TopHeader } from './TopHeader';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';

import { StockMonitor } from '@/components/notifications/StockMonitor';
import { BusinessMonitors } from '@/components/notifications/BusinessMonitors';

interface AppLayoutProps {
  children: ReactNode;
}

/**
 * Phones and tablets (< lg, as in EvoRiad): the menu is a drawer opened from the header, so pages use the
 * full screen width. Laptops and up: the menu stays on the left.
 */
export const AppLayout = ({ children }: AppLayoutProps) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname } = useLocation();

  // Close the drawer once a page is chosen
  useEffect(() => setMenuOpen(false), [pathname]);

  return (
    <div className="flex h-[100dvh] w-full bg-background overflow-hidden">
      <StockMonitor />
      <BusinessMonitors />
      <div className="hidden lg:flex">
        <AppSidebar />
      </div>
      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent side="left" className="w-72 max-w-[85vw] p-0 lg:hidden" aria-describedby={undefined}>
          <SheetTitle className="sr-only">Menu</SheetTitle>
          <AppSidebar mobile />
        </SheetContent>
      </Sheet>
      <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
        <TopHeader onMenuClick={() => setMenuOpen(true)} />
        <main className="flex-1 overflow-y-auto overflow-x-hidden bg-section p-[var(--space-page)]">
          {children}
        </main>
      </div>
    </div>
  );
};
