"use client";
import { useState } from "react";
import { deskPath } from "../catalog";
import { deskQuery, type Desk } from "../desk-model";
import Density from "../dual-monitor-desk-calculator/density";
import { useReady } from "../use-ready";

export default function Calculator({ start }: { start: Desk }) {
  const [desk, set] = useState(start);
  const ready = useReady();
  return (
    <>
      <Density
        standalone
        desk={desk}
        ready={ready}
        change={(side, patch) => {
          const next = { ...desk, [side]: { ...desk[side], ...patch } };
          set(next);
          history.replaceState(null, "", "?" + deskQuery(next));
        }}
      />
      <a href={deskPath + "?" + deskQuery(desk)}>
        Check these monitors on a desk →
      </a>
    </>
  );
}
