import { Download, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { deskPath } from "./catalog";
import {
  applyImport,
  exportText,
  keys,
  kinds,
  maxBytes,
  parseBackup,
  planImport,
  snapshot,
  type ImportPlan,
} from "./transfer-model";

type Panel =
  | {
      mode: "export";
      data: ReturnType<typeof snapshot>;
      selected: Record<"tv" | "desk", boolean>;
    }
  | { mode: "import"; plan: ImportPlan };

const blocked =
  "Storage is unavailable. Check your browser settings or use Share for one comparison.";
const labels = { tv: "TV", desk: "Dual monitors" };

function focusPanel(node: HTMLDivElement | null) {
  if (!node) return;
  node.focus({ preventScroll: true });
  node.scrollIntoView({ block: "nearest" });
}

export default function Transfer({
  ready,
  storageKey,
  start,
  finish,
}: {
  ready: boolean;
  storageKey: string;
  start: () => void;
  finish: (message: string) => void;
}) {
  const picker = useRef<HTMLInputElement>(null);
  const [panel, show] = useState<Panel | null>(null);
  const [busy, setBusy] = useState(false);
  const [other, link] = useState<"tv" | "desk" | null>(null);
  const target = storageKey === keys.tv ? "desk" : "tv";

  function openExport() {
    start();
    link(null);
    try {
      const data = snapshot(localStorage);
      const selected = {
        tv: !!data.lists.tv.length,
        desk: !!data.lists.desk.length,
      };
      if (!selected.tv && !selected.desk)
        return finish("Save a comparison before exporting.");
      show({ mode: "export", data, selected });
    } catch {
      finish(blocked);
    }
  }

  function download() {
    if (panel?.mode !== "export") return;
    const { selected, data } = panel;
    try {
      if (
        kinds.some(
          (k) => selected[k] && localStorage.getItem(keys[k]) !== data.raw[k],
        )
      ) {
        show(null);
        return finish(
          "Saved comparisons changed. Choose Export again to review the updated lists.",
        );
      }
      const file = new Blob(
        [
          exportText({
            tv: selected.tv ? data.lists.tv : [],
            desk: selected.desk ? data.lists.desk : [],
          }),
        ],
        { type: "application/json" },
      );
      if (file.size > maxBytes)
        return finish("Export one list at a time to stay under 10 MB.");
      const url = URL.createObjectURL(file);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download =
        "comparebysize-" + new Date().toISOString().slice(0, 10) + ".json";
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 30000);
      show(null);
      finish(
        "Download started. On your other device, choose Import and select the JSON file.",
      );
    } catch {
      finish("Couldn’t download the file. Allow downloads and try again.");
    }
  }

  async function preview(file: File) {
    setBusy(true);
    try {
      if (file.size > maxBytes)
        return finish("Choose a CompareBySize file up to 10 MB.");
      const lists = parseBackup(await file.text());
      if (!lists)
        return finish(
          "Invalid or unsupported file. Choose a JSON file exported by CompareBySize.",
        );
      try {
        const plan = planImport(snapshot(localStorage), lists);
        if (!plan)
          return finish(
            "Some local comparisons are unreadable. Repair the affected list before importing.",
          );
        if (!plan.added.tv.length && !plan.added.desk.length)
          return finish("All comparisons in this file are already saved.");
        show({ mode: "import", plan });
      } catch {
        finish(blocked);
      }
    } catch {
      finish("Couldn’t read the file. Choose it again.");
    } finally {
      setBusy(false);
    }
  }

  function confirm(plan: ImportPlan) {
    show(null);
    try {
      if (!applyImport(localStorage, plan))
        return finish(
          "Saved comparisons changed. Select the file again to review the new totals.",
        );
      if (plan.added[target].length) link(target);
      finish("Import complete. Choose Restore to open a saved comparison.");
    } catch {
      finish("Couldn’t import. Check available browser storage and try again.");
    }
  }

  return (
    <div className="transfer">
      <input
        ref={picker}
        type="file"
        hidden
        aria-label="Comparison backup"
        accept=".json,application/json"
        onChange={(e) => {
          const file = e.currentTarget.files?.[0];
          e.currentTarget.value = "";
          if (file) void preview(file);
        }}
      />
      {!panel ? (
        <>
          <div className="transferActions">
            <button disabled={!ready || busy} onClick={openExport}>
              <Download />
              Export
            </button>
            <button
              disabled={!ready || busy}
              onClick={() => {
                start();
                link(null);
                picker.current?.click();
              }}
            >
              <Upload />
              {busy ? "Reading…" : "Import"}
            </button>
          </div>
          {other && (
            <a href={(other === "tv" ? "/" : deskPath) + "#saved-comparisons"}>
              View {other === "tv" ? "TV" : "dual monitor"} comparisons →
            </a>
          )}
        </>
      ) : (
        <div
          className="transferPanel"
          role="group"
          tabIndex={-1}
          ref={focusPanel}
          aria-label="Transfer comparisons"
          onKeyDown={(e) => {
            if (e.key === "Escape") show(null);
          }}
        >
          {panel.mode === "export" ? (
            <>
              <h3>Export saved comparisons</h3>
              <small>
                Choose lists to move to another device. The JSON file includes
                names and measurements.
              </small>
              {kinds.map((k) => (
                <label key={k}>
                  <input
                    type="checkbox"
                    disabled={!panel.data.lists[k].length}
                    checked={panel.selected[k]}
                    onChange={(e) =>
                      show({
                        ...panel,
                        selected: { ...panel.selected, [k]: e.target.checked },
                      })
                    }
                  />
                  {labels[k]} ({panel.data.lists[k].length})
                </label>
              ))}
              {kinds.some((k) => panel.data.damaged[k]) && (
                <small>Unreadable entries will be left out.</small>
              )}
            </>
          ) : (
            <>
              <h3>Add saved comparisons?</h3>
              <div className="transferCounts">
                {kinds.map((k) => (
                  <span key={k}>
                    {labels[k]} · {panel.plan.added[k].length}
                  </span>
                ))}
              </div>
              <small>
                Your current comparison won’t change. Existing saves will be
                kept.
              </small>
              {panel.plan.renamed > 0 && (
                <small>
                  Name conflicts · {panel.plan.renamed}. We’ll add numbers to
                  keep both versions.
                </small>
              )}
              {panel.plan.skipped > 0 && (
                <small>Duplicates to skip · {panel.plan.skipped}</small>
              )}
            </>
          )}
          {(panel.mode === "import" ||
            panel.selected.tv ||
            panel.selected.desk) && (
            <details className="transferNames">
              <summary>
                {panel.mode === "import"
                  ? "Preview new names"
                  : "Review saved names"}
              </summary>
              {kinds.map((k) => {
                const entries =
                  panel.mode === "import"
                    ? panel.plan.added[k]
                    : panel.selected[k]
                      ? panel.data.lists[k]
                      : [];
                return entries.length ? (
                  <div key={k}>
                    <h4>{labels[k]}</h4>
                    {entries.map(({ name }) => (
                      <div key={name}>
                        <bdi>{name}</bdi>
                      </div>
                    ))}
                  </div>
                ) : null;
              })}
            </details>
          )}
          <div className="transferActions">
            <button onClick={() => show(null)}>Cancel</button>
            {panel.mode === "export" ? (
              <button
                className="primary"
                disabled={!panel.selected.tv && !panel.selected.desk}
                onClick={download}
              >
                Download JSON
              </button>
            ) : (
              <button className="primary" onClick={() => confirm(panel.plan)}>
                Confirm import
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
