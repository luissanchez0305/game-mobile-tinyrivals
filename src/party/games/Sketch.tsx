import { memo, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type GestureResponderEvent } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { buzzWin } from '../../ui/haptics';
import { BODY, DISPLAY, INK } from '../../ui/theme';
import { ToyButton } from '../../ui/ToyButton';
import { INK_SIZE, applyInk, readInk, strokePath, type InkOp, type Stroke } from '../logic/ink';
import { GUESS_MAX, SKETCH_DRAW_MS, SKETCH_PICK_MS, SKETCH_REVEAL_MS, type SketchMove, type SketchView } from '../logic/sketch';
import { Avatar, Big, FinalScore, Page, Panel, Say, Standings, type Who } from '../ui/bits';
import type { PartyGameDef, PartyGameProps } from './types';

type Props = PartyGameProps<SketchView, SketchMove>;
const PENS = ['#1C1A24', '#E3342B', '#FF9F1C', '#FFD400', '#1F9D55', '#1E88E5', '#8440D6', '#8A5A33'] as const;
const PEN_NAMES = ['Black', 'Red', 'Orange', 'Yellow', 'Green', 'Blue', 'Purple', 'Brown'] as const;
const WIDTHS = [12, 28, 60] as const;
const PAPER = '#FFFFFF';
/** How often the artist's new strokes are sent. */
const SEND_MS = 600;

const Line = memo(function Line({ stroke }: { stroke: Stroke }) {
  return <Path d={strokePath(stroke.p)} stroke={stroke.c} strokeWidth={stroke.w} strokeLinecap="round" strokeLinejoin="round" fill="none" />;
});
function Drawing({ strokes, size }: { strokes: readonly Stroke[]; size: number }) {
  return (
    <View style={[styles.paper, { width: size, height: size }]} accessible accessibilityRole="image" accessibilityLabel="The drawing">
      <Svg width={size} height={size} viewBox={`0 0 ${INK_SIZE} ${INK_SIZE}`}>{strokes.map((s) => <Line key={s.s} stroke={s} />)}</Svg>
    </View>
  );
}
/** The drawing as it has arrived from the artist's phone. */
function useStrokes({ view, ink }: Pick<Props, 'view' | 'ink'>): Stroke[] {
  const rows = ink(view.t);
  return useMemo(() => applyInk([], rows.filter((r) => r.by === view.artist).flatMap((r) => readInk(r.d))), [rows, view.artist]);
}
/** The widest square that fits, once the space is known. */
function Square({ max, children }: { max: number; children: (size: number) => ReactNode }) {
  const [width, setWidth] = useState(0);
  return <View style={{ alignItems: 'center' }} onLayout={(e) => setWidth(Math.floor(e.nativeEvent.layout.width))}>{width ? children(Math.min(width, max)) : null}</View>;
}

function Feed({ view, who }: { view: SketchView; who: Who }) {
  return (
    <View style={{ gap: 4 }}>
      {[...view.guesses].reverse().slice(0, 6).map((g, i) => (
        <Text key={view.guesses.length - i} style={[styles.feed, g.text === null && styles.got]}>
          <Text style={{ color: who(g.who).color }}>{who(g.who).name}</Text>{g.text === null ? ' got it!' : `: ${g.text}`}
        </Text>
      ))}
    </View>
  );
}
const Blanks = ({ text }: { text: string }) => <Text style={styles.blanks} accessibilityLabel={`A word with ${text.replace(/ /g, '').length} letters`}>{[...text].map((c) => (c === ' ' ? '   ' : c)).join(' ')}</Text>;

function Reveal({ view, who }: { view: SketchView; who: Who }) {
  const n = view.solved.length;
  return <Big>It was “{view.word}”. {n === 0 ? 'Nobody got it.' : `${n} got ${who(view.artist).name}'s drawing.`}</Big>;
}

function Group(props: Props) {
  const { view, who } = props;
  const strokes = useStrokes(props);
  const artist = who(view.artist);
  if (view.phase === 'over') return <FinalScore scores={view.scores} who={who} />;
  if (view.phase === 'pick')
    return (
      <Page style={{ justifyContent: 'center' }}>
        <View style={{ alignItems: 'center', gap: 12 }}><Avatar person={artist} size={84} /><Big>{artist.name} is picking a word</Big><Say>Drawing {view.t + 1} of {view.of}</Say></View>
        {view.t > 0 ? <Standings scores={view.scores} who={who} /> : null}
      </Page>
    );
  return (
    <Page>
      {view.phase === 'draw' ? <Say>{artist.name} is drawing</Say> : <Reveal view={view} who={who} />}
      {/* The word is not shown here, even to the artist: this is the screen people hold up. */}
      {view.phase === 'draw' && view.blanks ? <Blanks text={view.blanks} /> : null}
      <Square max={420}>{(size) => <Drawing strokes={strokes} size={size} />}</Square>
      {view.phase === 'draw' ? <Feed view={view} who={who} /> : <Standings scores={view.scores} gains={view.gains} who={who} />}
    </Page>
  );
}

/** Follows the finger, shows strokes at once and sends them in small batches. */
function Easel({ view, ink, sendInk }: Props) {
  const seen = useStrokes({ view, ink });
  // Starts from what was already sent, in case the app was restarted halfway through a drawing.
  const [strokes, setStrokes] = useState<Stroke[]>(seen);
  const [pen, setPen] = useState<string>(PENS[0]);
  const [wide, setWide] = useState<number>(WIDTHS[0]);
  const [box, setBox] = useState({ width: 0, height: 0 });
  const size = Math.floor(Math.min(box.width, box.height, 560));
  const queue = useRef<InkOp[]>([]);
  const sending = useRef(false);
  const current = useRef<{ s: number; c: string; w: number; x: number; y: number } | null>(null);
  const count = useRef(seen.reduce((n, s) => Math.max(n, s.s), 0));
  const t = view.t;

  useEffect(() => {
    const flush = async () => {
      if (sending.current || queue.current.length === 0) return;
      sending.current = true;
      const batch = queue.current;
      queue.current = [];
      // A batch that did not arrive goes back in front, so the drawing stays whole.
      if (!(await sendInk(t, batch))) queue.current = [...batch, ...queue.current];
      sending.current = false;
    };
    const id = setInterval(() => void flush(), SEND_MS);
    return () => {
      clearInterval(id);
      void flush();
    };
  }, [sendInk, t]);

  const add = (op: InkOp) => {
    const last = queue.current[queue.current.length - 1];
    // Pieces of the same stroke travel as one.
    if ('p' in op && last && 'p' in last && last.s === op.s) queue.current[queue.current.length - 1] = { ...last, p: [...last.p, ...op.p] };
    else queue.current.push(op);
    setStrokes((now) => applyInk(now, [op]));
  };
  const point = (e: GestureResponderEvent) => {
    const fit = (v: number) => Math.round(Math.min(1, Math.max(0, v / size)) * INK_SIZE);
    return { x: fit(e.nativeEvent.locationX), y: fit(e.nativeEvent.locationY) };
  };
  const down = (e: GestureResponderEvent) => {
    const { x, y } = point(e);
    current.current = { s: ++count.current, c: pen, w: wide, x, y };
    add({ s: count.current, c: pen, w: wide, p: [x, y] });
  };
  const move = (e: GestureResponderEvent) => {
    const c = current.current;
    if (!c) return;
    const { x, y } = point(e);
    if (Math.hypot(x - c.x, y - c.y) < 7) return;
    Object.assign(c, { x, y });
    add({ s: c.s, c: c.c, w: c.w, p: [x, y] });
  };
  const undo = () => {
    const last = strokes[strokes.length - 1];
    if (last) add({ undo: last.s });
  };
  return (
    <View style={styles.easel}>
      <Text style={styles.draw}>Draw “{view.word}”</Text>
      <View style={styles.canvas} onLayout={(e) => setBox(e.nativeEvent.layout)}>
        {size > 0 ? (
          <View
            testID="canvas"
            onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderTerminationRequest={() => false}
            onResponderGrant={down} onResponderMove={move} onResponderRelease={() => { current.current = null; }}
            style={{ width: size, height: size }}
          >
            <View style={{ pointerEvents: 'none' }}><Drawing strokes={strokes} size={size} /></View>
          </View>
        ) : null}
      </View>
      <View style={styles.tools}>
        {PENS.map((c, i) => <Pressable key={c} onPress={() => setPen(c)} accessibilityRole="button" accessibilityLabel={PEN_NAMES[i]} accessibilityState={{ selected: pen === c }} style={[styles.pen, pen === c && styles.chosen]}><View style={[styles.blob, { backgroundColor: c }]} /></Pressable>)}
      </View>
      <View style={[styles.tools, { gap: 8 }]}>
        {WIDTHS.map((w, i) => <Pressable key={w} onPress={() => setWide(w)} accessibilityRole="button" accessibilityLabel={['Thin', 'Medium', 'Thick'][i]} accessibilityState={{ selected: wide === w }} style={[styles.pen, wide === w && styles.chosen]}><View style={{ width: 8 + i * 9, height: 8 + i * 9, borderRadius: 20, backgroundColor: INK }} /></Pressable>)}
        <ToyButton label="Undo" size={17} onPress={undo} disabled={!strokes.length} color="#E9E6F0" edge="#B9B3C8" style={{ flex: 1 }} />
        <ToyButton label="Clear" size={17} onPress={() => add({ clear: true })} disabled={!strokes.length} color="#E9E6F0" edge="#B9B3C8" style={{ flex: 1 }} />
      </View>
    </View>
  );
}

function Guessing(props: Props) {
  const { view, me, who, send, busy } = props;
  const strokes = useStrokes(props);
  const [text, setText] = useState('');
  const solved = view.solved.includes(me);
  useEffect(() => {
    if (solved) buzzWin();
  }, [solved]);
  const submit = async () => {
    if (!text.trim() || busy) return;
    const guess = text;
    setText('');
    if ((await send({ t: 'guess', turn: view.t, text: guess })) === 'offline') setText(guess);
  };
  return (
    <Page>
      {/* The field is above the drawing, where the keyboard cannot cover either of them. */}
      {solved ? <Panel style={{ backgroundColor: '#C9F5D8' }}><Big>You got it: {view.word}</Big></Panel> : (
        <View style={styles.form}>
          <TextInput value={text} onChangeText={setText} onSubmitEditing={() => void submit()} submitBehavior="submit" placeholder="What is it?" placeholderTextColor="#75718A" maxLength={GUESS_MAX} autoCorrect={false} autoCapitalize="none" returnKeyType="send" accessibilityLabel="Your guess" style={styles.input} />
          <ToyButton label="Guess" onPress={() => void submit()} disabled={!text.trim() || busy} color="#37D67A" edge="#16874A" />
        </View>
      )}
      {view.close && !solved ? <Say style={{ color: '#B3201C' }}>So close! Check the spelling.</Say> : null}
      {view.blanks && !solved ? <Blanks text={view.blanks} /> : null}
      <Square max={360}>{(size) => <Drawing strokes={strokes} size={size} />}</Square>
      <Feed view={view} who={who} />
    </Page>
  );
}

function Mine(props: Props) {
  const { view, me, who, send, busy } = props;
  const artist = view.artist === me;
  if (view.phase === 'pick')
    return (
      <Page style={{ justifyContent: 'center' }}>
        {view.choices ? (
          <Panel style={{ gap: 12 }}>
            <Big>Your turn to draw. Pick a word:</Big>
            {view.choices.map((w, k) => <ToyButton key={w} label={w} onPress={() => void send({ t: 'choose', turn: view.t, k })} disabled={busy} color="#8CE0A8" edge="#3B9A60" />)}
          </Panel>
        ) : <Big>{who(view.artist).name} is picking a word. Get ready to guess!</Big>}
      </Page>
    );
  if (view.phase === 'draw') return artist ? <Easel key={view.t} {...props} /> : <Guessing key={view.t} {...props} />;
  const gain = view.gains[me] ?? 0;
  return (
    <Page style={{ justifyContent: 'center' }}>
      <Reveal view={view} who={who} />
      <Say>{gain ? `You get ${gain} points.` : 'No points for you this time.'}</Say>
    </Page>
  );
}

export const sketchGame: PartyGameDef<SketchView, SketchMove> = {
  id: 'sketch',
  title: 'Sketch & Guess',
  tagline: 'Draw it, they guess it',
  rules: ['One player picks a word and draws it. No letters or numbers!', 'Everyone else types what they think it is. The sooner you get it, the more points.', 'The artist gets 50 points for each player who gets it.', 'Everyone draws, then the most points win.'],
  color: '#8CE0A8', edge: '#3B9A60', stage: '#FFF1CF', onStage: INK,
  mine: 'Draw & guess',
  players: (v) => v.players,
  clock: (v) => (v.phase === 'over' ? null : { ends: v.ends, total: v.phase === 'pick' ? SKETCH_PICK_MS : v.phase === 'draw' ? SKETCH_DRAW_MS : SKETCH_REVEAL_MS }),
  Art: ({ size }) => (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Path d="M8 14 L78 14 L78 88 L8 88 Z" fill={PAPER} stroke="#fff" strokeWidth="8" strokeLinejoin="round" />
      <Path d="M18 74 C18 46 34 40 40 56 C46 74 58 62 56 46" stroke="#1E88E5" strokeWidth="7" strokeLinecap="round" fill="none" />
      <Path d="M56 48 L60 34 L84 8 L94 17 L70 44 Z" fill="#FFC933" />
      <Path d="M84 8 L94 17 L89 23 L79 13 Z" fill="#F9423A" />
      <Path d="M56 48 L60 34 L70 44 Z" fill="#FFD9B8" />
      <Path d="M56 48 L58 41 L62.5 45 Z" fill="#1C1A24" />
    </Svg>
  ),
  Group, Mine,
};

const styles = StyleSheet.create({
  paper: { backgroundColor: PAPER, borderRadius: 18, overflow: 'hidden', boxShadow: '0 4px 0 rgba(28,26,36,.16)' },
  blanks: { fontFamily: DISPLAY, fontSize: 28, color: INK, textAlign: 'center' },
  feed: { fontFamily: BODY, fontSize: 16, color: INK, textAlign: 'center' },
  got: { color: '#126638' },
  form: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  input: { flex: 1, minWidth: 0, minHeight: 54, borderRadius: 16, borderWidth: 3, borderColor: '#3B9A60', backgroundColor: '#fff', paddingHorizontal: 14, fontFamily: BODY, fontSize: 19, color: INK },
  easel: { flex: 1, padding: 12, gap: 10 },
  draw: { fontFamily: DISPLAY, fontSize: 24, color: INK, textAlign: 'center' },
  canvas: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  tools: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', width: '100%', maxWidth: 560, alignSelf: 'center' },
  pen: { flexGrow: 1, flexShrink: 1, flexBasis: 0, maxWidth: 52, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: 'transparent' },
  chosen: { borderColor: INK, backgroundColor: '#fff' },
  blob: { width: 26, height: 26, borderRadius: 13 },
});
