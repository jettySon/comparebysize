import { useEffect, useMemo, useRef, useState } from "react";
import { Bookmark, Pencil, QrCode, Trash2 } from "lucide-react";
import { encode, type State } from "./model";
import Transfer from "./transfer";
import { QRDialog } from "./qr";
import { keys } from "./transfer-model";
import {
  maxName,
  readLibrary,
  readSavedTV,
  sameName,
  suggestName,
  type Entry,
  tvTitle,
} from "./saved-model";

type Props<T> = {
  state: T;
  restore: (state: T) => void;
};

export default function Saved(props: Props<State>) {
  return (
    <DeviceSave
      {...props}
      storageKey="cbs-comparison"
      serialize={encode}
      deserialize={readSavedTV}
      title={tvTitle}
    />
  );
}

type Edit = { action: "rename" | "delete" | "replace"; entry: Entry };
const unavailable = "Storage is unavailable. Use Share to keep a link.";

export function DeviceSave<T>({
  state,
  restore,
  storageKey,
  serialize,
  deserialize,
  title,
}: Props<T> & {
  storageKey: string;
  serialize: (value: T) => string;
  deserialize: (raw: string) => T | null;
  title: (value: T) => string;
}) {
  const portable = storageKey === keys.tv || storageKey === keys.desk;
  // Keep the server-rendered form disabled until the initial storage read.
  // Otherwise Enter can submit a native form before React takes over.
  const [raw, setRaw] = useState<string | null>();
  const ready = raw !== undefined;
  const [name, setName] = useState("");
  const [qr, showQR] = useState<Entry | null>(null);
  const [edit, setEdit] = useState<Edit | null>(null);
  const [feedback, report] = useState("");
  const [expanded, expand] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const status = useRef<HTMLParagraphElement>(null);
  const { entries, damaged } = useMemo(
    () => readLibrary(raw ?? null, deserialize, title),
    [raw, deserialize, title],
  );

  useEffect(() => {
    function refresh(event?: StorageEvent) {
      if (event?.key && event.key !== storageKey) return;
      try {
        setRaw(localStorage.getItem(storageKey));
        setEdit(null);
        report("");
      } catch {
        // Leave comparison usable and explain on save.
        setRaw(null);
      }
    }
    refresh();
    window.addEventListener("storage", refresh);
    const localRefresh = () => refresh();
    window.addEventListener("cbs-saved", localRefresh);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("cbs-saved", localRefresh);
    };
  }, [storageKey]);

  useEffect(() => {
    if (feedback && feedback !== "Comparison restored.")
      status.current?.scrollIntoView({ block: "nearest" });
  }, [feedback]);

  function commit(next: Entry[], message: string) {
    try {
      const latest = localStorage.getItem(storageKey);
      if (latest !== raw) {
        setRaw(latest);
        setEdit(null);
        report("Saved comparisons changed in another tab. Please try again.");
        return false;
      }
      const data = next.length ? JSON.stringify(next) : null;
      if (data) localStorage.setItem(storageKey, data);
      else localStorage.removeItem(storageKey);
      setRaw(data);
      setEdit(null);
      report(message);
      return true;
    } catch {
      report(unavailable);
      return false;
    }
  }

  function save(confirmed?: Entry) {
    const label = name.trim() || suggestName(title(state), entries);
    const existing = entries.find((e) => sameName(e.name, label));
    if (existing && existing !== confirmed) {
      setEdit({ action: "replace", entry: existing });
      report("");
      return;
    }
    const query = serialize(state);
    if (!deserialize(query))
      return report("Check your settings before saving.");
    if (
      commit(
        [{ name: label, query }, ...entries.filter((e) => e !== existing)],
        "Saved on this device as “" + label + "”.",
      )
    )
      setName("");
  }

  function rename(entry: Entry, label: string) {
    if (!label) return report("Enter a name for this comparison.");
    if (entries.some((e) => e !== entry && sameName(e.name, label)))
      return report("That name is already in use. Choose another.");
    if (
      commit(
        entries.map((e) => (e === entry ? { ...e, name: label } : e)),
        "Comparison renamed.",
      )
    )
      input.current?.focus({ preventScroll: true });
  }

  const visible = useMemo(() => {
    const list = expanded ? entries : entries.slice(0, 3);
    return list.map((entry) => ({
      entry,
      sizes: title(deserialize(entry.query)!),
    }));
  }, [entries, expanded, title, deserialize]);
  return (
    <div
      id="saved-comparisons"
      className="saved"
      role="region"
      aria-label="Saved comparisons"
      aria-busy={!ready}
      onKeyDown={(e) => {
        if (edit && e.key === "Escape") {
          setEdit(null);
          report("");
          input.current?.focus({ preventScroll: true });
        }
      }}
    >
      <h2>
        <Bookmark /> Saved comparisons <span>{entries.length}</span>
      </h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <input
          aria-label="Comparison name"
          disabled={!ready}
          placeholder="Name (optional)"
          ref={input}
          autoComplete="off"
          maxLength={maxName}
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setEdit(null);
            report("");
          }}
        />
        <button disabled={!ready} className="primary">
          Save on device
        </button>
      </form>
      {edit?.action === "replace" && (
        <div className="saveConfirm">
          <span>Replace “{edit.entry.name}” with your current settings?</span>
          <button autoFocus onClick={() => setEdit(null)}>
            Cancel
          </button>
          <button className="primary" onClick={() => save(edit.entry)}>
            Replace
          </button>
        </div>
      )}
      {portable ? (
        <>
          <small>
            Saved in this browser. Use the QR icon to open one comparison on
            another device or Export to move whole lists. Photos, AR positions
            and display calibration are excluded.
          </small>
          <Transfer
            ready={ready}
            storageKey={storageKey}
            start={() => {
              setEdit(null);
              report("");
            }}
            finish={(message) => {
              try {
                setRaw(localStorage.getItem(storageKey));
              } catch {
                // A blocked browser still needs to show the transfer message.
              }
              setEdit(null);
              report(message);
            }}
          />
        </>
      ) : (
        <small>
          Saved in this browser. Share a link to open a layout on another
          device.
        </small>
      )}
      {damaged && (
        <p role="alert">
          Couldn’t read some saved settings. Saving again will keep only valid
          comparisons.
        </p>
      )}
      {feedback && (
        <p role="status" ref={status}>
          {feedback}
        </p>
      )}
      <ul>
        {visible.map(({ entry, sizes }) => {
          return (
            <li key={entry.name}>
              {edit?.entry === entry && edit.action === "rename" ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    rename(
                      entry,
                      String(new FormData(e.currentTarget).get("label")).trim(),
                    );
                  }}
                >
                  <input
                    aria-label="New name"
                    name="label"
                    defaultValue={entry.name}
                    maxLength={maxName}
                    autoComplete="off"
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setEdit(null);
                      report("");
                    }}
                  >
                    Cancel
                  </button>
                  <button className="primary">Rename</button>
                </form>
              ) : edit?.entry === entry && edit.action === "delete" ? (
                <div className="saveConfirm">
                  <span>Delete “{entry.name}”?</span>
                  <button autoFocus onClick={() => setEdit(null)}>
                    Cancel
                  </button>
                  <button
                    className="removeSave"
                    onClick={() => {
                      if (
                        commit(
                          entries.filter((e) => e !== entry),
                          "Saved comparison removed.",
                        )
                      )
                        input.current?.focus({ preventScroll: true });
                    }}
                  >
                    Delete
                  </button>
                </div>
              ) : (
                <>
                  <button
                    className="restoreSave"
                    aria-label={"Restore " + entry.name}
                    onClick={() => {
                      restore(deserialize(entry.query)!);
                      setEdit(null);
                      report("Comparison restored.");
                    }}
                  >
                    <span>
                      <bdi>{entry.name}</bdi>
                      {entry.name !== sizes &&
                        !entry.name.startsWith(sizes + " (") && (
                          <small>{sizes}</small>
                        )}
                    </span>
                    Restore
                  </button>
                  {portable && (
                    <button
                      className="qrOpen"
                      aria-label={"QR code for " + entry.name}
                      title="Open on another device"
                      aria-haspopup="dialog"
                      onClick={() => {
                        setEdit(null);
                        showQR(entry);
                      }}
                    >
                      <QrCode />
                    </button>
                  )}
                  <button
                    aria-label={"Rename " + entry.name}
                    title="Rename"
                    onClick={() => {
                      setEdit({ action: "rename", entry });
                      report("");
                    }}
                  >
                    <Pencil />
                  </button>
                  <button
                    aria-label={"Delete " + entry.name}
                    title="Delete"
                    onClick={() => {
                      setEdit({ action: "delete", entry });
                      report("");
                    }}
                  >
                    <Trash2 />
                  </button>
                </>
              )}
            </li>
          );
        })}
      </ul>
      {qr && (
        <QRDialog
          entry={qr}
          kind={storageKey === keys.tv ? "tv" : "desk"}
          close={() => showQR(null)}
        />
      )}
      {entries.length > 3 && (
        <button
          className="showSaved"
          aria-expanded={expanded}
          onClick={() => {
            expand(!expanded);
            setEdit(null);
          }}
        >
          {expanded ? "Show fewer" : "Show all " + entries.length}
        </button>
      )}
    </div>
  );
}
