import { useCallback, useEffect, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";

type Point = { x: number; y: number };

export type RadialSession = { origin: Point; pointer: Point };

// Press-and-hold gesture: the press point becomes the wheel's center, the
// release reports how far the pointer travelled from it. Escape cancels.
export const useRadialPicker = (onRelease: (distance: number) => void) => {
  const [session, setSession] = useState<RadialSession | null>(null);
  const originRef = useRef<Point | null>(null);
  const onReleaseRef = useRef(onRelease);

  useEffect(() => {
    onReleaseRef.current = onRelease;
  }, [onRelease]);

  const active = session !== null;

  useEffect(() => {
    if (!active) return;

    const stop = () => {
      originRef.current = null;
      setSession(null);
    };
    const move = (e: PointerEvent) =>
      setSession((s) => s && { ...s, pointer: { x: e.clientX, y: e.clientY } });
    const up = (e: PointerEvent) => {
      const origin = originRef.current;
      stop();
      if (origin) {
        onReleaseRef.current(
          Math.hypot(e.clientX - origin.x, e.clientY - origin.y)
        );
      }
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") stop();
    };

    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", stop);
    window.addEventListener("blur", stop);
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", stop);
      window.removeEventListener("blur", stop);
      window.removeEventListener("keydown", key);
    };
  }, [active]);

  const begin = useCallback((e: ReactPointerEvent) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const origin = { x: e.clientX, y: e.clientY };
    originRef.current = origin;
    setSession({ origin, pointer: origin });
  }, []);

  return { session, begin };
};
