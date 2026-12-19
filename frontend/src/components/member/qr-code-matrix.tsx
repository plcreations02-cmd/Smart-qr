/* eslint-disable @next/next/no-img-element */

const QR_MATRIX: readonly string[] = [
  "1111111010110101001111111",
  "1000001001011010101000001",
  "1011101011001101001011101",
  "1011101001101010101011101",
  "1011101010110011001011101",
  "1000001001001100101000001",
  "1111111010101010101111111",
  "0000000011010110000000000",
  "1011011100101001101101010",
  "0100100000000000000110101",
  "1101101000000000001011011",
  "0010010000000000000100110",
  "1011101000000000001101001",
  "0110010000000000000010110",
  "1101011000000000001011101",
  "0010100000000000000100011",
  "1011011101101011111011010",
  "0000000010011010001001101",
  "1111111011010110101011011",
  "1000001000101000100010100",
  "1011101011011101111110111",
  "1011101010100010100001010",
  "1011101001110101101110101",
  "1000001010001100001001010",
  "1111111011010011101110111",
];

export function QrCodeMatrix() {
  const size = QR_MATRIX.length;

  return (
    <div className="relative mx-auto flex h-[156px] w-[156px] items-center justify-center rounded-xl bg-white p-1.5">
      <svg
        viewBox={`0 0 ${size} ${size}`}
        className="h-full w-full"
        shapeRendering="crispEdges"
        role="img"
        aria-label="Anbu Cafe Smart QR Code"
      >
        <rect width={size} height={size} fill="#FFFFFF" />
        {QR_MATRIX.map((row, y) =>
          row.split("").map((cell, x) =>
            cell === "1" ? (
              <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill="#111827" />
            ) : null
          )
        )}
      </svg>

      <div className="absolute flex h-10 w-10 items-center justify-center rounded-lg bg-white p-1.5 shadow-[0_2px_8px_rgba(17,24,39,0.12)] ring-1 ring-[#F3F4F6]">
        <img
          src="/images/pl-logo-mark.png"
          alt="PL Creations"
          width={28}
          height={28}
          className="h-full w-full object-contain"
        />
      </div>
    </div>
  );
}
