import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const alt = "A birthday card for Kakak Sha’irah, from the family";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image() {
  // Bundled in the repo so the build never depends on downloading a font.
  const font = await readFile(join(process.cwd(), "src/assets/fraunces-italic-600.ttf"));
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          padding: 90,
          color: "#f3efe4",
          background: "radial-gradient(circle at 15% 10%, #2c5445 0%, transparent 55%), radial-gradient(circle at 90% 80%, #24463a 0%, transparent 50%), #1d3a30",
          border: "18px solid #9a6a43",
          fontFamily: "Fraunces",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
          <div style={{ fontSize: 34, opacity: 0.7, fontStyle: "italic" }}>A birthday card from the family</div>
          <div style={{ fontSize: 118, fontStyle: "italic", lineHeight: 1.05, marginTop: 14, color: "#ffe08a" }}>For Kakak</div>
          <div style={{ fontSize: 118, fontStyle: "italic", lineHeight: 1.05, color: "#ffe08a" }}>Sha’irah</div>
          <div style={{ fontSize: 34, opacity: 0.7, marginTop: 28, fontStyle: "italic" }}>Open when it’s your day.</div>
        </div>
        <svg width="300" height="300" viewBox="0 0 160 160">
          <path d="M80 60 C44 60 24 94 24 120 C24 143 46 151 80 151 C114 151 136 143 136 120 C136 94 116 60 80 60Z" fill="#232229" />
          <path d="M50 50 L54 18 L76 38Z M110 50 L106 18 L84 38Z" fill="#232229" />
          <ellipse cx="80" cy="58" rx="35" ry="28" fill="#232229" />
          <ellipse cx="67" cy="56" rx="7" ry="7.5" fill="#f2c14e" />
          <ellipse cx="93" cy="56" rx="7" ry="7.5" fill="#f2c14e" />
          <ellipse cx="67" cy="56" rx="2" ry="5.6" fill="#141317" />
          <ellipse cx="93" cy="56" rx="2" ry="5.6" fill="#141317" />
          <path d="M76.5 64 H83.5 L80 67.5Z" fill="#c98a9a" />
        </svg>
      </div>
    ),
    { ...size, fonts: [{ name: "Fraunces", data: font, style: "italic", weight: 600 }] },
  );
}
