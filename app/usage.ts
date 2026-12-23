// An isolated QA build can observe event names only. No analytics client or transport.
import { type State } from "./model";
type Action =
  | "comparison_changed"
  | "layout_changed"
  | "distance_changed"
  | "corner_marking_started"
  | "room_preview_completed"
  | "share_succeeded"
  | "image_exported";
export function signal(lab: boolean, event: Action) {
  if (lab)
    window.dispatchEvent(new CustomEvent("cbs-action", { detail: event }));
}
export function changed(before: State, after: State): Action | null {
  if (before.sizes.join() !== after.sizes.join() || before.base !== after.base)
    return "comparison_changed";
  if (before.distance !== after.distance) return "distance_changed";
  if (
    (before.studio !== after.studio &&
      (!before.studio ||
        !after.studio ||
        (
          Object.keys(before.studio) as (keyof NonNullable<State["studio"]>)[]
        ).some((key) => before.studio?.[key] !== after.studio?.[key]))) ||
    before.view !== after.view ||
    before.align !== after.align ||
    before.unit !== after.unit ||
    before.wall !== after.wall ||
    before.height !== after.height
  )
    return "layout_changed";
  return null;
}

// One ordered sequence per lab page load. Repeated edits, out-of-order
// shares and cancelled attempts must not advance the sequence.
export function observeJourney() {
  const sequence: Action[][] = [
    ["comparison_changed", "layout_changed", "distance_changed"],
    ["corner_marking_started"],
    ["room_preview_completed"],
    ["share_succeeded"],
  ];
  const stages = ["session", "engaged", "marking", "previewed", "shared"];
  let index = 0;
  function emit() {
    window.dispatchEvent(
      new CustomEvent("cbs-stage", { detail: stages[index] }),
    );
  }
  function advance(event: Event) {
    if (sequence[index]?.includes((event as CustomEvent<Action>).detail)) {
      index++;
      emit();
    }
  }
  window.addEventListener("cbs-action", advance);
  emit();
  return () => window.removeEventListener("cbs-action", advance);
}
