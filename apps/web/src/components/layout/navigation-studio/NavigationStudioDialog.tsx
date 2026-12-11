import { Dialog } from "@strut/ui-web/overlays";
import { useT } from "../../../lib/preferences";
import { LazyNavigationStudio } from "./LazyNavigationStudio";

export interface NavigationStudioDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialTab?: "personal" | "workspace" | undefined;
}

export function NavigationStudioDialog({
  open,
  onOpenChange,
  initialTab,
}: NavigationStudioDialogProps) {
  const { t } = useT();
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      size="lg"
      className="max-w-5xl"
      title={t("navCustom.title")}
      description={t("navCustom.subtitle")}
    >
      {open ? (
        <LazyNavigationStudio
          initialTab={initialTab}
          onClose={() => onOpenChange(false)}
        />
      ) : null}
    </Dialog>
  );
}
