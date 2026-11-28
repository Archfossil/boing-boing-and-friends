import Phaser from 'phaser';
import { COLORS } from './characters';

// PLACEHOLDER ART. Every sprite is drawn with Phaser Graphics at boot so the
// game runs with no image files. When real art lands in public/assets/, load it
// in BootScene under the SAME texture keys and delete the matching draw here.

type G = Phaser.GameObjects.Graphics;

function eye(g: G, x: number, y: number, r = 6) {
  g.fillStyle(COLORS.ink).fillCircle(x, y, r);
  g.fillStyle(0xffffff).fillCircle(x + r * 0.35, y - r * 0.35, r * 0.35);
}

function cheeks(g: G, x1: number, x2: number, y: number) {
  g.fillStyle(0xff5fa2, 0.45).fillEllipse(x1, y, 14, 8).fillEllipse(x2, y, 14, 8);
}


// Penguins (Taco & Peso): a posable body plus separate flippers and neckwear.
// The body frame is 130×165; feet at the bottom middle; shoulders at (14, 86) and (116, 86).
function penguinBody(g: G) {
  g.fillStyle(COLORS.penguinDark).fillEllipse(65, 90, 116, 144);
  g.fillStyle(0xffffff).fillEllipse(65, 110, 78, 92); // belly
  g.fillStyle(0xffffff).fillEllipse(52, 52, 34, 36).fillEllipse(78, 52, 34, 36); // face
  eye(g, 54, 52, 6);
  eye(g, 76, 52, 6);
  g.fillStyle(COLORS.penguinBeak).fillTriangle(56, 64, 74, 64, 65, 77);
  cheeks(g, 44, 86, 70);
  g.fillStyle(COLORS.penguinBeak).fillEllipse(44, 158, 36, 12).fillEllipse(86, 158, 36, 12); // feet
}
/** Taco's scarf: a band round the neck with a striped tail. `stripe` is drawn lighter/darker. */
function scarfShape(g: G, color: number, stripe: number) {
  g.fillStyle(color).fillRoundedRect(24, 74, 82, 17, 8).fillRoundedRect(76, 84, 19, 48, 6);
  g.fillStyle(stripe).fillRect(76, 100, 19, 5).fillRect(76, 112, 19, 5);
}
/** Peso's neckerchief: a band and a triangle with polka dots. */
function kerchiefShape(g: G, color: number, dots: number) {
  g.fillStyle(color).fillRoundedRect(28, 74, 74, 13, 6).fillTriangle(38, 80, 92, 80, 65, 114);
  g.fillStyle(dots).fillCircle(54, 88, 3).fillCircle(72, 90, 3).fillCircle(64, 100, 3);
}
/** A whole penguin in its resting pose (for the menu card). */
function wholePenguin(g: G, neck: (g: G) => void) {
  g.save();
  g.translateCanvas(10, 0);
  g.fillStyle(COLORS.penguinDark).fillEllipse(6, 104, 22, 64).fillEllipse(124, 104, 22, 64);
  penguinBody(g);
  neck(g);
  g.restore();
}

const draws: Record<string, [number, number, (g: G) => void]> = {
  // Boing-Boing — pink round fox (faces right)
  boing: [96, 96, (g) => {
    g.fillStyle(COLORS.boingPink);
    g.fillTriangle(10, 60, 4, 40, 26, 52); // tail tip area
    g.fillStyle(COLORS.boingMuzzle).fillCircle(8, 46, 7);
    g.fillStyle(COLORS.boingPink);
    g.fillTriangle(26, 34, 30, 4, 50, 26);
    g.fillTriangle(70, 34, 66, 4, 46, 26);
    g.fillStyle(0xffd0e6).fillTriangle(31, 28, 33, 12, 44, 24).fillTriangle(65, 28, 63, 12, 52, 24);
    g.fillStyle(COLORS.boingPink).fillCircle(48, 56, 36);
    g.fillStyle(COLORS.boingMuzzle).fillEllipse(56, 70, 40, 26);
    eye(g, 44, 50);
    eye(g, 66, 50);
    g.fillStyle(COLORS.ink).fillEllipse(58, 64, 9, 6);
    cheeks(g, 34, 78, 62);
  }],

  // Kitty Cat — light-blue cat (faces right)
  kitty: [80, 80, (g) => {
    g.fillStyle(COLORS.kittyBlue);
    g.fillTriangle(16, 30, 18, 4, 36, 20);
    g.fillTriangle(64, 30, 62, 4, 44, 20);
    g.fillStyle(0xd6ecff).fillTriangle(21, 24, 22, 10, 32, 20).fillTriangle(59, 24, 58, 10, 48, 20);
    g.fillStyle(COLORS.kittyBlue).fillCircle(40, 46, 30);
    g.fillStyle(COLORS.kittyBelly).fillEllipse(44, 58, 30, 18);
    eye(g, 32, 42, 5);
    eye(g, 52, 42, 5);
    g.fillStyle(0xff8fb0).fillTriangle(40, 52, 46, 52, 43, 56);
    g.lineStyle(2, COLORS.ink, 0.6);
    g.lineBetween(56, 54, 72, 50).lineBetween(56, 57, 72, 58);
    cheeks(g, 24, 60, 52);
  }],

  // Dumpling — dolphin, cyan top / white bottom (faces right)
  dumpling: [140, 80, (g) => {
    g.fillStyle(COLORS.dumplingCyan);
    g.fillTriangle(4, 22, 4, 62, 30, 42); // tail
    g.fillTriangle(60, 24, 80, 2, 86, 26); // dorsal fin
    g.fillEllipse(72, 42, 112, 52);
    g.fillStyle(COLORS.dumplingWhite).fillEllipse(78, 54, 90, 24);
    g.fillStyle(COLORS.dumplingCyan).fillEllipse(130, 46, 22, 12); // nose
    g.fillStyle(COLORS.dumplingWhite).fillEllipse(130, 50, 18, 6);
    g.fillStyle(0x2fb4c0).fillTriangle(70, 56, 84, 56, 66, 74); // flipper
    eye(g, 106, 36, 5);
    g.fillStyle(0xff5fa2, 0.4).fillEllipse(110, 48, 12, 6);
  }],

  // Sushi-cat — orange tube cat with cream belly (front-facing)
  sushi: [80, 120, (g) => {
    g.fillStyle(COLORS.sushiOrange);
    g.fillTriangle(12, 30, 14, 4, 34, 18);
    g.fillTriangle(68, 30, 66, 4, 46, 18);
    g.fillRoundedRect(8, 14, 64, 104, 30);
    g.fillStyle(COLORS.sushiCream).fillRoundedRect(20, 56, 40, 58, 18);
    g.fillStyle(0xe07b22).fillRect(10, 40, 8, 4).fillRect(62, 40, 8, 4);
    eye(g, 28, 38, 5);
    eye(g, 52, 38, 5);
    g.fillStyle(0xff8fb0).fillTriangle(37, 46, 43, 46, 40, 50);
    cheeks(g, 20, 60, 48);
  }],

  // Mani the Music Moose — cuddly brown moose with soft antlers and a bow tie (front-facing)
  mani: [160, 180, (g) => {
    g.fillStyle(COLORS.maniAntler);
    for (const s of [-1, 1]) {
      const x = 80 + s * 50;
      g.fillEllipse(x, 34, 50, 34);
      g.fillCircle(x + s * 22, 16, 9).fillCircle(x + s * 4, 10, 9).fillCircle(x - s * 14, 14, 8);
      g.fillRect(x - s * 22 - 5, 40, 10, 18);
    }
    g.fillStyle(COLORS.maniBrown).fillEllipse(80, 160, 96, 50); // little body
    g.fillStyle(0xff8fc8).fillTriangle(80, 140, 58, 128, 58, 152).fillTriangle(80, 140, 102, 128, 102, 152).fillCircle(80, 140, 7); // bow tie
    g.fillStyle(COLORS.maniBrown);
    g.fillEllipse(34, 66, 30, 18).fillEllipse(126, 66, 30, 18); // ears
    g.fillCircle(80, 82, 46);
    g.fillStyle(COLORS.maniMuzzle).fillEllipse(80, 112, 66, 44); // big soft nose
    g.fillStyle(0x6d4530).fillEllipse(68, 112, 10, 8).fillEllipse(92, 112, 10, 8);
    g.lineStyle(3, COLORS.ink).beginPath().arc(80, 120, 10, 0.4, Math.PI - 0.4).strokePath();
    eye(g, 62, 72, 6);
    eye(g, 98, 72, 6);
    cheeks(g, 48, 112, 92);
  }],
  // Floyd — friendly teal pterodactyl with an orange crest (faces right, wings up)
  floyd: [170, 120, (g) => {
    g.fillStyle(0x26a69a).fillTriangle(70, 62, 34, 4, 22, 50); // far wing
    g.fillStyle(COLORS.floydTeal).fillTriangle(62, 70, 12, 70, 46, 82); // tail
    g.fillStyle(COLORS.floydWing).fillTriangle(84, 62, 40, 2, 20, 62); // near wing (membrane)
    g.fillStyle(COLORS.floydTeal).fillTriangle(84, 62, 40, 2, 46, 14);
    g.fillStyle(COLORS.floydTeal).fillEllipse(84, 74, 78, 46); // body
    g.fillStyle(COLORS.floydBelly).fillEllipse(90, 84, 54, 24);
    g.fillStyle(COLORS.floydCrest).fillTriangle(116, 40, 92, 8, 130, 34); // crest
    g.fillStyle(COLORS.floydTeal).fillCircle(126, 50, 24); // head
    g.fillStyle(COLORS.floydBeak).fillTriangle(140, 46, 168, 60, 140, 64); // long beak
    g.fillStyle(COLORS.floydTeal).fillRect(76, 94, 7, 18).fillRect(94, 94, 7, 18); // legs
    g.fillStyle(COLORS.floydBeak).fillEllipse(78, 113, 14, 6).fillEllipse(98, 113, 14, 6);
    eye(g, 128, 46, 6);
    g.fillStyle(0xff5fa2, 0.45).fillEllipse(126, 62, 14, 8);
  }],
  // Floyd's art game buttons: a paintbrush, and a fan of word cards ("new words").
  btnBrush: [96, 96, (g) => {
    g.fillStyle(0xffffff, 0.92).fillCircle(48, 48, 46);
    g.lineStyle(10, 0x8d6e63).lineBetween(66, 22, 42, 56);
    g.fillStyle(0xbdbdbd).fillRect(34, 52, 14, 10);
    g.fillStyle(0xe53935).fillTriangle(30, 60, 46, 62, 26, 78);
  }],
  btnCards: [96, 96, (g) => {
    g.fillStyle(0xffffff, 0.92).fillCircle(48, 48, 46);
    g.fillStyle(0xffcc80).fillRoundedRect(18, 30, 30, 40, 5);
    g.fillStyle(0xa5d6a7).fillRoundedRect(33, 24, 30, 40, 5);
    g.fillStyle(0x90caf9).fillRoundedRect(48, 30, 30, 40, 5);
    g.fillStyle(0xffffff).fillRect(54, 40, 18, 4).fillRect(54, 48, 14, 4).fillRect(54, 56, 18, 4);
  }],
  brushDot: [36, 36, (g) => {
    g.fillStyle(0xffffff).fillCircle(18, 18, 17);
  }],
  // A falling note "gem" for Mani's game: drawn white so each lane can tint it its own colour.
  noteGem: [72, 72, (g) => {
    g.fillStyle(0xffffff).fillCircle(36, 36, 33);
    g.lineStyle(4, 0xdddddd).strokeCircle(36, 36, 31);
    g.fillStyle(0xffffff, 0.9).fillEllipse(26, 22, 18, 10);
    g.fillStyle(COLORS.ink, 0.75).fillEllipse(30, 46, 18, 13).fillRect(36, 18, 5, 29);
    g.fillTriangle(41, 18, 52, 26, 41, 30);
  }],
  // Song-picker pictures for Mani's game (one per song, so she can choose without reading).
  songBun: [120, 120, (g) => {
    g.fillStyle(0xb7773f).fillEllipse(60, 66, 108, 92);
    g.fillStyle(0xe0a060).fillEllipse(60, 60, 100, 82);
    g.fillStyle(0xffffff, 0.35).fillEllipse(42, 40, 30, 14);
    g.lineStyle(10, 0xfff8e1).lineBetween(60, 26, 60, 96).lineBetween(18, 60, 102, 60);
    eye(g, 46, 72, 4);
    eye(g, 74, 72, 4);
  }],
  songLamb: [120, 120, (g) => {
    g.fillStyle(0x5d4a5a).fillRect(36, 88, 10, 26).fillRect(74, 88, 10, 26);
    const wool = [[34, 54, 22], [60, 44, 24], [86, 54, 22], [44, 76, 22], [76, 76, 22], [60, 66, 26]];
    g.fillStyle(0xcfc4e0); // soft outline so the white wool shows up on white cards
    for (const [x, y, r] of wool) g.fillCircle(x, y, r + 3);
    g.fillStyle(0xfaf7ff);
    for (const [x, y, r] of wool) g.fillCircle(x, y, r);
    g.fillStyle(0x5d4a5a).fillEllipse(60, 70, 34, 38);
    g.fillEllipse(40, 60, 16, 9).fillEllipse(80, 60, 16, 9);
    g.fillStyle(0xffffff).fillCircle(53, 66, 4).fillCircle(67, 66, 4);
    g.fillStyle(0xff8fb0).fillEllipse(60, 80, 8, 5);
  }],
  songStar: [120, 120, (g) => {
    const pts: Phaser.Math.Vector2[] = [];
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const r = i % 2 ? 24 : 56;
      pts.push(new Phaser.Math.Vector2(60 + Math.cos(a) * r, 64 + Math.sin(a) * r));
    }
    g.fillStyle(0xffc107).fillPoints(pts, true);
    g.fillStyle(0xffe082).fillCircle(60, 64, 22);
    eye(g, 51, 60, 4);
    eye(g, 69, 60, 4);
    g.lineStyle(3, COLORS.ink).beginPath().arc(60, 66, 8, 0.4, Math.PI - 0.4).strokePath();
    cheeks(g, 44, 76, 70);
  }],
  songBell: [120, 120, (g) => {
    g.fillStyle(0xd4a017).fillCircle(60, 18, 8);
    g.fillStyle(0xffca28);
    g.beginPath().moveTo(60, 20).lineTo(84, 30).lineTo(94, 86).lineTo(26, 86).lineTo(36, 30).closePath().fillPath();
    g.fillEllipse(60, 30, 50, 24).fillRoundedRect(16, 80, 88, 14, 7);
    g.fillStyle(0xd4a017).fillCircle(60, 102, 10);
    g.fillStyle(0xffffff, 0.5).fillEllipse(46, 50, 10, 30);
    g.lineStyle(4, 0xff8fc8).lineBetween(100, 20, 112, 12).lineBetween(104, 36, 116, 34); // ding!
  }],
  songSun: [120, 120, (g) => {
    g.fillStyle(0xffa726);
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      g.fillTriangle(
        60 + Math.cos(a - 0.18) * 36, 60 + Math.sin(a - 0.18) * 36,
        60 + Math.cos(a + 0.18) * 36, 60 + Math.sin(a + 0.18) * 36,
        60 + Math.cos(a) * 58, 60 + Math.sin(a) * 58,
      );
    }
    g.fillStyle(0xffd54f).fillCircle(60, 60, 38);
    eye(g, 48, 54, 5);
    eye(g, 72, 54, 5);
    g.lineStyle(4, COLORS.ink).beginPath().arc(60, 62, 14, 0.3, Math.PI - 0.3).strokePath();
    cheeks(g, 40, 80, 68);
  }],
  // More song pictures.
  songSleepy: [120, 120, (g) => { // Frère Jacques ("Are you sleeping?")
    g.fillStyle(0xffe0b2).fillCircle(56, 66, 44);
    g.lineStyle(4, COLORS.ink).beginPath().arc(40, 62, 9, 0.2, Math.PI - 0.2).strokePath();
    g.beginPath().arc(72, 62, 9, 0.2, Math.PI - 0.2).strokePath();
    g.fillStyle(COLORS.ink).fillCircle(56, 88, 6);
    cheeks(g, 32, 80, 78);
    g.lineStyle(5, 0x7e57c2);
    g.lineBetween(84, 10, 104, 10).lineBetween(104, 10, 84, 30).lineBetween(84, 30, 104, 30);
    g.lineStyle(4, 0x7e57c2).lineBetween(98, 38, 112, 38).lineBetween(112, 38, 98, 52).lineBetween(98, 52, 112, 52);
  }],
  songMoon: [120, 120, (g) => { // Brahms' Lullaby
    g.fillStyle(0xffd54f).fillCircle(58, 62, 46);
    g.fillStyle(0xffffff).fillCircle(84, 46, 40); // carve the crescent (card is white)
    g.lineStyle(4, COLORS.ink).beginPath().arc(34, 64, 8, 0.2, Math.PI - 0.2).strokePath();
    g.fillStyle(0xff8fc8, 0.5).fillEllipse(34, 82, 14, 8);
    g.fillStyle(0xffd54f);
    for (const [x, y, r] of [[96, 92, 6], [106, 64, 4], [80, 104, 4]]) g.fillCircle(x, y, r);
  }],
  songRowboat: [120, 120, (g) => { // Row Row Row Your Boat
    g.fillStyle(0x4fc3f7).fillRect(0, 84, 120, 36);
    g.fillStyle(0xb3e5fc);
    for (let i = 0; i < 4; i++) g.fillEllipse(15 + i * 30, 85, 30, 10);
    g.lineStyle(6, 0x8d6e63).lineBetween(20, 44, 52, 94).lineBetween(100, 44, 68, 94); // oars
    g.fillStyle(0xe53935).fillPoints([new Phaser.Math.Vector2(14, 62), new Phaser.Math.Vector2(106, 62), new Phaser.Math.Vector2(92, 88), new Phaser.Math.Vector2(28, 88)], true);
    g.fillStyle(0xffffff).fillRect(14, 62, 92, 6);
  }],
  songBridge: [120, 120, (g) => { // London Bridge
    g.fillStyle(0x4fc3f7).fillRect(0, 96, 120, 24);
    g.fillStyle(0x90a4ae).fillRect(4, 50, 112, 18);
    for (const x of [4, 52, 100]) g.fillRect(x, 50, 16, 50);
    g.lineStyle(6, 0x78909c).beginPath().arc(36, 100, 16, Math.PI, 0).strokePath();
    g.beginPath().arc(84, 100, 16, Math.PI, 0).strokePath();
    g.fillStyle(0x607d8b).fillRect(8, 26, 10, 26).fillRect(102, 26, 10, 26);
    g.fillStyle(0xe53935).fillTriangle(13, 10, 4, 28, 22, 28).fillTriangle(107, 10, 98, 28, 116, 28);
  }],
  songCow: [120, 120, (g) => { // Old MacDonald
    g.fillStyle(0xfff3e0).fillTriangle(30, 30, 24, 8, 42, 26).fillTriangle(90, 30, 96, 8, 78, 26); // horns
    g.fillStyle(0xffffff).fillEllipse(20, 46, 26, 14).fillEllipse(100, 46, 26, 14); // ears
    g.fillStyle(0xffffff).fillEllipse(60, 60, 76, 80);
    g.lineStyle(3, 0xbdbdbd).strokeEllipse(60, 60, 76, 80);
    g.fillStyle(0x424242).fillEllipse(40, 40, 22, 16).fillEllipse(80, 34, 16, 12);
    g.fillStyle(0xf8bbd0).fillEllipse(60, 86, 56, 30);
    g.fillStyle(0xc2185b).fillEllipse(50, 86, 8, 6).fillEllipse(70, 86, 8, 6);
    eye(g, 46, 56, 5);
    eye(g, 74, 56, 5);
  }],
  songSunrise: [120, 120, (g) => { // Morning Mood (Grieg)
    g.fillStyle(0xffb74d);
    for (let i = 0; i < 7; i++) {
      const a = Math.PI + (i + 0.5) * (Math.PI / 7);
      g.fillTriangle(60 + Math.cos(a - 0.12) * 42, 80 + Math.sin(a - 0.12) * 42, 60 + Math.cos(a + 0.12) * 42, 80 + Math.sin(a + 0.12) * 42, 60 + Math.cos(a) * 60, 80 + Math.sin(a) * 60);
    }
    g.fillStyle(0xffd54f).beginPath().arc(60, 80, 34, Math.PI, 0).closePath().fillPath();
    g.fillStyle(0x81c784).fillEllipse(30, 100, 90, 40).fillEllipse(94, 104, 80, 34);
    g.fillStyle(0x66bb6a).fillRect(0, 100, 120, 20);
  }],
  songViolin: [120, 120, (g) => { // Minuet in G (Bach)
    g.lineStyle(4, 0x8d6e63).lineBetween(14, 110, 108, 12); // bow
    g.fillStyle(0xa1572b).fillEllipse(58, 84, 46, 40).fillEllipse(58, 50, 38, 34);
    g.fillStyle(0xffffff).fillEllipse(36, 68, 12, 12).fillEllipse(80, 68, 12, 12); // waist
    g.fillStyle(0x5d4037).fillRect(54, 6, 8, 46).fillCircle(58, 8, 6);
    g.lineStyle(1.5, 0xfff3e0);
    for (const dx of [-3, 0, 3]) g.lineBetween(58 + dx, 14, 58 + dx, 96);
    g.lineStyle(2, 0x3e2723).lineBetween(46, 74, 48, 88).lineBetween(70, 74, 68, 88);
  }],
  // "Pick a song" button: two little music notes in a circle.
  songsBtn: [72, 72, (g) => {
    g.fillStyle(0xffffff, 0.9).fillCircle(36, 36, 34);
    g.fillStyle(0xb197fc);
    g.fillEllipse(24, 50, 16, 12).fillEllipse(48, 46, 16, 12);
    g.fillRect(29, 20, 5, 30).fillRect(53, 16, 5, 30);
    g.fillPoints([new Phaser.Math.Vector2(29, 20), new Phaser.Math.Vector2(58, 16), new Phaser.Math.Vector2(58, 24), new Phaser.Math.Vector2(29, 28)], true);
  }],
  // Penguin parts for Taco's dance game (see penguinBody above).
  pengBody: [130, 165, (g) => penguinBody(g)],
  pengFlipper: [28, 76, (g) => {
    g.fillStyle(COLORS.penguinDark).fillEllipse(14, 38, 26, 74);
    g.fillStyle(0x546e7a).fillEllipse(10, 34, 8, 44);
  }],
  // Drawn white/grey so each penguin can tint its own colour.
  scarf: [130, 165, (g) => scarfShape(g, 0xffffff, 0xcccccc)],
  kerchief: [130, 165, (g) => kerchiefShape(g, 0xffffff, 0xbbbbbb)],
  taco: [150, 165, (g) => wholePenguin(g, (h) => scarfShape(h, COLORS.tacoScarf, 0xff8a80))],
  peso: [150, 165, (g) => wholePenguin(g, (h) => kerchiefShape(h, COLORS.pesoKerchief, 0xbbdefb))],
  // Snake — green, wiggly (faces left, toward the player)
  snake: [120, 56, (g) => {
    g.fillStyle(COLORS.snakeGreen);
    for (let i = 0; i < 6; i++) g.fillCircle(100 - i * 16, 38 + Math.sin(i * 1.3) * 6, 12 - i * 0.8);
    g.fillEllipse(22, 32, 36, 26); // head
    g.fillStyle(COLORS.snakeBelly).fillEllipse(24, 40, 24, 8);
    eye(g, 16, 26, 4);
    eye(g, 28, 26, 4);
    g.lineStyle(2, 0xe53935).lineBetween(4, 36, -2, 34).lineBetween(4, 36, -2, 40);
    g.lineStyle(3, 0xe53935).lineBetween(6, 36, 0, 36);
  }],

  // Spider — black, leggy, with a friendly face (it's a "baddie", not scary)
  spider: [80, 64, (g) => {
    g.lineStyle(4, COLORS.spiderBlack);
    for (let i = 0; i < 4; i++) {
      const y = 22 + i * 8;
      g.lineBetween(40, y, 6, y - 10 + i * 8);
      g.lineBetween(40, y, 74, y - 10 + i * 8);
    }
    g.fillStyle(COLORS.spiderBlack).fillCircle(40, 34, 20);
    g.fillStyle(0xffffff).fillCircle(33, 30, 6).fillCircle(47, 30, 6);
    g.fillStyle(COLORS.ink).fillCircle(34, 31, 3).fillCircle(48, 31, 3);
  }],

  shrimp: [56, 48, (g) => {
    g.fillStyle(COLORS.shrimp);
    for (let i = 0; i < 5; i++) {
      const a = Math.PI * 0.15 + i * 0.3;
      g.fillCircle(28 + Math.cos(a) * 14, 22 + Math.sin(a) * 14, 9 - i);
    }
    g.fillStyle(0xffccbc).fillCircle(42, 16, 8);
    g.fillStyle(COLORS.shrimp).fillTriangle(10, 34, 2, 44, 18, 44);
    eye(g, 44, 13, 2.5);
  }],
  rice: [48, 40, (g) => {
    g.fillStyle(0xffffff).fillEllipse(24, 22, 44, 32);
    g.fillStyle(0xeeeeee);
    for (let i = 0; i < 8; i++) g.fillEllipse(10 + (i % 4) * 9, 16 + Math.floor(i / 4) * 10, 6, 3);
  }],
  nori: [44, 44, (g) => {
    g.fillStyle(0x1b5e20).fillRoundedRect(2, 2, 40, 40, 6);
    g.lineStyle(2, 0x2e7d32).lineBetween(10, 4, 10, 40).lineBetween(22, 4, 22, 40).lineBetween(34, 4, 34, 40);
  }],
  salmon: [52, 32, (g) => {
    g.fillStyle(0xff7043).fillRoundedRect(2, 4, 48, 24, 10);
    g.lineStyle(3, 0xffccbc).lineBetween(14, 6, 10, 26).lineBetween(26, 6, 22, 26).lineBetween(38, 6, 34, 26);
  }],
  avocado: [44, 44, (g) => {
    g.fillStyle(0x558b2f).fillEllipse(22, 22, 40, 40);
    g.fillStyle(0xc5e1a5).fillEllipse(22, 22, 32, 32);
    g.fillStyle(0x795548).fillCircle(22, 24, 9);
  }],
  cucumber: [44, 44, (g) => {
    g.fillStyle(0x2e7d32).fillCircle(22, 22, 20);
    g.fillStyle(0xdcedc8).fillCircle(22, 22, 16);
    g.fillStyle(0xaed581);
    for (let i = 0; i < 6; i++) g.fillCircle(22 + Math.cos(i) * 8, 22 + Math.sin(i) * 8, 2);
  }],
  // Comfort-food ingredients (pizza, fries & nuggets, mac & cheese).
  dough: [56, 44, (g) => {
    g.fillStyle(0xf3d9a4).fillEllipse(28, 24, 52, 38);
    g.fillStyle(0xfff3e0, 0.8).fillEllipse(20, 16, 18, 8);
    g.fillStyle(0xe8c48a).fillCircle(36, 28, 2).fillCircle(24, 30, 2).fillCircle(40, 18, 2);
  }],
  tomato: [48, 48, (g) => {
    g.fillStyle(0xe53935).fillCircle(24, 27, 20);
    g.fillStyle(0xffffff, 0.5).fillEllipse(16, 20, 9, 6);
    g.fillStyle(0x43a047).fillTriangle(24, 10, 14, 4, 20, 12).fillTriangle(24, 10, 34, 4, 28, 12).fillRect(22, 2, 4, 8);
  }],
  cheese: [54, 44, (g) => {
    g.fillStyle(0xffca28).fillTriangle(4, 40, 50, 40, 50, 6);
    g.fillStyle(0xffe082).fillTriangle(4, 40, 50, 6, 50, 14);
    g.fillStyle(0xffa000).fillCircle(38, 30, 5).fillCircle(44, 18, 3).fillCircle(26, 34, 3);
  }],
  potato: [58, 44, (g) => {
    g.fillStyle(0xc49a6c).fillEllipse(29, 23, 54, 36);
    g.fillStyle(0xa47a4c).fillCircle(18, 18, 2.5).fillCircle(36, 28, 2.5).fillCircle(42, 14, 2).fillCircle(24, 30, 2);
  }],
  chicken: [58, 48, (g) => {
    g.fillStyle(0xfffde7).fillRoundedRect(2, 20, 22, 8, 4).fillCircle(4, 18, 5).fillCircle(4, 30, 5); // bone
    g.fillStyle(0xf4b183).fillEllipse(36, 24, 40, 34);
    g.fillStyle(0xffd2a8).fillEllipse(32, 18, 16, 10);
  }],
  macaroni: [52, 44, (g) => {
    g.lineStyle(9, 0xffd54f);
    g.beginPath().arc(16, 26, 11, Math.PI * 0.9, Math.PI * 2.1).strokePath();
    g.beginPath().arc(36, 18, 11, Math.PI * 0.1, Math.PI * 1.3).strokePath();
    g.beginPath().arc(34, 34, 9, Math.PI * 1.2, Math.PI * 2.4).strokePath();
  }],
  milk: [42, 58, (g) => {
    g.fillStyle(0xffffff).fillRect(6, 18, 30, 38);
    g.fillStyle(0x42a5f5).fillTriangle(6, 18, 36, 18, 21, 4).fillRect(6, 30, 30, 12);
    g.lineStyle(2, 0xbdbdbd).strokeRect(6, 18, 30, 38);
    g.fillStyle(0xffffff).fillCircle(21, 36, 4);
  }],
  // Rolling pin for pizza dough (origin centre).
  rollingPin: [150, 30, (g) => {
    g.fillStyle(0xa1887f).fillRoundedRect(0, 10, 22, 10, 4).fillRoundedRect(128, 10, 22, 10, 4);
    g.fillStyle(0xd7a86e).fillRoundedRect(20, 2, 110, 26, 12);
    g.fillStyle(0xe8c495).fillRoundedRect(28, 6, 94, 6, 3);
  }],
  // ---------- Playroom ----------
  // Little table (origin bottom-centre; the top is the first ~18px).
  playTable: [190, 95, (g) => {
    g.fillStyle(0xe65100).fillRect(18, 20, 14, 75).fillRect(158, 20, 14, 75);
    g.fillStyle(0xffcc80).fillRoundedRect(0, 0, 190, 18, 8);
    g.fillStyle(0xef5350).fillRect(6, 14, 178, 10);
    g.fillStyle(0xffffff);
    for (let x = 6; x < 184; x += 20) g.fillRect(x, 14, 10, 10);
  }],
  // Little chair, back on the left (flip it for the other side). Seat top 60px down.
  playChair: [80, 110, (g) => {
    g.fillStyle(0x66bb6a).fillRoundedRect(4, 0, 16, 72, 7);
    g.fillStyle(0xa5d6a7).fillCircle(12, 14, 4);
    g.fillStyle(0x388e3c).fillRect(8, 72, 10, 38).fillRect(62, 72, 10, 38);
    g.fillStyle(0x81c784).fillRoundedRect(0, 60, 80, 14, 6);
  }],
  // Toy piano with rainbow keys.
  toyPiano: [190, 110, (g) => {
    g.fillStyle(0xad1457).fillRect(16, 64, 12, 46).fillRect(162, 64, 12, 46);
    g.fillStyle(0xec407a).fillRoundedRect(0, 0, 190, 70, 14);
    g.fillStyle(0xf48fb1).fillRoundedRect(6, 4, 178, 6, 3);
    const cols = [0xff6b6b, 0xffa94d, 0xffd43b, 0x69db7c, 0x4dabf7, 0xb197fc, 0xf783ac, 0x20c997];
    const kw = 174 / 8;
    g.fillStyle(0xffffff).fillRect(8, 10, 174, 48);
    cols.forEach((c, i) => g.fillStyle(c).fillRoundedRect(8 + i * kw + 1.5, 12, kw - 3, 44, 4));
    g.fillStyle(0x2b1d3a);
    for (const i of [0, 1, 3, 4, 5]) g.fillRoundedRect(8 + (i + 1) * kw - 5, 10, 10, 24, 2);
  }],
  // Paddling pool: water (behind swimmers) and the inflatable rings (in front of them).
  poolBack: [250, 50, (g) => {
    g.fillStyle(0x4fc3f7).fillEllipse(125, 25, 240, 44);
    g.fillStyle(0x81d4fa).fillEllipse(105, 20, 140, 16);
  }],
  poolFront: [250, 74, (g) => {
    g.fillStyle(0x80deea).fillRoundedRect(0, 48, 250, 26, 13);
    g.fillStyle(0xfff59d).fillRoundedRect(0, 24, 250, 26, 13);
    g.fillStyle(0xff8a80).fillRoundedRect(0, 0, 250, 26, 13);
    g.fillStyle(0xffffff, 0.6).fillEllipse(60, 8, 50, 6).fillEllipse(70, 32, 40, 6).fillEllipse(80, 56, 40, 6);
  }],
  // Trampoline: bouncy mat on top (about 12px down), legs below.
  trampoline: [170, 70, (g) => {
    g.lineStyle(8, 0x5e35b1);
    g.lineBetween(24, 18, 12, 68).lineBetween(146, 18, 158, 68).lineBetween(85, 22, 85, 68);
    g.fillStyle(0x7e57c2).fillEllipse(85, 14, 170, 26);
    g.fillStyle(0x37474f).fillEllipse(85, 13, 136, 14);
    g.fillStyle(0xffd43b);
    for (let i = 0; i < 8; i++) g.fillCircle(85 + Math.cos((i / 8) * Math.PI * 2) * 76, 14 + Math.sin((i / 8) * Math.PI * 2) * 11, 3);
  }],
  // Beach ball.
  toyBall: [64, 64, (g) => {
    const cols = [0xff6b6b, 0xffffff, 0x4dabf7, 0xffffff, 0xffd43b, 0xffffff];
    cols.forEach((c, i) => {
      g.fillStyle(c);
      g.slice(32, 32, 30, (i / 6) * Math.PI * 2, ((i + 1) / 6) * Math.PI * 2, false);
      g.fillPath();
    });
    g.fillStyle(0xffffff).fillCircle(32, 32, 6);
    g.lineStyle(2, 0xe0e0e0).strokeCircle(32, 32, 30);
    g.fillStyle(0xffffff, 0.5).fillEllipse(22, 16, 14, 8);
  }],
  // Snacks Sushi-cat hands out.
  cookie: [48, 48, (g) => {
    g.fillStyle(0xd7a86e).fillCircle(24, 24, 21);
    g.fillStyle(0xe8c48a).fillCircle(20, 19, 8);
    g.fillStyle(0x5d4037).fillCircle(16, 18, 3).fillCircle(30, 14, 3).fillCircle(28, 30, 3).fillCircle(16, 32, 2.5).fillCircle(36, 24, 2.5);
  }],
  pizzaSlice: [52, 52, (g) => {
    g.fillStyle(0xffca28).fillTriangle(26, 50, 4, 8, 48, 8);
    g.fillStyle(0xffe082).fillTriangle(26, 44, 10, 12, 30, 12);
    g.fillStyle(0xd7a86e).fillRoundedRect(2, 2, 48, 11, 5);
    g.fillStyle(0xe53935).fillCircle(20, 20, 5).fillCircle(32, 24, 4.5).fillCircle(26, 36, 4);
  }],
  // Bamboo rolling mat for the roll-making animation.
  mat: [280, 160, (g) => {
    g.fillStyle(0xd7b377).fillRoundedRect(0, 0, 280, 160, 14);
    g.lineStyle(3, 0xb08d57);
    for (let x = 14; x < 280; x += 14) g.lineBetween(x, 6, x, 154);
    g.lineStyle(4, 0x8d6e63).lineBetween(0, 50, 280, 50).lineBetween(0, 110, 280, 110);
  }],
  roll: [64, 64, (g) => {
    g.fillStyle(0x1b5e20).fillCircle(32, 32, 30);
    g.fillStyle(0xffffff).fillCircle(32, 32, 24);
    g.fillStyle(COLORS.shrimp).fillCircle(32, 32, 10);
    g.fillStyle(0xc5e1a5).fillCircle(22, 26, 5);
    g.fillStyle(0xff7043).fillCircle(42, 38, 5);
  }],

  // Sushi-cat's cooking tools. Knife: blade pointing down (origin bottom-centre = the tip).
  knife: [40, 150, (g) => {
    g.fillStyle(0x8d6e63).fillRoundedRect(10, 0, 20, 52, 8);
    g.fillStyle(0x6d4c41).fillCircle(20, 14, 3).fillCircle(20, 36, 3);
    g.fillStyle(0xcfd8dc).fillRect(8, 50, 24, 8);
    g.fillStyle(0xeceff1);
    g.beginPath().moveTo(8, 58).lineTo(32, 58).lineTo(32, 128).lineTo(20, 150).lineTo(8, 140).closePath().fillPath();
    g.fillStyle(0xffffff, 0.8).fillRect(12, 62, 5, 70);
  }],
  // Wooden rice paddle / spoon (origin near the bowl end).
  spoon: [44, 150, (g) => {
    g.fillStyle(0xd7a86e).fillRoundedRect(16, 0, 12, 100, 6);
    g.fillEllipse(22, 120, 40, 56);
    g.fillStyle(0xe8c495).fillEllipse(18, 114, 16, 30);
  }],
  // A rolled-up sushi log, before slicing.
  sushiLog: [240, 70, (g) => {
    g.fillStyle(0x1b5e20).fillRoundedRect(0, 0, 240, 70, 32);
    g.fillStyle(0x2e7d32).fillRoundedRect(12, 8, 216, 14, 7);
    g.fillStyle(0x0d3d12, 0.5).fillRoundedRect(12, 52, 216, 8, 4);
  }],
  ring: [100, 100, (g) => {
    g.lineStyle(12, 0xffd54f).strokeCircle(50, 50, 42);
    g.lineStyle(4, 0xfff59d).strokeCircle(50, 50, 46);
  }],
  // Rings split in two so Dumpling swims *through*: back half behind her, front half over her.
  ringBack: [100, 100, (g) => {
    g.lineStyle(12, 0xe6b800).beginPath().arc(50, 50, 42, Math.PI / 2, Math.PI * 1.5).strokePath();
  }],
  ringFront: [100, 100, (g) => {
    g.lineStyle(12, 0xffd54f).beginPath().arc(50, 50, 42, -Math.PI / 2, Math.PI / 2).strokePath();
    g.lineStyle(4, 0xfff59d).beginPath().arc(50, 50, 46, -Math.PI / 2, Math.PI / 2).strokePath();
  }],
  // Branchy coral for Dumpling's sandy sea floor. Drawn pale so each one can be tinted a
  // different colour. Origin bottom-centre.
  coral: [64, 72, (g) => {
    g.fillStyle(0xffffff);
    g.fillRoundedRect(28, 30, 9, 42, 4);
    g.fillRoundedRect(12, 22, 8, 34, 4).fillRoundedRect(46, 16, 8, 38, 4);
    g.fillRect(16, 50, 20, 7).fillRect(32, 46, 18, 7);
    g.fillCircle(32, 28, 7).fillCircle(16, 20, 6).fillCircle(50, 14, 6).fillCircle(24, 40, 4).fillCircle(42, 34, 4);
    g.fillStyle(0xe8e0e8);
    g.fillCircle(31, 40, 2).fillCircle(32, 58, 2).fillCircle(16, 34, 2).fillCircle(50, 30, 2);
  }],
  // The bubbly water ring Dumpling blows after a flip.
  waterRing: [90, 90, (g) => {
    g.lineStyle(11, 0x81d4fa, 0.85).strokeCircle(45, 45, 33);
    g.lineStyle(4, 0xffffff, 0.95).beginPath().arc(45, 45, 33, Math.PI * 1.1, Math.PI * 1.6).strokePath();
    g.fillStyle(0xffffff, 0.9).fillCircle(70, 30, 3).fillCircle(22, 62, 2);
  }],
  // Treasure chest at the end of each dive. Origin bottom-centre.
  chest: [130, 100, (g) => {
    g.fillStyle(0x8d5524).fillRoundedRect(8, 40, 114, 58, 8);
    g.fillStyle(0xa86a35).fillRoundedRect(8, 10, 114, 40, { tl: 30, tr: 30, bl: 4, br: 4 });
    g.fillStyle(0xffca28).fillRect(8, 44, 114, 8).fillRect(30, 10, 10, 88).fillRect(90, 10, 10, 88);
    g.fillStyle(0xffe082).fillRoundedRect(56, 50, 18, 22, 4);
    g.fillStyle(0x5d3a1a).fillCircle(65, 58, 3).fillRect(64, 58, 2, 8);
  }],
  chestOpen: [130, 130, (g) => {
    g.fillStyle(0xa86a35).fillRoundedRect(8, 0, 114, 40, { tl: 30, tr: 30, bl: 4, br: 4 }); // lid, open behind
    g.fillStyle(0xffca28).fillRect(30, 0, 10, 40).fillRect(90, 0, 10, 40);
    g.fillStyle(0xffd54f);
    for (let i = 0; i < 9; i++) g.fillCircle(22 + i * 11, 66 - (i % 3) * 6, 9); // gold coins & pearls
    g.fillStyle(0xffffff).fillCircle(48, 58, 7).fillCircle(84, 56, 7);
    g.fillStyle(0x8d5524).fillRoundedRect(8, 70, 114, 58, 8);
    g.fillStyle(0xffca28).fillRect(8, 74, 114, 8).fillRect(30, 70, 10, 58).fillRect(90, 70, 10, 58);
  }],
  waves: [128, 28, (g) => {
    g.fillStyle(0x81d4fa).fillRect(0, 12, 128, 16);
    g.fillStyle(0xe1f5fe);
    for (let i = 0; i < 4; i++) g.fillEllipse(16 + i * 32, 13, 34, 14);
  }],
  droplet: [14, 14, (g) => {
    g.fillStyle(0xe1f5fe).fillCircle(7, 7, 6);
    g.fillStyle(0xffffff).fillCircle(5, 5, 2);
  }],
  heart: [40, 36, (g) => {
    g.fillStyle(0xff4f8b).fillCircle(12, 12, 11).fillCircle(28, 12, 11).fillTriangle(2, 16, 38, 16, 20, 34);
    g.fillStyle(0xffffff, 0.7).fillCircle(10, 9, 3);
  }],
  bubble: [16, 16, (g) => {
    g.lineStyle(2, 0xffffff, 0.8).strokeCircle(8, 8, 6);
    g.fillStyle(0xffffff, 0.8).fillCircle(6, 6, 1.5);
  }],
  sparkle: [16, 16, (g) => {
    g.fillStyle(0xffffff).fillTriangle(8, 0, 6, 8, 10, 8).fillTriangle(8, 16, 6, 8, 10, 8);
    g.fillTriangle(0, 8, 8, 6, 8, 10).fillTriangle(16, 8, 8, 6, 8, 10);
  }],
  grass: [64, 48, (g) => {
    g.fillStyle(0xa1887f).fillRect(0, 0, 64, 48);
    g.fillStyle(0x8d6e63).fillCircle(16, 30, 4).fillCircle(46, 38, 3);
    g.fillStyle(0x81c784).fillRect(0, 0, 64, 14);
    g.fillStyle(0x66bb6a);
    for (let i = 0; i < 8; i++) g.fillTriangle(i * 8, 14, i * 8 + 4, 20, i * 8 + 8, 14);
  }],
  hills: [512, 256, (g) => {
    g.fillStyle(0xc8e6c9).fillEllipse(120, 260, 320, 220).fillEllipse(400, 270, 300, 180);
    g.fillStyle(0xffffff, 0.9).fillEllipse(90, 60, 90, 36).fillEllipse(120, 50, 70, 40).fillEllipse(360, 90, 110, 34);
  }],
  seaweed: [40, 160, (g) => {
    g.fillStyle(0x26a69a);
    for (let i = 0; i < 8; i++) g.fillEllipse(20 + Math.sin(i) * 8, 150 - i * 19, 18, 30);
  }],
  home: [72, 72, (g) => {
    g.fillStyle(0xffffff, 0.9).fillCircle(36, 36, 34);
    g.fillStyle(0xff8fc8).fillTriangle(16, 36, 36, 16, 56, 36).fillRect(22, 36, 28, 20);
    g.fillStyle(0xffffff).fillRect(32, 44, 8, 12);
  }],
  // Springy mushroom pad (Boing-Boing): red cap, white spots, sleepy smile.
  mushroom: [112, 80, (g) => {
    g.fillStyle(0xfff1d0).fillRoundedRect(36, 36, 40, 42, 12);
    g.fillStyle(0xff5a5f).fillEllipse(56, 32, 108, 60);
    g.fillStyle(0xffffff).fillCircle(30, 26, 8).fillCircle(58, 14, 7).fillCircle(84, 28, 9).fillCircle(48, 40, 5);
    g.fillStyle(COLORS.ink).fillCircle(48, 56, 3).fillCircle(64, 56, 3);
    g.lineStyle(2, COLORS.ink).beginPath().arc(56, 60, 5, 0.3, Math.PI - 0.3).strokePath();
  }],
  puff: [24, 24, (g) => {
    g.fillStyle(0xffffff).fillCircle(12, 12, 11);
  }],
  clouds: [640, 160, (g) => {
    g.fillStyle(0xffffff, 0.85);
    g.fillEllipse(80, 60, 120, 44).fillEllipse(120, 46, 90, 50).fillEllipse(150, 64, 90, 36);
    g.fillEllipse(420, 100, 140, 40).fillEllipse(460, 86, 90, 46);
  }],
  bushes: [512, 80, (g) => {
    g.fillStyle(0x9ccc65);
    for (const [x, r] of [[40, 34], [90, 44], [150, 30], [300, 40], [350, 30], [440, 46], [500, 30]]) g.fillCircle(x, 80, r);
    g.fillStyle(0xffffff, 0.25).fillCircle(84, 54, 8).fillCircle(434, 52, 9);
  }],
  // Boost pad (Boing-Boing): a yellow strip with arrows pointing right. Origin bottom-centre.
  boostPad: [100, 30, (g) => {
    g.fillStyle(0xffb300).fillRoundedRect(0, 6, 100, 24, 10);
    g.fillStyle(0xffe082).fillRoundedRect(3, 8, 94, 18, 8);
    g.fillStyle(0xff7043);
    for (let i = 0; i < 3; i++) g.fillTriangle(20 + i * 24, 10, 38 + i * 24, 17, 20 + i * 24, 24);
  }],
  // Round friendly tree, scenery only. Origin bottom-centre.
  tree: [160, 220, (g) => {
    g.fillStyle(0x8d6e63).fillRoundedRect(68, 110, 24, 110, 8);
    g.fillStyle(0x81c784).fillCircle(80, 76, 60).fillCircle(42, 112, 40).fillCircle(118, 112, 40);
    g.fillStyle(0xa5d6a7).fillCircle(60, 52, 18).fillCircle(104, 96, 12);
    g.fillStyle(0xff8fc8).fillCircle(54, 100, 6).fillCircle(110, 66, 6).fillCircle(86, 120, 6);
  }],
  // Goal: a big heart balloon tied to a little post. Origin bottom-centre.
  goal: [200, 340, (g) => {
    g.lineStyle(3, 0x7a2d5a);
    g.beginPath().moveTo(100, 172);
    for (let y = 172; y <= 312; y += 10) g.lineTo(100 + Math.sin(y / 14) * 6, y);
    g.strokePath();
    g.fillStyle(0xff4f8b).fillCircle(70, 72, 48).fillCircle(130, 72, 48).fillTriangle(25, 92, 175, 92, 100, 168);
    g.fillStyle(0xffffff, 0.6).fillEllipse(58, 54, 22, 30);
    g.fillStyle(0xd81b60).fillTriangle(92, 176, 108, 176, 100, 164);
    g.fillStyle(0xfff1d0).fillRoundedRect(84, 304, 32, 36, 8);
    g.fillStyle(COLORS.kittyBlue).fillRect(84, 314, 32, 8);
  }],
  // On-screen controls: see-through circles with big pink arrows.
  btnLeft: [150, 150, (g) => {
    g.fillStyle(0xffffff, 0.4).fillCircle(75, 75, 70);
    g.lineStyle(5, 0xffffff, 0.9).strokeCircle(75, 75, 70);
    g.fillStyle(0xff8fc8).fillTriangle(36, 75, 100, 36, 100, 114);
  }],
  btnRight: [150, 150, (g) => {
    g.fillStyle(0xffffff, 0.4).fillCircle(75, 75, 70);
    g.lineStyle(5, 0xffffff, 0.9).strokeCircle(75, 75, 70);
    g.fillStyle(0xff8fc8).fillTriangle(114, 75, 50, 36, 50, 114);
  }],
  btnJump: [150, 150, (g) => {
    g.fillStyle(0xffffff, 0.4).fillCircle(75, 75, 70);
    g.lineStyle(5, 0xffffff, 0.9).strokeCircle(75, 75, 70);
    g.fillStyle(0xff8fc8).fillTriangle(75, 30, 30, 84, 120, 84).fillRoundedRect(55, 80, 40, 36, 6);
  }],
  // "Play again": a circular arrow.
  replay: [160, 160, (g) => {
    g.fillStyle(0xffffff, 0.95).fillCircle(80, 80, 76);
    g.lineStyle(6, 0xff8fc8).strokeCircle(80, 80, 76);
    g.lineStyle(16, 0xff8fc8).beginPath().arc(80, 80, 40, 0.6, 2 * Math.PI - 0.5).strokePath();
    const a = -0.5;
    const px = 80 + 40 * Math.cos(a);
    const py = 80 + 40 * Math.sin(a);
    const [tx, ty] = [-Math.sin(a), Math.cos(a)]; // direction the arrow travels
    const [nx, ny] = [Math.cos(a), Math.sin(a)];
    g.fillStyle(0xff8fc8).fillTriangle(px + tx * 22, py + ty * 22, px + nx * 20, py + ny * 20, px - nx * 20, py - ny * 20);
  }],
  // Mute button: speaker with sound waves (on) / speaker with a cross (off)
  soundOn: [72, 72, (g) => {
    g.fillStyle(0xffffff, 0.9).fillCircle(36, 36, 34);
    g.fillStyle(0xff8fc8).fillRect(14, 28, 12, 16).fillTriangle(22, 36, 38, 16, 38, 56);
    g.lineStyle(5, 0xff8fc8);
    g.beginPath().arc(40, 36, 9, -0.9, 0.9).strokePath();
    g.beginPath().arc(40, 36, 18, -0.9, 0.9).strokePath();
  }],
  soundOff: [72, 72, (g) => {
    g.fillStyle(0xffffff, 0.9).fillCircle(36, 36, 34);
    g.fillStyle(0xbdbdbd).fillRect(14, 28, 12, 16).fillTriangle(22, 36, 38, 16, 38, 56);
    g.lineStyle(6, 0xbdbdbd).lineBetween(44, 26, 60, 46).lineBetween(60, 26, 44, 46);
  }],
};

// Blinking: for each hero, the skin color around the eyes and where the eyes are.
// makeTextures also makes a "<key>Blink" frame with the eyes closed.
const BLINKS: Record<string, { skin: number; eyes: [number, number, number][] }> = {
  boing: { skin: COLORS.boingPink, eyes: [[44, 50, 6], [66, 50, 6]] },
  kitty: { skin: COLORS.kittyBlue, eyes: [[32, 42, 5], [52, 42, 5]] },
  dumpling: { skin: COLORS.dumplingCyan, eyes: [[106, 36, 5]] },
  sushi: { skin: COLORS.sushiOrange, eyes: [[28, 38, 5], [52, 38, 5]] },
  mani: { skin: COLORS.maniBrown, eyes: [[62, 72, 6], [98, 72, 6]] },
  floyd: { skin: COLORS.floydTeal, eyes: [[128, 46, 6]] },
  pengBody: { skin: 0xffffff, eyes: [[54, 52, 6], [76, 52, 6]] },
  taco: { skin: 0xffffff, eyes: [[64, 52, 6], [86, 52, 6]] },
  peso: { skin: 0xffffff, eyes: [[64, 52, 6], [86, 52, 6]] },
};

function closedEyes(g: G, skin: number, eyes: [number, number, number][]) {
  for (const [x, y, r] of eyes) {
    g.fillStyle(skin).fillCircle(x, y, r + 2);
    g.lineStyle(2.5, COLORS.ink).beginPath().arc(x, y - r * 0.4, r, 0.35, Math.PI - 0.35).strokePath(); // a happy "u"
  }
}

export function makeTextures(scene: Phaser.Scene): void {
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  for (const [key, [w, h, draw]] of Object.entries(draws)) {
    if (scene.textures.exists(key)) continue; // real art already loaded under this key
    g.clear();
    draw(g);
    g.generateTexture(key, w, h);
    // Only placeholder art gets a blink frame; real art can bring its own later.
    const blink = BLINKS[key];
    if (blink && !scene.textures.exists(`${key}Blink`)) {
      closedEyes(g, blink.skin, blink.eyes);
      g.generateTexture(`${key}Blink`, w, h);
    }
  }
  g.destroy();
}
