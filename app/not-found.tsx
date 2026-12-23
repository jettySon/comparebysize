import Link from "next/link";
export default function Missing() {
  return (
    <main className="wrap fallback">
      <h1>Comparison not found</h1>
      <p>Choose your TV sizes to start a new comparison.</p>
      <Link href="/">Open TV size comparison</Link>
    </main>
  );
}
