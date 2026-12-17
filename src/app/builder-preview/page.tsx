import type { Metadata } from "next";
import CanvasPreview from "./canvas-preview";

export const metadata: Metadata = {
  title: "Workflow builder preview — Calira",
};

export default function BuilderPreviewPage() {
  return <CanvasPreview />;
}
