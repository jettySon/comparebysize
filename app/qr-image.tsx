import { QRCodeSVG } from "qrcode.react";
import { useLayoutEffect, useRef } from "react";

export default function QRImage({ value }: { value: string }) {
  const ref = useRef<SVGSVGElement>(null);
  useLayoutEffect(() => {
    const svg = ref.current!;
    const box = svg.parentElement!;
    // Keep every module the same whole number of CSS pixels, including
    // after a phone rotates. Fractional scaling distorts small finder patterns.
    function fit() {
      const cells = svg.viewBox.baseVal.width;
      const pitch = Math.floor(box.clientWidth / cells);
      if (pitch > 0) svg.style.width = cells * pitch + "px";
    }
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(box);
    return () => observer.disconnect();
  }, [value]);
  return (
    <QRCodeSVG
      ref={ref}
      className="qrImage"
      role="img"
      aria-label="Comparison QR code"
      value={value}
      level="M"
      size={320}
      marginSize={4}
    />
  );
}
