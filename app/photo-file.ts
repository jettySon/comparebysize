// Check dimensions before allocating a decoded bitmap. Ignore names and MIME
// hints from the file picker. Never insert the original file in the DOM.
function dimensions(bytes: DataView) {
  const word = (i: number) => bytes.getUint16(i);
  const uint = (i: number) => bytes.getUint32(i);
  if (
    uint(0) === 0x89504e47 &&
    uint(4) === 0x0d0a1a0a &&
    uint(12) === 0x49484452
  )
    return [uint(16), uint(20)];
  if (word(0) === 0xffd8) {
    let i = 2;
    while (i + 8 < bytes.byteLength && bytes.getUint8(i) === 255) {
      while (bytes.getUint8(i) === 255) i++;
      const marker = bytes.getUint8(i++);
      if ([0xc0, 0xc1, 0xc2].includes(marker))
        return [word(i + 5), word(i + 3)];
      if (marker === 0xda || word(i) < 2) break;
      i += word(i);
    }
  }
  return null;
}
export async function openPhoto(file: File) {
  const limit = "Choose a JPEG or PNG up to 20 MB and 25 megapixels.";
  if (file.size > 20_000_000) throw new Error(limit);
  const data = await file.slice(0, 1024 * 1024).arrayBuffer();
  const size = dimensions(new DataView(data));
  if (
    !size ||
    size[0] * size[1] > 25_000_000 ||
    Math.max(...size) > 12000 ||
    Math.min(...size) < 32
  )
    throw new Error(limit);
  const image = await createImageBitmap(file, {
    imageOrientation: "from-image",
  });
  const scale = 2048 / Math.max(image.width, image.height);
  if (scale >= 1) return image;
  try {
    return await createImageBitmap(image, {
      resizeWidth: Math.round(image.width * scale),
      resizeHeight: Math.round(image.height * scale),
      resizeQuality: "high",
    });
  } finally {
    image.close();
  }
}

export async function savePreview(source: HTMLCanvasElement, caption: string) {
  const output = document.createElement("canvas");
  output.width = source.width;
  const font = Math.max(10, Math.round(output.width / 40));
  output.height = source.height + font * 2;
  const ctx = output.getContext("2d")!;
  ctx.fillStyle = "#12213a";
  ctx.fillRect(0, 0, output.width, output.height);
  ctx.drawImage(source, 0, 0);
  ctx.fillStyle = "white";
  ctx.font = "bold " + font + "px sans-serif";
  ctx.textBaseline = "middle";
  ctx.fillText(caption, font * 0.5, source.height + font, output.width - font);
  const blob = await new Promise<Blob | null>((resolve) =>
    output.toBlob(resolve, "image/png"),
  );
  output.width = output.height = 0;
  if (!blob) throw new Error();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "comparebysize-preview.png";
  link.target = "_blank";
  link.rel = "noopener";
  try {
    link.click();
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
