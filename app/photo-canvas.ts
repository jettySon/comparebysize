import type { Point } from "./projection";

export function draw(
  canvas: HTMLCanvasElement,
  image: ImageBitmap,
  points: Point[],
  candidate: Point[] | null,
) {
  const ctx = canvas.getContext("2d")!;
  const weight = Math.max(1, Math.max(image.width, image.height) / 300);
  ctx.clearRect(0, 0, image.width, image.height);
  ctx.drawImage(image, 0, 0);
  ctx.lineWidth = weight;
  ctx.lineJoin = "round";
  function polygon(path: Point[], preview: boolean) {
    if (path.length < 2) return;
    ctx.beginPath();
    path.forEach(({ x, y }, i) =>
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y),
    );
    if (path.length === 4) ctx.closePath();
    ctx.setLineDash(preview ? [] : [weight * 2, weight * 1.5]);
    if (preview) {
      ctx.fillStyle = "rgba(26,104,255,.24)";
      ctx.fill();
    }
    ctx.strokeStyle = "#08152f";
    ctx.lineWidth = weight * 1.6;
    ctx.stroke();
    ctx.strokeStyle = preview ? "#52e2ff" : "#fff";
    ctx.lineWidth = weight;
    ctx.stroke();
  }
  polygon(points, false);
  if (candidate) polygon(candidate, true);
}
export function magnify(
  canvas: HTMLCanvasElement,
  image: ImageBitmap,
  p: Point,
) {
  const ctx = canvas.getContext("2d")!;
  const crop = Math.min(100, Math.max(image.width, image.height) / 9);
  ctx.fillStyle = "#11223a";
  ctx.fillRect(0, 0, 200, 200);
  ctx.drawImage(
    image,
    p.x - crop / 2,
    p.y - crop / 2,
    crop,
    crop,
    0,
    0,
    200,
    200,
  );
  ctx.beginPath();
  ctx.moveTo(0, 100);
  ctx.lineTo(200, 100);
  ctx.moveTo(100, 0);
  ctx.lineTo(100, 200);
  ctx.strokeStyle = "black";
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.strokeStyle = "#52e2ff";
  ctx.lineWidth = 2;
  ctx.stroke();
}
