import { ArrowDownToLine, ArrowUpToLine, CheckCircle2, Circle, Disc3, EyeOff, Globe, Heart, Image, ListEnd, ListPlus, ListStart, Lock, Mic2, Pencil, Pin, Plus, Share2, Trash2, FileQuestion, Upload } from 'lucide-react';
import type { NavigateFunction } from 'react-router-dom';
import { playlistMap, subjectMap, topicMap, subjectTracks, topicTracks } from '../data/catalog';
import { useLibrary } from '../store/library';
import { addToQueue, playNext, playContext } from '../store/player';
import { getTrack } from '../store/imports';
import { toast, useUI, type MenuItem } from '../store/ui';
import { PromptModal } from './Overlays';
import { openEditCoverModal } from './Cover';

function copyLink(path: string) {
  const url = `${location.origin}${location.pathname}#${path}`;
  navigator.clipboard?.writeText(url).then(
    () => toast('Link copied to clipboard'),
    () => toast(url),
  );
}

export function addToPlaylistItems(trackIds: string[]): MenuItem[] {
  const lib = useLibrary.getState();
  return [
    {
      label: 'New playlist',
      icon: <Plus size={16} />,
      onClick: () => {
        const t = getTrack(trackIds[0]);
        lib.createPlaylist(trackIds.length === 1 && t ? t.title : undefined, trackIds);
        toast('Added to new playlist');
      },
    },
    ...(lib.userPlaylists.length ? [{ divider: true } as MenuItem] : []),
    ...lib.userPlaylists.map((p) => ({
      label: p.name,
      onClick: () => {
        lib.addToPlaylist(p.id, trackIds);
        toast(`Added to ${p.name}`);
      },
    })),
  ];
}

export function trackMenu(trackId: string, nav: NavigateFunction, opts: { userPlaylistId?: string } = {}): MenuItem[] {
  const t = getTrack(trackId);
  if (!t) return [];
  const lib = useLibrary.getState();
  const liked = !!lib.liked[trackId];
  const done = !!lib.progress[trackId]?.done;
  const items: MenuItem[] = [
    { label: 'Add to playlist', icon: <Plus size={16} />, submenu: addToPlaylistItems([trackId]) },
    ...(opts.userPlaylistId
      ? [{ label: 'Remove from this playlist', icon: <Trash2 size={16} />, onClick: () => lib.removeFromPlaylist(opts.userPlaylistId!, trackId) }]
      : []),
    {
      label: liked ? 'Remove from your Liked Episodes' : 'Save to your Liked Episodes',
      icon: <Heart size={16} fill={liked ? 'currentColor' : 'none'} />,
      onClick: () => {
        lib.toggleLike(trackId);
        toast(liked ? 'Removed from Liked Episodes' : 'Added to Liked Episodes');
      },
    },
    { label: 'Add to queue', icon: <ListEnd size={16} />, onClick: () => (addToQueue([trackId]), toast('Added to queue')) },
    { label: 'Play next', icon: <ListStart size={16} />, onClick: () => (playNext([trackId]), toast('Playing next')) },
    { label: done ? 'Mark as unplayed' : 'Mark as played', icon: done ? <Circle size={16} /> : <CheckCircle2 size={16} />, onClick: () => lib.markPlayed(trackId, !done) },
    { divider: true },
  ];
  if (!t.imported) {
    items.push(
      { label: 'Go to playlist', icon: <Disc3 size={16} />, onClick: () => nav(`/playlist/${t.playlistId}`) },
      { label: 'Go to topic', icon: <Disc3 size={16} />, onClick: () => nav(`/topic/${t.topicId}`) },
      { label: 'Go to subject', icon: <Disc3 size={16} />, onClick: () => nav(`/subject/${t.subjectId}`) },
      { label: 'Practice questions', icon: <FileQuestion size={16} />, onClick: () => nav(`/playlist/${t.playlistId}?tab=questions`) },
      { label: 'Read transcript', icon: <Mic2 size={16} />, onClick: () => nav(`/episode/${t.id}`) },
      { label: 'Import transcript / audio for this episode', icon: <Upload size={16} />, onClick: () => nav(`/import?track=${t.id}`) },
      { divider: true },
    );
  }
  items.push({ label: 'Copy link to episode', icon: <Share2 size={16} />, onClick: () => copyLink(`/episode/${t.id}`) });
  return items;
}

export function playlistMenu(id: string, nav: NavigateFunction): MenuItem[] {
  const p = playlistMap.get(id);
  if (!p) return [];
  const lib = useLibrary.getState();
  const saved = !!lib.savedPlaylists[id];
  const ids = p.tracks.map((t) => t.id);
  return [
    { label: 'Add to queue', icon: <ListEnd size={16} />, onClick: () => (addToQueue(ids), toast('Added to queue')) },
    { label: saved ? 'Unpin from Your Library' : 'Pin to Your Library', icon: <Pin size={16} />, onClick: () => lib.toggleSavePlaylist(id) },
    { label: 'Add to other playlist', icon: <ListPlus size={16} />, submenu: addToPlaylistItems(ids) },
    { label: 'Practice questions', icon: <FileQuestion size={16} />, onClick: () => nav(`/playlist/${id}?tab=questions`) },
    { divider: true },
    { label: 'Go to topic', icon: <Disc3 size={16} />, onClick: () => nav(`/topic/${p.topic}`) },
    { label: 'Go to subject', icon: <Disc3 size={16} />, onClick: () => nav(`/subject/${p.subjectId}`) },
    { label: 'Copy link to playlist', icon: <Share2 size={16} />, onClick: () => copyLink(`/playlist/${id}`) },
  ];
}

export function topicMenu(id: string, nav: NavigateFunction): MenuItem[] {
  const t = topicMap.get(id);
  if (!t) return [];
  return [
    { label: 'Play topic', icon: <Disc3 size={16} />, onClick: () => playContext({ kind: 'topic', id, title: t.name }, topicTracks(id).map((x) => x.id)) },
    { label: 'Add to queue', icon: <ListEnd size={16} />, onClick: () => (addToQueue(topicTracks(id).map((x) => x.id)), toast('Added to queue')) },
    { label: 'Topic question bank', icon: <FileQuestion size={16} />, onClick: () => nav(`/topic/${id}?tab=questions`) },
    { label: 'Go to subject', icon: <Disc3 size={16} />, onClick: () => nav(`/subject/${t.subjectId}`) },
    { label: 'Copy link', icon: <Share2 size={16} />, onClick: () => copyLink(`/topic/${id}`) },
  ];
}

export function likedMenu(): MenuItem[] {
  const lib = useLibrary.getState();
  const isBottom = lib.likedPosition === 'bottom';
  return [
    {
      label: isBottom ? 'Move to top' : 'Send to bottom',
      icon: isBottom ? <ArrowUpToLine size={16} /> : <ArrowDownToLine size={16} />,
      onClick: () => {
        lib.set({ likedPosition: isBottom ? 'top' : 'bottom' });
        toast(isBottom ? 'Moved Liked Episodes to top' : 'Sent Liked Episodes to bottom');
      },
    },
    {
      label: 'Hide from Your Library',
      icon: <EyeOff size={16} />,
      onClick: () => {
        lib.set({ likedHidden: true });
        toast('Liked Episodes hidden (restore anytime in + menu or Settings)');
      },
    },
  ];
}

export function subjectMenu(id: string, nav: NavigateFunction): MenuItem[] {
  const s = subjectMap.get(id);
  if (!s) return [];
  const lib = useLibrary.getState();
  const visible = lib.visibleSubjects.includes(id);
  const pinned = lib.pinnedSubjects.includes(id);
  return [
    {
      label: pinned ? 'Unpin subject' : 'Pin under Liked Episodes',
      icon: <Pin size={16} />,
      onClick: () => {
        lib.togglePinSubject(id);
        toast(pinned ? `${s.short} unpinned` : `${s.short} pinned`);
      },
    },
    {
      label: 'Edit cover image',
      icon: <Image size={16} />,
      onClick: () => openEditCoverModal(`subject:${id}`, s.short, lib.customCovers[`subject:${id}`]),
    },
    { label: 'Play subject mix', icon: <Disc3 size={16} />, onClick: () => playContext({ kind: 'subject', id, title: s.short }, subjectTracks(id).map((x) => x.id), undefined, { shuffle: true }) },
    {
      label: visible ? 'Hide from Your Library' : 'Show in Your Library',
      icon: <EyeOff size={16} />,
      onClick: () => {
        lib.toggleSubject(id);
        toast(visible ? `${s.short} hidden from Your Library` : `${s.short} added to Your Library`);
      },
    },
    { label: 'Question bank', icon: <FileQuestion size={16} />, onClick: () => nav(`/subject/${id}?tab=questions`) },
    { label: 'Past papers', icon: <Disc3 size={16} />, onClick: () => nav(`/subject/${id}?tab=papers`) },
    { label: 'Copy link', icon: <Share2 size={16} />, onClick: () => copyLink(`/subject/${id}`) },
  ];
}

export function userPlaylistMenu(id: string, nav: NavigateFunction): MenuItem[] {
  const lib = useLibrary.getState();
  const p = lib.userPlaylists.find((x) => x.id === id);
  if (!p) return [];
  return [
    { label: 'Add to queue', icon: <ListEnd size={16} />, onClick: () => (addToQueue(p.trackIds), toast('Added to queue')) },
    { label: 'Edit details', icon: <Pencil size={16} />, onClick: () => editPlaylistDetails(id) },
    {
      label: p.isPublic ? 'Make private' : 'Make public',
      icon: p.isPublic ? <Lock size={16} /> : <Globe size={16} />,
      onClick: () => {
        lib.setPlaylistVisibility(id, !p.isPublic);
        toast(p.isPublic ? 'Playlist is now private' : 'Playlist is now public on your profile');
      },
    },
    {
      label: 'Delete',
      icon: <Trash2 size={16} />,
      onClick: () => {
        if (confirm(`Delete "${p.name}"? This can't be undone.`)) {
          lib.deletePlaylist(id);
          nav('/');
          toast('Removed from Your Library');
        }
      },
    },
  ];
}

export function editPlaylistDetails(id: string) {
  const lib = useLibrary.getState();
  const p = lib.userPlaylists.find((x) => x.id === id);
  if (!p) return;
  useUI.getState().openModal(
    <PromptModal
      title="Edit details"
      fields={[
        { name: 'name', label: 'Name', value: p.name },
        { name: 'description', label: 'Description', value: p.description, multiline: true, placeholder: 'Add an optional description' },
      ]}
      onSubmit={(v) => lib.renamePlaylist(id, v.name.trim() || p.name, v.description)}
    />,
  );
}
