import { useEffect, useRef, memo } from "react";
export const Landscape = memo(function Landscape() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    const c = ctx;
    c.resetTransform();
    c.scale(2, 2);
    function shape(d: string, color: string) {
      c.fillStyle = color;
      c.fill(new Path2D(d));
    }
    function poly(pts: string[], color: string) {
      shape("M" + pts.join(" L") + " Z", color);
    }
    const sky = c.createLinearGradient(0, 0, 0, 220);
    sky.addColorStop(0, "#dedaff");
    sky.addColorStop(0.72, "#f9e7e6");
    sky.addColorStop(1, "#e9e0ff");
    c.fillStyle = sky;
    c.fillRect(0, 0, 700, 220);
    c.fillStyle = "#fff6de";
    c.beginPath();
    c.arc(516, 81, 48, 0, Math.PI * 2);
    c.fill();
    for (const [x, y, k] of [
      [210, 55, 0.68],
      [572, 38, 0.61],
      [369, 85, 0.4],
      [86, 110, 0.8],
    ]) {
      c.save();
      c.translate(x, y);
      c.scale(k, k);
      shape("M0 15 Q5 7 16 10 Q22 -3 34 3 Q52 -23 72 6 Q85 0 94 12 L117 15Z", "#fffaffb0");
      c.restore();
    }
    poly(
      [
        "0 162",
        "108 119",
        "147 135",
        "208 100",
        "245 124",
        "285 109",
        "360 144",
        "407 113",
        "423 118",
        "455 98",
        "501 120",
        "577 72",
        "638 110",
        "700 80",
        "700 220",
        "0 220",
      ],
      "#cbc1fa"
    );
    poly(
      [
        "0 200",
        "120 143",
        "191 165",
        "295 116",
        "329 127",
        "383 94",
        "415 112",
        "426 110",
        "480 136",
        "578 91",
        "638 124",
        "700 91",
        "700 220",
        "0 220",
      ],
      "#b2a5f4"
    );
    poly(
      [
        "141 220",
        "273 160",
        "346 125",
        "380 131",
        "445 81",
        "465 90",
        "504 130",
        "536 148",
        "590 122",
        "700 135",
        "700 220",
      ],
      "#9183e7"
    );
    poly(["445 81", "412 147", "355 181", "428 163", "509 135", "463 92"], "#7567d5");
    poly(
      [
        "397 118",
        "445 81",
        "465 90",
        "486 111",
        "455 99",
        "459 107",
        "442 98",
        "431 109",
        "434 96",
      ],
      "#ebe9ff"
    );
    poly(
      [
        "353 220",
        "465 150",
        "498 140",
        "537 106",
        "561 100",
        "619 50",
        "648 67",
        "700 116",
        "700 220",
      ],
      "#8172dc"
    );
    poly(
      [
        "619 50",
        "600 100",
        "601 115",
        "565 155",
        "624 124",
        "643 133",
        "700 166",
        "700 116",
        "648 67",
      ],
      "#5e52bf"
    );
    poly(
      [
        "536 107",
        "619 50",
        "648 67",
        "682 100",
        "647 82",
        "651 93",
        "624 73",
        "611 85",
        "607 78",
        "587 96",
        "582 89",
      ],
      "#f6f4ff"
    );
    poly(
      [
        "275 220",
        "416 177",
        "445 184",
        "519 154",
        "565 158",
        "624 114",
        "651 124",
        "700 100",
        "700 220",
      ],
      "#6558c7"
    );
    shape("M345 220 Q442 208 521 188 T700 141 V220Z", "#4c40a2");
    function pine(x: number, y: number, h: number, color: string) {
      poly(
        [
          x + " " + (y - h),
          x - h * 0.14 + " " + (y - h * 0.46),
          x - h * 0.065 + " " + (y - h * 0.5),
          x - h * 0.21 + " " + y,
          x + h * 0.21 + " " + y,
          x + h * 0.065 + " " + (y - h * 0.5),
          x + h * 0.14 + " " + (y - h * 0.46),
        ],
        color
      );
    }
    for (let i = 0; i < 91; i++) {
      let x = 380 + i * 3.6;
      pine(
        x,
        227 - (x - 380) * 0.22 + Math.sin(i * 0.21) * 7,
        9 + Math.abs(Math.sin(i * 24)) * i * 0.38,
        "#4c40a2"
      );
    }
    for (let i = 0; i < 52; i++) {
      let x = 430 + i * 5.5;
      pine(x, 237 - (x - 430) * 0.12, 17 + Math.abs(Math.sin(i * 6.7)) * i * 0.9, "#393489");
    }
    const fog = c.createLinearGradient(0, 0, 320, 0);
    fog.addColorStop(0, "#eeebff");
    fog.addColorStop(0.34, "#eeebfff0");
    fog.addColorStop(1, "#eeebff00");
    c.fillStyle = fog;
    c.fillRect(0, 0, 700, 220);
    c.strokeStyle = "#7455d9";
    c.lineWidth = 1.8;
    c.setLineDash([5, 5]);
    c.stroke(
      new Path2D("M110 167 C180 161 245 126 265 95 C291 48 223 56 245 91 C263 124 323 83 356 60")
    );
    poly(["333 44", "419 18", "374 85", "369 60"], "#7653f3");
    poly(["369 60", "419 18", "356 54", "355 75"], "#41269f");
    poly(["355 75", "369 60", "373 68"], "#a79bfe");
    poly(["333 44", "419 18", "356 54"], "#967cff");
  }, []);
  return <canvas ref={ref} width={1400} height={440} aria-hidden="true" />;
});
