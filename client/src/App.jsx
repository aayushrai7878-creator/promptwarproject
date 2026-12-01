import { useEffect, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import Layout from "./components/Layout";
import LoginView from "./components/LoginView";
import DashboardPage from "./pages/DashboardPage";
import ClustersPage from "./pages/ClustersPage";
import RepeatTrackerPage from "./pages/RepeatTrackerPage";
import ActionLogPage from "./pages/ActionLogPage";

function loadStoredUser() {
  try {
    const raw = localStorage.getItem("gi_user");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export default function App() {
  const [token, setToken] = useState(() => localStorage.getItem("gi_token") || "");
  const [user, setUser] = useState(() => loadStoredUser());

  useEffect(() => {
    function handleUnauthorized() {
      setToken("");
      setUser(null);
    }
    window.addEventListener("gi:unauthorized", handleUnauthorized);
    return () => window.removeEventListener("gi:unauthorized", handleUnauthorized);
  }, []);

  function handleLoginSuccess(nextToken, nextUser) {
    localStorage.setItem("gi_token", nextToken);
    localStorage.setItem("gi_user", JSON.stringify(nextUser));
    setToken(nextToken);
    setUser(nextUser);
  }

  function handleLogout() {
    localStorage.removeItem("gi_token");
    localStorage.removeItem("gi_user");
    setToken("");
    setUser(null);
  }

  if (!token) {
    return <LoginView onSuccess={handleLoginSuccess} />;
  }

  return (
    <BrowserRouter>
      <Layout user={user} onLogout={handleLogout}>
        <Routes>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/clusters" element={<ClustersPage />} />
          <Route path="/repeats" element={<RepeatTrackerPage />} />
          <Route path="/actions" element={<ActionLogPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Layout>
    </BrowserRouter>
  );
}
