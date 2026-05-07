"use client";

import { DragProvider } from "../hooks/dragdrop";
import { BuilderProvider } from "../state/store";
import { Canvas } from "./Canvas";
import { SidePanel } from "./SidePanel";
import { Toolbar } from "./Toolbar";

export function Workspace() {
  return (
    <BuilderProvider>
      <DragProvider>
        <div className="flex h-[100dvh] w-full overflow-hidden bg-zinc-950 text-zinc-100">
          <Toolbar />
          <Canvas />
          <SidePanel />
        </div>
      </DragProvider>
    </BuilderProvider>
  );
}
