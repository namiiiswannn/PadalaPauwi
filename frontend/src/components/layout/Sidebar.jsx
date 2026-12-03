import { Link, NavLink, useNavigate } from "react-router-dom";
import {
  BarChart3,
  Boxes,
  ClipboardList,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Package,
  Palette,
  PlusCircle,
  Search,
  Ship,
  Users,
  X,
} from "lucide-react";
import avatarLeadImg from "../../assets/avatar_operations_lead_1795923863855.jpg";
import { useAuth } from "../../context/AuthContext";
import { getHomeRouteForRole, hasPermission, ROLE_LABELS } from "../../utils/permissions";

function buildMenu(role) {
  if (role === "client") {
    return [
      { to: "/client/dashboard", label: "My Dashboard", icon: LayoutDashboard },
      { to: "/client/book", label: "Book Boxes", icon: PlusCircle },
      { to: "/client/boxes", label: "My Bookings & Boxes", icon: Package },
      { to: "/client/recipients", label: "My Recipients", icon: Users },
      { to: "/client/payments", label: "Submit Payment", icon: CreditCard },
      { to: "/appearance", label: "Appearance", icon: Palette },
    ];
  }

  const items = [{ to: "/dashboard", label: "Dashboard", icon: LayoutDashboard }];

  if (hasPermission(role, "boxes.view")) {
    items.push({ to: "/boxes", label: "Boxes", icon: Package });
  }
  if (hasPermission(role, "batches.view") && role !== "delivery_staff") {
    items.push({ to: "/batches", label: "Batches", icon: Boxes });
  }
  if (hasPermission(role, "payments.view")) {
    items.push({ to: "/payments", label: "Payments", icon: CreditCard });
  }
  if (hasPermission(role, "logs.view_all") || hasPermission(role, "logs.view_own")) {
    items.push({
      to: "/logs",
      label: role === "admin" ? "Activity Logs" : "My Activity",
      icon: ClipboardList,
    });
  }
  if (hasPermission(role, "reports.view")) {
    items.push({ to: "/reports", label: "Reports", icon: BarChart3 });
  }
  if (hasPermission(role, "users.manage")) {
    items.push({ to: "/users", label: "Users & Staff", icon: Users });
  }

  items.push({ to: "/appearance", label: "Appearance", icon: Palette });
  return items;
}

export function Sidebar({ onClose }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  if (!user) return null;

  const menu = buildMenu(user.role);
  const home = getHomeRouteForRole(user.role);

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <div className="flex flex-col h-full bg-[var(--pp-nav-bg)] text-[var(--pp-nav-text)]">
      <div className="h-16 px-5 flex items-center justify-between border-b border-white/10 shrink-0">
        <Link
          to={home}
          onClick={onClose}
          className="inline-flex items-center gap-2.5 text-base font-bold tracking-tight text-white font-display"
        >
          <Ship className="w-5 h-5 text-[var(--pp-primary)] shrink-0" />
          <span>PadalaPauwi</span>
        </Link>
        {onClose && (
          <button
            onClick={onClose}
            className="lg:hidden p-1.5 text-slate-300 hover:text-white"
            aria-label="Close sidebar"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      <div className="px-5 pt-5 pb-2 text-[11px] font-medium text-slate-400">
        {ROLE_LABELS[user.role]}
      </div>

      <nav className="flex-1 px-3 space-y-1 overflow-y-auto">
        {menu.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={onClose}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? "bg-[var(--pp-accent)] text-white"
                    : "text-slate-300 hover:bg-white/10 hover:text-white"
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}

        <div className="pt-4 mt-4 border-t border-white/10">
          <Link
            to="/"
            onClick={onClose}
            className="flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium text-slate-300 hover:bg-white/10 hover:text-white"
          >
            <Search className="w-4 h-4 shrink-0" />
            <span>Public Tracking</span>
          </Link>
        </div>
      </nav>

      <div className="p-4 border-t border-white/10 bg-black/20 flex items-center gap-3">
        <img
          src={avatarLeadImg}
          alt={user.name || "User avatar"}
          className="w-9 h-9 rounded-md object-cover border border-white/20 shrink-0"
        />
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold text-white truncate">{user.name}</div>
          <div className="text-xs text-slate-400 truncate">
            {ROLE_LABELS[user.role]}
          </div>
        </div>
        <button
          onClick={handleLogout}
          title="Sign out"
          aria-label="Sign out"
          className="p-2 text-slate-300 hover:text-white hover:bg-white/10 rounded-md"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
