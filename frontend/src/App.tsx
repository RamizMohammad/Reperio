import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";
import { Layout } from "@/components/Layout";
import { Loading } from "@/components/States";
import HomePage from "@/pages/HomePage";
import ExplorePage from "@/pages/ExplorePage";
import CategoryPage from "@/pages/CategoryPage";
import ProductPage from "@/pages/ProductPage";
import ProblemPage from "@/pages/ProblemPage";
import ManualPage from "@/pages/ManualPage";
import StepPage from "@/pages/StepPage";
import CompletePage from "@/pages/CompletePage";
import SearchPage from "@/pages/SearchPage";
import ContributeNewPage from "@/pages/ContributeNewPage";
import { TroubleshootIndex, TroubleshootRun } from "@/pages/TroubleshootPages";
import { AboutPage, ContributePage, NotFoundPage, SafetyPage } from "@/pages/InfoPages";
import { LoginPage, RegisterPage } from "@/pages/AuthPages";
import {
  DashboardCollections, DashboardCompleted, DashboardContributions, DashboardHistory, DashboardLayout, DashboardOngoing,
  DashboardOverview, DashboardSaved, DashboardSettings,
} from "@/pages/DashboardPages";

// The CMS is only for editors, so it loads on demand.
const AdminLayout = lazy(() => import("@/admin/AdminLayout"));
const AdminOverview = lazy(() => import("@/admin/AdminOverview"));
const AdminManuals = lazy(() => import("@/admin/AdminManuals"));
const ManualEditor = lazy(() => import("@/admin/ManualEditor"));
const AdminCatalog = lazy(() => import("@/admin/AdminCatalog"));
const AdminMediaList = lazy(() => import("@/admin/AdminMedia").then((m) => ({ default: m.AdminMediaList })));
const AdminMediaEditor = lazy(() => import("@/admin/AdminMedia").then((m) => ({ default: m.AdminMediaEditor })));
const AdminMediaUpload = lazy(() => import("@/admin/AdminMedia").then((m) => ({ default: m.AdminMediaUpload })));
const AdminFlowList = lazy(() => import("@/admin/AdminFlows").then((m) => ({ default: m.AdminFlowList })));
const AdminFlowEditor = lazy(() => import("@/admin/AdminFlows").then((m) => ({ default: m.AdminFlowEditor })));
const AdminSubmissions = lazy(() => import("@/admin/AdminSubmissions").then((m) => ({ default: m.AdminSubmissions })));
const AdminUsers = lazy(() => import("@/admin/AdminSubmissions").then((m) => ({ default: m.AdminUsers })));

export default function App() {
  return (
    <Suspense fallback={<Loading />}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<HomePage />} />
          <Route path="explore" element={<ExplorePage />} />
          <Route path="c/:category" element={<CategoryPage />} />
          <Route path="p/:product" element={<ProductPage />} />
          <Route path="problems/:slug" element={<ProblemPage />} />
          <Route path="m/:manual" element={<ManualPage />} />
          <Route path="m/:manual/step/:n" element={<StepPage />} />
          <Route path="m/:manual/complete" element={<CompletePage />} />
          <Route path="troubleshoot" element={<TroubleshootIndex />} />
          <Route path="troubleshoot/:flow" element={<TroubleshootRun />} />
          <Route path="search" element={<SearchPage />} />
          <Route path="safety" element={<SafetyPage />} />
          <Route path="about" element={<AboutPage />} />
          <Route path="contribute" element={<ContributePage />} />
          <Route path="contribute/new" element={<ContributeNewPage />} />
          <Route path="login" element={<LoginPage />} />
          <Route path="register" element={<RegisterPage />} />
          <Route path="dashboard" element={<DashboardLayout />}>
            <Route index element={<DashboardOverview />} />
            <Route path="ongoing" element={<DashboardOngoing />} />
            <Route path="completed" element={<DashboardCompleted />} />
            <Route path="saved" element={<DashboardSaved />} />
            <Route path="history" element={<DashboardHistory />} />
            <Route path="collections" element={<DashboardCollections />} />
            <Route path="contributions" element={<DashboardContributions />} />
            <Route path="settings" element={<DashboardSettings />} />
          </Route>
          <Route path="admin" element={<AdminLayout />}>
            <Route index element={<AdminOverview />} />
            <Route path="manuals" element={<AdminManuals />} />
            <Route path="manuals/new" element={<ManualEditor key="new" />} />
            <Route path="manuals/:slug" element={<ManualEditor />} />
            <Route path="catalog" element={<AdminCatalog />} />
            <Route path="media" element={<AdminMediaList />} />
            <Route path="media/new" element={<AdminMediaEditor key="new" />} />
            <Route path="media/upload" element={<AdminMediaUpload />} />
            <Route path="media/:slug" element={<AdminMediaEditor />} />
            <Route path="flows" element={<AdminFlowList />} />
            <Route path="flows/new" element={<AdminFlowEditor key="new" />} />
            <Route path="flows/:slug" element={<AdminFlowEditor />} />
            <Route path="submissions" element={<AdminSubmissions />} />
            <Route path="users" element={<AdminUsers />} />
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
