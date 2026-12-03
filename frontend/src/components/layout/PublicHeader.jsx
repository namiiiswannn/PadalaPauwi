import { Link, useLocation } from "react-router-dom";
import { Ship } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { getHomeRouteForRole } from "../../utils/permissions";
import { ThemeQuickToggle } from "../ui/ThemeSwitcher";

export function PublicHeader() {
  const { user } = useAuth();
  const location = useLocation();

  const dashboardPath = user ? getHomeRouteForRole(user.role) : "/login";

  return (
    <header className="sticky top-0 z-30 bg-[var(--pp-surface)]/95 backdrop-blur border-b border-[var(--pp-line)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        <Link
          to="/"
          className="inline-flex items-center gap-2.5 text-lg font-bold tracking-tight text-[var(--pp-text)] whitespace-nowrap shrink-0 font-display"
        >
          <Ship className="w-5 h-5 text-[var(--pp-accent)] shrink-0" />
          <span>PadalaPauwi</span>
        </Link>

        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[var(--pp-muted)]">
          <a
            href="/#track"
            className={`hover:text-[var(--pp-text)] transition-colors whitespace-nowrap shrink-0 ${
              location.pathname === "/" ? "text-[var(--pp-text)]" : ""
            }`}
          >
            Track Box
          </a>
          <a
            href="/#how-it-works"
            className="hover:text-[var(--pp-text)] transition-colors whitespace-nowrap shrink-0"
          >
            How It Works
          </a>
          <a
            href="/#rates"
            className="hover:text-[var(--pp-text)] transition-colors whitespace-nowrap shrink-0"
          >
            Box Rates
          </a>
          <Link
            to="/register"
            className={`hover:text-[var(--pp-text)] transition-colors whitespace-nowrap shrink-0 ${
              location.pathname === "/register" ? "text-[var(--pp-text)]" : ""
            }`}
          >
            Register
          </Link>
        </nav>

        <div className="flex items-center gap-2.5 shrink-0">
          <ThemeQuickToggle />
          {user ? (
            <Link
              to={dashboardPath}
              className="px-4 py-2 text-xs font-semibold text-white bg-[var(--pp-accent)] rounded-md hover:bg-[var(--pp-accent-hover)] transition-colors whitespace-nowrap shrink-0"
            >
              Open Workspace
            </Link>
          ) : (
            <Link
              to="/login"
              className="px-4 py-2 text-xs font-semibold text-white bg-[var(--pp-accent)] rounded-md hover:bg-[var(--pp-accent-hover)] transition-colors whitespace-nowrap shrink-0"
            >
              Sign In
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
