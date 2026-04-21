export type WordToken =
  | { kind: 'word'; text: string; t: number; dur: number; confidence: number }
  | { kind: 'space'; text: string }
  | { kind: 'break' };

export type Category = 'ideas' | 'work' | 'research' | 'personal';

export const CATEGORY_LABELS: Record<Category, string> = {
  ideas: 'Ideas',
  work: 'Work',
  research: 'Research',
  personal: 'Personal',
};

export function deriveCategory(title: string, words: WordToken[]): Category {
  const plain = words.filter(w => w.kind === 'word').map(w => (w as Extract<WordToken, { kind: 'word' }>).text).join(' ');
  const text = (title + ' ' + plain).toLowerCase();
  if (/research|study|memory|latency|auditory|cognit|paper|experiment|recall/.test(text)) return 'research';
  if (/onboard|feature|flow|model|deploy|ship|product|offline|sprint|ticket|meeting|standup/.test(text)) return 'work';
  if (/grocery|reminder|buy|shopping|list|dream|diary|appointment|errand/.test(text)) return 'personal';
  return 'ideas';
}

export interface Note {
  id: string;
  title: string;
  date: string;
  dateLabel: string;
  time: string;
  durationSec: number;
  durationMs: number;
  words: WordToken[];
  fingerprint: number[];
  category: Category;
}

function mkWords(
  tokens: (string | { text: string; low?: boolean })[],
  startMs = 0,
): { words: WordToken[]; endT: number } {
  const out: WordToken[] = [];
  let t = startMs;
  for (const tok of tokens) {
    const str = typeof tok === 'string' ? tok : tok.text;
    const low = typeof tok !== 'string' && !!tok.low;
    const parts = str.split(/\s+/).filter(Boolean);
    for (const part of parts) {
      if (out.length > 0) out.push({ kind: 'space', text: ' ' });
      const dur = Math.max(180, Math.min(620, part.length * 80));
      out.push({ kind: 'word', text: part, t, dur, confidence: low ? 0.5 : 1 });
      t += dur + 40;
    }
  }
  return { words: out, endT: t };
}

function joinScript(parts: (string[] | { text: string; low?: boolean }[] | 'break')[]): {
  words: WordToken[];
  durationMs: number;
} {
  const allWords: WordToken[] = [];
  let t = 0;
  for (const p of parts) {
    if (p === 'break') {
      allWords.push({ kind: 'break' });
      t += 600;
      continue;
    }
    if (allWords.length > 0 && allWords[allWords.length - 1].kind !== 'break') {
      allWords.push({ kind: 'space', text: ' ' });
    }
    const { words, endT } = mkWords(p as (string | { text: string; low?: boolean })[], t);
    for (const w of words) allWords.push(w);
    t = endT + 300;
  }
  return { words: allWords, durationMs: t };
}

const n1 = joinScript([
  ['The', 'interface', 'should', 'disappear.', "That's", 'the', 'whole', 'point.', 'When', 'you', 'pick', 'up', 'the', 'phone', 'to', 'capture', 'a', 'thought,', 'there', 'should', 'be', 'nothing', 'between', 'you', 'and', 'the', 'recording.'],
  'break',
  ['I', 'keep', 'coming', 'back', 'to', 'this', 'idea', 'of'],
  [{ text: 'ceremonies', low: true }],
  ['in', 'software.', 'Every', 'transition', 'is', 'a', 'chance', 'to', 'either', 'respect', 'the', "user's", 'attention', 'or', 'squander', 'it.'],
  'break',
  ['The', 'waveform', 'is', 'the', 'document.'],
]);

const n2 = joinScript([
  ['Thinking', 'about', 'the', 'onboarding', 'flow', 'for', 'the', 'new', 'offline', 'model.', 'Users', "don't", 'want', 'to', 'download', 'anything', 'until', 'they', 'trust', 'the', 'app.'],
  'break',
  ['So', 'maybe', 'we', 'ship', 'with', 'a', 'tiny', 'base', 'model,', 'thirty', 'megs,', 'and', 'let', 'them', 'try', 'before', 'they'],
  [{ text: 'commit', low: true }],
  ['to', 'the', 'bigger', 'download.'],
]);

const n3 = joinScript([
  ['Research', 'note', 'on', 'auditory', 'memory.', 'Short-term', 'recall', 'of', 'spoken', 'language', 'peaks', 'at', 'roughly', 'two', 'seconds,', 'which', 'is', 'why'],
  [{ text: 'phonological', low: true }],
  ['loop', 'rehearsal', 'is', 'so', 'fragile.'],
  'break',
  ['Implications', 'for', 'transcription', 'latency:', 'anything', 'above', 'four', 'hundred', 'milliseconds', 'breaks', 'the', 'illusion', 'of', 'instant', 'capture.'],
]);

const n4 = joinScript([
  ['Reminder', 'to', 'self:', 'buy', 'olive', 'oil,', 'sourdough,', 'the', 'good', 'cheese', 'from', 'the', 'corner', 'place.'],
]);

const n5 = joinScript([
  ['A', 'thought', 'on', 'focus.', 'Deep', 'work', 'is', 'not', 'about', 'discipline.', "It's", 'about', 'designing', 'an', 'environment', 'where', 'distraction', 'is', 'literally', 'impossible.'],
  'break',
  ['Black', 'screen,', 'one', 'input,', 'no', 'notifications.'],
]);

const n6 = joinScript([
  ['I', 'had', 'the', 'dream', 'again,', 'the', 'one', 'with', 'the', 'staircase.', 'Each', 'step', 'took', 'a', 'full', 'day', 'to', 'climb', 'but', 'I', 'never', 'got', 'tired.'],
]);

export const NOTES: Note[] = [
  {
    id: 'n1',
    title: 'The interface should disappear',
    date: '2026-04-17',
    dateLabel: 'Today',
    time: '09:14',
    durationSec: 183,
    ...n1,
    fingerprint: [28,42,65,48,30,55,72,88,62,40,35,50,70,85,92,78,55,38,28,45,60,82,95,70,50,42,38,55,68,78,60,45,30,38,55,72,85,68,50,35,28,42,60,75,62,48,35,22],
    category: 'ideas',
  },
  {
    id: 'n2',
    title: 'Onboarding flow — offline model',
    date: '2026-04-17',
    dateLabel: 'Today',
    time: '08:02',
    durationSec: 94,
    ...n2,
    fingerprint: [18,32,48,62,75,58,42,30,38,52,68,80,72,55,38,28,35,50,65,78,70,52,38,28,42,58,72,65,48,35,30,45,60,72,58,40,28,22,38,52,65,50,35,28,32,45,55,40],
    category: 'work',
  },
  {
    id: 'n3',
    title: 'Auditory memory — transcription latency',
    date: '2026-04-16',
    dateLabel: 'Yesterday',
    time: '22:38',
    durationSec: 247,
    ...n3,
    fingerprint: [22,38,52,68,82,70,55,42,35,48,62,78,88,72,58,45,38,52,68,82,75,60,48,38,45,60,75,88,72,58,42,35,48,62,78,68,55,42,38,48,62,75,62,48,38,32,45,58],
    category: 'research',
  },
  {
    id: 'n4',
    title: 'Grocery list',
    date: '2026-04-16',
    dateLabel: 'Yesterday',
    time: '18:12',
    durationSec: 28,
    ...n4,
    fingerprint: [32,48,58,42,35,45,52,38,30,42,55,48,38,32,45,58,50,38,32,42,55,48,35,28,38,50,58,45,35,28,42,52,45,38,32,40,48,52,42,35,30,38,45,52,42,35,28,22],
    category: 'personal',
  },
  {
    id: 'n5',
    title: 'A thought on focus',
    date: '2026-04-15',
    dateLabel: 'Wed',
    time: '07:22',
    durationSec: 121,
    ...n5,
    fingerprint: [25,38,52,68,78,65,50,38,32,48,62,75,82,68,52,38,35,50,68,82,72,55,42,35,48,62,78,85,70,52,38,32,45,60,75,65,48,35,30,42,55,70,58,42,35,28,38,50],
    category: 'ideas',
  },
  {
    id: 'n6',
    title: 'Dream — stairs that went up forever',
    date: '2026-04-15',
    dateLabel: 'Wed',
    time: '04:47',
    durationSec: 62,
    ...n6,
    fingerprint: [15,22,32,42,52,42,32,25,18,28,38,48,55,45,35,25,22,32,45,55,48,38,28,22,28,38,48,58,48,38,28,22,28,38,48,42,32,25,22,28,38,48,42,32,25,22,18,15],
    category: 'personal',
  },
];

export function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function msToTs(ms: number): string {
  const total = Math.floor(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

export function totalDurationLabel(notes: Note[]): string {
  const total = notes.reduce((s, n) => s + n.durationSec, 0);
  return `${Math.floor(total / 60)} MIN`;
}

export function storageMbLabel(notes: Note[]): string {
  const kb = notes.reduce((s, n) => s + n.durationSec * 120, 0);
  return `${(kb / 1024).toFixed(1)} MB`;
}
