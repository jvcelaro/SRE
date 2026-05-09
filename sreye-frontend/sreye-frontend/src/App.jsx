import { Routes, Route } from "react-router-dom";
import Dashboard from "./pages/Dashboard";
import Alerts from "./pages/Alerts";
import ServiceDetail from "./pages/ServiceDetail";
import Sidebar from "./components/layout/Sidebar";

export default function App() {
  return (
    <div className="flex bg-zinc-950 text-white min-h-screen font-mono">
      <Sidebar />
      <div className="flex-1 flex flex-col overflow-hidden">
        <Routes>
          <Route path="/"              element={<Dashboard />} />
          <Route path="/alerts"        element={<Alerts />} />
          <Route path="/services/:id"  element={<ServiceDetail />} />
        </Routes>
      </div>
    </div>
  );
}
