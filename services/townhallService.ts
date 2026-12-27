import { TownHallBoard } from '../types';
import { supabase, isSupabaseConfigured } from './supabaseClient';
import { safeHttpUrl } from '../lib/urlSafety';

const STORAGE_KEY = 'connectup_townhall_boards';
const QUESTIONS_STORAGE_KEY = 'connectup_townhall_questions';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const VALID_QUESTION_TOPICS = new Set(['Fundraising', 'Product', 'GTM', 'Hiring', 'Strategy', 'General']);

export interface TownHallQuestionRecord {
  id: string;
  boardId?: string;
  topic: string;
  author: string;
  authorId?: string;
  authorTitle: string;
  authorAvatar?: string;
  question: string;
  votes: number;
  hasVoted: boolean;
  createdAt?: string;
}

export interface TownHallQuestionInput {
  boardId?: string;
  topic?: string;
  authorName: string;
  authorTitle?: string;
  authorAvatar?: string;
  question: string;
}

export interface TownHallBoardInput {
  episodeTag: string;
  title: string;
  description: string;
  date: string;
  time: string;
  speakers?: string;
  meetingLink?: string;
  imageUrl?: string;
  status: 'upcoming' | 'live' | 'completed';
  isActiveStage: boolean;
}

function mapRowToBoard(row: any): TownHallBoard {
  return {
    id: String(row.id),
    episodeTag: row.episode_tag || 'Town Hall Session',
    title: row.title || '',
    description: row.description || '',
    date: row.date || 'TBD',
    time: row.time || '5:00 PM UTC',
    rsvpCount: typeof row.rsvp_count === 'number' ? row.rsvp_count : 0,
    imageUrl: row.image_url || undefined,
    status: row.status === 'live' || row.status === 'completed' ? row.status : 'upcoming',
    meetingLink: row.meeting_link || undefined,
    speakers: row.speakers || undefined,
    isActiveStage: Boolean(row.is_active_stage),
    createdAt: row.created_at || undefined,
  };
}

function isMissingTableError(error: any): boolean {
  const code = String(error?.code || '');
  const msg = String(error?.message || '').toLowerCase();
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    msg.includes('does not exist') ||
    msg.includes('could not find the table')
  );
}

export function readCachedTownHallBoards(): TownHallBoard[] {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return [];
}

export function writeCachedTownHallBoards(boards: TownHallBoard[], notify = false): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(boards));
    if (notify) {
      window.dispatchEvent(new Event('connectup_townhall_updated'));
    }
  } catch {}
}

export async function fetchTownHallBoards(): Promise<{
  boards: TownHallBoard[];
  source: 'supabase' | 'local';
  missingTable?: boolean;
}> {
  if (!isSupabaseConfigured) {
    return { boards: readCachedTownHallBoards(), source: 'local' };
  }

  try {
    const { data, error } = await supabase
      .from('townhall_boards')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      if (isMissingTableError(error)) {
        return { boards: readCachedTownHallBoards(), source: 'local', missingTable: true };
      }
      throw error;
    }

    const mapped = (data || []).map(mapRowToBoard);
    writeCachedTownHallBoards(mapped);
    return { boards: mapped, source: 'supabase' };
  } catch {
    return { boards: readCachedTownHallBoards(), source: 'local' };
  }
}

export async function createTownHallBoard(
  input: TownHallBoardInput
): Promise<{ board: TownHallBoard | null; error?: string; missingTable?: boolean }> {
  if (!isSupabaseConfigured) {
    return { board: null, error: 'Supabase is not configured.' };
  }

  if (input.isActiveStage) {
    await supabase
      .from('townhall_boards')
      .update({ is_active_stage: false })
      .eq('is_active_stage', true);
  }

  const { data: userData } = await supabase.auth.getUser();
  const payload = {
    episode_tag: input.episodeTag.trim() || 'Town Hall Session',
    title: input.title.trim(),
    description: input.description.trim(),
    date: input.date.trim() || 'TBD',
    time: input.time.trim() || '5:00 PM UTC',
    speakers: input.speakers?.trim() || null,
    meeting_link: input.meetingLink?.trim() || null,
    image_url: input.imageUrl?.trim() || null,
    status: input.status,
    is_active_stage: input.isActiveStage,
    rsvp_count: 0,
    created_by: userData?.user?.id || null,
  };

  const { data, error } = await supabase
    .from('townhall_boards')
    .insert(payload)
    .select('*')
    .single();

  if (error) {
    if (isMissingTableError(error)) {
      return {
        board: null,
        missingTable: true,
        error: 'Database table townhall_boards is missing. Please run townhall_boards.sql in the Supabase SQL Editor.',
      };
    }
    return { board: null, error: error.message || 'Failed to publish Town Hall session.' };
  }

  return { board: mapRowToBoard(data) };
}

export async function updateTownHallBoard(
  boardId: string,
  input: Partial<TownHallBoardInput>
): Promise<{ board: TownHallBoard | null; error?: string; missingTable?: boolean }> {
  if (!isSupabaseConfigured) {
    return { board: null, error: 'Supabase is not configured.' };
  }
  if (!UUID_RE.test(boardId)) {
    return { board: null, error: 'This session was saved locally only. Delete and recreate it once townhall_boards.sql is installed.' };
  }

  if (input.isActiveStage) {
    await supabase
      .from('townhall_boards')
      .update({ is_active_stage: false })
      .neq('id', boardId)
      .eq('is_active_stage', true);
  }

  const patch: Record<string, any> = {};
  if (input.episodeTag !== undefined) patch.episode_tag = input.episodeTag.trim() || 'Town Hall Session';
  if (input.title !== undefined) patch.title = input.title.trim();
  if (input.description !== undefined) patch.description = input.description.trim();
  if (input.date !== undefined) patch.date = input.date.trim() || 'TBD';
  if (input.time !== undefined) patch.time = input.time.trim() || '5:00 PM UTC';
  if (input.speakers !== undefined) patch.speakers = input.speakers.trim() || null;
  if (input.meetingLink !== undefined) patch.meeting_link = input.meetingLink.trim() || null;
  if (input.imageUrl !== undefined) patch.image_url = input.imageUrl.trim() || null;
  if (input.status !== undefined) patch.status = input.status;
  if (input.isActiveStage !== undefined) patch.is_active_stage = input.isActiveStage;

  const { data, error } = await supabase
    .from('townhall_boards')
    .update(patch)
    .eq('id', boardId)
    .select('*')
    .single();

  if (error) {
    if (isMissingTableError(error)) {
      return {
        board: null,
        missingTable: true,
        error: 'Database table townhall_boards is missing. Please run townhall_boards.sql in the Supabase SQL Editor.',
      };
    }
    return { board: null, error: error.message || 'Failed to update Town Hall session.' };
  }

  return { board: mapRowToBoard(data) };
}

export async function deleteTownHallBoard(
  boardId: string
): Promise<{ ok: boolean; error?: string; missingTable?: boolean }> {
  if (!isSupabaseConfigured) {
    return { ok: false, error: 'Supabase is not configured.' };
  }
  if (!UUID_RE.test(boardId)) {
    return { ok: true };
  }

  const { error } = await supabase.from('townhall_boards').delete().eq('id', boardId);
  if (error) {
    if (isMissingTableError(error)) {
      return {
        ok: false,
        missingTable: true,
        error: 'Database table townhall_boards is missing. Please run townhall_boards.sql in the Supabase SQL Editor.',
      };
    }
    return { ok: false, error: error.message || 'Failed to delete Town Hall session.' };
  }
  return { ok: true };
}

export async function setActiveTownHallStage(
  boardId: string
): Promise<{ ok: boolean; error?: string; missingTable?: boolean }> {
  const res = await updateTownHallBoard(boardId, { isActiveStage: true });
  if (res.error) return { ok: false, error: res.error, missingTable: res.missingTable };
  return { ok: true };
}

export async function toggleTownHallBoardRsvp(
  boardId: string,
  attending: boolean
): Promise<number | null> {
  if (!isSupabaseConfigured || !UUID_RE.test(boardId)) return null;
  try {
    const { data, error } = await supabase.rpc('toggle_townhall_board_rsvp', {
      target_board_id: boardId,
      is_attending: attending,
    });
    if (error) return null;
    return typeof data === 'number' ? data : null;
  } catch {
    return null;
  }
}

export function subscribeToTownHallBoards(onChange: () => void): () => void {
  if (!isSupabaseConfigured) return () => {};

  const channel = supabase
    .channel('public-townhall-boards-sync')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'townhall_boards' },
      () => {
        onChange();
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}

function mapRowToQuestion(row: any, votedIds: Set<string>): TownHallQuestionRecord {
  const id = String(row.id);
  const rawTopic = String(row.topic || 'General');
  return {
    id,
    boardId: row.board_id ? String(row.board_id) : undefined,
    topic: VALID_QUESTION_TOPICS.has(rawTopic) ? rawTopic : 'General',
    author: row.author_name || 'Fellow Founder',
    authorId: row.author_id ? String(row.author_id) : undefined,
    authorTitle: row.author_title || '',
    authorAvatar: safeHttpUrl(row.author_avatar) || undefined,
    question: row.question || '',
    votes: typeof row.votes_count === 'number' ? Math.max(0, row.votes_count) : 0,
    hasVoted: votedIds.has(id),
    createdAt: row.created_at || undefined,
  };
}

export function readCachedTownHallQuestions(): TownHallQuestionRecord[] {
  try {
    const saved = localStorage.getItem(QUESTIONS_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        return parsed.filter(
          (q: any) =>
            q &&
            !String(q.id || '').startsWith('q-1') &&
            !String(q.id || '').startsWith('q-2') &&
            !String(q.id || '').startsWith('q-3') &&
            q.author !== 'Samir Patel' &&
            q.author !== 'Hannah Meier' &&
            q.author !== 'Daniel Vance'
        );
      }
    }
  } catch {}
  return [];
}

export function writeCachedTownHallQuestions(questions: TownHallQuestionRecord[], notify = false): void {
  try {
    localStorage.setItem(QUESTIONS_STORAGE_KEY, JSON.stringify(questions));
    if (notify) {
      window.dispatchEvent(new Event('connectup_townhall_questions_updated'));
    }
  } catch {}
}

export async function fetchTownHallQuestions(currentUserId?: string): Promise<{
  questions: TownHallQuestionRecord[];
  source: 'supabase' | 'local';
  missingTable?: boolean;
}> {
  if (!isSupabaseConfigured) {
    return { questions: readCachedTownHallQuestions(), source: 'local' };
  }

  try {
    const { data, error } = await supabase
      .from('townhall_questions')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      if (isMissingTableError(error)) {
        return { questions: readCachedTownHallQuestions(), source: 'local', missingTable: true };
      }
      throw error;
    }

    const votedIds = new Set<string>();
    const uid = currentUserId || (await supabase.auth.getUser()).data?.user?.id;
    if (uid && data && data.length > 0) {
      const { data: voteRows } = await supabase
        .from('townhall_question_votes')
        .select('question_id')
        .eq('user_id', uid);
      if (Array.isArray(voteRows)) {
        voteRows.forEach((v: any) => {
          if (v?.question_id) votedIds.add(String(v.question_id));
        });
      }
    }

    const mapped = (data || []).map((row) => mapRowToQuestion(row, votedIds));
    writeCachedTownHallQuestions(mapped);
    return { questions: mapped, source: 'supabase' };
  } catch {
    return { questions: readCachedTownHallQuestions(), source: 'local' };
  }
}

export async function createTownHallQuestion(
  input: TownHallQuestionInput
): Promise<{ question: TownHallQuestionRecord | null; error?: string; missingTable?: boolean }> {
  if (!isSupabaseConfigured) {
    return { question: null, error: 'Supabase is not configured.' };
  }

  const trimmedQuestion = input.question.trim().slice(0, 500);
  if (!trimmedQuestion) {
    return { question: null, error: 'Please enter a question before submitting.' };
  }

  const { data: authData, error: authError } = await supabase.auth.getUser();
  const userId = authData?.user?.id;
  if (authError || !userId) {
    return { question: null, error: 'Please sign in to submit a question.' };
  }

  const topic = input.topic && VALID_QUESTION_TOPICS.has(input.topic) ? input.topic : 'General';
  const safeAvatar = safeHttpUrl(input.authorAvatar) || null;
  const safeBoardId = input.boardId && UUID_RE.test(input.boardId) ? input.boardId : null;

  const { data, error } = await supabase
    .from('townhall_questions')
    .insert({
      board_id: safeBoardId,
      topic,
      author_id: userId,
      author_name: (input.authorName || 'Fellow Founder').trim().slice(0, 120) || 'Fellow Founder',
      author_title: input.authorTitle?.trim().slice(0, 120) || null,
      author_avatar: safeAvatar,
      question: trimmedQuestion,
      votes_count: 0,
    })
    .select('*')
    .single();

  if (error || !data) {
    if (isMissingTableError(error)) {
      return {
        question: null,
        missingTable: true,
        error: 'Database table townhall_questions is missing. Please run townhall_questions.sql in the Supabase SQL Editor.',
      };
    }
    return { question: null, error: error?.message || 'Failed to save your question.' };
  }

  const mapped = mapRowToQuestion(data, new Set<string>());

  // Record the author's initial upvote atomically via RPC
  const voteRes = await toggleTownHallQuestionVote(mapped.id);
  if (voteRes.ok) {
    mapped.votes = voteRes.votes;
    mapped.hasVoted = voteRes.hasVoted;
  }

  return { question: mapped };
}

export async function toggleTownHallQuestionVote(
  questionId: string
): Promise<{ ok: boolean; votes: number; hasVoted: boolean; error?: string; missingTable?: boolean }> {
  if (!isSupabaseConfigured) {
    return { ok: false, votes: 0, hasVoted: false, error: 'Supabase is not configured.' };
  }
  if (!UUID_RE.test(questionId)) {
    return { ok: false, votes: 0, hasVoted: false, error: 'This question is not stored in the database yet.' };
  }

  const { data, error } = await supabase.rpc('toggle_townhall_question_vote', {
    target_question_id: questionId,
  });

  if (error) {
    if (isMissingTableError(error)) {
      return {
        ok: false,
        votes: 0,
        hasVoted: false,
        missingTable: true,
        error: 'Database function toggle_townhall_question_vote is missing. Please run townhall_questions.sql in the Supabase SQL Editor.',
      };
    }
    const msg = String(error.message || '');
    if (msg.toLowerCase().includes('unauthorized')) {
      return { ok: false, votes: 0, hasVoted: false, error: 'Please sign in to upvote questions.' };
    }
    return { ok: false, votes: 0, hasVoted: false, error: msg || 'Failed to update vote.' };
  }

  return {
    ok: true,
    votes: typeof data?.votes === 'number' ? Math.max(0, data.votes) : 0,
    hasVoted: Boolean(data?.has_voted),
  };
}

export async function deleteTownHallQuestion(
  questionId: string
): Promise<{ ok: boolean; error?: string; missingTable?: boolean }> {
  if (!isSupabaseConfigured) {
    return { ok: false, error: 'Supabase is not configured.' };
  }
  if (!UUID_RE.test(questionId)) {
    return { ok: true };
  }

  const { error } = await supabase.from('townhall_questions').delete().eq('id', questionId);
  if (error) {
    if (isMissingTableError(error)) {
      return {
        ok: false,
        missingTable: true,
        error: 'Database table townhall_questions is missing. Please run townhall_questions.sql in the Supabase SQL Editor.',
      };
    }
    return { ok: false, error: error.message || 'Failed to delete question.' };
  }
  return { ok: true };
}

export function subscribeToTownHallQuestions(onChange: () => void): () => void {
  if (!isSupabaseConfigured) return () => {};

  const channel = supabase
    .channel('public-townhall-questions-sync')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'townhall_questions' },
      () => {
        onChange();
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}
