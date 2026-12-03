import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { ThemeProvider } from "./context/ThemeContext";
import { UndoProvider } from "./context/UndoContext";
import { ProtectedRoute } from "./routes/ProtectedRoute";
import { PublicTrackingPage } from "./pages/public/PublicTrackingPage";
import { LoginPage } from "./pages/public/LoginPage";
import { RegisterPage } from "./pages/public/RegisterPage";
import { AppearancePage } from "./pages/public/AppearancePage";
import { ClientDashboardPage } from "./pages/client/ClientDashboardPage";
import { ClientBookPage } from "./pages/client/ClientBookPage";
import { ClientBoxesPage } from "./pages/client/ClientBoxesPage";
import { ClientRecipientsPage } from "./pages/client/ClientRecipientsPage";
import { ClientPaymentsPage } from "./pages/client/ClientPaymentsPage";
import { ClientSettingsPage } from "./pages/client/ClientSettingsPage";
import { RoleDashboardPage } from "./pages/dashboard/RoleDashboardPage";
import { BoxesListPage } from "./pages/boxes/BoxesListPage";
import { BatchesListPage } from "./pages/batches/BatchesListPage";
import { PaymentsPage } from "./pages/payments/PaymentsPage";
import { ActivityLogsPage } from "./pages/logs/ActivityLogsPage";
import { UsersManagePage } from "./pages/users/UsersManagePage";
import { ReportsPage } from "./pages/reports/ReportsPage";

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <UndoProvider>
          <BrowserRouter>
          <Routes>
            <Route path="/" element={<PublicTrackingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />

            <Route
              path="/client/dashboard"
              element={
                <ProtectedRoute roles={["client"]}>
                  <ClientDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/client/book"
              element={
                <ProtectedRoute permission="bookings.create">
                  <ClientBookPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/client/boxes"
              element={
                <ProtectedRoute roles={["client"]}>
                  <ClientBoxesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/client/recipients"
              element={
                <ProtectedRoute permission="recipients.manage_own">
                  <ClientRecipientsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/client/payments"
              element={
                <ProtectedRoute permission="payments.submit_own">
                  <ClientPaymentsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/client/settings"
              element={
                <ProtectedRoute roles={["client"]}>
                  <ClientSettingsPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="/dashboard"
              element={
                <ProtectedRoute
                  roles={["admin", "pickup_staff", "shipment_staff", "delivery_staff", "payment_staff"]}
                >
                  <RoleDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/boxes"
              element={
                <ProtectedRoute permission="boxes.view">
                  <BoxesListPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/batches"
              element={
                <ProtectedRoute permission="batches.manage">
                  <BatchesListPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/payments"
              element={
                <ProtectedRoute permission="payments.view">
                  <PaymentsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/logs"
              element={
                <ProtectedRoute
                  roles={["admin", "pickup_staff", "shipment_staff", "delivery_staff", "payment_staff"]}
                >
                  <ActivityLogsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/users"
              element={
                <ProtectedRoute permission="users.manage">
                  <UsersManagePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/reports"
              element={
                <ProtectedRoute permission="reports.view">
                  <ReportsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/appearance"
              element={
                <ProtectedRoute>
                  <AppearancePage />
                </ProtectedRoute>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          </BrowserRouter>
        </UndoProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
