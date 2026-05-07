"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

export type DragKind =
  | { kind: "new"; payload: "condition" | "group:AND" | "group:OR" | "group:NOT" }
  | { kind: "existing"; nodeId: string };

interface DragCtx {
  current: DragKind | null;
  setCurrent: (d: DragKind | null) => void;
  hoverTarget: string | null;
  setHoverTarget: (id: string | null) => void;
}

const Ctx = createContext<DragCtx | null>(null);

export function DragProvider({ children }: { children: ReactNode }) {
  const [current, setCurrentState] = useState<DragKind | null>(null);
  const [hoverTarget, setHoverTarget] = useState<string | null>(null);
  const ref = useRef<DragKind | null>(null);

  const setCurrent = useCallback((d: DragKind | null) => {
    ref.current = d;
    setCurrentState(d);
    if (d === null) setHoverTarget(null);
  }, []);

  const value = useMemo(
    () => ({ current, setCurrent, hoverTarget, setHoverTarget }),
    [current, setCurrent, hoverTarget],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useDrag(): DragCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useDrag must be used inside DragProvider");
  return ctx;
}
