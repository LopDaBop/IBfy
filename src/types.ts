export type Difficulty = 'easy' | 'medium' | 'hard';

export interface Question {
  id: string;
  difficulty: Difficulty;
  paper?: number | string;
  calculator?: boolean;
  marks?: number;
  syllabus?: string;
  topic?: string;
  question: string;
  answer: string;
  explanation: string;
  hint?: string;
  /** filled in by the catalog */
  subjectId?: string;
  playlistId?: string;
  source?: string;
}

export interface Track {
  id: string;
  title: string;
  description?: string;
  style?: 'podcast' | 'lecture' | 'story' | string;
  audio?: string;
  /** filled in by the catalog */
  playlistId: string;
  topicId: string;
  subjectId: string;
  number: number;
  words: number;
  available: boolean;
  imported?: boolean;
}

export interface Playlist {
  id: string;
  title: string;
  description?: string;
  topic: string;
  order: number;
  syllabus?: string;
  level?: string;
  tracks: Track[];
  questions: Question[];
  subjectId: string;
  color: string;
}

export interface Topic {
  id: string;
  code: string;
  name: string;
  description?: string;
  color: string;
  subjectId: string;
  playlists: Playlist[];
}

export interface Subject {
  id: string;
  name: string;
  short: string;
  color: string;
  symbol: string;
  group: string;
  groupName: string;
  description?: string;
  main: boolean;
  topics: Topic[];
}

export interface LyricLine {
  text: string;
  speaker?: string;
  start: number;
  end: number;
  /** first line of a new paragraph / speaker turn */
  turn?: boolean;
}

export interface UserPlaylist {
  id: string;
  name: string;
  description?: string;
  trackIds: string[];
  createdAt: number;
  color: string;
  isPublic?: boolean;
  coverUrl?: string;
}

export interface ProfileLink {
  label: string;
  url: string;
}

export interface UserProfile {
  id: string;
  username: string;
  displayName: string;
  email?: string;
  role: 'admin' | 'user';
  bio: string;
  contact?: string;
  avatarUrl?: string;
  bannerUrl?: string;
  links: ProfileLink[];
  createdAt: number;
  updatedAt: number;
}

export interface PublicPlaylistSummary {
  id: string;
  ownerId: string;
  ownerUsername: string;
  ownerDisplayName: string;
  name: string;
  description?: string;
  trackIds: string[];
  color: string;
  coverUrl?: string;
  isPublic: boolean;
  createdAt: number;
}

export interface PastPaper {
  key: string;
  year: number;
  session: string;
  timezone?: string;
  paper: string;
  url?: string;
  markscheme?: string;
}
