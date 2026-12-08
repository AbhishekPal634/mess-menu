import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Analytics } from "@vercel/analytics/react";
import MenuPage from "./pages/MenuPage";

const MessLogin = lazy(() => import("./pages/MessLogin"));
const MessDashboard = lazy(() => import("./pages/MessDashboard"));
const NotFoundPage = lazy(() => import("./pages/NotFoundPage"));
const ProtectedRoute = lazy(() => import("./components/ProtectedRoute"));

function App() {
  return (
    <>
      <BrowserRouter>
        <Suspense
          fallback={
            <div className="min-h-screen flex items-center justify-center bg-[#ECDFCB]" />
          }
        >
          <Routes>
            {/* Public Routes */}
            <Route path="/" element={<MenuPage />} />
            <Route path="/mess/login" element={<MessLogin />} />

            {/* Protected Route for MessDashboard */}
            <Route element={<ProtectedRoute />}>
              <Route path="/mess/dashboard" element={<MessDashboard />} />
            </Route>

            {/* 404 Route - This should always be last */}
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
      <Analytics />
    </>
  );
}

export default App;
