import { ImageResponse } from "next/og";

// The wordmark's accent "?" on the After dark page.
// ImageResponse can't read CSS variables, so these mirror --bg and --accent in src/app/globals.css.
const BG = "#101012";
const ACCENT = "#ff4d6d";

// Outline of "?" in Special Gothic Condensed One (the display font), so no font file is needed here.
const MARK = { w: 316, h: 650, d: "M150 0L186 1L218 7L237 14L264 30L285 50L285 52L288 54L288 56L296 66L298 72L300 73L310 99L316 132L316 176L312 203L306 224L292 255L290 256L278 279L276 280L260 306L257 308L255 313L235 338L235 340L221 359L211 378L206 392L201 415L197 469L118 469L117 466L117 406L121 377L131 345L150 308L161 292L162 288L168 281L169 277L177 267L191 241L193 240L196 232L198 231L208 209L212 194L215 169L213 132L206 111L194 96L177 86L168 84L151 84L132 90L124 97L122 97L114 106L103 127L98 150L96 171L96 205L98 227L2 224L0 195L1 154L7 116L18 84L34 57L61 30L88 14L119 4ZM109 552L209 552L209 650L109 650Z" };

export function brandIcon(size: number, { rounded }: { rounded: boolean }) {
  const height = size * 0.66;
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: BG,
          borderRadius: rounded ? size * 0.22 : 0,
        }}
      >
        <svg width={(height * MARK.w) / MARK.h} height={height} viewBox={`0 0 ${MARK.w} ${MARK.h}`}>
          <path d={MARK.d} fill={ACCENT} />
        </svg>
      </div>
    ),
    { width: size, height: size },
  );
}
