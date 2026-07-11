// @ts-ignore: JSX files without type declarations
import Login from "./pages/login";
// @ts-ignore: JSX files without type declarations
import Register from "./pages/register";
// @ts-ignore: JSX files without type declarations
import WriterDashboard from "./pages/writerdashboard";
// @ts-ignore: JSX files without type declarations
import EditorDashboard from "./pages/editordashboard";
// @ts-ignore: JSX files without type declarations
import Feedback from "./pages/feedback";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { useEffect, useState } from "react";

function DashboardWrapper() {
  const [role, setRole] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const user = JSON.parse(localStorage.getItem("user") || "{}");
    let userRole = user.role;
    // Fallback: if role is missing, check email pattern
    if (!userRole && user.email) {
      if (user.email.toLowerCase().includes("editor")) {
        userRole = "editor";
      } else {
        userRole = "writer";
      }
    }
    setRole(userRole || "writer");
    setLoading(false);
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#faf8f5]">
        <div className="text-sm font-semibold text-[#785131] animate-pulse">Loading dashboard...</div>
      </div>
    );
  }

  if (role === "editor") {
    return <EditorDashboard />;
  }
  
  return <WriterDashboard />;
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/dashboard" element={<DashboardWrapper />} />
        <Route path="/editor-dashboard" element={<EditorDashboard />} />
        <Route path="/feedback" element={<Feedback />} />
        {/* Wildcard redirect to handle page-not-found errors */}
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
