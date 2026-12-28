import { useEffect, useRef, useState, type RefObject } from "react";
import { Download, ImagePlus } from "lucide-react";
import { openPhoto, savePreview } from "../photo-file";
import { ratios, limits, type Monitor, type Desk } from "../desk-model";
import type { PhotoLayer } from "./table-preview";

export function PhotoPicker({
  valid,
  accept,
  report,
}: {
  valid: boolean;
  accept: (bitmap: ImageBitmap) => void;
  report: (s: string) => void;
}) {
  const picker = useRef<HTMLInputElement>(null);
  const [loading, busy] = useState(false);
  const ticket = useRef(0);
  useEffect(
    () => () => {
      ticket.current++;
    },
    [],
  );
  async function read(file: File) {
    const id = ++ticket.current;
    busy(true);
    report("");
    let photo: ImageBitmap | undefined;
    try {
      photo = await openPhoto(file);
      if (id === ticket.current) accept(photo);
    } catch (e) {
      if (id === ticket.current)
        report(
          e instanceof Error && e.message.startsWith("Choose a JPEG")
            ? e.message
            : "Couldn’t open that photo. Try another JPEG or PNG.",
        );
    } finally {
      photo?.close();
      if (id === ticket.current) busy(false);
    }
  }
  return (
    <>
      <button
        className="primary"
        disabled={!valid || loading}
        onClick={() => picker.current?.click()}
      >
        <ImagePlus />
        {loading ? "Opening photo…" : "Choose photo"}
      </button>
      <input
        type="file"
        ref={picker}
        hidden
        accept="image/jpeg,image/png"
        aria-label="Desk photo file"
        disabled={!valid || loading}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void read(file);
        }}
      />
      <small className="fileLimit">
        JPEG or PNG · Up to 20 MB and 25 megapixels
      </small>
    </>
  );
}

export function SavePhoto({
  original,
  desk,
  source,
  layer,
  report,
}: {
  original: boolean;
  desk: Desk;
  source: RefObject<HTMLCanvasElement | null>;
  layer: RefObject<PhotoLayer | null>;
  report: (s: string) => void;
}) {
  const [saving, busy] = useState(false);
  const ticket = useRef(0);
  useEffect(
    () => () => {
      ticket.current++;
    },
    [],
  );
  async function save() {
    const photo = source.current,
      overlay = layer.current;
    if (!photo || !overlay) return;
    const id = ++ticket.current;
    const composite = document.createElement("canvas");
    busy(true);
    report("");
    try {
      composite.width = photo.width;
      composite.height = photo.height;
      const ctx = composite.getContext("2d")!;
      ctx.drawImage(photo, 0, 0);
      if (!overlay.drawOn(ctx)) {
        report("Wait for the preview to load, then save again.");
        return;
      }
      const caption = [desk.left, desk.right]
        .map(
          (m, i) =>
            (i ? "R " : "L ") +
            m.diagonal +
            "″ " +
            m.ratio +
            (m.portrait ? " portrait" : "") +
            " " +
            m.angle +
            "°",
        )
        .join("   /   ");
      await savePreview(
        composite,
        "CompareBySize   ·   " + caption + "   ·   Estimate",
      );
      if (id === ticket.current) report("PNG ready. Check your downloads.");
    } catch {
      if (id === ticket.current)
        report("Couldn’t save this image. Try again with a smaller photo.");
    } finally {
      composite.width = composite.height = 0;
      if (id === ticket.current) busy(false);
    }
  }
  return (
    <button disabled={saving || original} onClick={save}>
      <Download />
      {saving ? "Saving…" : "Save image"}
    </button>
  );
}

export function PhotoDimensions({
  screen,
  other,
  edit,
}: {
  screen: Monitor;
  other?: Monitor;
  edit: (patch: Partial<Monitor>) => void;
}) {
  const [draft, type] = useState<string | null>(null);
  const mixedSize = other && screen.diagonal !== other.diagonal;
  const mixedRatio = other && screen.ratio !== other.ratio;
  const [min, max] = limits.diagonal;
  const valid =
    draft === null ||
    (/^\d{1,2}(\.\d{0,3})?$/.test(draft) && +draft >= min && +draft <= max);
  function commit() {
    if (draft !== null && valid) edit({ diagonal: Number(draft) });
    type(null);
  }
  return (
    <>
      <div className="photoDimensions">
        <label>
          Size (in)
          <input
            aria-label="Diagonal in inches"
            aria-invalid={!valid}
            value={draft ?? (mixedSize ? "" : screen.diagonal)}
            placeholder="Mixed"
            inputMode="decimal"
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => type(e.target.value.replace(",", "."))}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
            }}
          />
        </label>
        <label>
          Ratio
          <select
            aria-label="Screen ratio"
            value={mixedRatio ? "" : screen.ratio}
            onChange={(e) =>
              edit({ native: 0, ratio: e.target.value as Monitor["ratio"] })
            }
          >
            {mixedRatio && (
              <option disabled value="">
                Mixed
              </option>
            )}
            {ratios.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </label>
      </div>
      {!valid && (
        <small role="alert">Enter 8–65 inches, up to 3 decimals.</small>
      )}
    </>
  );
}
