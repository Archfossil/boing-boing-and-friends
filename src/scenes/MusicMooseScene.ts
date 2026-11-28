import Phaser from 'phaser';
import { note, yay, boing, pop } from '../audio/sfx';
import { stopMusic } from '../audio/music';
import { MANI_LINES, pick } from '../game/characters';
import { W, H, FONT, addHomeButton, addCounter, addBlinking, floatText, sparkleBurst, SpeechBubble, gradientBackground, textStyle } from '../game/ui';

// Mani the Music Moose: a gentle "falling notes" keyboard game.
// Coloured notes fall down six lanes onto a rainbow keyboard. Tap the matching key
// (or anywhere in that lane) when a note reaches its ring and it plays. If she's not
// ready, the note simply WAITS on the ring and its key glows — the song goes at her
// pace and can't be failed. Playing in time keeps the music flowing ("Groovy!").
// Any key can be played any time, like a toy piano. Songs are chosen from big picture
// cards; after each song the friends cheer, Mani plays it back, and the cards return.

// ---------- tunables ----------
const FALL_SPEED = 210; // how fast notes fall (px per second)
const BEAT_PX = 160; // space between notes one beat apart
const HIT_WINDOW = 130; // a note this close to its ring (px) can be played
const GROOVE_EVERY = 5; // notes in a row played in time → "Groovy!"
const HINT_AFTER_MS = 3500; // a note waiting this long → Mani points at the key
const PLAYBACK_BEAT_MS = 420; // tempo when Mani plays the finished song back
const BACK_TO_PICKER_MS = 1500; // pause after the playback before the song cards come back

// Six rainbow keys. Colours do the work — she doesn't need to read the letters.
const LANES = [
  { name: 'C', midi: 60, color: 0xff6b6b },
  { name: 'D', midi: 62, color: 0xffa94d },
  { name: 'E', midi: 64, color: 0xffd43b },
  { name: 'F', midi: 65, color: 0x69db7c },
  { name: 'G', midi: 67, color: 0x4dabf7 },
  { name: 'A', midi: 69, color: 0xb197fc },
];
const KEYBOARD = 'asdfgh'; // computer keys for the six lanes (1–6 work too)

// Songs: note names (C D E F G A) with an optional length in beats (default 1), e.g. "G2", "C.5".
// All public-domain tunes that fit on six keys. `icon` is the picture on the song card.
const SONGS = [
  { title: 'Hot Cross Buns', icon: 'songBun', color: 0xe0a060, notes: 'E D C2 E D C2 C.5 C.5 C.5 C.5 D.5 D.5 D.5 D.5 E D C2' },
  { title: 'Mary Had a Little Lamb', icon: 'songLamb', color: 0xb197fc, notes: 'E D C D E E E2 D D D2 E G G2 E D C D E E E E D D E D C2' },
  { title: 'Twinkle Twinkle Little Star', icon: 'songStar', color: 0xffc107, notes: 'C C G G A A G2 F F E E D D C2 G G F F E E D2 G G F F E E D2 C C G G A A G2 F F E E D D C2' },
  { title: 'Frère Jacques', icon: 'songBell', color: 0xff8fc8, notes: 'C D E C C D E C E F G2 E F G2 G.5 A.5 G.5 F.5 E C G.5 A.5 G.5 F.5 E C' },
  { title: 'Ode to Joy', icon: 'songSun', color: 0xffa726, notes: 'E E F G G F E D C C D E E1.5 D.5 D2 E E F G G F E D C C D E D1.5 C.5 C2' },
];
// Remembered while the game is open: finished songs get a gold star, and the next one is suggested.
let lastSong = -1;
const finishedSongs = new Set<number>();

// ---------- layout (1280×720) ----------
const LEFT = 260; // Mani's stage is to the left of the lanes
const LANE_W = (W - LEFT - 20) / LANES.length;
const TOP = 100; // notes appear here
const LINE_Y = 490; // the rings where notes are played
const KEY_TOP = 556;
const KEY_H = 152;
const laneX = (i: number) => LEFT + LANE_W * (i + 0.5);

interface Note { lane: number; beats: number }
interface Gem { lane: number; at: number; img: Phaser.GameObjects.Image } // `at` = distance from song start in px

function parseSong(notes: string): Note[] {
  return notes
    .trim()
    .split(/\s+/)
    .map((tok) => {
      const m = /^([A-G])([\d.]*)$/.exec(tok);
      const lane = m ? LANES.findIndex((l) => l.name === m[1]) : -1;
      if (!m || lane < 0) throw new Error(`Bad note "${tok}" in a Mani song`);
      return { lane, beats: m[2] ? parseFloat(m[2]) : 1 };
    });
}

export class MusicMooseScene extends Phaser.Scene {
  private mani!: Phaser.GameObjects.Image;
  private bubble!: SpeechBubble;
  private title!: Phaser.GameObjects.Text;
  private rings: Phaser.GameObjects.Arc[] = [];
  private keyFlash: Phaser.GameObjects.Rectangle[] = [];
  private keyGlow: Phaser.GameObjects.Rectangle[] = [];
  private setScore!: (n: number) => void;
  private friends: Phaser.GameObjects.Image[] = [];

  private song: Note[] = [];
  private gems: Gem[] = [];
  private lead = 0; // index of the next note to play
  private scroll = 0; // how far the song has moved (px)
  private waiting = false; // the lead note is sitting on its ring
  private waitingSince = 0;
  private lastHintAt = 0;
  private combo = 0;
  private score = 0;
  private phase: 'pick' | 'play' | 'done' = 'pick';
  private songIndex = 0;
  private picker?: Phaser.GameObjects.Container;
  private picking = false; // a card was tapped and its preview is playing
  private playback: Phaser.Time.TimerEvent[] = []; // end-of-song timers, cancelled if she picks a new song
  private bopSide = 1;

  constructor() {
    super('MusicMoose');
  }

  create(): void {
    // Scenes are reused on restart, so reset all state here.
    this.rings = [];
    this.keyFlash = [];
    this.keyGlow = [];
    this.friends = [];
    this.gems = [];
    this.song = [];
    this.lead = 0;
    this.scroll = 0;
    this.waiting = false;
    this.waitingSince = this.lastHintAt = 0;
    this.combo = 0;
    this.score = 0;
    this.phase = 'pick';
    this.songIndex = 0;
    this.picker = undefined;
    this.picking = false;
    this.playback = [];
    this.bopSide = 1;

    stopMusic(); // her playing is the music here
    gradientBackground(this, 0xffd6f0, 0xd0bfff);
    this.buildStage();
    this.buildLanesAndKeys();

    this.bubble = new SpeechBubble(this);
    this.bubble.setPosition(190, 150);
    this.title = this.add.text(LEFT + (W - LEFT) / 2, 50, '', textStyle(30, '#ffffff', '#7a4fa0')).setOrigin(0.5);
    addHomeButton(this);
    this.setScore = addCounter(this, 'noteGem', 0.7);
    // ♪ button next to 🏠: back to the song cards at any time.
    this.add.image(150, 56, 'songsBtn').setDepth(1000).setInteractive({ useHandCursor: true })
      .on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
        e.stopPropagation();
        if (this.phase === 'pick') return;
        pop();
        this.showPicker();
      });

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.onPointer(p));
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => {
      if (e.repeat) return;
      let i = KEYBOARD.indexOf(e.key.toLowerCase());
      if (i < 0) i = '123456'.indexOf(e.key);
      if (i >= 0) this.play(i);
    });

    this.showPicker();
  }

  // ---------- building ----------

  private buildStage(): void {
    const g = this.add.graphics();
    g.fillStyle(0xffffff, 0.35).fillEllipse(130, 470, 230, 60); // spotlight on the floor
    g.fillStyle(0xffffff, 0.12).fillTriangle(130, -20, 30, 470, 230, 470); // spotlight beam
    this.mani = this.add.image(130, 360, 'mani').setScale(1.2);
    addBlinking(this, this.mani);
    this.tweens.add({ targets: this.mani, y: 350, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    // Tapping Mani makes him wiggle (just for fun).
    this.mani.setInteractive({ useHandCursor: true }).on('pointerdown', () => {
      boing();
      this.bop();
      sparkleBurst(this, this.mani.x, this.mani.y - 60, 0xf2d7a7);
    });
  }

  private buildLanesAndKeys(): void {
    LANES.forEach((lane, i) => {
      const x = laneX(i);
      this.add.rectangle(x, (TOP + LINE_Y) / 2 - 10, LANE_W - 14, LINE_Y - TOP + 80, lane.color, 0.14);
      const ring = this.add.circle(x, LINE_Y, 40, 0xffffff, 0.35).setStrokeStyle(7, lane.color);
      this.rings.push(ring);

      // The key: a big rounded rainbow block.
      const left = LEFT + LANE_W * i + 6;
      const w = LANE_W - 12;
      const g = this.add.graphics();
      g.fillStyle(0x000000, 0.12).fillRoundedRect(left + 3, KEY_TOP + 6, w, KEY_H, 22);
      g.fillStyle(lane.color).fillRoundedRect(left, KEY_TOP, w, KEY_H, 22);
      g.fillStyle(0xffffff, 0.35).fillRoundedRect(left + 10, KEY_TOP + 10, w - 20, 34, 14);
      this.add.text(x, KEY_TOP + KEY_H - 34, lane.name, textStyle(34, '#ffffff', '#00000033')).setOrigin(0.5);
      this.keyGlow.push(this.add.rectangle(x, KEY_TOP + KEY_H / 2, w, KEY_H, 0xffffff, 0).setStrokeStyle(8, 0xffffff, 0));
      this.keyFlash.push(this.add.rectangle(x, KEY_TOP + KEY_H / 2, w - 16, KEY_H - 16, 0xffffff, 0)); // inset so it stays inside the rounded key
    });
  }

  // ---------- choosing a song ----------

  /** Big picture cards, one per song. Tap one to hear a peek of it and start playing. */
  private showPicker(): void {
    this.clearSong();
    this.phase = 'pick';
    this.picking = false;
    this.title.setText('');
    this.picker?.destroy();
    const c = (this.picker = this.add.container(0, 0).setDepth(50));
    const panel = this.add.graphics();
    panel.fillStyle(0xffffff, 0.6).fillRoundedRect(LEFT, 95, W - LEFT - 20, 615, 30);
    c.add(panel);

    const suggested = (lastSong + 1) % SONGS.length;
    const mid = LEFT + (W - LEFT - 20) / 2;
    const spots = [[mid - 315, 235], [mid, 235], [mid + 315, 235], [mid - 158, 535], [mid + 158, 535]];
    SONGS.forEach((song, i) => {
      const [x, y] = spots[i];
      const card = this.add.container(x, y);
      const bg = this.add.graphics();
      bg.fillStyle(0xffffff, 0.95).fillRoundedRect(-140, -125, 280, 250, 30);
      bg.lineStyle(7, song.color).strokeRoundedRect(-140, -125, 280, 250, 30);
      const icon = this.add.image(0, -28, song.icon).setScale(1.3);
      const label = this.add
        .text(0, 88, song.title, { fontFamily: FONT, fontSize: '24px', color: '#5a3d6e', align: 'center', wordWrap: { width: 250 } })
        .setOrigin(0.5);
      card.add([bg, icon, label]);
      if (finishedSongs.has(i)) card.add(this.add.image(108, -96, 'songStar').setScale(0.42));
      card.setSize(280, 250).setInteractive({ useHandCursor: true });
      card.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
        e.stopPropagation();
        this.pickSong(i, card);
      });
      c.add(card);
      card.setScale(0);
      this.tweens.add({ targets: card, scale: 1, duration: 350, delay: 60 * i, ease: 'Back.easeOut' });
      this.tweens.add({ targets: icon, y: -36, duration: 600 + i * 70, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      if (i === suggested) {
        this.tweens.add({ targets: card, scale: { from: 1, to: 1.06 }, duration: 500, delay: 500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      }
    });
    this.bubble.say(pick(MANI_LINES.pick), 2500);
  }

  private pickSong(i: number, card: Phaser.GameObjects.Container): void {
    if (this.phase !== 'pick' || this.picking) return;
    this.picking = true;
    this.tweens.killTweensOf(card);
    card.setScale(1);
    this.tweens.add({ targets: card, scale: 1.15, duration: 160, yoyo: true, ease: 'Quad.easeOut' });
    sparkleBurst(this, card.x, card.y - 30, SONGS[i].color);
    // A little peek of the tune: its first few notes.
    parseSong(SONGS[i].notes).slice(0, 4).forEach((n, k) => this.time.delayedCall(k * 170, () => note(LANES[n.lane].midi, 0.5)));
    this.time.delayedCall(800, () => {
      const c = this.picker;
      this.picker = undefined;
      if (c) this.tweens.add({ targets: c, alpha: 0, duration: 250, onComplete: () => c.destroy() });
      this.startSong(i);
    });
  }

  /** Take away the current song's notes, glow, friends and any end-of-song playback. */
  private clearSong(): void {
    this.stopWaiting();
    for (const g of this.gems) g.img.destroy();
    this.gems = [];
    this.lead = 0;
    for (const t of this.playback) t.remove();
    this.playback = [];
    for (const f of this.friends) this.tweens.add({ targets: f, y: H + 100, duration: 350, ease: 'Back.easeIn', onComplete: () => f.destroy() });
    this.friends = [];
  }

  private startSong(index: number): void {
    this.clearSong();
    this.songIndex = index;
    const song = SONGS[index];
    this.song = parseSong(song.notes);
    this.gems = [];
    let at = 0;
    for (const n of this.song) {
      const img = this.add.image(laneX(n.lane), -100, 'noteGem').setTint(LANES[n.lane].color).setDepth(5);
      this.gems.push({ lane: n.lane, at, img });
      at += n.beats * BEAT_PX;
    }
    this.lead = 0;
    this.scroll = -(LINE_Y - TOP); // first note starts at the top
    this.waiting = false;
    this.combo = 0;
    this.phase = 'play';
    this.title.setText(`♪ ${song.title} ♪`);
    this.tweens.add({ targets: this.title, scale: { from: 1.3, to: 1 }, duration: 400, ease: 'Back.easeOut' });
    this.bubble.say(pick(MANI_LINES.start), 2200);
  }

  // ---------- main loop ----------

  update(time: number, delta: number): void {
    const dt = Math.min(delta, 50) / 1000;
    if (this.phase === 'play' && this.lead < this.gems.length) {
      const target = this.gems[this.lead].at;
      this.scroll += FALL_SPEED * dt;
      if (this.scroll >= target) {
        this.scroll = target; // the note waits on its ring until she plays it
        if (!this.waiting) this.startWaiting(time);
      }
      if (this.waiting && time - this.waitingSince > HINT_AFTER_MS && time - this.lastHintAt > 6000) {
        this.lastHintAt = time;
        this.bubble.say(pick(MANI_LINES.hint));
        const key = this.keyGlow[this.gems[this.lead].lane];
        this.tweens.add({ targets: key, scale: { from: 1, to: 1.06 }, duration: 300, yoyo: true, repeat: 3 });
      }
    }
    for (let i = this.lead; i < this.gems.length; i++) {
      const g = this.gems[i];
      const y = LINE_Y - (g.at - this.scroll);
      if (y < TOP - 40) break; // the rest are still above the lanes
      g.img.setY(y).setAlpha(Phaser.Math.Clamp((y - TOP + 40) / 60, 0, 1));
    }
  }

  private startWaiting(time: number): void {
    this.waiting = true;
    this.waitingSince = time;
    this.combo = 0;
    const lane = this.gems[this.lead].lane;
    // The key she needs glows and its ring pulses.
    const glow = this.keyGlow[lane];
    glow.setStrokeStyle(8, 0xffffff, 1);
    this.tweens.add({ targets: glow, fillAlpha: { from: 0, to: 0.35 }, duration: 450, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.tweens.add({ targets: this.rings[lane], scale: { from: 1, to: 1.18 }, duration: 450, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  private stopWaiting(): void {
    if (!this.waiting) return;
    this.waiting = false;
    const gem = this.gems[this.lead];
    if (!gem) return;
    const lane = gem.lane;
    const glow = this.keyGlow[lane];
    this.tweens.killTweensOf(glow);
    glow.setFillStyle(0xffffff, 0).setStrokeStyle(8, 0xffffff, 0).setScale(1);
    this.tweens.killTweensOf(this.rings[lane]);
    this.rings[lane].setScale(1);
  }

  // ---------- playing ----------

  private onPointer(p: Phaser.Input.Pointer): void {
    if (this.phase === 'pick') return; // the song cards handle their own taps
    if (p.y < TOP - 10 || p.x < LEFT) return; // home button, counter and Mani handle themselves
    const lane = Phaser.Math.Clamp(Math.floor((p.x - LEFT) / LANE_W), 0, LANES.length - 1);
    this.play(lane);
  }

  /** A key was pressed: it always makes its note; if it's the next note in the song, that counts too. */
  private play(lane: number): void {
    note(LANES[lane].midi);
    this.flashKey(lane);
    if (this.phase !== 'play') return;
    const g = this.gems[this.lead];
    if (!g || g.lane !== lane || g.at - this.scroll > HIT_WINDOW) return;
    this.hit(g);
  }

  private hit(g: Gem): void {
    const inTime = !this.waiting;
    this.stopWaiting();
    this.lead++;
    const color = LANES[g.lane].color;
    sparkleBurst(this, g.img.x, g.img.y, color);
    this.tweens.add({ targets: g.img, scale: 1.7, alpha: 0, y: g.img.y - 30, duration: 300, ease: 'Cubic.easeOut', onComplete: () => g.img.setVisible(false) });
    this.tweens.add({ targets: this.rings[g.lane], scale: { from: 1.35, to: 1 }, duration: 250, ease: 'Back.easeOut' });
    this.bop();
    floatText(this, this.mani.x + Phaser.Math.Between(-60, 60), this.mani.y - 120, '♪', 48, `#${color.toString(16).padStart(6, '0')}`);
    this.score++;
    this.setScore(this.score);

    if (inTime) {
      this.combo++;
      if (this.combo % GROOVE_EVERY === 0) {
        pop();
        sparkleBurst(this, this.mani.x, this.mani.y - 40, 0xfff176);
        floatText(this, this.mani.x, this.mani.y - 170, 'Groovy!', 44, '#fff176');
        if (Math.random() < 0.5) this.bubble.say(pick(MANI_LINES.groovy));
      }
    }
    if (this.lead >= this.gems.length) this.songDone();
  }

  private flashKey(lane: number): void {
    const f = this.keyFlash[lane];
    this.tweens.killTweensOf(f);
    this.tweens.add({ targets: f, fillAlpha: { from: 0.55, to: 0 }, duration: 260, ease: 'Quad.easeOut' });
  }

  /** Mani bops along: a squash and a little head tilt, alternating sides. */
  private bop(): void {
    this.bopSide *= -1;
    this.tweens.add({ targets: this.mani, scaleX: { from: 1.34, to: 1.2 }, scaleY: { from: 1.06, to: 1.2 }, duration: 260, ease: 'Back.easeOut' });
    this.tweens.add({ targets: this.mani, angle: { from: 8 * this.bopSide, to: 0 }, duration: 320, ease: 'Sine.easeOut' });
  }

  // ---------- end of a song ----------

  private songDone(): void {
    this.phase = 'done';
    finishedSongs.add(this.songIndex);
    lastSong = this.songIndex;
    yay();
    this.time.delayedCall(450, () => yay());
    this.bubble.say(pick(MANI_LINES.done), 2200);
    this.tweens.add({ targets: this.mani, angle: { from: 0, to: 360 }, duration: 700, ease: 'Cubic.easeOut' });
    const colors = LANES.map((l) => l.color);
    for (let i = 0; i < 10; i++) {
      this.time.delayedCall(i * 140, () => sparkleBurst(this, Phaser.Math.Between(LEFT + 60, W - 60), Phaser.Math.Between(TOP + 40, LINE_Y - 60), colors[i % colors.length]));
    }

    // Boing-Boing and Kitty Cat pop up to cheer.
    for (const [key, x, delay] of [['boing', 60, 0], ['kitty', 205, 150]] as const) {
      const f = this.add.image(x, H + 80, key).setDepth(20);
      addBlinking(this, f);
      this.friends.push(f);
      this.tweens.add({ targets: f, y: KEY_TOP - 40, duration: 450, delay, ease: 'Back.easeOut' });
      this.tweens.add({ targets: f, y: KEY_TOP - 90, duration: 260, delay: delay + 500, yoyo: true, repeat: 5, ease: 'Quad.easeOut' });
    }

    // Then Mani plays the whole song back to her.
    let t = 1600;
    this.playback.push(this.time.delayedCall(t - 300, () => this.bubble.say(pick(MANI_LINES.listen), 2500)));
    for (const n of this.song) {
      this.playback.push(this.time.delayedCall(t, () => {
        note(LANES[n.lane].midi, Math.min(1.4, 0.5 + n.beats * 0.4));
        this.flashKey(n.lane);
        this.bop();
      }));
      t += n.beats * PLAYBACK_BEAT_MS;
    }
    // Then the song cards come back so she can pick again (the next song gently pulses).
    this.playback.push(this.time.delayedCall(t + BACK_TO_PICKER_MS, () => this.showPicker()));
  }
}
