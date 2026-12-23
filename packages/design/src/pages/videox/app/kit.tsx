import { CheckIcon, type LucideIcon } from "lucide-react";
import { motion } from "motion/react";
import {
  type CSSProperties,
  type MouseEvent,
  type ReactNode,
  useEffect,
  useId,
  useState,
} from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../components/ui/select";
import { Switch } from "../../../components/ui/switch";
import { cn } from "../../../lib/utils";
import { TipButton } from "../ui";
import { type Project, photo } from "./data";

export const CAPTION_FONTS = {
  宋体: '"Songti SC", "STSongti-SC-Regular", "Noto Serif SC", serif',
  苹方: '"PingFang SC", -apple-system, sans-serif',
  楷体: '"Kaiti SC", "STKaiti", serif',
} as const;
export type CaptionFont = keyof typeof CAPTION_FONTS;

export function IconBtn({
  label,
  icon: Icon,
  onClick,
  active,
  text,
  size = "md",
  side = "bottom",
}: {
  label: string;
  icon: LucideIcon;
  onClick?: () => void;
  active?: boolean;
  /** Visible caption next to the icon, for tools that are not self-explanatory. */
  text?: string;
  size?: "sm" | "md";
  side?: "top" | "bottom" | "left" | "right";
}) {
  const isSm = size === "sm";
  return (
    <TipButton
      label={label}
      side={side}
      onClick={onClick}
      className={cn(
        "vx-press-icon gap-1.5",
        isSm
          ? cn("h-6 rounded-(--r-sm) text-[11.5px]", text ? "px-2" : "w-6")
          : cn("h-7 rounded-(--r) text-[12px]", text ? "px-2" : "w-7"),
        active
          ? "bg-(--fg)/[0.1] text-(--fg)"
          : "text-(--fg)/65 hover:bg-(--fg)/[0.06] hover:text-(--fg)",
      )}
    >
      <>
        <Icon className={isSm ? "size-3" : "size-3.5"} strokeWidth={1.8} />
        {text ? <span>{text}</span> : null}
      </>
    </TipButton>
  );
}

const BTN_SIZE_CLS = {
  sm: "h-6 gap-1 rounded-(--r-sm) px-2 text-[11.5px]",
  md: "h-7 gap-1.5 rounded-(--r) px-2.5 text-[12px]",
  lg: "h-8 gap-1.5 rounded-(--r) px-3.5 text-[12.5px]",
} as const;

export function Btn({
  children,
  onClick,
  primary,
  danger,
  dangerSolid,
  size = "md",
  className,
}: {
  children: ReactNode;
  onClick?: () => void;
  primary?: boolean;
  danger?: boolean;
  dangerSolid?: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "vx-press inline-flex shrink-0 items-center justify-center font-medium whitespace-nowrap transition-colors outline-none focus-visible:shadow-[0_0_0_3px_var(--accent-ring)]",
        BTN_SIZE_CLS[size],
        primary
          ? "bg-(--primary) text-(--primary-fg) hover:brightness-105"
          : dangerSolid
            ? "bg-[#D13A30] text-white shadow-[0_1px_1.5px_rgba(209,58,48,0.2)] hover:bg-[#BC3229] dark:bg-[#DC443A] dark:hover:bg-[#E65248]"
            : cn(
                "bg-(--btn) hover:bg-(--btn-hover)",
                danger ? "text-(--danger)" : "text-(--fg)/90",
              ),
        className,
      )}
    >
      {children}
    </button>
  );
}

export function NativeSelect({
  value,
  options,
  onChange,
  className,
}: {
  value: string;
  options: readonly string[];
  onChange?: (v: string) => void;
  className?: string;
}) {
  return (
    <Select
      value={value}
      onValueChange={(next) => {
        if (next) onChange?.(next);
      }}
    >
      <SelectTrigger
        size="sm"
        className={cn(
          "h-7 w-full min-w-0 rounded-(--r) border-0 bg-(--btn) px-2.5 text-[12px] text-(--fg)/90 hover:bg-(--btn-hover) focus-visible:ring-2 focus-visible:ring-(--accent-ring) dark:bg-(--btn) dark:hover:bg-(--btn-hover) [&_svg]:size-3 [&_svg]:text-(--fg)/45",
          className,
        )}
      >
        <SelectValue className="truncate">{value}</SelectValue>
      </SelectTrigger>
      <SelectContent
        alignItemWithTrigger={false}
        className="rounded-(--r-lg) bg-(--menu) p-1 text-[12px] text-(--fg) shadow-xl ring-1 ring-(--hair)"
      >
        {options.map((o) => (
          <SelectItem
            key={o}
            value={o}
            className="rounded-(--r-sm) py-1.5 pr-7 pl-2 text-[12px] text-(--fg)/90 focus:bg-(--sel) focus:text-(--fg)"
          >
            {o}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function Toggle({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <Switch
      checked={checked}
      onCheckedChange={(v) => onChange(Boolean(v))}
      className="h-[18px] w-[30px] data-checked:bg-(--accent-strong) data-unchecked:bg-(--track) [&_[data-slot=switch-thumb]]:size-[14px] [&_[data-slot=switch-thumb]]:bg-white! [&_[data-slot=switch-thumb]]:shadow-[0_1px_2px_rgba(0,0,0,0.3)]"
    />
  );
}

export function Seg<T extends string>({
  value,
  options,
  onChange,
  full,
  renderLabel,
}: {
  value: T;
  options: readonly T[];
  onChange: (v: T) => void;
  full?: boolean;
  renderLabel?: (v: T) => string;
}) {
  const segId = useId();
  return (
    <div className={cn("flex h-7 rounded-(--r) bg-(--well) p-[2px]", full && "w-full")}>
      {options.map((o) => {
        const selected = value === o;
        return (
          <button
            key={o}
            type="button"
            onClick={() => onChange(o)}
            className={cn(
              "relative flex-1 rounded-(--r-sm) px-2.5 text-[12px] whitespace-nowrap transition-colors duration-(--motion-hover-in) ease-(--motion-ease)",
              selected ? "text-(--fg)" : "text-(--fg)/55 hover:text-(--fg)/85",
            )}
          >
            {selected ? (
              <motion.span
                layoutId={`vx-seg-${segId}`}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                className="absolute inset-0 rounded-(--r-sm) bg-(--seg-on) shadow-(--seg-shadow)"
              />
            ) : null}
            <span className="relative z-10">{renderLabel ? renderLabel(o) : o}</span>
          </button>
        );
      })}
    </div>
  );
}

export function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
}) {
  return (
    <div className="grid grid-cols-[104px_minmax(0,1fr)] items-center gap-2 py-[5px]">
      <span className="text-[12px] text-(--fg)/50">{label}</span>
      <div className="flex min-w-0 items-center gap-2">
        {children}
        {hint ? (
          <span className="shrink-0 text-[11px] text-(--fg)/35 tabular-nums">{hint}</span>
        ) : null}
      </div>
    </div>
  );
}

export function Group({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <section className="border-b border-(--line) px-3.5 py-3.5">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-[11.5px] font-medium text-(--fg)/55">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Range({
  value,
  min,
  max,
  onChange,
  label,
}: {
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
  label?: string;
}) {
  const pct = `${((value - min) / (max - min)) * 100}%`;
  return (
    <input
      type="range"
      aria-label={label}
      min={min}
      max={max}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      style={{ "--pct": pct } as CSSProperties}
      className="h-4 min-w-0 flex-1 cursor-pointer appearance-none bg-transparent outline-none [&::-webkit-slider-runnable-track]:h-[2px] [&::-webkit-slider-runnable-track]:rounded-full [&::-webkit-slider-runnable-track]:bg-[linear-gradient(to_right,var(--accent-strong)_var(--pct),var(--track)_var(--pct))] [&::-webkit-slider-thumb]:mt-[-5px] [&::-webkit-slider-thumb]:size-3 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:shadow-[0_0_0_0.5px_rgba(0,0,0,0.2),0_1px_2px_rgba(0,0,0,0.25)] focus-visible:[&::-webkit-slider-thumb]:shadow-[0_0_0_3px_var(--accent-ring)]"
    />
  );
}

export function Check({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label?: string;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation();
        onChange(!checked);
      }}
      className={cn(
        "flex size-[14px] shrink-0 items-center justify-center rounded-[4px] transition-colors outline-none focus-visible:shadow-[0_0_0_2px_var(--accent-ring)]",
        checked
          ? "bg-(--accent-strong) text-white"
          : "shadow-[inset_0_0_0_1px_var(--track)] hover:shadow-[inset_0_0_0_1px_var(--fg)]",
      )}
    >
      {checked ? <CheckIcon className="vx-pop size-[10px]" strokeWidth={3.2} /> : null}
    </button>
  );
}

export function Radio({
  checked,
  onSelect,
  children,
  hint,
}: {
  checked: boolean;
  onSelect: () => void;
  children: ReactNode;
  hint?: string;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      onClick={onSelect}
      className="flex w-full items-start gap-2.5 rounded-(--r) py-1.5 text-left outline-none focus-visible:shadow-[0_0_0_2px_var(--accent-ring)]"
    >
      <span
        className={cn(
          "mt-[2px] flex size-[14px] shrink-0 items-center justify-center rounded-full transition-colors",
          checked ? "bg-(--accent-strong)" : "shadow-[inset_0_0_0_1px_var(--track)]",
        )}
      >
        {checked ? <span className="vx-pop size-[5px] rounded-full bg-white" /> : null}
      </span>
      <span className="min-w-0">
        <span className={cn("block text-[12.5px]", checked ? "text-(--fg)" : "text-(--fg)/75")}>
          {children}
        </span>
        {hint ? <span className="mt-0.5 block text-[11px] text-(--fg)/40">{hint}</span> : null}
      </span>
    </button>
  );
}

export function Developing({
  project,
  width,
  className,
}: {
  project: Project;
  width: number;
  className?: string;
}) {
  const src = photo(project.photo, width);
  const p = project.developed;
  return (
    <div className={cn("relative overflow-hidden bg-black", className)}>
      <img
        src={src}
        alt=""
        className="absolute inset-0 size-full object-cover opacity-40 grayscale"
      />
      {p > 0 ? (
        <img
          src={src}
          alt=""
          className="absolute inset-0 size-full object-cover"
          style={{ clipPath: `inset(0 ${100 - p}% 0 0)` }}
        />
      ) : null}
      {p > 0 && p < 100 ? (
        <span className="absolute inset-y-0 w-px bg-(--accent)" style={{ left: `${p}%` }} />
      ) : null}
    </div>
  );
}

export function Toolbar({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-[40px] shrink-0 items-center gap-1.5 border-b border-(--line) bg-(--bar) px-3">
      {children}
    </div>
  );
}

export function BatchBar({
  count,
  onClear,
  children,
}: {
  count: number;
  onClear: () => void;
  children: ReactNode;
}) {
  return (
    <div className="vx-enter-panel flex h-[34px] shrink-0 items-center gap-1.5 border-b border-(--line) bg-(--sel) px-3 text-[12px]">
      <span className="mr-2 text-(--fg)/85 tabular-nums">已选 {count} 项</span>
      {children}
      <button type="button" onClick={onClear} className="ml-auto text-(--fg)/55 hover:text-(--fg)">
        取消选择
      </button>
    </div>
  );
}

/* Context menu */

export interface MenuItem {
  label: string;
  shortcut?: string;
  danger?: boolean;
  separator?: boolean;
  onSelect?: () => void;
}

interface MenuState {
  x: number;
  y: number;
  items: readonly MenuItem[];
}

export function useContextMenu() {
  const [menu, setMenu] = useState<MenuState | null>(null);
  useEffect(() => {
    if (!menu) return;
    const close = () => setMenu(null);
    window.addEventListener("click", close);
    window.addEventListener("blur", close);
    return () => {
      window.removeEventListener("click", close);
      window.removeEventListener("blur", close);
    };
  }, [menu]);

  const open = (e: MouseEvent, items: readonly MenuItem[]) => {
    e.preventDefault();
    setMenu({ x: e.clientX, y: e.clientY, items });
  };

  const node = menu ? (
    <div
      role="menu"
      className="vx-enter-menu fixed z-50 min-w-[200px] rounded-(--r-lg) bg-(--menu) p-[5px] text-[13px] text-(--fg)/90 shadow-[0_0_0_0.5px_var(--hair),0_12px_32px_rgba(0,0,0,0.28)]"
      style={{ left: menu.x, top: menu.y }}
    >
      {menu.items.map((item, i) =>
        item.separator ? (
          <div key={`sep-${i}`} className="mx-2 my-[5px] h-px bg-(--fg)/[0.1]" />
        ) : (
          <button
            key={item.label}
            type="button"
            role="menuitem"
            onClick={() => {
              item.onSelect?.();
              setMenu(null);
            }}
            className={cn(
              "flex h-[24px] w-full items-center justify-between gap-6 rounded-(--r-sm) px-2.5 text-left hover:bg-(--accent-strong) hover:text-white",
              item.danger && "text-[var(--danger)] hover:text-(--fg)",
            )}
          >
            <span>{item.label}</span>
            {item.shortcut ? (
              <span className="text-[12px] text-(--fg)/40">{item.shortcut}</span>
            ) : null}
          </button>
        ),
      )}
    </div>
  ) : null;

  return { open, node };
}

export function KeyValue({ rows }: { rows: readonly (readonly [string, ReactNode])[] }) {
  return (
    <dl className="grid grid-cols-[96px_minmax(0,1fr)] gap-x-2 gap-y-[7px] text-[12px]">
      {rows.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-(--fg)/50">{k}</dt>
          <dd className="min-w-0 truncate text-(--fg)/85 tabular-nums">{v}</dd>
        </div>
      ))}
    </dl>
  );
}
