import React from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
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

const App = () => (
  <ErrorBoundary>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ThemeProvider>
          <TooltipProvider>
            <NotificationProvider>
              <CompanyProvider>
                <ContactsProvider>
                  <WarehouseProvider>
                    <ProductsProvider>
                      <TreasuryProvider>
                        <SalesProvider>
                          <PurchasesProvider>
                            <RHProvider>
                            <Toaster />
                            <Sonner />
                            <BrowserRouter>
                              <Routes>
                                <Route path="/login" element={<Login />} />
                                <Route
                                  path="/*"
                                  element={
                                    <ProtectedRoute>
                                      <AppLayout>
                                        <React.Suspense fallback={<PageLoader />}>
                                        <Routes>
                                          <Route path="/" element={<RoleBasedRoute><Index /></RoleBasedRoute>} />
                                          <Route path="/inventory" element={<RoleBasedRoute><Inventory /></RoleBasedRoute>} />
                                          <Route path="/crm" element={<RoleBasedRoute><CRM /></RoleBasedRoute>} />

                                          <Route path="/purchases" element={<RoleBasedRoute><Purchases /></RoleBasedRoute>} />
                                          <Route path="/sales" element={<RoleBasedRoute><Sales /></RoleBasedRoute>} />
                                          <Route path="/stock-tracking" element={<RoleBasedRoute><StockTracking /></RoleBasedRoute>} />
                                          <Route path="/tax-reports" element={<RoleBasedRoute><TaxReports /></RoleBasedRoute>} />
                                          <Route path="/treasury" element={<RoleBasedRoute><Treasury /></RoleBasedRoute>} />
                                          <Route path="/settings" element={<RoleBasedRoute><Settings /></RoleBasedRoute>} />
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
                                    </ProtectedRoute>
                                  }
                                />
                              </Routes>
                            </BrowserRouter>
                            </RHProvider>
                          </PurchasesProvider>
                        </SalesProvider>
                      </TreasuryProvider>
                    </ProductsProvider>
                  </WarehouseProvider>
                </ContactsProvider>
              </CompanyProvider>
            </NotificationProvider>
          </TooltipProvider>
        </ThemeProvider>
      </AuthProvider>
    </QueryClientProvider>
  </ErrorBoundary>
);

export default App;
