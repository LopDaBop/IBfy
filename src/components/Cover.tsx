import { useRef, useState, type CSSProperties } from 'react';
import { Pencil, RotateCcw, Upload } from 'lucide-react';
import { darken } from '../lib/util';
import { processImageFile } from '../lib/image';
import { sanitizeUrl } from '../lib/supabase';
import { Logo } from './Logo';
import { playlistMap, subjectMap, topicMap } from '../data/catalog';
import { useLibrary } from '../store/library';
import { toast, useUI } from '../store/ui';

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
  imageUrl?: string;
  onEdit?: () => void;
  className?: string;
  style?: CSSProperties;
}

export function Cover({ size = 48, color, title, code, glyph, round, center, background, imageUrl, onEdit, className, style }: Props) {
  const px = typeof size === 'number' ? size : 999;
  const tiny = px <= 64;
  const bg = background ?? `linear-gradient(135deg, ${color} 0%, ${darken(color, 0.55)} 100%)`;
  return (
    <div className="cover-wrap" style={{ width: size, ...style }}>
      <div className={`cover ${round ? 'round' : ''} ${tiny ? 'tiny' : ''} ${className ?? ''}`} style={{ aspectRatio: '1', background: bg }}>
        {imageUrl ? (
          <img className="cover-img" src={imageUrl} alt={title ?? ''} />
        ) : (
          <>
            {glyph && (
              <div className="glyph" style={tiny ? { fontSize: `${[70, 70, 60, 42, 32, 26][Math.min(5, [...glyph].length)] ?? 22}cqw` } : undefined}>
                {glyph}
              </div>
            )}
            {center && <div className="center">{center}</div>}
            {!tiny && code && <div className="code">{code}</div>}
            {!tiny && title && <div className="ttl">{title}</div>}
            {!tiny && !round && !center && <Logo className="mark" mono />}
          </>
        )}
        {onEdit && !tiny && (
          <button
            type="button"
            className="cover-edit-btn"
            aria-label="Edit cover image"
            title="Change cover image"
            onClick={(e) => {
              e.stopPropagation();
              e.preventDefault();
              onEdit();
            }}
          >
            <Pencil size={14} /> Edit image
          </button>
        )}
      </div>
    </div>
  );
}

function EditCoverModal({
  label,
  currentUrl,
  onSave,
}: {
  label: string;
  currentUrl?: string;
  onSave: (url: string | null) => void;
}) {
  const close = useUI((s) => s.closeModal);
  const [url, setUrl] = useState(currentUrl ?? '');
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const pickFile = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    try {
      const dataUrl = await processImageFile(file, 512, true);
      setUrl(dataUrl);
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const submit = () => {
    const clean = url.trim() ? sanitizeUrl(url, true) : undefined;
    if (url.trim() && !clean) {
      toast('Enter a valid http(s) image URL or upload an image file');
      return;
    }
    onSave(clean ?? null);
    toast(clean ? 'Cover image updated for your account' : 'Cover reset to default');
    close();
  };

  return (
    <div>
      <h2>Edit image · {label}</h2>
      <p className="muted" style={{ marginTop: -8 }}>
        Upload your own image or paste an image link. This custom cover saves to your account.
      </p>
      <div className="row" style={{ gap: 16, marginBottom: 16 }}>
        <div
          style={{
            width: 96,
            height: 96,
            borderRadius: 8,
            background: '#1a1a1a',
            overflow: 'hidden',
            display: 'grid',
            placeItems: 'center',
            flex: 'none',
            border: '1px solid #3a3a3a',
          }}
        >
          {url.trim() ? <img src={url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <span className="muted small">Default</span>}
        </div>
        <div className="grow" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <button className="pill-btn outline" type="button" disabled={busy} onClick={() => fileRef.current?.click()}>
            <Upload size={15} /> {busy ? 'Processing…' : 'Upload image'}
          </button>
          <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden onChange={(e) => pickFile(e.target.files?.[0])} />
          {currentUrl && (
            <button
              className="pill-btn ghost"
              type="button"
              onClick={() => {
                onSave(null);
                toast('Reset to default cover');
                close();
              }}
            >
              <RotateCcw size={14} /> Reset to default
            </button>
          )}
        </div>
      </div>
      <div className="field">
        <label>Or paste image URL</label>
        <input className="input" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://..." />
      </div>
      <div className="row">
        <button className="pill-btn ghost" type="button" onClick={close}>
          Cancel
        </button>
        <button className="pill-btn white" type="button" onClick={submit}>
          Save image
        </button>
      </div>
    </div>
  );
}

export function openEditCoverModal(coverKey: string, label: string, currentUrl?: string, onSave?: (url: string | null) => void) {
  useUI.getState().openModal(
    <EditCoverModal
      label={label}
      currentUrl={currentUrl}
      onSave={(url) => {
        if (onSave) onSave(url);
        else useLibrary.getState().setCustomCover(coverKey, url);
      }}
    />,
  );
}

/* Convenience covers for each kind of thing. */
export function PlaylistCover({ id, size, editable }: { id: string; size?: number | string; editable?: boolean }) {
  const p = playlistMap.get(id);
  const custom = useLibrary((s) => s.customCovers[`playlist:${id}`]);
  if (!p) return <Cover size={size} color="#444" />;
  const subj = subjectMap.get(p.subjectId)!;
  return (
    <Cover
      size={size}
      color={p.color}
      title={p.title}
      code={p.syllabus ?? subj.short}
      glyph={glyphFor(p.title, subj.symbol)}
      imageUrl={custom}
      onEdit={editable ? () => openEditCoverModal(`playlist:${id}`, p.title, custom) : undefined}
    />
  );
}
export function TopicCover({ id, size, editable }: { id: string; size?: number | string; editable?: boolean }) {
  const t = topicMap.get(id);
  const custom = useLibrary((s) => s.customCovers[`topic:${id}`]);
  if (!t) return <Cover size={size} color="#444" />;
  const subj = subjectMap.get(t.subjectId)!;
  return (
    <Cover
      size={size}
      color={t.color}
      code={t.code}
      title={t.name}
      glyph={subj.symbol}
      imageUrl={custom}
      onEdit={editable ? () => openEditCoverModal(`topic:${id}`, t.name, custom) : undefined}
      background={`radial-gradient(circle at 30% 20%, ${t.color}, ${darken(t.color, 0.7)} 75%)`}
    />
  );
}
export function SubjectCover({ id, size, square, editable }: { id: string; size?: number | string; square?: boolean; editable?: boolean }) {
  const s = subjectMap.get(id);
  const custom = useLibrary((st) => st.customCovers[`subject:${id}`]);
  if (!s) return <Cover size={size} color="#444" />;
  return (
    <Cover
      size={size}
      color={s.color}
      title={square ? s.short : undefined}
      round={!square}
      center={s.symbol}
      imageUrl={custom}
      onEdit={editable ? () => openEditCoverModal(`subject:${id}`, s.short, custom) : undefined}
      background={`radial-gradient(circle at 35% 30%, ${s.color}, ${darken(s.color, 0.65)} 85%)`}
    />
  );
}
export function LikedCover({ size }: { size?: number | string }) {
  return <Cover size={size} color="#ff8a1f" center="♥" background="linear-gradient(135deg, #5b2bd6 0%, #c74ccf 45%, #ff8a1f 100%)" />;
}
export function UserCover({
  color,
  name,
  size,
  imageUrl,
  editable,
  onEdit,
}: {
  color: string;
  name: string;
  size?: number | string;
  imageUrl?: string;
  editable?: boolean;
  onEdit?: () => void;
}) {
  return (
    <Cover
      size={size}
      color={color}
      glyph="♪"
      title={name}
      imageUrl={imageUrl}
      onEdit={editable ? onEdit : undefined}
      background={`linear-gradient(160deg, #333 0%, #282828 100%)`}
    />
  );
}
