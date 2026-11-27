import React from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate, useLocation, useParams } from "react-router-dom";
import { WarehouseProvider } from "@/contexts/WarehouseContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { CompanyProvider } from "@/contexts/CompanyContext";
import { ContactsProvider } from "@/contexts/ContactsContext";
import { ProductsProvider } from "@/contexts/ProductsContext";
import { AuthProvider } from "@/contexts/AuthContext";
import { NotificationProvider } from "@/contexts/NotificationContext";
import { TreasuryProvider } from "@/contexts/TreasuryContext";
import { SalesProvider } from "@/contexts/SalesContext";
import { PurchasesProvider } from "@/contexts/PurchasesContext";
import { RHProvider } from "@/contexts/RHContext";
import { AppLayout } from "@/components/layout/AppLayout";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { RoleBasedRoute } from "@/components/RoleBasedRoute";
import { ErrorBoundary } from "@/components/ErrorBoundary";
// Import Settings directly instead of lazy loading to avoid issues
import { Settings } from "./pages/Settings";
import { Login } from "./pages/Login";
import NotFound from "./pages/NotFound";
import { salesDocPath, salesDocTypeFromSlug, SALES_DOC_SLUGS, SalesDocType, DEFAULT_SALES_DOC_TYPE } from "@/lib/sales-routes";
import { settingsPath } from "@/lib/settings-routes";
import { purchaseDocPath, purchaseDocTypeFromSlug, PURCHASE_DOC_SLUGS, PurchaseDocType, DEFAULT_PURCHASE_DOC_TYPE } from "@/lib/purchase-routes";

// /sales has no page of its own: send it to a document type. Older links
// (e.g. saved notifications) used /sales?tab=invoice, so honour ?tab=.
const SalesIndexRedirect = () => {
  const { search } = useLocation();
  const tab = new URLSearchParams(search).get("tab") as SalesDocType | null;
  const type = tab && tab in SALES_DOC_SLUGS ? tab : DEFAULT_SALES_DOC_TYPE;
  return <Navigate to={salesDocPath(type)} replace />;
};

// Unknown /sales/<slug> falls back to the default document type.
const SalesTypeGuard = ({ children }: { children: React.ReactNode }) => {
  const { docType } = useParams();
  if (!salesDocTypeFromSlug(docType)) return <Navigate to={salesDocPath(DEFAULT_SALES_DOC_TYPE)} replace />;
  return <>{children}</>;
};

// /settings has no page of its own: go to the first section.
const SettingsIndexRedirect = () => <Navigate to={settingsPath("company")} replace />;

// Same for purchases: /purchases goes to a document type (honouring ?tab=),
// unknown /purchases/<slug> falls back to the default type.
const PurchasesIndexRedirect = () => {
  const { search } = useLocation();
  const tab = new URLSearchParams(search).get("tab") as PurchaseDocType | null;
  const type = tab && tab in PURCHASE_DOC_SLUGS ? tab : DEFAULT_PURCHASE_DOC_TYPE;
  return <Navigate to={purchaseDocPath(type)} replace />;
};

const PurchasesTypeGuard = ({ children }: { children: React.ReactNode }) => {
  const { docType } = useParams();
  if (!purchaseDocTypeFromSlug(docType)) return <Navigate to={purchaseDocPath(DEFAULT_PURCHASE_DOC_TYPE)} replace />;
  return <>{children}</>;
};

// Pages are loaded on demand so the first load doesn't download every module
// (PDF, Excel, charts...). If a chunk fails to load (e.g. an old tab after a
// redeploy), reload once to fetch the new build instead of showing an error.
const lazyPage = <T extends Record<string, unknown>>(loader: () => Promise<T>, name: keyof T) =>
  React.lazy(() =>
    loader()
      .then((m) => {
        sessionStorage.removeItem("chunk-reload");
        return { default: m[name] as React.ComponentType };
      })
      .catch((err) => {
        if (!sessionStorage.getItem("chunk-reload")) {
          sessionStorage.setItem("chunk-reload", "1");
          window.location.reload();
          return new Promise<never>(() => {});
        }
        throw err;
      })
  );

const Index = lazyPage(() => import("./pages/Index"), "default");
const Inventory = lazyPage(() => import("./pages/Inventory"), "Inventory");
const CRM = lazyPage(() => import("./pages/CRM"), "CRM");
const Purchases = lazyPage(() => import("./pages/Purchases"), "Purchases");
const Sales = lazyPage(() => import("./pages/Sales"), "Sales");
const StockTracking = lazyPage(() => import("./pages/StockTracking"), "StockTracking");
const TaxReports = lazyPage(() => import("./pages/TaxReports"), "TaxReports");
const Treasury = lazyPage(() => import("./pages/Treasury"), "Treasury");
const RHDashboard = lazyPage(() => import("./pages/rh/RHDashboard"), "RHDashboard");
const EmployeeList = lazyPage(() => import("./pages/rh/EmployeeList"), "EmployeeList");
const EmployeeForm = lazyPage(() => import("./pages/rh/EmployeeForm"), "EmployeeForm");
const EmployeeDetail = lazyPage(() => import("./pages/rh/EmployeeDetail"), "EmployeeDetail");
const PayrollList = lazyPage(() => import("./pages/rh/PayrollList"), "PayrollList");
const PayrollForm = lazyPage(() => import("./pages/rh/PayrollForm"), "PayrollForm");
const LeaveManagement = lazyPage(() => import("./pages/rh/LeaveManagement"), "LeaveManagement");
const RegistrePersonnel = lazyPage(() => import("./pages/rh/RegistrePersonnel"), "RegistrePersonnel");
const LivreDePayePage = lazyPage(() => import("./pages/rh/LivreDePayePage"), "LivreDePayePage");
const AttestationsPage = lazyPage(() => import("./pages/rh/AttestationsPage"), "AttestationsPage");

const PageLoader = () => (
  <div className="flex items-center justify-center py-24">
    <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
  </div>
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: true,
      refetchOnReconnect: true,
      retry: 1,
      staleTime: 0, // Data is immediately stale, ensuring fresh data after invalidation
    },
    mutations: {
      retry: 1,
    },
  },
});

// Business data (products, sales, purchases, treasury, RH...) is only loaded
// once the user is signed in, so the login page makes no data requests and
// the data is dropped from memory on logout.
const DataProviders = ({ children }: { children: React.ReactNode }) => (
  <NotificationProvider>
    <ContactsProvider>
      <WarehouseProvider>
        <ProductsProvider>
          <TreasuryProvider>
            <SalesProvider>
              <PurchasesProvider>
                <RHProvider>{children}</RHProvider>
              </PurchasesProvider>
            </SalesProvider>
          </TreasuryProvider>
        </ProductsProvider>
      </WarehouseProvider>
    </ContactsProvider>
  </NotificationProvider>
);

const App = () => (
  <ErrorBoundary>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ThemeProvider>
          <TooltipProvider>
            <CompanyProvider>
                            <Toaster />
                            <Sonner />
                            <BrowserRouter>
                              <Routes>
                                <Route path="/login" element={<Login />} />
                                <Route
                                  path="/*"
                                  element={
                                    <ProtectedRoute>
                                      <DataProviders>
                                      <AppLayout>
                                        <React.Suspense fallback={<PageLoader />}>
                                        <Routes>
                                          <Route path="/" element={<RoleBasedRoute><Index /></RoleBasedRoute>} />
                                          <Route path="/inventory" element={<RoleBasedRoute><Inventory /></RoleBasedRoute>} />
                                          <Route path="/crm" element={<RoleBasedRoute><CRM /></RoleBasedRoute>} />

                                          <Route path="/purchases" element={<RoleBasedRoute><PurchasesIndexRedirect /></RoleBasedRoute>} />
                                          <Route path="/purchases/:docType" element={<RoleBasedRoute><PurchasesTypeGuard><Purchases /></PurchasesTypeGuard></RoleBasedRoute>} />
                                          <Route path="/sales" element={<RoleBasedRoute><SalesIndexRedirect /></RoleBasedRoute>} />
                                          <Route path="/sales/:docType" element={<RoleBasedRoute><SalesTypeGuard><Sales /></SalesTypeGuard></RoleBasedRoute>} />
                                          <Route path="/stock-tracking" element={<RoleBasedRoute><StockTracking /></RoleBasedRoute>} />
                                          <Route path="/tax-reports" element={<RoleBasedRoute><TaxReports /></RoleBasedRoute>} />
                                          <Route path="/treasury" element={<RoleBasedRoute><Treasury /></RoleBasedRoute>} />
                                          <Route path="/settings" element={<RoleBasedRoute><SettingsIndexRedirect /></RoleBasedRoute>} />
                                          <Route path="/settings/:section" element={<RoleBasedRoute><Settings /></RoleBasedRoute>} />
                                          <Route path="/rh" element={<RoleBasedRoute><RHDashboard /></RoleBasedRoute>} />
                                          <Route path="/rh/employes" element={<RoleBasedRoute><EmployeeList /></RoleBasedRoute>} />
                                          <Route path="/rh/employes/nouveau" element={<RoleBasedRoute><EmployeeForm /></RoleBasedRoute>} />
                                          <Route path="/rh/employes/:id" element={<RoleBasedRoute><EmployeeDetail /></RoleBasedRoute>} />
                                          <Route path="/rh/employes/:id/edit" element={<RoleBasedRoute><EmployeeForm /></RoleBasedRoute>} />
                                          <Route path="/rh/paie" element={<RoleBasedRoute><PayrollList /></RoleBasedRoute>} />
                                          <Route path="/rh/paie/generer" element={<RoleBasedRoute><PayrollForm /></RoleBasedRoute>} />
                                          <Route path="/rh/conges" element={<RoleBasedRoute><LeaveManagement /></RoleBasedRoute>} />
                                          <Route path="/rh/registre" element={<RoleBasedRoute><RegistrePersonnel /></RoleBasedRoute>} />
                                          <Route path="/rh/livre-de-paie" element={<RoleBasedRoute><LivreDePayePage /></RoleBasedRoute>} />
                                          <Route path="/rh/attestations" element={<RoleBasedRoute><AttestationsPage /></RoleBasedRoute>} />
                                          <Route path="*" element={<NotFound />} />
                                        </Routes>
                                        </React.Suspense>
                                      </AppLayout>
                                      </DataProviders>
                                    </ProtectedRoute>
                                  }
                                />
                              </Routes>
                            </BrowserRouter>
            </CompanyProvider>
          </TooltipProvider>
        </ThemeProvider>
      </AuthProvider>
    </QueryClientProvider>
  </ErrorBoundary>
);

export default App;
