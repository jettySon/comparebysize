import { useState } from "react";
import { Bookmark } from "lucide-react";
import { encode, parse, type State } from "./model";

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
      deserialize={parse}
    />
  );
}

// Storage is only accessed in response to a button press. A saved setup
// must never override an incoming link, a preset or history navigation.
export function DeviceSave<T>({
  state,
  restore,
  storageKey,
  serialize,
  deserialize,
  hint,
}: Props<T> & {
  storageKey: string;
  serialize: (value: T) => string;
  deserialize: (raw: string) => T | null;
  hint?: string;
}) {
  const [feedback, set] = useState<{ value: string; message: string } | null>(
    null,
  );
  function act(action: "save" | "load" | "clear") {
    let next: T | null = null;
    function report(message: string, value = state) {
      set({ value: serialize(value), message });
    }
    try {
      if (action === "save") {
        localStorage.setItem(storageKey, serialize(state));
        report(
          "Saved on this device without photos. Saving again replaces this comparison.",
        );
        return;
      }
      if (action === "clear") {
        localStorage.removeItem(storageKey);
        report("Saved comparison removed.");
        return;
      }
      const raw = localStorage.getItem(storageKey);
      if (raw === null) return report("No saved comparison on this device.");
      next = raw ? deserialize(raw) : null;
    } catch {
      report("Storage is unavailable. Use Share to keep a link.");
      return;
    }
    if (!next)
      return report(
        "Couldn’t read the saved comparison. Save again to replace it.",
      );
    restore(next);
    report("Comparison restored.", next);
  }
  return (
    <div className="saved">
      <div>
        <button onClick={() => act("save")}>
          <Bookmark />
          Save on device
        </button>
        <button onClick={() => act("load")}>Restore saved</button>
        <button onClick={() => act("clear")}>Clear saved</button>
      </div>
      {hint && <small>{hint}</small>}
      {feedback && feedback.value === serialize(state) && (
        <p role="status">{feedback.message}</p>
      )}
    </div>
  );
}
