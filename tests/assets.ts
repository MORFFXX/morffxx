import sharp from "sharp";
for (let side = 0; side < 2; side++) {
  let svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720"><defs><linearGradient id="a" x2=".8" y2="1"><stop stop-color="' +
    (side ? "#df533f" : "#102342") +
    '"/><stop offset="1" stop-color="' +
    (side ? "#380e48" : "#106480") +
    '"/></linearGradient></defs><rect width="1280" height="720" fill="url(#a)"/><circle cx="' +
    (side ? 820 : 425) +
    '" cy="300" r="195" fill="' +
    (side ? "#ffcb82" : "#a3ffef") +
    '"/>';
  for (let i = 0; i < 190; i++) {
    let path = "M-10 740";
    for (let x = -10; x <= 1300; x += 5) {
      const y =
        380 +
        i * 2.15 +
        90 * Math.cos(x * 0.006 + side * 3 + i * 0.013) +
        60 * Math.sin(x * 0.013 + i * 0.021 + side) +
        12 * Math.sin(x * 0.03 - i * 0.05);
      path += " L" + x + " " + y.toFixed(1);
    }
    svg +=
      '<path d="' +
      path +
      ' L1300 740Z" fill="#101122" stroke="' +
      (side ? "#ff9165" : "#5aeadd") +
      '" stroke-width=".95"/>';
  }
  await sharp(Buffer.from(svg + "</svg>"))
    .png()
    .toFile("apps/studio/public/" + side + ".png");
}
