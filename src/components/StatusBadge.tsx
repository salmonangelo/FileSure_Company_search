import {
  AlertTriangle,
  CheckCircle2,
  GitMerge,
  PauseCircle,
  XCircle,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { CompanyStatus } from "../contracts/search";

export interface StatusBadgeProps {
  status: CompanyStatus;
  size?: "sm" | "md";
  className?: string;
}

interface StatusStyleConfig {
  icon: LucideIcon;
  classes: string;
  iconClass: string;
}

const STATUS_STYLE_MAP: Readonly<Record<CompanyStatus, StatusStyleConfig>> = {
  Active: {
    icon: CheckCircle2,
    classes: "bg-emerald-50 text-emerald-800 border-emerald-200",
    iconClass: "text-emerald-700",
  },
  "Strike Off": {
    icon: XCircle,
    classes: "bg-rose-50 text-rose-800 border-rose-200",
    iconClass: "text-rose-700",
  },
  Dormant: {
    icon: PauseCircle,
    classes: "bg-amber-50 text-amber-900 border-amber-200",
    iconClass: "text-amber-700",
  },
  "Under Liquidation": {
    icon: AlertTriangle,
    classes: "bg-red-50 text-red-800 border-red-200",
    iconClass: "text-red-700",
  },
  Amalgamated: {
    icon: GitMerge,
    classes: "bg-sky-50 text-slate-800 border-sky-200",
    iconClass: "text-sky-700",
  },
};

export function StatusBadge({
  status,
  size = "md",
  className = "",
}: StatusBadgeProps) {
  const config = STATUS_STYLE_MAP[status];
  const Icon = config.icon;
  const sizeClasses =
    size === "sm"
      ? "px-2 py-0.5 text-[11px] gap-1"
      : "px-2.5 py-1 text-xs gap-1.5";
  const iconSize = size === "sm" ? 12 : 13;

  return (
    <span
      className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full border font-medium leading-none ${sizeClasses} ${config.classes} ${className}`}
    >
      <Icon
        size={iconSize}
        strokeWidth={2}
        className={`shrink-0 ${config.iconClass}`}
        aria-hidden="true"
      />
      <span>{status}</span>
    </span>
  );
}
