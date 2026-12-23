import {
  useEffect,
  useEffectEvent,
  type KeyboardEvent,
  type RefObject,
} from "react";

export function useAROverlay(
  root: RefObject<HTMLDivElement | null>,
  mode: string,
  close: () => void,
  back: () => void,
  stop: () => void,
) {
  const hidden = useEffectEvent(() => {
    // A mobile file picker can temporarily hide the page. Only stop active camera requests.
    if (document.hidden && (mode === "waiting" || mode === "camera")) back();
  });
  useEffect(() => {
    const overlay = root.current!;
    const previous = document.activeElement;
    const others = Array.from(document.body.children).filter(
      (el): el is HTMLElement =>
        el instanceof HTMLElement && el !== overlay && !el.inert,
    );
    others.forEach((el) => (el.inert = true));
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const prevent = (e: Event) => e.preventDefault();
    overlay.addEventListener("beforexrselect", prevent);
    const leave = () => back();
    const hide = () => hidden();
    window.addEventListener("pagehide", leave);
    document.addEventListener("visibilitychange", hide);
    return () => {
      overlay.removeEventListener("beforexrselect", prevent);
      window.removeEventListener("pagehide", leave);
      document.removeEventListener("visibilitychange", hide);
      stop();
      document.body.style.overflow = overflow;
      others.forEach((el) => (el.inert = false));
      if (previous instanceof HTMLElement)
        previous.focus({ preventScroll: true });
    };
  }, [back, stop, root]);
  useEffect(() => {
    root.current?.focus({ preventScroll: true });
  }, [mode, root]);

  function control(e: KeyboardEvent) {
    if (e.key === "Escape") {
      close();
      return;
    }
    if (e.key === "Tab") {
      const list = Array.from(
        root.current!.querySelectorAll<HTMLElement>(
          "button:enabled, input, select, [tabindex='0']",
        ),
      ).filter((el) => el.getClientRects().length);
      const edge = e.shiftKey ? list[0] : list.at(-1);
      if (
        document.activeElement === edge ||
        document.activeElement === root.current
      ) {
        e.preventDefault();
        (e.shiftKey ? list.at(-1) : list[0])?.focus();
      }
    }
  }
  return control;
}
export function rearCamera() {
  return navigator.mediaDevices.getUserMedia({
    audio: false,
    video: {
      facingMode: { ideal: "environment" },
      width: { ideal: 1920 },
      height: { ideal: 1080 },
    },
  });
}
