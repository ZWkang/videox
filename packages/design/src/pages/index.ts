import type { ComponentType } from "react";
import { ActionsAndStatesPage } from "./ActionsAndStatesPage";
import { FormsAndFeedbackPage } from "./FormsAndFeedbackPage";
import { FoundationsPage } from "./FoundationsPage";
import { MotionPage } from "./MotionPage";
import { OverlaysAndRecipesPage } from "./OverlaysAndRecipesPage";
import { VideoXExamplePage } from "./VideoXExamplePage";
import { VideoXGraphitePage } from "./VideoXGraphitePage";
import { VideoXRedesignPage } from "./VideoXRedesignPage";
import { VideoXStylesPage } from "./VideoXStylesPage";

export interface DesignPageProps {
  themeKey: string;
  onExitFullBleed?: () => void;
}

export interface DesignPageEntry {
  id: string;
  title: string;
  category: "Foundations" | "Components" | "Pages";
  component: ComponentType<DesignPageProps>;
  fullBleed?: boolean;
}

/**
 * Register v1 design system sections and all future page designs here.
 */
export const DESIGN_PAGES: readonly DesignPageEntry[] = [
  {
    id: "videox-example",
    title: "VideoX · 首页示例",
    category: "Pages",
    component: VideoXExamplePage,
    fullBleed: true,
  },
  {
    id: "videox-graphite",
    title: "VideoX · 石墨冰蓝",
    category: "Pages",
    component: VideoXGraphitePage,
    fullBleed: true,
  },
  {
    id: "videox-redesign",
    title: "VideoX · 重新设计（4 套）",
    category: "Pages",
    component: VideoXRedesignPage,
    fullBleed: true,
  },
  {
    id: "videox-styles",
    title: "VideoX · 风格提案",
    category: "Pages",
    component: VideoXStylesPage,
  },
  {
    id: "foundations",
    title: "Foundations",
    category: "Foundations",
    component: FoundationsPage,
  },
  {
    id: "motion",
    title: "Motion & Feel",
    category: "Foundations",
    component: MotionPage,
  },
  {
    id: "actions",
    title: "Actions & States",
    category: "Components",
    component: ActionsAndStatesPage,
  },
  {
    id: "forms",
    title: "Forms & Feedback",
    category: "Components",
    component: FormsAndFeedbackPage,
  },
  {
    id: "overlays",
    title: "Overlays & Recipes",
    category: "Components",
    component: OverlaysAndRecipesPage,
  },
];

export {
  ActionsAndStatesPage,
  FormsAndFeedbackPage,
  FoundationsPage,
  MotionPage,
  OverlaysAndRecipesPage,
  VideoXExamplePage,
  VideoXGraphitePage,
  VideoXRedesignPage,
  VideoXStylesPage,
};
