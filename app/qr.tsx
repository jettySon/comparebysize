import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { Bookmark, Check, Copy, QrCode, X } from "lucide-react";
import { deskPath } from "./catalog";
import { qrURL } from "./qr-model";
import type { Entry } from "./saved-model";
import { applyImport, planImport, snapshot, type Kind } from "./transfer-model";

const QRImage = dynamic(() => import("./qr-image"), {
  ssr: false,
  loading: ({ error }) =>
    error ? (
      <span role="alert">QR unavailable. Copy the link below.</span>
    ) : (
      <span>Creating QR code…</span>
    ),
});

export function QRDialog({
  entry,
  kind,
  close,
}: {
  entry: Entry;
  kind: Kind;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [includeName, include] = useState(true);
  const [copy, setCopy] = useState<"ready" | "copied" | "manual">("ready");
  const url = qrURL(location.origin, kind, entry, includeName);
  const link =
    location.origin + (kind === "tv" ? "/" : deskPath) + "?" + entry.query;
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      className="qrDialog"
      ref={ref}
      aria-labelledby="qrTitle"
      onClose={(event) => {
        if (!event.currentTarget.open) close();
      }}
    >
      <div className="qrHead">
        <h2 id="qrTitle">
          <QrCode />
          Open on another device
        </h2>
        <button aria-label="Close QR code" onClick={() => ref.current?.close()}>
          <X />
        </button>
      </div>
      <div className="qrName">
        <bdi>
          {includeName
            ? entry.name
            : kind === "tv"
              ? "TV comparison"
              : "Dual monitor setup"}
        </bdi>
      </div>
      <div className="qrSquare">
        {url ? (
          <QRImage value={url} />
        ) : (
          <span>QR unavailable. Copy the link below.</span>
        )}
      </div>
      <p>
        Scan with your other device’s camera and open the link to see this
        comparison.
      </p>
      <label>
        <input
          type="checkbox"
          checked={includeName}
          onChange={(e) => include(e.target.checked)}
        />
        Include saved name in QR code
      </label>
      <small>
        Anyone who scans can see the settings{includeName ? " and name" : ""}.
        No photos or display calibration.
      </small>
      <button
        className="qrCopy"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(link);
            setCopy("copied");
          } catch {
            setCopy("manual");
          }
        }}
      >
        {copy === "copied" ? (
          <>
            <Check />
            Link copied
          </>
        ) : (
          <>
            <Copy />
            Copy link without name
          </>
        )}
      </button>
      {copy === "manual" && (
        <input
          aria-label="Comparison link without name"
          readOnly
          autoFocus
          value={link}
          onFocus={(e) => e.currentTarget.select()}
        />
      )}
    </dialog>
  );
}

export function QRReceipt({
  kind,
  entry,
  dismiss,
}: {
  kind: Kind;
  entry: Entry;
  dismiss: () => void;
}) {
  const [message, report] = useState("");
  const [done, finish] = useState(false);
  function save() {
    try {
      const plan = planImport(snapshot(localStorage), {
        tv: [],
        desk: [],
        [kind]: [entry],
      });
      if (!plan)
        return report(
          "Check the unreadable entries in Saved comparisons first.",
        );
      const added = plan.added[kind][0];
      if (!added) {
        report("Already saved in this browser.");
        finish(true);
        return;
      }
      if (!applyImport(localStorage, plan))
        return report("Your list changed. Try again.");
      window.dispatchEvent(new Event("cbs-saved"));
      report("Saved as “" + added.name + "”.");
      finish(true);
    } catch {
      report("Storage unavailable. You can still compare or use Share.");
    }
  }
  return (
    <div
      className="qrReceipt"
      role="region"
      aria-label="Comparison from QR code"
    >
      <div>
        <small>Opened from QR code</small>
        <div>
          <bdi>{entry.name}</bdi>
        </div>
        {message && <small role="status">{message}</small>}
      </div>
      {!done && (
        <button className="primary" onClick={save}>
          <Bookmark />
          Save here
        </button>
      )}
      <button aria-label="Dismiss QR notice" onClick={dismiss}>
        <X />
      </button>
    </div>
  );
}
