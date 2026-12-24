# VideoX Design System (v1)

## 1. Product Direction

- **Product**: **VideoX** — a local-first desktop video downloader and on-demand bilingual subtitle player for **macOS & Windows**.
- **Character**: Quiet, focused, cinema-grade.
- **World**: Precision media player and desktop workbench. Neutral graphite surfaces stay out of the way so video frames, bilingual subtitles, and active download/translation progress read immediately.
- **Moments**: Paste-to-download queue, widescreen in-app theater with synced bilingual cue list, floating always-on-top PiP player, and one-click subtitle export.
- **Signature**: Graphite dark/light surfaces with crisp 1px hairlines, ice-blue focus/accent highlights, nested border radii, tabular figures (`tabular-nums`) for all timecodes/speeds/sizes, and clean neutral focus rings; color is reserved strictly for semantic states (accent, positive, warning, destructive).

## 2. Architecture Rule: Reuse Primitives, Own Decoration

- All accessibility, keyboard navigation, focus traps, portals, and state machines come from `@base-ui/react` + `shadcn/ui` (`base-nova` geometry) + `sonner` + `lucide-react`.
- `packages/design` owns:
  1. Semantic design tokens (`src/styles.css`)
  2. Light/Dark decoration variants on UI primitives (`src/components/ui/`)
  3. Motion primitives (`src/components/motion/`)
  4. VideoX kit, look variables, and interactive design workbench (`src/pages/videox/`, `src/workbench/`)
- `apps/desktop` imports `@snap/design`, `@snap/design/styles.css`, and `@snap/design/pages/videox/app/kit` directly and never duplicates base UI primitives.

## 3. Core Tokens

### Colors (Hex)

| Role              | Light     | Dark      | Usage                                             |
| ----------------- | --------- | --------- | ------------------------------------------------- |
| Background        | `#fafafa` | `#000000` | Main canvas floor                                 |
| Card / Popover    | `#ffffff` | `#0a0a0a` | Elevated surfaces and solid hairline overlays     |
| Secondary / Muted | `#f4f4f5` | `#141416` | Soft fills, inactive controls, secondary buttons  |
| Primary           | `#171717` | `#ededed` | High-contrast primary actions (off-white on dark) |
| Muted Text        | `#6e6e73` | `#9a9aa2` | Captions, metadata, timestamps (≥ 4.5:1)          |
| Signal / Active   | `#171717` | `#ededed` | Active badges, live progress, keybars             |
| Focus Ring        | `#52525b` | `#a1a1aa` | Crisp 1px border + 2px subtle neutral focus aura  |
| Positive          | `#15803d` | `#4cc38a` | Completed downloads, ready tools, verified states |
| Warning           | `#b45309` | `#f59e0b` | Needs review or paused states                     |
| Destructive       | `#dc2626` | `#f87171` | Errors, invalid fields, cancel/delete actions     |

### Typography

- **Interface**: Bundled `Geist Variable` (`@fontsource-variable/geist`), system sans fallback (`-apple-system`, `PingFang SC`, `Segoe UI`).
- **Code & Timecodes**: Bundled `JetBrains Mono Variable` (`@fontsource-variable/jetbrains-mono`) with `font-variant-numeric: tabular-nums`.
- **Weights**: `400` body, `500` headings/controls/labels, `600` strong emphasis only. Never `800–900`.

### Materials, Spacing, Radius & Motion

- **Materials**: Solid graphite surfaces (`lookVars` in `packages/design/src/pages/videox/app/look.ts`) with crisp 1px hairlines; floating glass transport HUD reserved strictly for video playback overlays (theater & standalone/PiP player).
- **Grid**: 4px base (`4, 8, 12, 16, 20, 24, 32`). Standard row height `36px` (`2.25rem`).
- **Radius**: `4px` badges/keycaps (`rounded-sm`), `6px` menu/list items (`rounded-md`), `8px` controls (`rounded-lg`), `12px` cards/dialogs (`rounded-xl`).
- **Motion**: Powered by `motion/react` + `@number-flow/react` via `MotionProvider` (`reducedMotion="user"`). Interruptible spring `SPRING_SNAPPY` (`visualDuration: 0.22, bounce: 0.14`) for shared layout tabs/nav pills; `140ms cubic-bezier(0.22, 1, 0.36, 1)` for micro-states; button active press `scale(0.98)`.

## 4. Do's and Don'ts

- **Do** use semantic classes (`bg-background`, `text-muted-foreground`, `bg-(--panel)`, `text-(--fg)`) so Light and Dark themes switch automatically.
- **Do** route all remote cover art through main-process `net.fetch` or `videox-media://` with `onError` fallback (`AP-13`).
- **Do** hide scrollbars per-container with `[scrollbar-width:none] [&::-webkit-scrollbar]:hidden` instead of global `scrollbar-width: thin` (`AP-10`, `AP-12`).
- **Do** use `data-[selected=true]:` on `cmdk` items instead of bare `data-selected:` (`AP-12`).
- **Do** adapt titlebar padding and shortcut badges per platform (`IS_MAC` for macOS traffic lights / `⌘K` vs Windows `Ctrl K`).
- **Don't** use raw Tailwind color utilities (`bg-blue-500`, `text-emerald-600`) or manual `dark:` color overrides in pages.
- **Don't** use emojis as UI icons, decorative gradients, colored shadows, or `transition-all` on interactive controls.
- **Don't** use `space-y-*` / `space-x-*`; always use `flex` with `gap-*`.
