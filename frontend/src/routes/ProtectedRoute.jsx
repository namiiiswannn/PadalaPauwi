import { Link, Navigate } from "react-router-dom";
import { ShieldAlert } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { getHomeRouteForRole, hasPermission, ROLE_LABELS } from "../utils/permissions";
import { AppLayout } from "../components/layout/AppLayout";

export function AccessDenied() {
  const { user } = useAuth();
  const home = user ? getHomeRouteForRole(user.role) : "/";

  return (
    <AppLayout breadcrumb="Access Denied">
      <div className="max-w-lg mx-auto mt-12 bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg p-8 text-center space-y-4">
        <ShieldAlert className="w-10 h-10 text-red-600 dark:text-red-400 mx-auto" />
        <h1 className="text-xl font-bold text-[var(--pp-primary)] font-display">
          Access denied
        </h1>
        <p className="text-sm text-[var(--pp-muted)]">
          Your role (
          <strong>{user ? ROLE_LABELS[user.role] : "Guest"}</strong>) does not
          have permission to open this page.
        </p>
        <Link
          to={home}
          className="inline-flex px-5 py-2.5 text-xs font-semibold text-white bg-[var(--pp-accent)] rounded-md hover:bg-[var(--pp-accent-hover)]"
        >
          Return to My Workspace
        </Link>
      </div>
    </AppLayout>
  );
}

export function ProtectedRoute({ permission, roles, children }) {
  const { user } = useAuth();
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  if (permission && !hasPermission(user.role, permission)) {
    return <AccessDenied />;
  }
  if (roles && !roles.includes(user.role)) {
    return <AccessDenied />;
  }
  return children;
}
