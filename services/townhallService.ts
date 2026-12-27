import { TownHallBoard } from '../types';
import { supabase, isSupabaseConfigured } from './supabaseClient';
import { safeHttpUrl, safeMediaUrl } from '../lib/urlSafety';

const STORAGE_KEY = 'connectup_townhall_boards';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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
    imageUrl: safeMediaUrl(row.image_url) || undefined,
    status: row.status === 'live' || row.status === 'completed' ? row.status : 'upcoming',
    meetingLink: safeHttpUrl(row.meeting_link) || undefined,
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

  const rawMeetingLink = input.meetingLink?.trim() || '';
  const cleanMeetingLink = rawMeetingLink ? safeHttpUrl(rawMeetingLink) : null;
  if (rawMeetingLink && !cleanMeetingLink) {
    return { board: null, error: 'Meeting link must be a valid http:// or https:// URL.' };
  }
  const rawImageUrl = input.imageUrl?.trim() || '';
  const cleanImageUrl = rawImageUrl ? safeMediaUrl(rawImageUrl) : null;
  if (rawImageUrl && !cleanImageUrl) {
    return { board: null, error: 'Cover image must be a valid image URL or raster image upload.' };
  }

  const { data: userData } = await supabase.auth.getUser();
  const payload = {
    episode_tag: input.episodeTag.trim() || 'Town Hall Session',
    title: input.title.trim(),
    description: input.description.trim(),
    date: input.date.trim() || 'TBD',
    time: input.time.trim() || '5:00 PM UTC',
    speakers: input.speakers?.trim() || null,
    meeting_link: cleanMeetingLink,
    image_url: cleanImageUrl,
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
  if (input.meetingLink !== undefined) {
    const rawLink = input.meetingLink.trim();
    const cleanLink = rawLink ? safeHttpUrl(rawLink) : null;
    if (rawLink && !cleanLink) {
      return { board: null, error: 'Meeting link must be a valid http:// or https:// URL.' };
    }
    patch.meeting_link = cleanLink;
  }
  if (input.imageUrl !== undefined) {
    const rawImg = input.imageUrl.trim();
    const cleanImg = rawImg ? safeMediaUrl(rawImg) : null;
    if (rawImg && !cleanImg) {
      return { board: null, error: 'Cover image must be a valid image URL or raster image upload.' };
    }
    patch.image_url = cleanImg;
  }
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
