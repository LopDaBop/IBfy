import { useRef, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { ArrowLeft, BadgeCheck, ExternalLink, Globe, Lock, Mail, Pencil, Plus, Shield, Shuffle, Trash2, Upload } from 'lucide-react';
import type { ProfileLink, Track, UserProfile } from '../types';
import { subjects } from '../data/catalog';
import { getTrack } from '../store/imports';
import { CREATOR_USERNAME, getProfileByHandle, useAuth } from '../store/auth';
import { useLibrary } from '../store/library';
import { playContext, toggleShuffle, usePlayer } from '../store/player';
import { Page } from '../components/Page';
import { SubjectCover, UserCover } from '../components/Cover';
import { PlayFab } from '../components/Cards';
import { TrackTable } from '../components/TrackTable';
import { processImageFile } from '../lib/image';
import { darken, plural } from '../lib/util';
import { toast, useUI } from '../store/ui';
import { NotFound } from './NotFound';

function EditProfileModal({ profile, onDone }: { profile: UserProfile; onDone: () => void }) {
  const close = useUI((s) => s.closeModal);
  const updateProfile = useAuth((s) => s.updateProfile);
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [bio, setBio] = useState(profile.bio);
  const [contact, setContact] = useState(profile.contact ?? '');
  const [avatarUrl, setAvatarUrl] = useState(profile.avatarUrl ?? '');
  const [links, setLinks] = useState<ProfileLink[]>(profile.links.length ? profile.links : [{ label: '', url: '' }]);
  const [busy, setBusy] = useState(false);
  const avatarInput = useRef<HTMLInputElement>(null);

  const pickAvatar = async (file?: File) => {
    if (!file) return;
    try {
      setAvatarUrl(await processImageFile(file, 400, true));
    } catch (e) {
      toast((e as Error).message);
    }
  };

  const save = async () => {
    setBusy(true);
    try {
      await updateProfile(profile.username, {
        displayName,
        bio,
        contact,
        avatarUrl,
        links,
      });
      toast('Profile saved');
      onDone();
      close();
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <h2>Edit profile · @{profile.username}</h2>
      <div className="row" style={{ gap: 16, marginBottom: 16 }}>
        <div
          style={{
            width: 80,
            height: 80,
            borderRadius: '50%',
            background: '#1c1c1c',
            overflow: 'hidden',
            display: 'grid',
            placeItems: 'center',
            flex: 'none',
            border: '1px solid #3a3a3a',
            fontWeight: 900,
            fontSize: 28,
          }}
        >
          {avatarUrl ? <img src={avatarUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : displayName.slice(0, 2).toUpperCase()}
        </div>
        <div className="grow" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <button className="pill-btn outline" type="button" onClick={() => avatarInput.current?.click()}>
            <Upload size={14} /> Upload avatar
          </button>
          <input ref={avatarInput} type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden onChange={(e) => pickAvatar(e.target.files?.[0])} />
          <input className="input" value={avatarUrl} onChange={(e) => setAvatarUrl(e.target.value)} placeholder="Or paste avatar URL (https://...)" />
        </div>
      </div>

      <div className="field">
        <label>Display name</label>
        <input className="input" value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
      </div>
      <div className="field">
        <label>About / Bio</label>
        <textarea className="textarea" style={{ minHeight: 90, fontFamily: 'inherit' }} value={bio} onChange={(e) => setBio(e.target.value)} placeholder="Tell others what you study or create..." />
      </div>
      <div className="field">
        <label>Contact (optional)</label>
        <input className="input" value={contact} onChange={(e) => setContact(e.target.value)} placeholder="Email, Discord handle, etc." />
      </div>
      <div className="field">
        <label>Hyperlinks</label>
        {links.map((l, idx) => (
          <div key={idx} className="row" style={{ marginBottom: 6 }}>
            <input
              className="input"
              style={{ flex: '0 0 130px' }}
              value={l.label}
              onChange={(e) => setLinks(links.map((x, j) => (j === idx ? { ...x, label: e.target.value } : x)))}
              placeholder="Label (e.g. GitHub)"
            />
            <input
              className="input"
              value={l.url}
              onChange={(e) => setLinks(links.map((x, j) => (j === idx ? { ...x, url: e.target.value } : x)))}
              placeholder="https://..."
            />
            <button className="icon-btn" type="button" aria-label="Remove link" onClick={() => setLinks(links.filter((_, j) => j !== idx))}>
              <Trash2 size={15} />
            </button>
          </div>
        ))}
        {links.length < 8 && (
          <button className="pill-btn ghost" type="button" onClick={() => setLinks([...links, { label: '', url: '' }])}>
            <Plus size={14} /> Add link
          </button>
        )}
      </div>
      <div className="row">
        <button className="pill-btn ghost" type="button" onClick={close}>
          Cancel
        </button>
        <button className="pill-btn white" type="button" disabled={busy} onClick={save}>
          {busy ? 'Saving…' : 'Save profile'}
        </button>
      </div>
    </div>
  );
}

export function ProfilePage() {
  const { handle = '' } = useParams();
  const me = useAuth((a) => a.user);
  const profiles = useAuth((a) => a.profiles);
  const publicPlaylists = useAuth((a) => a.publicPlaylists);
  const myPlaylists = useLibrary((s) => s.userPlaylists);
  const openModal = useUI((s) => s.openModal);
  const [, force] = useState(0);

  if (!handle) {
    return me ? <Navigate to={`/u/${me.username}`} replace /> : <Navigate to="/login" replace />;
  }

  const profile = getProfileByHandle(handle) ?? profiles[handle.toLowerCase()];
  if (!profile) return <NotFound />;

  const isCreator = profile.username === CREATOR_USERNAME;
  const isOwner = !!me && me.username === profile.username;
  const canEdit = !!me && (isOwner || (me.role === 'admin' && isCreator));
  const color = isCreator ? '#ff8a1f' : '#1c7ed6';

  const theirPublic = Object.values(publicPlaylists).filter((p) => p.ownerUsername === profile.username);
  const privateMine = isOwner ? myPlaylists.filter((p) => !p.isPublic) : [];
  const uploadedSubjects = isCreator ? subjects.filter((s) => s.topics.length > 0) : [];

  return (
    <Page color={color} title={profile.displayName}>
      <div className="hero">
        <div className="cover-wrap" style={{ width: 172 }}>
          <div className="cover round" style={{ aspectRatio: '1', background: `radial-gradient(circle at 35% 30%, ${color}, ${darken(color, 0.65)} 85%)` }}>
            {profile.avatarUrl ? (
              <img className="cover-img" src={profile.avatarUrl} alt={profile.displayName} />
            ) : (
              <div className="center">{profile.displayName.slice(0, 2).toUpperCase()}</div>
            )}
          </div>
        </div>
        <div style={{ minWidth: 0 }}>
          <div className="kind">
            {isCreator ? (
              <>
                <BadgeCheck size={20} fill="#4cb3ff" color="#fff" /> Verified Creator &amp; Admin
              </>
            ) : (
              'IBfy Student Profile'
            )}
          </div>
          <h1 className={profile.displayName.length > 16 ? 'long' : ''}>{profile.displayName}</h1>
          <div className="desc">{profile.bio || 'No bio added yet.'}</div>
          <div className="meta">
            <span>@{profile.username}</span>
            {isCreator && (
              <>
                <span className="dot" />
                <span>{plural(uploadedSubjects.length, 'subject')} uploaded</span>
              </>
            )}
            <span className="dot" />
            <span>{plural(theirPublic.length, 'public playlist')}</span>
            {profile.contact && (
              <>
                <span className="dot" />
                <span className="row" style={{ gap: 4 }}>
                  <Mail size={13} /> {profile.contact}
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="actionbar" style={{ flexWrap: 'wrap' }}>
        {canEdit && (
          <button
            className="pill-btn white"
            onClick={() => openModal(<EditProfileModal profile={profile} onDone={() => force((n) => n + 1)} />)}
          >
            <Pencil size={15} /> Edit profile
          </button>
        )}
        {isCreator && !canEdit && (
          <span className="chip" title="Only the admin creator account can modify this profile">
            <Shield size={14} /> Admin-locked creator profile
          </span>
        )}
        {profile.links.map((l, i) => (
          <a key={i} className="pill-btn outline" href={l.url} target="_blank" rel="noreferrer">
            {l.label} <ExternalLink size={13} />
          </a>
        ))}
        {isOwner && (
          <Link className="pill-btn outline" to="/import">
            + Upload / Create playlist
          </Link>
        )}
      </div>

      {isCreator && uploadedSubjects.length > 0 && (
        <section className="section">
          <div className="section-head">
            <h2>Uploaded subjects</h2>
          </div>
          <div className="grid-cards">
            {uploadedSubjects.map((s) => (
              <Link key={s.id} to={`/subject/${s.id}`} className="card">
                <div className="art">
                  <SubjectCover id={s.id} size="100%" />
                </div>
                <div className="c1">{s.short}</div>
                <div className="c2">{plural(s.topics.length, 'topic')}</div>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="section">
        <div className="section-head">
          <h2>Public playlists</h2>
        </div>
        {theirPublic.length === 0 ? (
          <p className="muted">No public playlists published yet.</p>
        ) : (
          <div className="grid-cards">
            {theirPublic.map((pl) => (
              <Link key={pl.id} to={isOwner ? `/my/${pl.id}` : `/pub/${pl.id}`} className="card">
                <div className="art">
                  <UserCover color={pl.color} name={pl.name} size="100%" imageUrl={pl.coverUrl} />
                </div>
                <div className="c1">
                  <Globe size={13} style={{ verticalAlign: -2, marginRight: 5 }} />
                  {pl.name}
                </div>
                <div className="c2">{plural(pl.trackIds.length, 'episode')}</div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {isOwner && privateMine.length > 0 && (
        <section className="section">
          <div className="section-head">
            <h2>Private playlists (only visible to you)</h2>
          </div>
          <div className="grid-cards">
            {privateMine.map((pl) => (
              <Link key={pl.id} to={`/my/${pl.id}`} className="card">
                <div className="art">
                  <UserCover color={pl.color} name={pl.name} size="100%" imageUrl={pl.coverUrl} />
                </div>
                <div className="c1">
                  <Lock size={13} style={{ verticalAlign: -2, marginRight: 5 }} />
                  {pl.name}
                </div>
                <div className="c2">{plural(pl.trackIds.length, 'episode')}</div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </Page>
  );
}

export function PublicPlaylistPage() {
  const { id = '' } = useParams();
  const pl = useAuth((a) => a.publicPlaylists[id]);
  const shuffle = usePlayer((s) => s.shuffle);
  if (!pl) return <NotFound />;
  const tracks = pl.trackIds.map(getTrack).filter(Boolean) as Track[];
  const ctx = { kind: 'user' as const, id: pl.id, title: pl.name };
  const play = () => playContext(ctx, pl.trackIds);

  return (
    <Page color={pl.color} title={pl.name} play={{ kind: 'user', id: pl.id, onPlay: play }}>
      <div className="hero">
        <UserCover color={pl.color} name={pl.name} size={172} imageUrl={pl.coverUrl} />
        <div>
          <div className="kind">
            <Globe size={14} /> Public Playlist
          </div>
          <h1 className={pl.name.length > 20 ? 'long' : ''}>{pl.name}</h1>
          {pl.description && <div className="desc">{pl.description}</div>}
          <div className="meta">
            <b>
              <Link to={`/u/${pl.ownerUsername}`}>{pl.ownerDisplayName}</Link>
            </b>
            <span className="dot" />
            {plural(tracks.length, 'episode')}
          </div>
        </div>
      </div>
      <div className="actionbar">
        <Link to={`/u/${pl.ownerUsername}`} className="back-btn" title={`Back to @${pl.ownerUsername}`}>
          <ArrowLeft size={15} /> Back
        </Link>
        {tracks.length > 0 && <PlayFab kind="user" id={pl.id} onPlay={play} />}
        {tracks.length > 0 && (
          <button className={`big-icon ${shuffle ? 'on' : ''}`} onClick={toggleShuffle} aria-label="Shuffle">
            <Shuffle size={30} />
          </button>
        )}
      </div>
      {tracks.length > 0 ? (
        <TrackTable tracks={tracks} context={ctx} showAlbum showArt />
      ) : (
        <div className="empty">No episodes in this playlist yet.</div>
      )}
    </Page>
  );
}
