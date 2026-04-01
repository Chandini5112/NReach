import { BrowserRouter as Router, Routes, Route, useLocation } from "react-router-dom";
import Home from "./pages/Home_Page";
import usePwaInstallPrompt from "./usePwaInstallPrompt";
import Login from "./pages/Login_Page";
import SmsTable from "./components/Sms_Table";
import StudentDashboard from "./components/Student_Attendance_Display";
import Parent_Acknowledgement_Receipt from "./components/Parent_Acknowledgement_Receipt";

function AppRoutes() {
  const location = useLocation();

  return (
    <Routes>
      <Route path="/" element={<Login />} />
      <Route path="/home" element={<Home />} />
      <Route
        path="/student-home"
        element={<StudentDashboard phone={location.state?.mobile} />}
      />
      <Route path="/ack/:smsId" element={<Parent_Acknowledgement_Receipt />} />
      <Route path="/trackboard" element={<SmsTable />} />
      <Route path="*" element={<Login />} />
    </Routes>
  );
}

function App() {
  const { showInstallReminder, promptInstall } = usePwaInstallPrompt();
  const location = window.location;

  return (
    <Router>
      {/* PWA Install Reminder Overlay */}
      {showInstallReminder && (
        <div
          style={{
            position: "fixed",
            bottom: 20,
            right: 20,
            padding: 15,
            background: "#2563eb",
            color: "#fff",
            borderRadius: 10,
            boxShadow: "0 4px 12px rgba(0,0,0,0.2)",
            zIndex: 1000,
          }}
        >
          <p>Install this app for a better experience!</p>
          <button
            onClick={promptInstall}
            style={{
              marginTop: 10,
              padding: "8px 12px",
              borderRadius: 6,
              border: "none",
              cursor: "pointer",
              background: "#16a34a",
              color: "#fff",
            }}
          >
            Install
          </button>
        </div>
      )}
      <AppRoutes />
    </Router>
  );
}

export default App;