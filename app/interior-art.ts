// Deterministic, locally drawn materials. No remote textures or image requests.
export function paint(
  kind: "film" | "timber" | "weave" | "shadow" | "wall",
  tone: string,
) {
  const canvas = document.createElement("canvas");
  const w = (canvas.width = kind === "shadow" ? 128 : 1024);
  const h = (canvas.height =
    kind === "film" ? 576 : kind === "timber" ? 256 : w);
  const c = canvas.getContext("2d")!;
  let seed = 28;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function wash(color: string | CanvasGradient) {
    c.fillStyle = color;
    c.fillRect(0, 0, w, h);
  }
  function gradient(...colors: string[]) {
    const g = c.createLinearGradient(0, 0, 0, h);
    colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
    wash(g);
  }
  function glow(x: number, y: number, r: number, color: string) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, color.slice(0, 7) + "00");
    wash(g);
  }
  if (kind === "shadow") {
    glow(64, 64, 64, "#211407bb");
  } else if (kind === "wall") {
    wash(tone);
    glow(945, 284, 840, "#ffefd684");
    glow(164, 480, 280, "#ffbb6166");
    const shade = c.createLinearGradient(0, 0, w, 0);
    shade.addColorStop(0, "#381e1444");
    shade.addColorStop(0.15, "#381e1400");
    shade.addColorStop(0.9, "#381e1400");
    shade.addColorStop(1, "#381e1422");
    wash(shade);
    const floor = c.createLinearGradient(0, 850, 0, h);
    floor.addColorStop(0, "#2c1c1400");
    floor.addColorStop(1, "#2c1c1480");
    wash(floor);
  } else if (kind === "timber" || kind === "weave") {
    wash(tone);
    for (let i = 0; i < 6500; i++) {
      c.fillStyle = random() > 0.5 ? "#ffe2b31c" : "#27160718";
      const x = random() * w,
        y = random() * h;
      if (kind === "timber") c.fillRect(x, y, random() * 250, random() * 2);
      else c.fillRect(x, y, random() * 24, 2);
    }
    if (kind === "weave") {
      c.strokeStyle = "#47312063";
      c.lineWidth = 3;
      for (const pad of [34, 45, 65])
        c.strokeRect(pad, pad, w - 2 * pad, h - 2 * pad);
    }
  } else {
    gradient("#244580", "#718acf", "#ff9786", "#ffdf9e", "#93659d", "#291f57");
    glow(630, 245, 300, "#ffb55c");
    c.fillStyle = "#fff8c4";
    c.beginPath();
    c.arc(630, 227, 70, 0, Math.PI * 2);
    c.fill();
    for (let i = 0; i < 100; i++) {
      c.fillStyle = "#ffe2cb44";
      c.fillRect(
        random() * w,
        80 + random() * 155,
        random() * 180,
        random() * 4,
      );
    }
    function ridge(y: number, height: number, color: string, phase: number) {
      c.fillStyle = color;
      c.beginPath();
      c.moveTo(0, h);
      let rough = 0;
      for (let x = 0; x <= w; x += 2) {
        rough = 0.91 * rough + (random() - 0.5) * 8;
        c.lineTo(
          x,
          y +
            height *
              (Math.sin(x * 0.011 + phase) * 0.5 +
                Math.sin(x * 0.026) * 0.16 -
                Math.abs(x - 630) / 530) +
            rough,
        );
      }
      c.lineTo(w, h);
      c.fill();
    }
    ridge(323, 130, "#b86079", 0.3);
    ridge(366, 155, "#643f78", 1);
    ridge(393, 116, "#332d60", 2);
    c.fillStyle = "#242557";
    c.fillRect(0, 383, w, h - 383);
    const water = c.createLinearGradient(0, 383, 0, h);
    water.addColorStop(0, "#fba887");
    water.addColorStop(1, "#49447d");
    c.fillStyle = water;
    c.fillRect(0, 383, w, h - 383);
    for (let i = 0; i < 1400; i++) {
      const x = random() * w;
      c.fillStyle =
        Math.abs(x - 630) < random() * 100 ? "#ffe99abc" : "#3d34824d";
      c.fillRect(x, 383 + random() * 195, random() * 65, random() * 3);
    }
    ridge(612, 163, "#171b42", 0);
    for (let i = 0; i < 160; i++) {
      const x = random() * w,
        y = 510 + Math.sin(x * 0.005) * 62 + random() * 100;
      if (x > 340 && x < 885) continue;
      c.fillStyle = "#11162f";
      const size = 18 + random() * 100;
      for (let j = 0; j < 6; j++) {
        const a = y - size + j * size * 0.15,
          r = size * (0.045 + j * 0.016);
        c.beginPath();
        c.moveTo(x, a);
        c.lineTo(x + r, a + size * 0.32);
        c.lineTo(x - r, a + size * 0.32);
        c.fill();
      }
    }
  }
  return canvas;
}

// A tile of staggered oak boards with subtle, deterministic grain.
export function oak() {
  const tile = document.createElement("canvas");
  tile.width = tile.height = 1024;
  const c = tile.getContext("2d")!;
  const grain = paint("timber", "#dfbd97");
  c.fillStyle = "#ac896d";
  c.fillRect(0, 0, 1024, 1024);
  for (let row = 0; row < 12; row++) {
    const y = (row * 1024) / 12;
    for (let j = -1; j < 2; j++) {
      const x = 512 * j + ((row * 193) % 512);
      c.drawImage(grain, x, y, 511, 84);
      c.fillStyle = (row + j) % 2 ? "#fffae823" : "#6f48230d";
      c.fillRect(x, y, 511, 84);
    }
  }
  return tile;
}
export function print() {
  const tile = document.createElement("canvas");
  tile.width = 512;
  tile.height = 640;
  const c = tile.getContext("2d")!;
  c.fillStyle = "#fff3dd";
  c.fillRect(0, 0, 512, 640);
  c.fillStyle = "#db784d";
  c.beginPath();
  c.arc(292, 217, 104, 0, Math.PI * 2);
  c.fill();
  for (const [i, color] of ["#d6ad79", "#7e9997", "#32575e"].entries()) {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(0, 640);
    c.lineTo(0, 275 + i * 80);
    c.bezierCurveTo(180, 160 + i * 180, 330, 530 - i * 90, 512, 291 + i * 75);
    c.lineTo(512, 640);
    c.fill();
  }
  return tile;
}
