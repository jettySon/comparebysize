import { useRef, useEffect, useState, useCallback } from "react";
import { createPortal } from "react-dom";
import * as T from "three";
import { startPlaneTracking, type Tracking } from "../ar-engine";
import { useAROverlay } from "../ar-overlay";
import { tablePose } from "../dual-monitor-desk-calculator/tabletop";
import type { Living } from "../living-model";
import { couch, clear, palette } from "./sofa";

export default function SofaAR({
  s,
  close,
  plan,
}: {
  s: Living;
  close: () => void;
  plan: () => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const session = useRef<ReturnType<typeof startPlaneTracking<number>> | null>(
    null,
  );
  const [mode, set] = useState<
    "checking" | "available" | "unsupported" | "error" | "xr"
  >("checking");
  const [state, report] = useState<Tracking>("scan");
  const stop = useCallback(() => {
    session.current?.dispose();
    session.current = null;
  }, []);
  const back = useCallback(() => {
    stop();
    set("available");
  }, [stop]);
  const control = useAROverlay(root, mode, close, back, stop);
  useEffect(() => {
    let live = true;
    async function check() {
      try {
        const supported =
          await navigator.xr?.isSessionSupported("immersive-ar");
        if (live) set(supported ? "available" : "unsupported");
      } catch {
        if (live) set("unsupported");
      }
    }
    void check();
    return () => {
      live = false;
    };
  }, []);
  function launch() {
    report("scan");
    set("xr");
    session.current = startPlaneTracking<number>(
      root.current!,
      0,
      report,
      back,
      () => {
        stop();
        set("error");
      },
      tablePose,
      (scene) => {
        const colors = palette();
        const object = new T.Group(),
          model = new T.Group();
        object.scale.setScalar(0.001);
        object.add(model);
        couch(model, s, colors.get);
        const sun = new T.DirectionalLight("#fff6df", 1.5);
        sun.position.set(-1, 3, 1);
        scene.add(sun, new T.HemisphereLight("#ffffff", "#efdac3", 1.8));
        return {
          object,
          apply(angle) {
            model.rotation.y = Math.PI + (angle * Math.PI) / 180;
          },
          dispose() {
            clear(object);
            colors.dispose();
          },
        };
      },
    );
  }
  return createPortal(
    <div
      className="sofaXR"
      data-session={mode === "xr"}
      tabIndex={-1}
      ref={root}
      role="dialog"
      aria-modal="true"
      aria-label="Sofa AR"
      onKeyDown={control}
    >
      <section>
        <div>
          <h2>Sofa AR</h2>
          <button onClick={close}>Close</button>
        </div>
        {mode === "xr" ? (
          <>
            <p role="status">
              {
                {
                  scan: "Point at a clear patch of floor.",
                  lost: "Tracking lost. Move your phone slowly.",
                  ready: "Check the surface, then place the sofa.",
                  placed: "Sofa placed. Walk around to check the fit.",
                }[state]
              }
            </p>
            <label>
              Rotate
              <input
                type="range"
                defaultValue={0}
                min={-180}
                max={180}
                onChange={(e) =>
                  session.current?.resize(+e.currentTarget.value)
                }
              />
            </label>
            {state === "placed" ? (
              <button
                className="primary"
                onClick={() => session.current?.move()}
              >
                Reposition
              </button>
            ) : (
              <button
                disabled={state !== "ready"}
                className="primary"
                onClick={() => session.current?.place()}
              >
                Place sofa
              </button>
            )}
          </>
        ) : (
          <>
            {mode === "checking" ? (
              <p>Checking AR support…</p>
            ) : mode === "unsupported" ? (
              <p>
                This browser can’t track a floor. Try an AR-enabled phone or use
                the floor plan.
              </p>
            ) : (
              <>
                {mode === "error" && (
                  <p role="alert">
                    Couldn’t start AR. Check access or use the floor plan.
                  </p>
                )}
                <p>
                  Preview this sofa with your camera. Aim at the floor, not a
                  raised surface. Scale is approximate. Images and positions
                  stay on this device.
                </p>
                <button className="primary" onClick={launch}>
                  Start floor tracking
                </button>
              </>
            )}
            <button onClick={plan}>Use floor plan</button>
          </>
        )}
      </section>
    </div>,
    document.body,
  );
}
