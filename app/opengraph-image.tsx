import { ImageResponse } from "next/og";

export const alt =
  "Apprendimy. Segui la curiosità. Trova la tua strada. 100% gratuito.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          padding: "65px 75px",
          background: "#0a0a0a",
          color: "#f2f3ee",
          position: "relative",
          overflow: "hidden",
        }}
      >
        {[0, 1, 2, 3, 4].map((i) => (
          <div
            key={i}
            style={{
              position: "absolute",
              width: 480 + i * 100,
              height: 270 + i * 60,
              right: -180 - i * 30,
              top: 190 - i * 20,
              border: "1px solid #39452a",
              borderRadius: "50%",
              transform: "rotate(-25deg)",
            }}
          />
        ))}
        <div
          style={{
            display: "flex",
            fontSize: 15,
            letterSpacing: 3,
            color: "#c8f06a",
          }}
        >
          LA CURIOSITÀ MERITA SPAZIO.
        </div>
        <div
          style={{
            display: "flex",
            fontSize: 144,
            fontWeight: 700,
            letterSpacing: -9,
            marginTop: 58,
          }}
        >
          Apprendimy
        </div>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            fontSize: 38,
            letterSpacing: -1,
            marginTop: 34,
          }}
        >
          <span>Segui la curiosità.</span>
          <span style={{ color: "#a7b099" }}>Trova la tua strada.</span>
        </div>
        <div
          style={{
            display: "flex",
            fontSize: 17,
            marginTop: "auto",
            color: "#c8f06a",
          }}
        >
          100% gratuito. Nessun abbonamento.
        </div>
      </div>
    ),
    size,
  );
}
