import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  Users,
  FileText,
  ShoppingCart,
  TrendingUp,
  BarChart3,
  FileSpreadsheet,
  Settings,
  Building2,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  User,
  Wallet,
  UserRound,
  ClipboardList,
  BookOpen,
  CalendarDays,
  ScrollText,
  BookMarked,
  Award,
  ArrowRightLeft,
  Receipt,
  Calculator,
  FileX,
  FileCheck,
} from 'lucide-react';
import { salesDocPath } from '@/lib/sales-routes';
import { purchaseDocPath } from '@/lib/purchase-routes';
import { cn } from '@/lib/utils';
import { useState, useEffect } from 'react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useAuth } from '@/contexts/AuthContext';
import { useCompany } from '@/contexts/CompanyContext';
import { useTranslation } from 'react-i18next';



const getRhSubItems = (t: (key: string) => string) => [
  { name: t('nav.rhDashboard'),       href: '/rh',              icon: LayoutDashboard },
  { name: t('nav.employees'),         href: '/rh/employes',     icon: UserRound },
  { name: t('nav.payroll'),           href: '/rh/paie',         icon: FileText },
  { name: t('nav.leaves'),            href: '/rh/conges',       icon: CalendarDays },
  { name: t('nav.personnelRegister'), href: '/rh/registre',     icon: ClipboardList },
  { name: t('nav.payrollBook'),       href: '/rh/livre-de-paie',icon: BookMarked },
  { name: t('nav.attestations'),      href: '/rh/attestations', icon: Award },
];

const getSalesSubItems = (t: (key: string) => string) => [
  { name: t('documents.deliveryNote'), href: salesDocPath('delivery_note'), icon: Package },
  { name: t('documents.divers'),       href: salesDocPath('divers'),        icon: FileText },
  { name: 'Prélèvement',               href: salesDocPath('prelevement'),   icon: ArrowRightLeft },
  { name: t('documents.invoice'),      href: salesDocPath('invoice'),       icon: Receipt },
  { name: t('documents.estimate'),     href: salesDocPath('estimate'),      icon: Calculator },
  { name: t('documents.creditNote'),   href: salesDocPath('credit_note'),   icon: FileX },
  { name: t('documents.statement'),    href: salesDocPath('statement'),     icon: FileCheck },
];

const getPurchaseSubItems = (t: (key: string) => string) => [
  { name: t('documents.purchaseOrder'),   href: purchaseDocPath('purchase_order'), icon: ShoppingCart },
  { name: t('documents.deliveryNote'),    href: purchaseDocPath('delivery_note'),  icon: Package },
  { name: t('documents.purchaseInvoice'), href: purchaseDocPath('invoice'),        icon: Receipt },
  { name: t('documents.statement'),       href: purchaseDocPath('statement'),      icon: FileCheck },
];

type Role = 'admin' | 'manager' | 'accountant' | 'staff';
type SubItem = { name: string; href: string; icon: typeof Package };
type NavItem = { name: string; href: string; icon: typeof Package; roles: Role[]; subItems?: SubItem[] };
type NavSection = { key: string; title?: string; items: NavItem[] };

// Sidebar layout: titled sections, each item visible only to the listed roles.
// A section whose items are all hidden for the user's role is not shown.
const getNavSections = (t: (key: string) => string): NavSection[] => [
  {
    key: 'home',
    items: [
      { name: t('nav.dashboard'), href: '/', icon: LayoutDashboard, roles: ['admin', 'manager', 'accountant', 'staff'] },
    ],
  },
  {
    key: 'stock',
    title: t('nav.sectionStock'),
    items: [
      { name: t('nav.allItems'), href: '/inventory', icon: Package, roles: ['admin', 'manager', 'staff'] },
      { name: t('nav.newStocksIn'), href: '/stock-tracking', icon: BarChart3, roles: ['admin', 'manager', 'staff'] },
    ],
  },
  {
    key: 'commercial',
    title: t('nav.sectionCommercial'),
    items: [
      { name: t('nav.sales'), href: '/sales', icon: TrendingUp, roles: ['admin', 'manager'], subItems: getSalesSubItems(t) },
      { name: t('nav.purchase'), href: '/purchases', icon: ShoppingCart, roles: ['admin', 'manager'], subItems: getPurchaseSubItems(t) },
      { name: t('nav.crm'), href: '/crm', icon: Users, roles: ['admin', 'manager'] },
    ],
  },
  {
    key: 'finance',
    title: t('nav.sectionFinance'),
    items: [
      { name: t('nav.treasury'), href: '/treasury', icon: Wallet, roles: ['admin', 'manager', 'accountant'] },
      { name: t('nav.report'), href: '/tax-reports', icon: FileSpreadsheet, roles: ['admin', 'manager', 'accountant'] },
    ],
  },
  {
    key: 'hr',
    title: t('nav.sectionHR'),
    items: [
      { name: t('nav.rh'), href: '/rh', icon: UserRound, roles: ['admin', 'manager', 'accountant'], subItems: getRhSubItems(t) },
    ],
  },
  {
    key: 'system',
    title: t('nav.sectionSystem'),
    items: [
      { name: t('nav.settings'), href: '/settings', icon: Settings, roles: ['admin', 'manager'] },
    ],
  },
];

const GROUP_ROOTS = ['/sales', '/purchases', '/rh'];

export const AppSidebar = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [collapsed, setCollapsed] = useState(false);
  // Which groups (Ventes, Achats, RH) are expanded, keyed by their href
  const [groupOpen, setGroupOpen] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(GROUP_ROOTS.map(root => [root, location.pathname.startsWith(root)]))
  );
  const toggleGroup = (root: string) => setGroupOpen(o => ({ ...o, [root]: !o[root] }));

  // Open the group when arriving on one of its pages (e.g. from a notification)
  useEffect(() => {
    const root = GROUP_ROOTS.find(r => location.pathname.startsWith(r));
    if (root) setGroupOpen(o => (o[root] ? o : { ...o, [root]: true }));
  }, [location.pathname]);
  const { user: authUser } = useAuth();
  const { companyInfo } = useCompany();

  const companyName = companyInfo.name || 'My Store';
  const companyLogo = companyInfo.logo;

  // Filter navigation based on user role
  const userRole = authUser?.role || 'staff';
  const sections = getNavSections(t)
    .map(section => ({ ...section, items: section.items.filter(item => item.roles.includes(userRole as Role)) }))
    .filter(section => section.items.length > 0);

  const displayName = authUser?.name || 'User';
  const displayRole = authUser?.role || 'staff';

  return (
    <aside
      className={cn(
        "h-screen bg-primary flex flex-col transition-all duration-300 relative",
        collapsed ? "w-16" : "w-56"
      )}
    >
      {/* Logo */}
      <div className={cn("h-16 flex items-center min-w-0 relative", collapsed ? "justify-center px-2" : "justify-between px-4")}>
        {!collapsed && (
          <div className="flex items-center gap-2 min-w-0 flex-1 overflow-hidden">
            {companyLogo ? (
              <div className="w-8 h-8 rounded-lg overflow-hidden flex items-center justify-center bg-white/10 flex-shrink-0">
                <img
                  src={companyLogo}
                  alt={companyName}
                  className="w-full h-full object-contain p-0.5"
                />
              </div>
            ) : (
              <div className="w-8 h-8 rounded-lg bg-warning flex items-center justify-center flex-shrink-0">
                <Package className="w-5 h-5 text-white" />
              </div>
            )}
            <span
              className={cn(
                "font-heading font-bold text-primary-foreground leading-tight truncate min-w-0 flex-1 block",
                companyName.length > 25 ? "text-xs" : companyName.length > 18 ? "text-sm" : "text-base"
              )}
              title={companyName}
            >
              {companyName}
            </span>
          </div>
        )}
        {collapsed && (
          <div className="relative group">
            {companyLogo ? (
              <div className="w-8 h-8 rounded-lg overflow-hidden flex items-center justify-center bg-white/10">
                <img
                  src={companyLogo}
                  alt={companyName}
                  className="w-full h-full object-contain p-0.5"
                />
              </div>
            ) : (
              <div className="w-8 h-8 rounded-lg bg-warning flex items-center justify-center">
                <Package className="w-5 h-5 text-white" />
              </div>
            )}
            <span className="absolute left-full ml-2 px-2 py-1 bg-popover text-popover-foreground text-xs rounded shadow-lg opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity whitespace-nowrap z-50">
              {companyName}
            </span>
          </div>
        )}
        <button
          onClick={() => setCollapsed(!collapsed)}
          className={cn(
            "w-6 h-6 rounded-full bg-primary-foreground/20 flex items-center justify-center text-primary-foreground hover:bg-primary-foreground/30 transition-colors z-10",
            collapsed ? "absolute top-2 right-1" : "flex-shrink-0"
          )}
        >
          {collapsed ? (
            <ChevronRight className="w-4 h-4" />
          ) : (
            <ChevronLeft className="w-4 h-4" />
          )}
        </button>
      </div>

      {/* Navigation, grouped into titled sections */}
      <nav className="flex-1 py-3 overflow-y-auto scrollbar-hide">
        {sections.map((section, sectionIndex) => (
          <div key={section.key} className={cn(collapsed ? "px-2" : "px-3", sectionIndex > 0 && "mt-4")}>
            {section.title && (
              collapsed ? (
                <div className="mx-1 mb-2 border-t border-primary-foreground/15" />
              ) : (
                <p className="px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-primary-foreground/45 select-none">
                  {section.title}
                </p>
              )
            )}
            <div className="space-y-1">
              {section.items.map((item) => {
                const tooltip = collapsed && (
                  <span className="absolute left-full ml-2 px-2 py-1 bg-popover text-popover-foreground text-xs rounded shadow-lg opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity whitespace-nowrap z-50">
                    {item.name}
                  </span>
                );

                // Group with sub-pages (Ventes, Achats, RH)
                if (item.subItems) {
                  const open = groupOpen[item.href];
                  const groupActive = location.pathname.startsWith(item.href);
                  return (
                    <div key={item.href}>
                      <button
                        onClick={() => { if (collapsed) navigate(item.href); else toggleGroup(item.href); }}
                        title={collapsed ? item.name : undefined}
                        className={cn(
                          "flex items-center rounded-lg text-sm font-medium transition-all duration-200 w-full relative group",
                          collapsed ? "justify-center px-2 py-2.5" : "gap-3 px-3 py-2.5",
                          groupActive
                            ? "bg-primary-foreground text-primary shadow-sm"
                            : "text-primary-foreground/70 hover:text-primary-foreground hover:bg-primary-foreground/10"
                        )}
                      >
                        <item.icon className="flex-shrink-0 w-5 h-5" />
                        {!collapsed && (
                          <>
                            <span className="flex-1 text-left truncate">{item.name}</span>
                            <ChevronDown className={cn("w-4 h-4 transition-transform duration-200", open && "rotate-180")} />
                          </>
                        )}
                        {tooltip}
                      </button>

                      {!collapsed && open && (
                        <div className="mt-1 ml-3 space-y-0.5 border-l border-primary-foreground/20 pl-3">
                          {item.subItems.map(sub => {
                            const subActive = location.pathname === sub.href ||
                              (sub.href !== item.href && location.pathname.startsWith(sub.href + '/'));
                            return (
                              <NavLink
                                key={sub.href}
                                to={sub.href}
                                className={cn(
                                  "flex items-center gap-2 px-2 py-1.5 rounded text-xs font-medium transition-all duration-200",
                                  subActive
                                    ? "bg-primary-foreground text-primary"
                                    : "text-primary-foreground/60 hover:text-primary-foreground hover:bg-primary-foreground/10"
                                )}
                              >
                                <sub.icon className="w-3.5 h-3.5 flex-shrink-0" />
                                <span className="truncate">{sub.name}</span>
                              </NavLink>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                }

                // Plain link
                const isActive = location.pathname === item.href;
                return (
                  <NavLink
                    key={item.href}
                    to={item.href}
                    title={collapsed ? item.name : undefined}
                    className={cn(
                      "flex items-center rounded-lg text-sm font-medium transition-all duration-200 relative group",
                      collapsed ? "justify-center px-2 py-2.5 w-full" : "gap-3 px-3 py-2.5",
                      isActive
                        ? "bg-primary-foreground text-primary shadow-sm"
                        : "text-primary-foreground/70 hover:text-primary-foreground hover:bg-primary-foreground/10"
                    )}
                  >
                    <item.icon className="flex-shrink-0 w-5 h-5" />
                    {!collapsed && <span className="truncate">{item.name}</span>}
                    {tooltip}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* User Section */}
      <div className={cn("border-t border-primary-foreground/20", collapsed ? "p-2" : "p-3")}>
        {collapsed ? (
          <div className="relative group flex justify-center">
            <Avatar className="w-8 h-8 border-2 border-primary-foreground/20">
              <AvatarImage src={companyLogo || undefined} alt={displayName} />
              <AvatarFallback className="bg-primary-foreground/20 text-primary-foreground">
                <User className="w-4 h-4" />
              </AvatarFallback>
            </Avatar>
            <span className="absolute left-full ml-2 px-2 py-1 bg-popover text-popover-foreground text-xs rounded shadow-lg opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity whitespace-nowrap z-50">
              <div>{displayName}</div>
              <div className="text-muted-foreground capitalize">{displayRole}</div>
            </span>
          </div>
        ) : (
          <div className="flex items-center gap-3 px-3 py-2 rounded-lg text-primary-foreground/80">
            <Avatar className="w-8 h-8 border-2 border-primary-foreground/20 flex-shrink-0">
              <AvatarImage src={companyLogo || undefined} alt={displayName} />
              <AvatarFallback className="bg-primary-foreground/20 text-primary-foreground">
                <User className="w-4 h-4" />
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-primary-foreground truncate">{displayName}</p>
              <p className="text-xs text-primary-foreground/60 truncate capitalize">{displayRole}</p>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
