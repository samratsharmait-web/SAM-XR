import { ReactNode } from "react";
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import { AppProvider, useApp } from "./context/AppContext";
import Shell from "./layouts/Shell";
import Home from "./pages/Home";
import SearchResults from "./pages/SearchResults";
import Auth from "./pages/Auth";
import Dashboard from "./pages/Dashboard";
import ContainerPage from "./pages/ContainerPage";
import Settings from "./pages/Settings";
import NotFound from "./pages/NotFound";
import { Spinner } from "./components/UI";
function Protected({ children }: { children: ReactNode }) {
  const { user, loading } = useApp(),
    location = useLocation();
  if (loading) return <Spinner />;
  return user ? (
    children
  ) : (
    <Navigate
      to="/login"
      state={{ from: location.pathname + location.search }}
      replace
    />
  );
}
export default function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <a href="#main-content" className="skip-link">
          Skip to content
        </a>
        <Routes>
          <Route element={<Shell />}>
            <Route index element={<Home />} />
            <Route path="search" element={<SearchResults />} />
            <Route path="login" element={<Auth />} />
            <Route path="register" element={<Auth register />} />
            <Route
              path="dashboard"
              element={
                <Protected>
                  <Dashboard />
                </Protected>
              }
            />
            <Route
              path="journeys"
              element={
                <Protected>
                  <Dashboard section="journeys" />
                </Protected>
              }
            />
            <Route
              path="saved"
              element={
                <Protected>
                  <Dashboard section="saved" />
                </Protected>
              }
            />
            <Route
              path="journeys/:id"
              element={
                <Protected>
                  <ContainerPage journey />
                </Protected>
              }
            />
            <Route
              path="workspaces/:id"
              element={
                <Protected>
                  <ContainerPage />
                </Protected>
              }
            />
            <Route
              path="profile"
              element={
                <Protected>
                  <Settings profile />
                </Protected>
              }
            />
            <Route path="settings" element={<Settings />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </AppProvider>
    </BrowserRouter>
  );
}
