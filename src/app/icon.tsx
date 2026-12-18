import { ImageResponse } from "next/og";

export const size = { width: 512, height: 512 };
export const contentType = "image/png";

/** Her round black cat on a chalkboard. */
export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "radial-gradient(circle at 35% 25%, #2c5445 0%, #1d3a30 60%, #152c24 100%)",
          borderRadius: 120,
        }}
      >
        <svg width="380" height="380" viewBox="0 0 160 160">
          <path d="M50 74 L54 40 L76 60Z M110 74 L106 40 L84 60Z" fill="#26252c" />
          <path d="M55 66 L57 49 L69 60Z M105 66 L103 49 L91 60Z" fill="#5a3946" />
          <ellipse cx="80" cy="88" rx="44" ry="36" fill="#26252c" />
          <ellipse cx="64" cy="84" rx="8.5" ry="9" fill="#f2c14e" />
          <ellipse cx="96" cy="84" rx="8.5" ry="9" fill="#f2c14e" />
          <ellipse cx="64" cy="84" rx="2.6" ry="7" fill="#141317" />
          <ellipse cx="96" cy="84" rx="2.6" ry="7" fill="#141317" />
          <path d="M76 96 H84 L80 100Z" fill="#c98a9a" />
          <path d="M118 30 l4 9 10 1 -7.5 7 2 10 -8.5 -5 -8.5 5 2 -10 -7.5 -7 10 -1z" fill="#f5b82e" />
        </svg>
      </div>
    ),
    size,
  );
}
