import { Routes, Route } from "react-router-dom";
import Dashboard from "./pages/Dashboard";
import Alerts from "./pages/Alerts";
import ServiceDetail from "./pages/ServiceDetail";
import Sidebar from "./components/layout/Sidebar";
import NewAPI from "./pages/NewAPI";
import NewService from "./pages/NewService";
import Apis from "./pages/Apis";
import Services from "./pages/Services";

// dentro de <Routes>
<Route path="/services" element={<Services />} />
export default function App() {
  return (
    <div className="flex bg-zinc-950 text-white min-h-screen font-mono">
      <Sidebar />
      <div className="flex-1 flex flex-col overflow-hidden">
        <Routes>
          <Route path="/"              element={<Dashboard />} />
          <Route path="/alerts"        element={<Alerts />} />
          <Route path="/apis"          element={<Apis />} />
          <Route path="/services" element={<Services />} />
          <Route path="/apis/new"      element={<NewAPI />} />
          <Route path="/services/new"  element={<NewService />} />
          <Route path="/services/:id"  element={<ServiceDetail />} />
        </Routes>
      </div>
    </div>
  );
}