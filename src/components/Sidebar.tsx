import { useMemo, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Folder, LayoutGrid, Library, List, ListMinus, Pin, Plus, Search, Upload, X, FileQuestion, FileText, Eye } from 'lucide-react';
import { subjectMap, topicMap, playlistMap, subjects, subjectTracks, topicTracks } from '../data/catalog';
import { useLibrary } from '../store/library';
import { usePlayer, playContext } from '../store/player';
import { useUI, type MenuItem } from '../store/ui';
import { Cover, LikedCover, PlaylistCover, SubjectCover, TopicCover, UserCover } from './Cover';
import { EqBars } from './TrackTable';
import { playlistMenu, subjectMenu, topicMenu, userPlaylistMenu } from './menus';
import { plural } from '../lib/util';

type Folder = { type: 'subject' | 'topic'; id: string } | null;

interface Row {
  key: string;
  kind: string; // context kind
  ctxId: string;
  to: string;
  art: ReactNode;
  name: string;
  sub: ReactNode;
  pinned?: boolean;
  folder?: Folder;
  menu?: () => MenuItem[];
  sortName: string;
  at: number;
}

export function Sidebar() {
  const nav = useNavigate();
  const loc = useLocation();
  const lib = useLibrary();
  const ctx = usePlayer((s) => s.context);
  const playing = usePlayer((s) => s.playing);
  const openMenu = useUI((s) => s.openMenu);
  const [folder, setFolder] = useState<Folder>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [q, setQ] = useState('');
  const collapsed = lib.sidebarCollapsed;
  const filter = lib.libraryFilter;

  const recentAt = (kind: string, id: string) => lib.recent.find((r) => r.kind === kind && r.id === id)?.at ?? 0;

  const rows = useMemo<Row[]>(() => {
    const out: Row[] = [];
    const playlistRow = (pid: string, pinned = false): Row | null => {
      const p = playlistMap.get(pid);
      if (!p) return null;
      return {
        key: 'p' + pid,
        kind: 'playlist',
        ctxId: pid,
        to: `/playlist/${pid}`,
        art: <PlaylistCover id={pid} size={collapsed ? 48 : lib.libraryView === 'compact' ? 0 : 48} />,
        name: p.title,
        sub: (
          <>
            {pinned && <Pin size={13} className="pin" fill="currentColor" />}Playlist • {subjectMap.get(p.subjectId)?.short}
          </>
        ),
        pinned,
        menu: () => playlistMenu(pid, nav),
        sortName: p.title,
        at: Math.max(recentAt('playlist', pid), lib.savedPlaylists[pid] ?? 0),
      };
    };

    if (folder?.type === 'subject') {
      const s = subjectMap.get(folder.id);
      if (!s) return [];
      if (s.topics.length) {
        out.push(
          {
            key: 'more' + s.id,
            kind: 'more',
            ctxId: s.id,
            to: `/subject/${s.id}?tab=questions`,
            art: <Cover size={48} color={s.color} glyph="?" background={`linear-gradient(135deg,#2b2b2b,#191919)`} />,
            name: 'Subject question bank',
            sub: `All topics • ${s.short}`,
            sortName: '0',
            at: 0,
          },
          {
            key: 'papers' + s.id,
            kind: 'papers',
            ctxId: s.id,
            to: `/subject/${s.id}?tab=papers`,
            art: <Cover size={48} color={s.color} glyph="P" background={`linear-gradient(135deg,#2b2b2b,#191919)`} />,
            name: 'Past papers',
            sub: `By year • ${s.short}`,
            sortName: '1',
            at: 0,
          },
        );
      }
      s.topics.forEach((t, i) =>
        out.push({
          key: 't' + t.id,
          kind: 'topic',
          ctxId: t.id,
          to: `/topic/${t.id}`,
          art: <TopicCover id={t.id} size={48} />,
          name: `${i + 1}. ${t.code ? `${t.code}: ` : ''}${t.name}`,
          sub: (
            <>
              <Folder size={13} /> {plural(t.playlists.length, 'subtopic')}
            </>
          ),
          folder: { type: 'topic', id: t.id },
          menu: () => topicMenu(t.id, nav),
          sortName: t.code,
          at: 0,
        }),
      );
      return out;
    }
    if (folder?.type === 'topic') {
      const t = topicMap.get(folder.id);
      if (!t) return [];
      if (t.playlists.length) {
        out.push({
          key: 'tq' + t.id,
          kind: 'topic-questions',
          ctxId: t.id,
          to: `/topic/${t.id}?tab=questions`,
          art: <Cover size={48} color={t.color} glyph="?" background={`linear-gradient(135deg,#2b2b2b,#191919)`} />,
          name: 'Topic question bank',
          sub: `${t.code} • Extended & subtopics`,
          sortName: '0',
          at: 0,
        });
      }
      t.playlists.forEach((p, i) => {
        const r = playlistRow(p.id);
        if (r) out.push({ ...r, name: `${i + 1}. ${p.title}` });
      });
      return out;
    }

    // root
    if (filter === 'all' || filter === 'playlists') {
      out.push({
        key: 'liked',
        kind: 'liked',
        ctxId: 'liked',
        to: '/collection/episodes',
        art: <LikedCover size={48} />,
        name: 'Liked Episodes',
        sub: (
          <>
            <Pin size={13} className="pin" fill="currentColor" /> Playlist • {plural(Object.keys(lib.liked).length, 'episode')}
          </>
        ),
        pinned: true,
        sortName: '',
        at: Infinity,
      });
      for (const p of lib.userPlaylists)
        out.push({
          key: 'u' + p.id,
          kind: 'user',
          ctxId: p.id,
          to: `/my/${p.id}`,
          art: <UserCover color={p.color} name={p.name} size={48} />,
          name: p.name,
          sub: `Playlist • You`,
          menu: () => userPlaylistMenu(p.id, nav),
          sortName: p.name,
          at: Math.max(recentAt('user', p.id), p.createdAt),
        });
      for (const pid of Object.keys(lib.savedPlaylists)) {
        const r = playlistRow(pid, true);
        if (r) out.push(r);
      }
    }
    if (filter === 'all' || filter === 'subjects') {
      for (const s of subjects) {
        if (!lib.visibleSubjects.includes(s.id)) continue;
        const n = s.topics.reduce((a, t) => a + t.playlists.length, 0);
        out.push({
          key: 's' + s.id,
          kind: 'subject',
          ctxId: s.id,
          to: `/subject/${s.id}`,
          art: <SubjectCover id={s.id} size={48} square />,
          name: s.short,
          sub: (
            <>
              <Folder size={13} /> Folder • {s.topics.length ? `${plural(s.topics.length, 'topic')} • ${plural(n, 'playlist')}` : 'Empty'}
            </>
          ),
          folder: { type: 'subject', id: s.id },
          menu: () => subjectMenu(s.id, nav),
          sortName: s.short,
          at: recentAt('subject', s.id) || (s.main ? 1 : 0),
        });
      }
    }
    return out;
  }, [folder, filter, lib, collapsed, nav]);

  const shown = useMemo(() => {
    let r = rows;
    if (q.trim()) {
      const n = q.toLowerCase();
      // search across everything visible, flattened
      const all: Row[] = [];
      for (const s of subjects.filter((s) => lib.visibleSubjects.includes(s.id)))
        for (const t of s.topics)
          for (const p of t.playlists)
            if (p.title.toLowerCase().includes(n))
              all.push({
                key: 'sp' + p.id,
                kind: 'playlist',
                ctxId: p.id,
                to: `/playlist/${p.id}`,
                art: <PlaylistCover id={p.id} size={48} />,
                name: p.title,
                sub: `Playlist • ${s.short}`,
                menu: () => playlistMenu(p.id, nav),
                sortName: p.title,
                at: 0,
              });
      r = [...rows.filter((x) => x.name.toLowerCase().includes(n)), ...all.filter((a) => !rows.some((x) => x.key.slice(1) === a.key.slice(2)))];
    }
    if (folder) return r;
    const pinned = r.filter((x) => x.pinned && x.kind === 'liked');
    const rest = r.filter((x) => !(x.pinned && x.kind === 'liked'));
    if (lib.librarySort === 'alpha') rest.sort((a, b) => a.sortName.localeCompare(b.sortName));
    else if (lib.librarySort === 'recent') rest.sort((a, b) => b.at - a.at);
    return [...pinned, ...rest];
  }, [rows, q, folder, lib.librarySort, lib.visibleSubjects, nav]);

  const isActiveCtx = (kind: string, id: string) => ctx?.kind === kind && ctx.id === id;
  const folderTitle = folder?.type === 'subject' ? subjectMap.get(folder.id)?.short : folder ? topicMap.get(folder.id)?.name : '';

  const createMenu = (e: React.MouseEvent) =>
    openMenu(e, [
      {
        label: 'Playlist',
        icon: <ListMinus size={16} />,
        onClick: () => nav(`/my/${useLibrary.getState().createPlaylist()}`),
      },
      { label: 'Import transcript or audio', icon: <Upload size={16} />, onClick: () => nav('/import') },
      { label: 'Import question bank', icon: <FileQuestion size={16} />, onClick: () => nav('/import?tab=questions') },
      { label: 'Show or hide subjects', icon: <Eye size={16} />, onClick: () => nav('/settings') },
    ]);

  const playRow = (r: Row) => {
    if (r.kind === 'subject') playContext({ kind: 'subject', id: r.ctxId, title: r.name }, subjectTracks(r.ctxId).map((t) => t.id), undefined, { shuffle: true });
    else if (r.kind === 'topic') playContext({ kind: 'topic', id: r.ctxId, title: r.name }, topicTracks(r.ctxId).map((t) => t.id));
    else if (r.kind === 'playlist') playContext({ kind: 'playlist', id: r.ctxId, title: r.name }, playlistMap.get(r.ctxId)!.tracks.map((t) => t.id));
  };

  if (collapsed)
    return (
      <aside className="left collapsed">
        <div className="lib-head" style={{ justifyContent: 'center', padding: '16px 0 8px' }}>
          <button className="lib-title" onClick={() => lib.set({ sidebarCollapsed: false })} aria-label="Expand Your Library">
            <Library size={24} />
          </button>
        </div>
        <div className="lib-list scroll">
          {rows.map((r) => (
            <div key={r.key} className="lib-item" title={r.name} onClick={() => (r.folder ? (lib.set({ sidebarCollapsed: false }), setFolder(r.folder)) : nav(r.to))}>
              {r.art}
            </div>
          ))}
        </div>
      </aside>
    );

  return (
    <aside className="left">
      <div className="lib-head">
        <button className="lib-title" onClick={() => lib.set({ sidebarCollapsed: true })} title="Collapse Your Library">
          <Library size={24} /> Your Library
        </button>
        <div className="row">
          <button className="icon-btn bg" onClick={createMenu} aria-label="Create playlist or folder" title="Create">
            <Plus size={20} />
          </button>
        </div>
      </div>
      {folder ? (
        <div className="lib-crumb">
          <button className="icon-btn bg" onClick={() => setFolder(folder.type === 'topic' ? { type: 'subject', id: topicMap.get(folder.id)!.subjectId } : null)} aria-label="Go back">
            <ArrowLeft size={18} />
          </button>
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{folderTitle}</span>
        </div>
      ) : (
        <div className="chips">
          {filter !== 'all' && (
            <button className="chip" onClick={() => lib.set({ libraryFilter: 'all' })} aria-label="Clear filter">
              <X size={14} />
            </button>
          )}
          {[
            ['playlists', 'Playlists'],
            ['subjects', 'Subjects'],
          ].map(([k, label]) => (
            <button key={k} className={`chip ${filter === k ? 'on' : ''}`} onClick={() => lib.set({ libraryFilter: filter === k ? 'all' : k })}>
              {label}
            </button>
          ))}
          <button className="chip" onClick={() => nav('/settings')}>
            <Eye size={14} /> Manage subjects
          </button>
        </div>
      )}
      <div className="lib-tools">
        <div className={`lib-search ${searchOpen ? 'open' : ''}`}>
          <button className="icon-btn bg" style={{ width: 28, height: 28 }} onClick={() => setSearchOpen(!searchOpen)} aria-label="Search in Your Library">
            <Search size={16} />
          </button>
          {searchOpen && <input autoFocus placeholder="Search in Your Library" value={q} onChange={(e) => setQ(e.target.value)} onBlur={() => !q && setSearchOpen(false)} />}
        </div>
        <div className="row">
          <button
            className="sort-btn"
            onClick={(e) =>
              openMenu(e, [
                { heading: 'Sort by' },
                { label: (lib.librarySort === 'recent' ? '✓ ' : '') + 'Recents', onClick: () => lib.set({ librarySort: 'recent' }) },
                { label: (lib.librarySort === 'alpha' ? '✓ ' : '') + 'Alphabetical', onClick: () => lib.set({ librarySort: 'alpha' }) },
                { label: (lib.librarySort === 'creator' ? '✓ ' : '') + 'Syllabus order', onClick: () => lib.set({ librarySort: 'creator' }) },
                { divider: true },
                { heading: 'View as' },
                { label: (lib.libraryView === 'compact' ? '✓ ' : '') + 'Compact', icon: <ListMinus size={16} />, onClick: () => lib.set({ libraryView: 'compact' }) },
                { label: (lib.libraryView === 'list' ? '✓ ' : '') + 'List', icon: <List size={16} />, onClick: () => lib.set({ libraryView: 'list' }) },
                { label: (lib.libraryView === 'grid' ? '✓ ' : '') + 'Grid', icon: <LayoutGrid size={16} />, onClick: () => lib.set({ libraryView: 'grid' }) },
              ])
            }
          >
            {lib.librarySort === 'recent' ? 'Recents' : lib.librarySort === 'alpha' ? 'Alphabetical' : 'Syllabus order'}
            {lib.libraryView === 'grid' ? <LayoutGrid size={16} /> : lib.libraryView === 'compact' ? <ListMinus size={16} /> : <List size={16} />}
          </button>
        </div>
      </div>
      <div className={`lib-list scroll ${lib.libraryView === 'grid' ? '' : ''}`}>
        {!folder && !q && lib.visibleSubjects.length === 0 && (
          <div className="lib-empty">
            <h4>Pick the subjects you take</h4>
            <p>Your subjects show up here as folders of topics and playlists.</p>
            <button className="pill-btn white" onClick={() => nav('/settings')}>
              Choose subjects
            </button>
          </div>
        )}
        {folder?.type === 'subject' && !subjectMap.get(folder.id)?.topics.length && (
          <div className="lib-empty">
            <h4>Nothing here yet</h4>
            <p>Playlists for {subjectMap.get(folder.id)?.short} are on the way. You can import your own transcripts in the meantime.</p>
            <button className="pill-btn white" onClick={() => nav('/import')}>
              Import a transcript
            </button>
          </div>
        )}
        <div className={lib.libraryView === 'grid' ? 'lib-grid' : ''}>
          {shown.map((r) => {
            const active = isActiveCtx(r.kind, r.ctxId);
            const selected = loc.pathname === r.to;
            return (
              <div
                key={r.key}
                className={`lib-item ${lib.libraryView === 'compact' ? 'compact' : ''} ${selected ? 'selected' : ''}`}
                onClick={() => {
                  if (r.folder) {
                    setFolder(r.folder);
                    nav(r.to);
                  } else nav(r.to);
                }}
                onDoubleClick={() => playRow(r)}
                onContextMenu={r.menu ? (e) => openMenu(e, r.menu!()) : undefined}
              >
                {lib.libraryView === 'grid' ? <div style={{ width: '100%' }}>{r.art}</div> : lib.libraryView !== 'compact' && r.art}
                <div className="meta">
                  <div className={`name ${active ? 'playing' : ''}`}>{r.name}</div>
                  {lib.libraryView !== 'compact' && <div className="sub">{r.sub}</div>}
                </div>
                {active && playing && <EqBars />}
              </div>
            );
          })}
        </div>
        {!folder && !q && (
          <div className="lib-empty" style={{ marginTop: 16 }}>
            <h4>Have your own transcripts?</h4>
            <p>Drop in NotebookLM transcripts, lecture notes or audio and they play here with synced lyrics.</p>
            <button className="pill-btn white" onClick={() => nav('/import')}>
              <FileText size={16} /> Import
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
