import { AppLayout } from "../../components/layout/AppLayout";
import { ThemeSwitcher } from "../../components/ui/ThemeSwitcher";

export function AppearancePage() {
  return (
    <AppLayout breadcrumb="Appearance">
      <div className="space-y-5">
        <div>
          <h1 className="text-2xl font-bold text-[var(--pp-primary)] font-display">
            Appearance Settings
          </h1>
          <p className="text-sm text-[var(--pp-muted)] mt-1">
            Switch between Light, Dark, or System mode and pick your accent color.
          </p>
        </div>
        <ThemeSwitcher />
      </div>
    </AppLayout>
  );
}
