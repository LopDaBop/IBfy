import { useMemo, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  ChevronDown,
  ChevronRight,
  Eye,
  FileQuestion,
  FileText,
  Globe,
  Heart,
  LayoutGrid,
  Library,
  List,
  ListMinus,
  Lock,
  MoreHorizontal,
  Pin,
  Plus,
  Search,
  Upload,
  X,
} from 'lucide-react';
import { subjectMap, topicMap, playlistMap, subjects } from '../data/catalog';
import { useLibrary } from '../store/library';
import { usePlayer } from '../store/player';
import { toast, useUI, type MenuItem } from '../store/ui';
import { LikedCover, PlaylistCover, SubjectCover, UserCover } from './Cover';
import { EqBars } from './TrackTable';
import { likedMenu, playlistMenu, subjectMenu, userPlaylistMenu } from './menus';
import { plural } from '../lib/util';

interface Row {
  key: string;
  kind: 'liked' | 'subject' | 'user' | 'playlist';
  ctxId: string;
  to: string;
  art: ReactNode;
  name: string;
  sub: ReactNode;
  pinned?: boolean;
  subjectId?: string;
  hasDropdown?: boolean;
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
  const [openDropdowns, setOpenDropdowns] = useState<Record<string, boolean>>({});
  const [searchOpen, setSearchOpen] = useState(false);
  const [q, setQ] = useState('');
  const collapsed = lib.sidebarCollapsed;
  const filter = lib.libraryFilter;

  const activeSubjectId = useMemo(() => {
    const mSub = loc.pathname.match(/^\/subject\/([^/]+)/);
    if (mSub) return mSub[1];
    const mTopic = loc.pathname.match(/^\/topic\/([^/]+)/);
    if (mTopic) return topicMap.get(mTopic[1])?.subjectId;
    const mPl = loc.pathname.match(/^\/playlist\/([^/]+)/);
    if (mPl) return playlistMap.get(mPl[1])?.subjectId;
    return undefined;
  }, [loc.pathname]);

  const recentAt = (kind: string, id: string) => lib.recent.find((r) => r.kind === kind && r.id === id)?.at ?? 0;

  const { likedRow, pinnedSubjectRows, unpinnedSubjectRows, playlistRows } = useMemo(() => {
    const playlistRow = (pid: string): Row | null => {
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
            <Pin size={13} className="pin" fill="currentColor" /> Subtopic • {subjectMap.get(p.subjectId)?.short}
          </>
        ),
        pinned: true,
        menu: () => playlistMenu(pid, nav),
        sortName: p.title,
        at: Math.max(recentAt('playlist', pid), lib.savedPlaylists[pid] ?? 0),
      };
    };

    const liked: Row | null = lib.likedHidden
      ? null
      : {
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
          menu: () => likedMenu(),
          sortName: '',
          at: Infinity,
        };

    const pRows: Row[] = [];
    if (filter === 'all' || filter === 'playlists') {
      for (const p of lib.userPlaylists) {
        pRows.push({
          key: 'u' + p.id,
          kind: 'user',
          ctxId: p.id,
          to: `/my/${p.id}`,
          art: <UserCover color={p.color} name={p.name} size={48} imageUrl={p.coverUrl} />,
          name: p.name,
          sub: (
            <>
              {p.isPublic ? <Globe size={12} /> : <Lock size={12} />} Playlist • {p.isPublic ? 'Public' : 'Private'}
            </>
          ),
          menu: () => userPlaylistMenu(p.id, nav),
          sortName: p.name,
          at: Math.max(recentAt('user', p.id), p.createdAt),
        });
      }
      for (const pid of Object.keys(lib.savedPlaylists)) {
        const r = playlistRow(pid);
        if (r) pRows.push(r);
      }
    }

    const pinnedSubRows: Row[] = [];
    const unpinnedSubRows: Row[] = [];
    if (filter === 'all' || filter === 'subjects') {
      const visibleList = subjects.filter((s) => lib.visibleSubjects.includes(s.id));
      const pinnedIds = lib.pinnedSubjects.filter((id) => lib.visibleSubjects.includes(id));
      const buildSubjectRow = (s: (typeof subjects)[number], pinned: boolean): Row => ({
        key: 's' + s.id,
        kind: 'subject',
        ctxId: s.id,
        subjectId: s.id,
        to: `/subject/${s.id}`,
        art: <SubjectCover id={s.id} size={48} square />,
        name: s.short,
        sub: (
          <>
            {pinned && <Pin size={12} className="pin" fill="currentColor" />}
            {s.topics.length ? plural(s.topics.length, 'topic') : 'Empty subject'}
          </>
        ),
        pinned,
        hasDropdown: s.topics.length > 0,
        menu: () => subjectMenu(s.id, nav),
        sortName: s.short,
        at: recentAt('subject', s.id) || (s.main ? 1 : 0),
      });

      for (const pid of pinnedIds) {
        const s = subjectMap.get(pid);
        if (s) pinnedSubRows.push(buildSubjectRow(s, true));
      }
      for (const s of visibleList) {
        if (!pinnedIds.includes(s.id)) unpinnedSubRows.push(buildSubjectRow(s, false));
      }
    }

    return {
      likedRow: liked,
      pinnedSubjectRows: pinnedSubRows,
      unpinnedSubjectRows: unpinnedSubRows,
      playlistRows: pRows,
    };
  }, [filter, lib, collapsed, nav]);

  const shown = useMemo(() => {
    const sortRest = (arr: Row[]) => {
      const copy = arr.slice();
      if (lib.librarySort === 'alpha') copy.sort((a, b) => a.sortName.localeCompare(b.sortName));
      else if (lib.librarySort === 'recent') copy.sort((a, b) => b.at - a.at);
      return copy;
    };

    const ordered: Row[] = [
      ...(likedRow && lib.likedPosition === 'top' ? [likedRow] : []),
      ...pinnedSubjectRows,
      ...sortRest([...unpinnedSubjectRows, ...playlistRows]),
      ...(likedRow && lib.likedPosition === 'bottom' ? [likedRow] : []),
    ];

    if (!q.trim()) return ordered;
    const needle = q.toLowerCase();
    return ordered.filter((r) => r.name.toLowerCase().includes(needle));
  }, [likedRow, pinnedSubjectRows, unpinnedSubjectRows, playlistRows, lib.likedPosition, lib.librarySort, q]);

  const isActiveCtx = (kind: string, id: string) => ctx?.kind === kind && ctx.id === id;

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
      ...(lib.likedHidden
        ? [
            { divider: true } as MenuItem,
            {
              label: 'Show Liked Episodes',
              icon: <Heart size={16} />,
              onClick: () => {
                lib.set({ likedHidden: false });
                toast('Liked Episodes restored');
              },
            },
          ]
        : []),
    ]);

  if (collapsed)
    return (
      <aside className="left collapsed">
        <div className="lib-head" style={{ justifyContent: 'center', padding: '16px 0 8px' }}>
          <button className="lib-title" onClick={() => lib.set({ sidebarCollapsed: false })} aria-label="Expand Your Library">
            <Library size={24} />
          </button>
        </div>
        <div className="lib-list scroll">
          {shown.map((r) => (
            <div
              key={r.key}
              className={`lib-item ${r.subjectId && r.subjectId === activeSubjectId ? 'selected' : ''}`}
              title={r.name}
              onClick={() => nav(r.to)}
            >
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
          <button className="icon-btn bg" onClick={createMenu} aria-label="Create playlist or manage library" title="Create or manage">
            <Plus size={20} />
          </button>
        </div>
      </div>
      <div className="chips">
        {filter !== 'all' && (
          <button className="chip" onClick={() => lib.set({ libraryFilter: 'all' })} aria-label="Clear filter">
            <X size={14} />
          </button>
        )}
        {[
          ['subjects', 'Subjects'],
          ['playlists', 'Playlists'],
        ].map(([k, label]) => (
          <button key={k} className={`chip ${filter === k ? 'on' : ''}`} onClick={() => lib.set({ libraryFilter: filter === k ? 'all' : k })}>
            {label}
          </button>
        ))}
        <button className="chip" onClick={() => useUI.getState().openSubjectPicker()} title="Reselect subjects">
          <Eye size={14} /> Reselect
        </button>
      </div>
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
      <div className="lib-list scroll">
        {!q && lib.visibleSubjects.length === 0 && (
          <div className="lib-empty">
            <h4>Pick the subjects you take</h4>
            <p>Pin your IB subjects here so you can jump straight to their topics, question banks, and past papers.</p>
            <button className="pill-btn white" onClick={() => nav('/settings')}>
              Choose subjects
            </button>
          </div>
        )}
        <div className={lib.libraryView === 'grid' ? 'lib-grid' : ''}>
          {shown.map((r) => {
            const active = isActiveCtx(r.kind, r.ctxId);
            const isSubSelected = r.kind === 'subject' && r.subjectId === activeSubjectId;
            const selected = isSubSelected || loc.pathname === r.to;
            const dropdownOpen = r.kind === 'subject' && r.subjectId ? !!openDropdowns[r.subjectId] : false;
            const inTabQ = isSubSelected && (loc.search.includes('tab=questions') || loc.pathname.endsWith('/more'));
            const inTabP = isSubSelected && (loc.search.includes('tab=papers') || loc.pathname.endsWith('/papers'));
            return (
              <div key={r.key}>
                <div
                  className={`lib-item ${lib.libraryView === 'compact' ? 'compact' : ''} ${selected ? 'selected' : ''}`}
                  onClick={() => nav(r.to)}
                  onContextMenu={r.menu ? (e) => openMenu(e, r.menu!()) : undefined}
                >
                  {lib.libraryView === 'grid' ? <div style={{ width: '100%' }}>{r.art}</div> : lib.libraryView !== 'compact' && r.art}
                  <div className="meta">
                    <div className={`name ${active ? 'playing' : ''}`}>{r.name}</div>
                    {lib.libraryView !== 'compact' && <div className="sub">{r.sub}</div>}
                  </div>
                  {active && playing && <EqBars />}
                  {lib.libraryView !== 'grid' && r.kind === 'subject' && r.subjectId && (
                    <div className="lib-item-actions" onClick={(e) => e.stopPropagation()}>
                      <button
                        className={`icon-btn lib-pin-btn ${r.pinned ? 'on nodot' : ''}`}
                        title={r.pinned ? 'Unpin subject' : 'Pin under Liked Episodes'}
                        aria-label={r.pinned ? `Unpin ${r.name}` : `Pin ${r.name}`}
                        onClick={() => lib.togglePinSubject(r.subjectId!)}
                      >
                        <Pin size={14} fill={r.pinned ? 'currentColor' : 'none'} />
                      </button>
                      {r.hasDropdown && (
                        <button
                          className={`icon-btn lib-drop-btn ${dropdownOpen ? 'open' : ''}`}
                          title="Question bank & Past papers"
                          aria-label={`Toggle quick links for ${r.name}`}
                          onClick={() => setOpenDropdowns((d) => ({ ...d, [r.subjectId!]: !d[r.subjectId!] }))}
                        >
                          {dropdownOpen ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                        </button>
                      )}
                    </div>
                  )}
                  {lib.libraryView !== 'grid' && r.kind === 'liked' && (
                    <button
                      className="icon-btn lib-more-btn"
                      title="Customize Liked Episodes"
                      aria-label="Customize Liked Episodes"
                      onClick={(e) => {
                        e.stopPropagation();
                        openMenu(e, likedMenu());
                      }}
                    >
                      <MoreHorizontal size={15} />
                    </button>
                  )}
                </div>
                {lib.libraryView !== 'grid' && dropdownOpen && r.subjectId && (
                  <div className="lib-sub">
                    <button
                      className={`lib-sub-item ${inTabQ ? 'active' : ''}`}
                      onClick={() => nav(`/subject/${r.subjectId}?tab=questions`)}
                    >
                      <FileQuestion size={14} /> Question bank
                    </button>
                    <button
                      className={`lib-sub-item ${inTabP ? 'active' : ''}`}
                      onClick={() => nav(`/subject/${r.subjectId}?tab=papers`)}
                    >
                      <FileText size={14} /> Past papers
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        {!q && (
          <div className="lib-empty" style={{ marginTop: 16 }}>
            <h4>Have your own transcripts?</h4>
            <p>Drop in NotebookLM transcripts, lecture notes or audio and they play here with synced lyrics.</p>
            <button className="pill-btn white" onClick={() => nav('/import')}>
              <Upload size={16} /> Import
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
