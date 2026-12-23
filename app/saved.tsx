import { useState } from "react";
import { Bookmark } from "lucide-react";
import { encode, parse, type State } from "./model";
const key = "cbs-comparison";
export default function Saved({
  state,
  restore,
}: {
  state: State;
  restore: (state: State) => void;
}) {
  const [message, set] = useState("");
  function act(action: "save" | "load" | "clear") {
    try {
      if (action === "save") {
        localStorage.setItem(key, encode(state));
        set(
          "Saved on this device without photos. Saving again replaces this comparison.",
        );
      } else if (action === "clear") {
        localStorage.removeItem(key);
        set("Saved comparison removed.");
      } else {
        const raw = localStorage.getItem(key);
        const data = raw && parse(raw);
        if (!data) return set("No saved comparison on this device.");
        restore(data);
        set("Comparison restored.");
      }
    } catch {
      set("Storage is unavailable. Use Share to keep a link.");
    }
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
      {message && <p role="status">{message}</p>}
    </div>
  );
}
