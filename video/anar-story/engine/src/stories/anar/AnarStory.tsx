import type { Caption } from "@remotion/captions";
import { Audio } from "@remotion/media";
import { loadFont as loadMono } from "@remotion/google-fonts/JetBrainsMono";
import { loadFont as loadMontserrat } from "@remotion/google-fonts/Montserrat";
import { loadFont as loadOswald } from "@remotion/google-fonts/Oswald";
import React from "react";
import { AbsoluteFill, Easing, interpolate, random, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Cam, Vignette } from "../../kit/Overlays";
import { type Look, MOM, PASSENGERS, type Pose, STAND, Stick, StickDefs, walk, walkCycle } from "../../kit/Stick";
import { C } from "../../kit/style";
import TL from "../../../stories/anar/timeline.json";
import w01 from "../../../public/captions/anar-01.json";
import w02 from "../../../public/captions/anar-02.json";
import w03 from "../../../public/captions/anar-03.json";
import w04 from "../../../public/captions/anar-04.json";
import w05 from "../../../public/captions/anar-05.json";
import w06 from "../../../public/captions/anar-06.json";
import w07 from "../../../public/captions/anar-07.json";
import w08 from "../../../public/captions/anar-08.json";
import w09 from "../../../public/captions/anar-09.json";
import w10 from "../../../public/captions/anar-10.json";
import w11 from "../../../public/captions/anar-11.json";
import w12 from "../../../public/captions/anar-12.json";
import w13 from "../../../public/captions/anar-13.json";
import w14 from "../../../public/captions/anar-14.json";
import w15 from "../../../public/captions/anar-15.json";
import w16 from "../../../public/captions/anar-16.json";
import w17 from "../../../public/captions/anar-17.json";
import w18 from "../../../public/captions/anar-18.json";
import w19 from "../../../public/captions/anar-19.json";
import w20 from "../../../public/captions/anar-20.json";
import w21 from "../../../public/captions/anar-21.json";

/**
 * "Анар-Эрдэнийн түүх" — a horizontal (1920x1080, 30 fps) narrated story in the stickman house style.
 * Timeline: stories/anar/timeline.json (line lengths from the voice files); captions from voice_ts.py.
 */
const FONT = {
  cap: loadMontserrat("normal", { weights: ["900"], subsets: ["cyrillic", "latin"] }).fontFamily,
  title: loadOswald("normal", { weights: ["700"], subsets: ["cyrillic", "latin"] }).fontFamily,
  mono: loadMono("normal", { weights: ["700", "800"], subsets: ["cyrillic", "latin"] }).fontFamily,
};
const W = 1920;
const H = 1080;
const FLOOR = 930;

// ---------- timeline ----------
const WORDS = [w01, w02, w03, w04, w05, w06, w07, w08, w09, w10, w11, w12, w13, w14, w15, w16, w17, w18, w19, w20, w21] as Caption[][];
const LEN = TL.len as [number, number][];
const START = LEN.reduce<number[]>((acc, [l, g], i) => [...acc, acc[i] + l + g], [TL.lead]);
export const ANAR_TOTAL = START[LEN.length] + TL.tail;
const st = (n: number) => START[n - 1];
const en = (n: number) => START[n - 1] + LEN[n - 1][0];
/** frame at which word i of line n is spoken */
const wf = (n: number, i: number) => st(n) + Math.round((WORDS[n - 1][Math.min(i, WORDS[n - 1].length - 1)].startMs / 1000) * 30);

const YELLOW: string[][] = [
  ["ДОЛООН"], ["КОМПАНИТАЙ", "ЗУУН", "ҮНЭГҮЙ"], ["ХОЁРХОН", "КОД", "YOUTUBE-ЭЭС"], ["БҮТЭЛГҮЙТСЭН", "БҮХ", "ӨӨРЧИЛСӨН"],
  ["АНАР-ЭРДЭНИЙН"], ["АРАВДУГААР", "ДОТУУР"], ["ТӨСӨЛ", "ЯАГААД"], ["MATRIX", "976", "КРИНЖ"], ["AI", "ЦАЛИН"],
  ["ДОЛОО", "ХОНОГТ", "ХААСАН"], ["ЗОГСООГҮЙ", "АСУУДАЛ"], ["УДААН", "ЗАХИРАЛТАЙ", "WI-FI"], ["IWNL", "NEVER", "LOSE", "ОРЛОГО"],
  ["AI", "САНХҮҮЖИЛТ"], ["IWNL", "TRAVEL", "ESIM"], ["IWNL-ЭЭ", "ГАЙХСАН"], ["ЭЭЖИЙГЭЭ", "ЧӨЛӨӨЛӨХ"], ["AI-ГАА", "ЗУУН", "ТЭТГЭЛЭГ"],
  ["ҮНЭГҮЙ"], ["ДОЛООН", "IWNL", "SOLUTIONS", "LLC-ИЙГ", "БАГ"], ["БҮҮ", "NEVER", "LOSE"],
];

// ---------- helpers ----------
const ramp = (f: number, a: number, b: number) => interpolate(f, [a, b], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.sin) });
const pop = (f: number, at: number, fps: number, k = 300, d = 14) => (f < at ? 0 : spring({ frame: f - at, fps, config: { stiffness: k, damping: d } }));
const clean = (w: string) => w.trim().toUpperCase().replace(/[^\p{L}\p{N}%'-]/gu, "");

// ---------- cast ----------
const ANAR: Look = { body: "#2f5f9a", hood: "#244a78", band: true };
const PRINCIPAL: Look = { body: "#3b3b44", tie: "#b3352b", glasses: true };
const SIT: Pose = { ...STAND, legF: [1.45, 1.45], legB: [1.35, 1.4], lean: 0.12 };
const THINK: Pose = { ...STAND, armF: [2.6, 2.2], headTilt: 0.15 };
const CHEER: Pose = { ...STAND, armF: [2.8, 0.1], armB: [-2.8, -0.1] };
const POINT: Pose = { ...STAND, armF: [1.5, 0.1] };

// ---------- reel support ----------
/** square crop of the 1920x1080 world for the 9:16 reel: [centre x, centre y, size] */
type View = [number, number, number];
const ViewCtx = React.createContext<View | null>(null);
const ReelCtx = React.createContext(false);
const useReel = () => React.useContext(ReelCtx);
const BOX_TOP = 360;
const BOX = 1080;

// ---------- base canvas ----------
const Svg: React.FC<{ children?: React.ReactNode; bg?: string }> = ({ children, bg = C.nightWall }) => {
  const v = React.useContext(ViewCtx);
  const vb = v ? `${v[0] - v[2] / 2} ${v[1] - v[2] / 2} ${v[2]} ${v[2]}` : `0 0 ${W} ${H}`;
  return (
  <svg viewBox={vb} preserveAspectRatio="xMidYMid slice" width="100%" height="100%" fontWeight={700} style={{ position: "absolute", inset: 0, background: bg }}>
    <StickDefs />
    <defs>
      <radialGradient id="pool" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#ffd38a" stopOpacity={0.55} />
        <stop offset="100%" stopColor="#ffd38a" stopOpacity={0} />
      </radialGradient>
      <radialGradient id="poolBlue" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#7fc6ff" stopOpacity={0.5} />
        <stop offset="100%" stopColor="#7fc6ff" stopOpacity={0} />
      </radialGradient>
    </defs>
    {children}
  </svg>
  );
};
const Blur: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <AbsoluteFill style={{ filter: "blur(14px) brightness(0.5)", transform: "scale(1.08)" }}>{children}</AbsoluteFill>
);

// ---------- sets ----------
const Window: React.FC<{ x: number; y: number; w: number; h: number; day?: boolean }> = ({ x, y, w, h, day }) => (
  <g>
    <rect x={x} y={y} width={w} height={h} fill={day ? "#b9d6e8" : "#0f1a2c"} stroke={C.ink} strokeWidth={6} />
    {day ? <circle cx={x + w * 0.75} cy={y + h * 0.3} r={36} fill="#fff1c4" /> : <circle cx={x + w * 0.75} cy={y + h * 0.28} r={26} fill="#f1ead2" />}
    {Array.from({ length: 7 }).map((_, i) => {
      const bh = 60 + random(`b${i}`) * 140;
      return <rect key={i} x={x + i * (w / 7)} y={y + h - bh} width={w / 7 - 6} height={bh} fill={day ? "#8fa6b6" : "#1c2638"} />;
    })}
    {!day && Array.from({ length: 16 }).map((_, i) => <rect key={`l${i}`} x={x + 12 + (i % 7) * (w / 7)} y={y + h - 30 - Math.floor(i / 7) * 34} width={10} height={12} fill={C.amber} opacity={random(`wl${i}`) > 0.4 ? 0.9 : 0.2} />)}
    <line x1={x + w / 2} y1={y} x2={x + w / 2} y2={y + h} stroke={C.ink} strokeWidth={6} />
  </g>
);

/** dorm room at night: bunk bed left, desk + laptop right */
const Dorm: React.FC<{ glow?: number; day?: boolean }> = ({ glow = 1, day }) => (
  <Svg bg={day ? "#8d8a7b" : C.nightWall}>
    <rect x={0} y={FLOOR} width={W} height={H - FLOOR + 800} fill={day ? "#5a5348" : C.nightFloor} />
    <Window x={760} y={170} w={420} h={300} day={day} />
    {/* bunk bed */}
    <g stroke={C.ink} strokeWidth={6}>
      <rect x={90} y={360} width={20} height={570} fill={C.door} />
      <rect x={560} y={360} width={20} height={570} fill={C.door} />
      <rect x={100} y={520} width={470} height={40} fill={C.door} />
      <rect x={100} y={800} width={470} height={40} fill={C.door} />
      <rect x={115} y={480} width={440} height={44} rx={14} fill={C.blanket} />
      <rect x={115} y={760} width={440} height={44} rx={14} fill={C.blanket} />
    </g>
    {/* desk */}
    <g stroke={C.ink} strokeWidth={6}>
      <rect x={1300} y={700} width={520} height={30} fill={C.door} />
      <rect x={1320} y={730} width={24} height={200} fill={C.doorDark} />
      <rect x={1776} y={730} width={24} height={200} fill={C.doorDark} />
      <rect x={1180} y={760} width={130} height={20} fill={C.doorDark} />
      <rect x={1180} y={780} width={18} height={150} fill={C.doorDark} />
      <polygon points="1450,700 1680,700 1700,712 1430,712" fill="#2a2e34" />
      <polygon points="1470,700 1660,700 1640,560 1490,560" fill="#1a1e24" />
      <polygon points="1482,692 1648,692 1630,570 1500,570" fill="#5fb0ff" opacity={0.55 * glow} />
    </g>
    <ellipse cx={1570} cy={640} rx={420} ry={260} fill="url(#poolBlue)" opacity={glow} />
    {!day && <ellipse cx={960} cy={300} rx={500} ry={300} fill="url(#pool)" opacity={0.25} />}
  </Svg>
);

/** close-up laptop screen with different contents */
type Screen = "search" | "code" | "matrix" | "loading" | "ai" | "gen";
const LaptopClose: React.FC<{ screen: Screen; t: number }> = ({ screen, t }) => {
  const frame = useCurrentFrame();
  const x = 300;
  const y = 90;
  const w = 1320;
  const h = 780;
  const content = () => {
    if (screen === "search") {
      const q = "кодоо яаж бичих вэ?";
      const n = Math.floor(interpolate(t, [0, 0.6], [0, q.length], { extrapolateRight: "clamp" }));
      return (
        <g>
          <rect x={x} y={y} width={w} height={h} fill="#f4f6f8" />
          <text x={x + w / 2} y={y + 250} textAnchor="middle" fontFamily={FONT.title} fontSize={92} fill="#28518b">ХАЙЛТ</text>
          <rect x={x + 220} y={y + 320} width={w - 440} height={86} rx={43} fill="#fff" stroke="#9aa6b2" strokeWidth={4} />
          <text x={x + 270} y={y + 376} fontFamily={FONT.mono} fontSize={40} fill="#1a1e24">{q.slice(0, n)}{frame % 30 < 15 ? "|" : ""}</text>
          {[0, 1, 2].map((i) => (
            <g key={i} opacity={t > 0.7 ? 1 : 0}>
              <rect x={x + 220} y={y + 450 + i * 90} width={w - 440} height={66} rx={10} fill="#e4e9ee" />
              <rect x={x + 240} y={y + 470 + i * 90} width={90} height={26} rx={6} fill={C.alertRed} />
              <rect x={x + 350} y={y + 474 + i * 90} width={380 - i * 60} height={18} rx={9} fill="#9aa6b2" />
            </g>
          ))}
        </g>
      );
    }
    if (screen === "code" || screen === "gen") {
      const lines = 13;
      const shown = Math.floor(interpolate(t, [0, 0.9], [2, lines], { extrapolateRight: "clamp" }));
      return (
        <g>
          <rect x={x} y={y} width={w} height={h} fill="#0e141c" />
          {Array.from({ length: shown }).map((_, i) => (
            <g key={i}>
              <text x={x + 30} y={y + 70 + i * 52} fontFamily={FONT.mono} fontSize={28} fill="#4b5868">{i + 1}</text>
              <rect x={x + 90 + (i % 3) * 40} y={y + 50 + i * 52} width={120 + random(`c${i}`) * 520} height={22} rx={6} fill={["#7fc6ff", "#ffc338", "#3ecf6e", "#e4d4a8"][i % 4]} opacity={0.85} />
            </g>
          ))}
          {screen === "gen" && ["ЗУРАГ", "ВИДЕО", "АПП"].map((lab, i) => {
            const s = ramp(t, 0.15 + i * 0.18, 0.3 + i * 0.18);
            return (
              <g key={lab} opacity={s} transform={`translate(${x + 760 + (i % 2) * 260}, ${y + 90 + i * 220}) scale(${0.8 + 0.2 * s})`}>
                <rect width={230} height={190} rx={18} fill="#1d2632" stroke={C.capYellow} strokeWidth={5} />
                {i === 0 && <><circle cx={70} cy={70} r={26} fill={C.capYellow} /><polygon points="20,170 90,90 140,150 170,120 215,170" fill="#3ecf6e" /></>}
                {i === 1 && <polygon points="85,55 85,145 165,100" fill="#ffffff" />}
                {i === 2 && <><rect x={70} y={35} width={90} height={130} rx={14} fill="#28518b" /><rect x={84} y={52} width={62} height={80} fill="#7fc6ff" /></>}
                <text x={115} y={-16} textAnchor="middle" fontFamily={FONT.title} fontSize={36} fill="white">{lab}</text>
              </g>
            );
          })}
        </g>
      );
    }
    if (screen === "matrix") {
      return (
        <g>
          <rect x={x} y={y} width={w} height={h} fill="#020a04" />
          {Array.from({ length: 30 }).map((_, i) => {
            const col = x + 20 + i * 44;
            const off = ((frame * (6 + (i % 5)) + i * 70) % (h + 300)) - 300;
            return Array.from({ length: 8 }).map((__, k) => (
              <text key={`${i}-${k}`} x={col} y={y + off + k * 38} fontFamily={FONT.mono} fontSize={30} fill="#3ecf6e" opacity={(1 - k / 8) * 0.8}>{String.fromCharCode(0x30a0 + ((i * 7 + k * 13 + frame) % 90))}</text>
            ));
          })}
          <rect x={x + 260} y={y + 270} width={w - 520} height={240} fill="#020a04" stroke="#3ecf6e" strokeWidth={6} />
          <text x={x + w / 2} y={y + 430} textAnchor="middle" fontFamily={FONT.title} fontSize={130} fill="#3ecf6e">MATRIX 976</text>
        </g>
      );
    }
    if (screen === "loading") {
      return (
        <g>
          <rect x={x} y={y} width={w} height={h} fill="#f4f6f8" />
          <g transform={`translate(${x + w / 2}, ${y + 330}) rotate(${frame * 3})`}>
            {Array.from({ length: 10 }).map((_, i) => <rect key={i} x={-6} y={-90} width={12} height={34} rx={6} fill="#28518b" opacity={(i + 1) / 10} transform={`rotate(${i * 36})`} />)}
          </g>
          <text x={x + w / 2} y={y + 560} textAnchor="middle" fontFamily={FONT.mono} fontSize={64} fill={C.alertRed}>0.2 Mbps</text>
          <text x={x + w / 2} y={y + 640} textAnchor="middle" fontFamily={FONT.title} fontSize={48} fill="#5a6b7c">АЧААЛЖ БАЙНА…</text>
        </g>
      );
    }
    // ai chat
    const msgs = ["Сайн уу! Би монгол AI.", "Танд юугаар туслах вэ?", "Зураг үүсгэ: тал нутаг"];
    return (
      <g>
        <rect x={x} y={y} width={w} height={h} fill="#111821" />
        <text x={x + 40} y={y + 70} fontFamily={FONT.title} fontSize={44} fill={C.capYellow}>IWNL AI</text>
        {msgs.map((m, i) => {
          const s = ramp(t, i * 0.25, i * 0.25 + 0.12);
          const mine = i === 2;
          return (
            <g key={m} opacity={s}>
              <rect x={mine ? x + w - 640 : x + 40} y={y + 120 + i * 130} width={600} height={96} rx={24} fill={mine ? "#28518b" : "#26303c"} />
              <text x={mine ? x + w - 610 : x + 70} y={y + 180 + i * 130} fontFamily={FONT.cap} fontSize={36} fill="white">{m}</text>
            </g>
          );
        })}
      </g>
    );
  };
  return (
    <Svg bg="#0b0d10">
      <rect x={x - 40} y={y - 40} width={w + 80} height={h + 80} rx={36} fill="#1a1d22" stroke={C.ink} strokeWidth={8} />
      {content()}
      <rect x={x - 200} y={y + h + 40} width={w + 400} height={70} rx={20} fill="#2a2e34" stroke={C.ink} strokeWidth={8} />
    </Svg>
  );
};

/** school corridor by day with classmates and their project posters */
const Corridor: React.FC<{ walkT?: number; think?: number; bulb?: number; kids?: boolean }> = ({ walkT = 0, think = 0, bulb = 0, kids = true }) => {
  const sc = 0.85;
  const x = interpolate(walkT, [0, 1], [260, 820]);
  const phase = (x - 260) / walkCycle(0.85, sc);
  return (
    <Svg bg={C.stairCream}>
      <rect x={0} y={0} width={W} height={160} fill="#e4dcc6" />
      <rect x={0} y={FLOOR} width={W} height={H - FLOOR + 800} fill="#b9b1a0" />
      {Array.from({ length: 12 }).map((_, i) => <rect key={i} x={40 + i * 150} y={470} width={130} height={460} fill={i % 2 ? "#6f8aa8" : "#5f7a98"} stroke={C.ink} strokeWidth={4} />)}
      {kids && [0, 1, 2].map((i) => (
        <g key={i}>
          <rect x={1060 + i * 280} y={330} width={200} height={140} fill={["#ffc338", "#3ecf6e", "#7fc6ff"][i]} stroke={C.ink} strokeWidth={5} />
          <rect x={1080 + i * 280} y={360} width={150} height={16} fill={C.ink} opacity={0.5} />
          <rect x={1080 + i * 280} y={395} width={110} height={16} fill={C.ink} opacity={0.35} />
          <Stick x={1160 + i * 280} floor={FLOOR} scale={0.8} look={PASSENGERS[i + 1]} facing={-1} pose={{ ...STAND, armF: [2.2, 0.3] }} />
        </g>
      ))}
      <Stick x={x} floor={FLOOR} scale={sc} look={ANAR} pose={walkT < 1 ? walk(phase, 0.85) : think > 0 ? THINK : STAND} />
      {think > 0 && (
        <g opacity={think} transform={`translate(${x + 40}, 260)`}>
          <circle r={70} fill="white" stroke={C.ink} strokeWidth={6} />
          <text y={30} textAnchor="middle" fontFamily={FONT.title} fontSize={90} fill={C.ink}>?</text>
        </g>
      )}
      {bulb > 0 && (
        <g transform={`translate(${x + 40}, 260) scale(${bulb})`}>
          <circle r={84} fill={C.capYellow} opacity={0.35} />
          <circle r={50} fill={C.capYellow} stroke={C.ink} strokeWidth={6} />
          <rect x={-22} y={44} width={44} height={30} fill="#8f969b" stroke={C.ink} strokeWidth={5} />
        </g>
      )}
    </Svg>
  );
};

/** principal's office: desk, whiteboard with wifi sketch */
const Office: React.FC<{ point?: number; shake?: number; money?: number }> = ({ point = 0, shake = 0, money = 0 }) => (
  <Svg bg="#6a5a48">
    <rect x={0} y={FLOOR} width={W} height={H - FLOOR + 800} fill="#3f3226" />
    <Window x={1340} y={160} w={420} h={300} day />
    <rect x={260} y={170} width={640} height={380} fill="#f1efe6" stroke={C.ink} strokeWidth={8} />
    <g stroke={C.alertRed} strokeWidth={10} fill="none" opacity={point}>
      {[1, 2, 3].map((k) => <path key={k} d={`M ${580 - k * 60} ${430 - k * 50} Q 580 ${380 - k * 95} ${580 + k * 60} ${430 - k * 50}`} />)}
    </g>
    <circle cx={580} cy={440} r={16} fill={C.alertRed} opacity={point} />
    <text x={580} y={520} textAnchor="middle" fontFamily={FONT.title} fontSize={48} fill={C.ink} opacity={point}>ХУРДАН WI-FI</text>
    <rect x={1000} y={720} width={700} height={36} fill={C.door} stroke={C.ink} strokeWidth={6} />
    <rect x={1030} y={756} width={30} height={174} fill={C.doorDark} />
    <rect x={1640} y={756} width={30} height={174} fill={C.doorDark} />
    <Stick x={1380} floor={FLOOR} scale={0.85} look={PRINCIPAL} facing={-1} pose={money > 0 ? { ...STAND, armF: [1.4, 0.2] } : { ...STAND, armF: [0.3 + 0.15 * Math.sin(shake), 0.4] }} />
    {money > 0 && (
      <g transform={`translate(${interpolate(money, [0, 1], [1240, 1060])}, 680)`}>
        <rect x={-60} y={-40} width={120} height={80} rx={10} fill="#3ecf6e" stroke={C.ink} strokeWidth={6} />
        <text y={16} textAnchor="middle" fontFamily={FONT.title} fontSize={48} fill={C.ink}>₮</text>
      </g>
    )}
    <Stick x={860} floor={FLOOR} scale={0.85} look={ANAR} pose={point > 0 ? POINT : STAND} facing={1} />
  </Svg>
);

/** router close-up: signal arcs, speed, subscribers */
const Router: React.FC<{ t: number; subs: number }> = ({ t, subs }) => {
  const frame = useCurrentFrame();
  const speed = interpolate(t, [0, 0.5], [0.2, 50], { extrapolateRight: "clamp" });
  return (
    <Svg bg="#14161c">
      <ellipse cx={760} cy={620} rx={700} ry={420} fill="url(#poolBlue)" />
      {[1, 2, 3, 4].map((k) => {
        const p = ((frame / 40 + k / 4) % 1);
        return <path key={k} d={`M ${760 - 120 * k * p * 2} ${560 - 60 * k * p} Q 760 ${560 - 220 * k * p} ${760 + 120 * k * p * 2} ${560 - 60 * k * p}`} stroke="#7fc6ff" strokeWidth={14} fill="none" opacity={(1 - p) * ramp(t, 0.05, 0.25)} strokeLinecap="round" />;
      })}
      <rect x={560} y={600} width={400} height={140} rx={24} fill="#e4e9ee" stroke={C.ink} strokeWidth={8} />
      {[0, 1, 2, 3].map((i) => <circle key={i} cx={620 + i * 50} cy={690} r={12} fill={frame % 20 < 10 || i % 2 ? "#3ecf6e" : "#1c4a2c"} />)}
      <rect x={600} y={470} width={16} height={130} fill="#c9ced4" stroke={C.ink} strokeWidth={5} />
      <rect x={904} y={470} width={16} height={130} fill="#c9ced4" stroke={C.ink} strokeWidth={5} />
      <text x={760} y={880} textAnchor="middle" fontFamily={FONT.title} fontSize={110} fill="white">IWNL</text>
      <g transform="translate(1380, 260)">
        <rect width={420} height={210} rx={24} fill="#0e1218" stroke="#7fc6ff" strokeWidth={5} />
        <text x={210} y={70} textAnchor="middle" fontFamily={FONT.mono} fontSize={32} fill="#9fb8c8">ХУРД</text>
        <text x={210} y={160} textAnchor="middle" fontFamily={FONT.mono} fontSize={84} fill={speed > 10 ? "#3ecf6e" : C.alertRed}>{speed.toFixed(speed < 10 ? 1 : 0)}</text>
      </g>
      <g transform="translate(1380, 520)">
        <rect width={420} height={210} rx={24} fill="#0e1218" stroke={C.capYellow} strokeWidth={5} />
        <text x={210} y={70} textAnchor="middle" fontFamily={FONT.mono} fontSize={30} fill="#d9c79a">САР БҮР ТӨЛДӨГ</text>
        <text x={210} y={160} textAnchor="middle" fontFamily={FONT.mono} fontSize={84} fill={C.capYellow}>{Math.round(subs)}</text>
      </g>
    </Svg>
  );
};

/** auditorium launch on stage */
const Stage: React.FC<{ t: number }> = ({ t }) => {
  const frame = useCurrentFrame();
  return (
    <Svg bg="#120f14">
      <rect x={460} y={110} width={1000} height={480} fill="#0e1622" stroke="#3a4658" strokeWidth={10} />
      <text x={960} y={380} textAnchor="middle" fontFamily={FONT.title} fontSize={200} fill="white" opacity={ramp(t, 0.05, 0.2)}>IWNL</text>
      <text x={960} y={470} textAnchor="middle" fontFamily={FONT.title} fontSize={48} fill={C.capYellow} opacity={ramp(t, 0.15, 0.3)}>AI · INTERNET · TRAVEL eSIM</text>
      <rect x={0} y={700} width={W} height={60} fill="#3a2a22" />
      <ellipse cx={1640} cy={700} rx={260} ry={60} fill="url(#pool)" />
      <Stick x={1640} floor={700} scale={0.62} look={ANAR} facing={-1} pose={t > 0.4 ? CHEER : POINT} />
      {Array.from({ length: 22 }).map((_, i) => {
        const jump = t > 0.45 ? Math.abs(Math.sin(frame * 0.3 + i)) * 26 : 0;
        return <circle key={i} cx={40 + i * 88} cy={900 - jump - (i % 2) * 30} r={60} fill={C.crowd} />;
      })}
      {Array.from({ length: 22 }).map((_, i) => <rect key={`b${i}`} x={-10 + i * 88} y={930 - (i % 2) * 30} width={100} height={200} rx={40} fill={C.crowd} />)}
    </Svg>
  );
};

/** airport: phone with eSIM card, family video call */
const Airport: React.FC<{ t: number }> = ({ t }) => (
  <Svg bg="#c9d2da">
    <rect x={0} y={FLOOR} width={W} height={H - FLOOR + 800} fill="#8d969e" />
    <rect x={120} y={120} width={720} height={260} fill="#1a1e24" stroke={C.ink} strokeWidth={8} />
    {["ТОКИО", "СЕУЛ", "БЭЭЖИН"].map((c, i) => (
      <g key={c}>
        <text x={160} y={190 + i * 70} fontFamily={FONT.mono} fontSize={40} fill={C.capYellow}>{c}</text>
        <text x={800} y={190 + i * 70} textAnchor="end" fontFamily={FONT.mono} fontSize={40} fill="#3ecf6e">{["12:40", "13:15", "14:05"][i]}</text>
      </g>
    ))}
    <Stick x={480} floor={FLOOR} scale={0.85} look={ANAR} pose={{ ...STAND, armF: [2.1, 1.6] }} />
    <g transform="translate(1180, 160)">
      <rect width={420} height={760} rx={50} fill="#111317" stroke={C.ink} strokeWidth={8} />
      <rect x={24} y={30} width={372} height={700} rx={32} fill="#0f1826" />
      <text x={210} y={120} textAnchor="middle" fontFamily={FONT.title} fontSize={50} fill="white">IWNL Travel</text>
      <rect x={60} y={170} width={300} height={190} rx={22} fill="#28518b" stroke="#7fc6ff" strokeWidth={4} />
      <text x={210} y={285} textAnchor="middle" fontFamily={FONT.title} fontSize={72} fill="white">eSIM</text>
      <text x={210} y={430} textAnchor="middle" fontFamily={FONT.mono} fontSize={34} fill={t > 0.35 ? "#3ecf6e" : "#9fb8c8"}>{t > 0.35 ? "● ХОЛБОГДЛОО" : "холбогдож…"}</text>
      <g opacity={ramp(t, 0.45, 0.6)}>
        <rect x={60} y={480} width={300} height={210} rx={22} fill="#26303c" />
        <circle cx={210} cy={560} r={46} fill={C.skin} stroke={C.ink} strokeWidth={5} />
        <circle cx={196} cy={556} r={5} fill={C.ink} /><circle cx={224} cy={556} r={5} fill={C.ink} />
        <rect x={150} y={606} width={120} height={70} rx={30} fill={C.momPurple} />
      </g>
    </g>
  </Svg>
);

/** home with mom, a heavy tuition bill */
const Home: React.FC<{ t: number }> = ({ t }) => (
  <Svg bg="#5a4436">
    <rect x={0} y={FLOOR} width={W} height={H - FLOOR + 800} fill="#3a2a20" />
    <Window x={1300} y={180} w={400} h={300} day />
    <ellipse cx={900} cy={560} rx={700} ry={420} fill="url(#pool)" opacity={0.6} />
    <Stick x={760} floor={FLOOR} scale={0.85} look={MOM} pose={{ ...STAND, lean: 0.12 * (1 - t), headTilt: 0.2 * (1 - t) }} />
    <Stick x={1080} floor={FLOOR} scale={0.85} look={ANAR} facing={-1} pose={t > 0.5 ? { ...STAND, armF: [1.3, 0.6] } : STAND} />
    <g transform={`translate(760, ${interpolate(t, [0, 0.6], [330, 1200], { extrapolateRight: "clamp" })}) rotate(-6)`}>
      <rect x={-150} y={-95} width={300} height={190} fill={C.paper} stroke={C.ink} strokeWidth={6} />
      <text y={-30} textAnchor="middle" fontFamily={FONT.title} fontSize={44} fill={C.alertRed}>ТӨЛБӨР</text>
      <rect x={-110} y={10} width={220} height={16} fill={C.ink} opacity={0.4} />
      <rect x={-110} y={44} width={160} height={16} fill={C.ink} opacity={0.3} />
    </g>
  </Svg>
);

/** paper card close-up (scholarship letter / LLC certificate) */
const PaperClose: React.FC<{ kind: "scholar" | "llc"; stamp: number; team?: number }> = ({ kind, stamp, team = 0 }) => (
  <Svg bg="#2a221c">
    <ellipse cx={960} cy={520} rx={800} ry={500} fill="url(#pool)" opacity={0.5} />
    <g transform="translate(960, 520) rotate(-3)">
      <rect x={-520} y={-380} width={1040} height={760} fill={C.paper} stroke={C.ink} strokeWidth={10} />
      <text y={-260} textAnchor="middle" fontFamily={FONT.mono} fontSize={40} fill={C.alertRed}>{kind === "scholar" ? "ТЭТГЭЛЭГ · 2026–2027" : "ГЭРЧИЛГЭЭ"}</text>
      <text y={-110} textAnchor="middle" fontFamily={FONT.title} fontSize={kind === "scholar" ? 170 : 120} fill={C.ink}>{kind === "scholar" ? "100%" : "IWNL Solutions"}</text>
      <text y={30} textAnchor="middle" fontFamily={FONT.title} fontSize={kind === "scholar" ? 90 : 120} fill={C.ink}>{kind === "scholar" ? "ТЭТГЭЛЭГ" : "LLC"}</text>
      {[0, 1, 2].map((i) => <rect key={i} x={-380} y={110 + i * 50} width={760 - i * 120} height={18} fill={C.ink} opacity={0.25} />)}
      {stamp > 0 && (
        <g transform={`translate(300, 230) rotate(-14) scale(${interpolate(stamp, [0, 1], [1.8, 1])})`} opacity={Math.min(1, stamp * 2)}>
          <circle r={110} fill="none" stroke={C.alertRed} strokeWidth={12} />
          <text y={18} textAnchor="middle" fontFamily={FONT.title} fontSize={54} fill={C.alertRed}>{kind === "scholar" ? "БАТЛАВ" : "БҮРТГЭВ"}</text>
        </g>
      )}
    </g>
    {team > 0 && [0, 1, 2, 3].map((i) => (
      <g key={i} opacity={ramp(team, i * 0.15, i * 0.15 + 0.2)}>
        <Stick x={[420, 560, 1360, 1500][i]} floor={1060} scale={0.55} look={i === 0 ? ANAR : PASSENGERS[i]} pose={CHEER} />
      </g>
    ))}
  </Svg>
);

/** dawn horizon walk for the ending */
const Dawn: React.FC<{ t: number }> = ({ t }) => {
  const sc = 0.8;
  const x = interpolate(t, [0, 1], [300, 1200]);
  return (
    <Svg bg="#2b1c26">
      <rect x={-400} y={-800} width={W + 800} height={FLOOR + 800} fill="#3b2433" />
      <circle cx={1500} cy={FLOOR} r={220} fill="#ffb46a" opacity={0.9} />
      <ellipse cx={1500} cy={FLOOR} rx={900} ry={420} fill="url(#pool)" />
      <rect x={0} y={FLOOR} width={W} height={H - FLOOR + 800} fill="#1c130d" />
      <Stick x={x} floor={FLOOR} scale={sc} look={ANAR} pose={walk((x - 300) / walkCycle(0.9, sc), 0.9)} />
    </Svg>
  );
};

/** title close-up: the hero facing camera with a name plate */
const Hero: React.FC<{ t: number; name?: boolean }> = ({ t, name }) => (
  <Svg bg={C.nightWall}>
    <ellipse cx={960} cy={560} rx={700} ry={420} fill="url(#pool)" opacity={0.6} />
    <rect x={0} y={FLOOR} width={W} height={H - FLOOR + 800} fill={C.nightFloor} />
    <Stick x={960} floor={FLOOR} scale={1.05} look={ANAR} pose={t > 0.3 ? { ...STAND, armF: [0.9, 1.6], armB: [-0.9, -1.6] } : STAND} />
    {name && <text x={960} y={160} textAnchor="middle" fontFamily={FONT.title} fontSize={110} fill="white" opacity={ramp(t, 0.05, 0.25)}>АНАР-ЭРДЭНЭ</text>}
  </Svg>
);

/** money envelopes handed to classmates */
const Salary: React.FC<{ t: number }> = ({ t }) => (
  <Svg bg={C.nightWall}>
    <rect x={0} y={FLOOR} width={W} height={H - FLOOR + 800} fill={C.nightFloor} />
    <ellipse cx={960} cy={500} rx={700} ry={400} fill="url(#pool)" opacity={0.4} />
    <Stick x={500} floor={FLOOR} scale={0.85} look={ANAR} pose={{ ...STAND, armF: [1.4, 0.2] }} />
    {[0, 1, 2].map((i) => {
      const s = ramp(t, 0.1 + i * 0.22, 0.28 + i * 0.22);
      return (
        <g key={i}>
          <Stick x={1000 + i * 260} floor={FLOOR} scale={0.8} look={PASSENGERS[i + 2]} facing={-1} pose={s > 0.9 ? { ...STAND, armF: [1.2, 0.3] } : STAND} />
          <g transform={`translate(${interpolate(s, [0, 1], [640, 900 + i * 260])}, ${560 - Math.sin(s * Math.PI) * 120})`}>
            <rect x={-50} y={-32} width={100} height={64} rx={6} fill={C.paper} stroke={C.ink} strokeWidth={5} />
            <text y={14} textAnchor="middle" fontFamily={FONT.title} fontSize={38} fill="#2e7d4f">₮</text>
          </g>
        </g>
      );
    })}
  </Svg>
);

// ---------- overlays ----------
const Captions: React.FC = () => {
  const frame = useCurrentFrame();
  const reel = useReel();
  const maxChars = reel ? 17 : 22;
  const n = START.findIndex((s, i) => i < LEN.length && frame >= s && frame < START[i + 1]);
  if (n < 0) return null;
  const words = WORDS[n].map((w) => ({ text: w.text.trim(), at: START[n] + Math.round((w.startMs / 1000) * 30) }));
  const pages: (typeof words)[] = [];
  let cur: typeof words = [];
  for (const w of words) {
    cur.push(w);
    const chars = cur.map((c) => c.text).join(" ").length;
    if (/[.,?!:]$/.test(w.text) || cur.length >= 4 || chars > maxChars) {
      pages.push(cur);
      cur = [];
    }
  }
  if (cur.length) pages.push(cur);
  const page = [...pages].reverse().find((p) => frame >= p[0].at);
  if (!page) return null;
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div style={{ position: "absolute", top: reel ? BOX_TOP + BOX + 60 : "79%", left: reel ? 40 : 0, right: reel ? 40 : 0, textAlign: "center", fontFamily: FONT.cap, fontWeight: 900, fontSize: reel ? 66 : 62, color: "white", WebkitTextStroke: "6px #000", paintOrder: "stroke fill", textShadow: "0 5px 12px rgba(0,0,0,0.6)", lineHeight: 1.1 }}>
        {page.filter((w) => frame >= w.at).map((w, i) => {
          const s = interpolate(frame - w.at, [0, 3], [1.08, 1], { extrapolateRight: "clamp" });
          return (
            <span key={i} style={{ display: "inline-block", margin: "0 0.26em", transform: `scale(${s})`, transformOrigin: "50% 80%", color: YELLOW[n].includes(clean(w.text)) ? C.capYellow : "white" }}>
              {w.text.toUpperCase()}
            </span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

/** top-left HUD: age / grade / place */
const HUD_STAGES: [number, number, string, string][] = [
  [0, 17, "IWNL SOLUTIONS LLC", "ӨНӨӨДӨР"],
  [st(3), 15, "10-Р АНГИ", "ДОТУУР БАЙР"],
  [wf(4, 4), 16, "IWNL", "СУРГУУЛЬ"],
  [st(5), 17, "IWNL SOLUTIONS", "УЛААНБААТАР"],
  [st(6), 15, "10-Р АНГИ", "ДОТУУР БАЙР"],
  [st(11), 16, "10-Р АНГИ", "СУРГУУЛЬ"],
  [st(14), 16, "11-Р АНГИ", "IWNL AI"],
  [st(17), 17, "11-Р АНГИ", "ГЭР БҮЛ"],
  [st(20), 17, "IWNL SOLUTIONS LLC", "ӨНӨӨДӨР"],
];
const Hud: React.FC = () => {
  const frame = useCurrentFrame();
  const s = [...HUD_STAGES].reverse().find((h) => frame >= h[0]) ?? HUD_STAGES[0];
  const reel = useReel();
  return (
    <AbsoluteFill style={{ fontFamily: FONT.mono, textShadow: "0 2px 8px rgba(0,0,0,0.8)", pointerEvents: "none" }}>
      <div style={{ position: "absolute", left: reel ? 48 : 56, top: reel ? 150 : 44, transform: reel ? "scale(0.85)" : undefined, transformOrigin: "top left" }}>
        <div style={{ color: C.hudRed, fontSize: 24, fontWeight: 800, letterSpacing: 4 }}>● НАС {s[1]}</div>
        <div style={{ color: "white", fontSize: 44, fontWeight: 800, lineHeight: 1.1 }}>{s[2]}</div>
        <div style={{ color: "#c9c4b4", fontSize: 20, fontWeight: 700, letterSpacing: 4 }}>{s[3]}</div>
      </div>
    </AbsoluteFill>
  );
};

/** milestone card: slams in at `at`, parks top-right */
const Milestone: React.FC<{ label: string; text: string; at: number; until: number }> = ({ label, text, at, until }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const reel = useReel();
  if (frame < at || frame > until) return null;
  const s = pop(frame, at, fps, 320, 16);
  const park = ramp(frame, at + 45, at + 58);
  const scale = interpolate(s, [0, 1], [1.5, 1]) * interpolate(park, [0, 1], [1, 0.55]);
  return (
    <div style={{ position: "absolute", right: interpolate(park, [0, 1], reel ? [110, 40] : [560, 50]), top: interpolate(park, [0, 1], reel ? [BOX_TOP + 300, 150] : [300, 40]), transformOrigin: "top right", transform: `scale(${scale}) rotate(-4deg)`, background: C.paper, border: `5px solid ${C.ink}`, boxShadow: "10px 12px 0 rgba(0,0,0,0.45)", padding: "18px 34px 22px", opacity: Math.min(1, s * 2) }}>
      <div style={{ fontFamily: FONT.mono, fontWeight: 800, fontSize: 24, letterSpacing: 4, color: C.alertRed }}>{label}</div>
      <div style={{ fontFamily: FONT.title, fontSize: 84, lineHeight: 1.02, color: C.ink, whiteSpace: "nowrap" }}>{text}</div>
    </div>
  );
};

/** big bold fact text */
const Big: React.FC<{ text: string; at: number; until: number; y?: number; color?: string; size?: number }> = ({ text, at, until, y = 420, color = C.capYellow, size = 190 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const reel = useReel();
  if (reel) {
    y = BOX_TOP + y;
    size = Math.round(size * 0.68);
  }
  if (frame < at || frame > until) return null;
  const s = pop(frame, at, fps, 260, 12);
  const out = ramp(frame, until - 6, until);
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div style={{ position: "absolute", top: y - size * 0.6, width: "100%", textAlign: "center", fontFamily: FONT.title, fontSize: size, lineHeight: 1, color, WebkitTextStroke: `${reel ? 9 : 12}px #130f0b`, paintOrder: "stroke fill", textShadow: "0 12px 0 #130f0b", transform: `scale(${s * (1 - 0.3 * out)}) rotate(-4deg)`, opacity: 1 - out }}>
        {text}
      </div>
    </AbsoluteFill>
  );
};

const Stamp: React.FC<{ text: string; at: number; until: number; color?: string }> = ({ text, at, until, color = C.alertRed }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  if (frame < at || frame > until) return null;
  const s = pop(frame, at, fps, 380, 18);
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", pointerEvents: "none" }}>
      <div style={{ fontFamily: FONT.title, fontSize: 170, color, border: `14px solid ${color}`, padding: "0 50px", transform: `scale(${interpolate(s, [0, 1], [2, 1])}) rotate(-12deg)`, opacity: Math.min(1, s * 2), background: "rgba(19,15,11,0.35)" }}>
        {text}
      </div>
    </AbsoluteFill>
  );
};

// ---------- shots (hard cuts) ----------
type Shot = { v: View; at: number; render: (dur: number) => React.ReactNode };
const T = (dur: number) => {
  const frame = useCurrentFrame();
  return Math.min(1, frame / Math.max(1, dur));
};
const Wrap: React.FC<{ dur: number; f: (t: number) => React.ReactNode; from?: number; to?: number; origin?: string }> = ({ dur, f, from = 1, to = 1.06, origin }) => {
  const t = T(dur);
  return <Cam dur={dur} from={from} to={to} origin={origin}>{f(t)}</Cam>;
};
const SHOTS: Shot[] = [
  // hook
  { v: [960, 560, 1100], at: 0, render: (d) => <Wrap dur={d} from={1.15} to={1.0} f={(t) => <Hero t={Math.min(1, t * 3)} />} /> },
  { v: [960, 560, 1300], at: st(2), render: (d) => <Wrap dur={d} f={(t) => <PaperClose kind="llc" stamp={ramp(t, 0.12, 0.3)} />} /> },
  { v: [960, 560, 1300], at: wf(2, 2), render: (d) => <Wrap dur={d} f={(t) => <PaperClose kind="scholar" stamp={ramp(t, 0.25, 0.45)} />} /> },
  { v: [1380, 560, 1080], at: st(3), render: (d) => <Wrap dur={d} from={1.1} to={1.0} f={() => <Dorm />} /> },
  { v: [960, 500, 1520], at: wf(3, 5), render: (d) => <Wrap dur={d} f={(t) => <LaptopClose screen="code" t={t} />} /> },
  { v: [960, 500, 1520], at: wf(3, 8), render: (d) => <Wrap dur={d} f={(t) => <LaptopClose screen="search" t={t * 1.5} />} /> },
  { v: [960, 500, 1520], at: st(4), render: (d) => <Wrap dur={d} f={() => <LaptopClose screen="matrix" t={0} />} /> },
  { v: [1180, 560, 1500], at: wf(4, 4), render: (d) => <Wrap dur={d} f={(t) => <Router t={t} subs={Math.pow(t, 1.5) * 300} />} /> },
  { v: [960, 560, 1100], at: st(5), render: (d) => <Wrap dur={d} from={1.0} to={1.1} f={(t) => <Hero t={t} name />} /> },
  // 10th grade
  { v: [640, 600, 1200], at: st(6), render: (d) => <Wrap dur={d} f={(t) => <Corridor walkT={t} kids={false} />} /> },
  { v: [1050, 560, 1500], at: st(7), render: (d) => <Wrap dur={d} f={(t) => <Corridor walkT={1} think={ramp(t, 0.2, 0.35) * (1 - ramp(t, 0.7, 0.78))} bulb={ramp(t, 0.78, 0.86)} />} /> },
  { v: [960, 500, 1520], at: st(8), render: (d) => <Wrap dur={d} f={() => <LaptopClose screen="matrix" t={0} />} /> },
  { v: [1000, 560, 1500], at: st(9), render: (d) => <Wrap dur={d} f={(t) => <Salary t={t} />} /> },
  { v: [960, 500, 1520], at: st(10), render: (d) => <Wrap dur={d} f={(t) => <LaptopClose screen="code" t={t} />} /> },
  { v: [960, 500, 1520], at: wf(10, 11), render: (d) => <Wrap dur={d} f={() => <LaptopClose screen="matrix" t={0} />} /> },
  // IWNL
  { v: [640, 600, 1200], at: st(11), render: (d) => <Wrap dur={d} f={(t) => <Corridor walkT={t} think={ramp(t, 0.6, 0.8)} kids={false} />} /> },
  { v: [960, 500, 1520], at: st(12), render: (d) => <Wrap dur={d} f={() => <LaptopClose screen="loading" t={0} />} /> },
  { v: [1000, 560, 1500], at: wf(12, 4), render: (d) => <Wrap dur={d} f={(t) => <Office point={ramp(t, 0.15, 0.4)} />} /> },
  { v: [1180, 560, 1500], at: st(13), render: (d) => <Wrap dur={d} f={(t) => <Router t={t} subs={Math.pow(t, 1.6) * 600} />} /> },
  // 11th grade
  { v: [960, 500, 1520], at: st(14), render: (d) => <Wrap dur={d} f={(t) => <LaptopClose screen="ai" t={t * 1.6} />} /> },
  { v: [1000, 560, 1500], at: wf(14, 4), render: (d) => <Wrap dur={d} f={(t) => <Office point={0} money={ramp(t, 0.3, 0.7)} />} /> },
  { v: [880, 560, 1600], at: st(15), render: (d) => <Wrap dur={d} f={(t) => <Airport t={t} />} /> },
  { v: [1060, 560, 1500], at: st(16), render: (d) => <Wrap dur={d} f={(t) => <Stage t={t} />} /> },
  // scholarship
  { v: [980, 560, 1200], at: st(17), render: (d) => <Wrap dur={d} f={(t) => <Home t={t} />} /> },
  { v: [960, 500, 1520], at: st(18), render: (d) => <Wrap dur={d} f={(t) => <LaptopClose screen="gen" t={t * 1.4} />} /> },
  { v: [960, 560, 1300], at: wf(18, 12), render: (d) => <Wrap dur={d} f={(t) => <PaperClose kind="scholar" stamp={ramp(t, 0.1, 0.25)} />} /> },
  { v: [1100, 560, 1300], at: st(19), render: (d) => <Wrap dur={d} f={() => <Dorm day />} /> },
  // ending
  { v: [960, 560, 1100], at: st(20), render: (d) => <Wrap dur={d} f={(t) => <Hero t={t} />} /> },
  { v: [960, 560, 1300], at: wf(20, 5), render: (d) => <Wrap dur={d} f={(t) => <PaperClose kind="llc" stamp={ramp(t, 0.15, 0.3)} team={ramp(t, 0.55, 0.95)} />} /> },
  { v: [1000, 560, 1500], at: st(21), render: (d) => <Wrap dur={d} from={1.0} to={1.04} f={(t) => <Dawn t={t} />} /> },
];

export const AnarStory: React.FC<{ reel?: boolean }> = ({ reel = false }) => {
  const frame = useCurrentFrame();
  return (
    <ReelCtx.Provider value={reel}>
    <AbsoluteFill style={{ background: "black" }}>
      {SHOTS.map((s, i) => {
        const dur = (SHOTS[i + 1]?.at ?? ANAR_TOTAL) - s.at;
        return (
          <Sequence key={i} from={s.at} durationInFrames={dur}>
            {reel ? (
              <ViewCtx.Provider value={s.v}>
                <AbsoluteFill style={{ filter: "blur(26px) brightness(0.42)", transform: "scale(1.15)" }}>{s.render(dur)}</AbsoluteFill>
                <div style={{ position: "absolute", left: 0, top: BOX_TOP, width: BOX, height: BOX, overflow: "hidden", boxShadow: "0 20px 60px rgba(0,0,0,0.7)" }}>{s.render(dur)}</div>
              </ViewCtx.Provider>
            ) : (
              s.render(dur)
            )}
          </Sequence>
        );
      })}
      {/* hook: the code shot under line 1 sits under a blurred dorm moment */}
      <Vignette strength={0.55} />
      <Hud />
      {/* milestone cards */}
      <Milestone label="10-Р АНГИ" text="MATRIX 976" at={wf(8, 1)} until={en(10) + 10} />
      <Milestone label="IWNL" text="САРЫН ОРЛОГО" at={wf(13, 13)} until={en(13) + 10} />
      <Milestone label="11-Р АНГИ" text="AI & IWNL TRAVEL" at={st(15)} until={en(16) + 10} />
      <Milestone label="2026–2027" text="100% ТЭТГЭЛЭГ" at={wf(18, 13)} until={en(19) + 10} />
      <Milestone label="17 НАС" text="IWNL SOLUTIONS LLC" at={wf(20, 5)} until={en(21)} />
      {/* big facts */}
      <Big text="17 НАС" at={-5} until={en(1) + 3} y={230} size={220} />
      <Big text="100% ҮНЭГҮЙ" at={wf(2, 3)} until={en(2) + 2} size={150} y={860} />
      <Big text="15 НАС" at={wf(3, 1)} until={wf(3, 5)} />
      <Stamp text="ХААСАН" at={wf(4, 3)} until={wf(4, 4) - 1} />
      <Big text="КРИНЖ" at={wf(8, 9)} until={en(8) + 4} y={620} size={150} color={C.hudRed} />
      <Big text="7 ХОНОГ" at={wf(10, 1)} until={wf(10, 8)} />
      <Stamp text="ХААСАН" at={wf(10, 14)} until={en(10) + 14} />
      <Big text="I WILL NEVER LOSE" at={wf(13, 3)} until={wf(13, 9)} size={140} color="white" />
      <Big text="100% ТЭТГЭЛЭГ" at={wf(18, 13)} until={en(18) + 6} size={150} y={860} />
      <Big text="17 НАС" at={wf(20, 2)} until={wf(20, 5)} y={250} />
      <Big text="I WILL NEVER LOSE" at={wf(21, 12)} until={ANAR_TOTAL} size={150} y={260} />
      <Captions />
      {/* voice */}
      {WORDS.map((_, i) => (
        <Sequence key={`v${i}`} from={START[i]} durationInFrames={LEN[i][0] + 6}>
          <Audio src={staticFile(`audio/voice/anar-${String(i + 1).padStart(2, "0")}.mp3`)} />
        </Sequence>
      ))}
      {/* fade out the last second */}
      <AbsoluteFill style={{ background: "black", opacity: interpolate(frame, [ANAR_TOTAL - 24, ANAR_TOTAL - 2], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }), pointerEvents: "none" }} />
    </AbsoluteFill>
    </ReelCtx.Provider>
  );
};
export const AnarReel: React.FC = () => <AnarStory reel />;
