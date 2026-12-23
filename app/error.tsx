"use client";
export default function Failure({ reset }: { reset: () => void }) {
  return (
    <main className="wrap fallback" role="alert">
      <h1>Couldn’t load the comparison</h1>
      <p>Check your connection and try again.</p>
      <button className="primary" onClick={reset}>
        Try again
      </button>
    </main>
  );
}
