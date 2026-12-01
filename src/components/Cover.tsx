import type { CSSProperties } from 'react';
import { darken } from '../lib/util';
import { Logo } from './Logo';
import { playlistMap, subjectMap, topicMap } from '../data/catalog';

const GLYPHS: [RegExp, string][] = [
  [/binomial distribution/i, 'B(n,p)'],
  [/binomial/i, '(a+b)ⁿ'],
  [/permutation|combination|counting/i, 'nCr'],
  [/complex|de moivre|euler/i, 'i'],
  [/induction|proof|contradiction/i, '∴'],
  [/log/i, 'log'],
  [/expon/i, 'eˣ'],
  [/sequence|series|sigma/i, 'Σ'],
  [/financ|interest|loan/i, '%'],
  [/linear system|simultaneous|systems/i, '{ }'],
  [/partial fraction/i, '⅟'],
  [/quadratic/i, 'x²'],
  [/polynomial/i, 'p(x)'],
  [/rational/i, '1/x'],
  [/modulus|absolute/i, '|x|'],
  [/inverse|composite/i, 'f⁻¹'],
  [/transform/i, '↕'],
  [/inequal/i, '≤'],
  [/function/i, 'f(x)'],
  [/vector product|cross/i, '×'],
  [/scalar product|dot/i, '·'],
  [/plane/i, '▱'],
  [/vector|lines in 3|line/i, '→'],
  [/identit|double angle|compound/i, 'sin²'],
  [/trig|sine|cosine|unit circle|circular|radian/i, 'θ'],
  [/triangle|bearing/i, '△'],
  [/3d|solid|volume/i, '⬡'],
  [/bayes|conditional/i, 'P(A|B)'],
  [/normal/i, 'σ'],
  [/regression|correlation/i, 'r'],
  [/probab|venn|tree/i, 'P'],
  [/random variable|distribution/i, 'E(X)'],
  [/statist|data|sampling|average|dispersion/i, 'x̄'],
  [/maclaurin|taylor/i, 'Σxⁿ'],
  [/differential equation|euler's method|slope field/i, 'dy/dx'],
  [/integra|area|revolution/i, '∫'],
  [/kinematic/i, 'v(t)'],
  [/limit|l'h|continu|first principles/i, 'lim'],
  [/deriv|differenti|chain|product|quotient|tangent|optimi|related rate|implicit/i, 'd/dx'],
  // physics
  [/projectile/i, '⤴'],
  [/momentum|impulse|collision/i, 'p'],
  [/force|newton/i, 'F'],
  [/energy|work|power/i, 'E'],
  [/rigid|torque|rotation|angular/i, 'τ'],
  [/relativ|time dilation|spacetime|lorentz/i, 'γ'],
  [/thermal|heat|specific/i, 'Q'],
  [/greenhouse|radiation|black.?body/i, '☀'],
  [/gas/i, 'pV'],
  [/thermodynamic|entropy|carnot|heat engine/i, 'ΔS'],
  [/circuit|current|resist|cell|potential divider/i, 'Ω'],
  [/harmonic|shm|oscillat/i, '∿'],
  [/doppler/i, 'Δf'],
  [/standing|resonance/i, '≋'],
  [/diffraction|interference|slit|refraction|wave/i, '≈'],
  [/gravit|orbit|escape/i, 'g'],
  [/electric|coulomb|charge/i, 'q'],
  [/magnet|lorentz force/i, 'B'],
  [/induction|faraday|lenz|transformer|generator/i, 'ε'],
  [/photoelectric|quantum|photon|de broglie/i, 'hf'],
  [/radioactiv|decay|half/i, 't½'],
  [/fission/i, '⚛'],
  [/fusion|star|stellar|hr diagram/i, '★'],
  [/atom|nucle|rutherford|bohr|spectra/i, '⚛'],
  // chemistry
  [/mole|stoichiometr|avogadro|empirical/i, 'mol'],
  [/ideal gas/i, 'pV=nRT'],
  [/electron config|orbital|ionization/i, '1s²'],
  [/ionic/i, 'Na⁺Cl⁻'],
  [/covalent|lewis|vsepr|shape|hybrid|resonance|polar/i, '⌬'],
  [/intermolecular|hydrogen bond/i, '···'],
  [/metallic|alloy/i, 'M'],
  [/material|polymer/i, '⛓'],
  [/periodic/i, 'Pt'],
  [/transition|complex ion|ligand/i, 'd'],
  [/functional|organic|isomer|nomenclature|homologous/i, 'C–H'],
  [/spectro|nmr|infrared|ir |mass spec/i, 'δ'],
  [/enthalpy|calorimetr|hess|born|bond enthalp/i, 'ΔH'],
  [/fuel|combustion/i, '🜂'],
  [/gibbs|spontane/i, 'ΔG'],
  [/rate|kinetic|arrhenius|activation|catalys|mechanism/i, 'k'],
  [/equilibri|le chatelier/i, '⇌'],
  [/acid|base|ph|buffer|titration|indicator/i, 'pH'],
  [/redox|electrochem|electrolysis|oxidation|cell/i, 'e⁻'],
  [/radical|substitution|addition|nucleophil|electrophil|sn1|sn2/i, '→'],
];

export function glyphFor(title: string, fallback = '•') {
  for (const [re, g] of GLYPHS) if (re.test(title)) return g;
  return fallback;
}

interface Props {
  size?: number | string;
  color: string;
  title?: string;
  code?: string;
  glyph?: string;
  round?: boolean;
  center?: string;
  background?: string;
  className?: string;
  style?: CSSProperties;
}

export function Cover({ size = 48, color, title, code, glyph, round, center, background, className, style }: Props) {
  const px = typeof size === 'number' ? size : 999;
  const tiny = px <= 64;
  const bg = background ?? `linear-gradient(135deg, ${color} 0%, ${darken(color, 0.55)} 100%)`;
  return (
    <div className="cover-wrap" style={{ width: size, ...style }}>
      <div className={`cover ${round ? 'round' : ''} ${tiny ? 'tiny' : ''} ${className ?? ''}`} style={{ aspectRatio: '1', background: bg }}>
        {glyph && (
          <div className="glyph" style={tiny ? { fontSize: `${[70, 70, 60, 42, 32, 26][Math.min(5, [...glyph].length)] ?? 22}cqw` } : undefined}>
            {glyph}
          </div>
        )}
        {center && <div className="center">{center}</div>}
        {!tiny && code && <div className="code">{code}</div>}
        {!tiny && title && <div className="ttl">{title}</div>}
        {!tiny && !round && !center && <Logo className="mark" mono />}
      </div>
    </div>
  );
}

/* Convenience covers for each kind of thing. */
export function PlaylistCover({ id, size }: { id: string; size?: number | string }) {
  const p = playlistMap.get(id);
  if (!p) return <Cover size={size} color="#444" />;
  const subj = subjectMap.get(p.subjectId)!;
  return <Cover size={size} color={p.color} title={p.title} code={p.syllabus ?? subj.short} glyph={glyphFor(p.title, subj.symbol)} />;
}
export function TopicCover({ id, size }: { id: string; size?: number | string }) {
  const t = topicMap.get(id);
  if (!t) return <Cover size={size} color="#444" />;
  const subj = subjectMap.get(t.subjectId)!;
  return (
    <Cover
      size={size}
      color={t.color}
      code={t.code}
      title={t.name}
      glyph={subj.symbol}
      background={`radial-gradient(circle at 30% 20%, ${t.color}, ${darken(t.color, 0.7)} 75%)`}
    />
  );
}
export function SubjectCover({ id, size, square }: { id: string; size?: number | string; square?: boolean }) {
  const s = subjectMap.get(id);
  if (!s) return <Cover size={size} color="#444" />;
  return (
    <Cover
      size={size}
      color={s.color}
      round={!square}
      center={s.symbol}
      background={`radial-gradient(circle at 35% 30%, ${s.color}, ${darken(s.color, 0.65)} 85%)`}
    />
  );
}
export function LikedCover({ size }: { size?: number | string }) {
  return <Cover size={size} color="#ff8a1f" center="♥" background="linear-gradient(135deg, #5b2bd6 0%, #c74ccf 45%, #ff8a1f 100%)" />;
}
export function UserCover({ color, name, size }: { color: string; name: string; size?: number | string }) {
  return <Cover size={size} color={color} glyph="♪" title={name} background={`linear-gradient(160deg, #333 0%, #282828 100%)`} />;
}
