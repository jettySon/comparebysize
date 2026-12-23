import "@fontsource-variable/manrope";
import "./style.css";
export const metadata = {
  title: "TV Size Comparison | CompareBySize",
  description:
    "Compare TV dimensions and screen area side by side or in an overlay.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
