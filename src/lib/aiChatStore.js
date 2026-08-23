// Persists AI conversations for authenticated users using the EXISTING Supabase
// client (src/lib/supabaseClient.js). Ownership is enforced server-side by RLS
// policies from supabase/ai-chat-setup.sql - this module never touches other
// users' data and no service-role key is involved.
//
// Persistence is best-effort: if saving fails, chat keeps working and we log
// the reason instead of interrupting the conversation.

import { isSupabaseConfigured, getSupabase } from './supabaseClient.js'

const MAX_TITLE_CHARS = 80

function buildTitle(text) {
  const firstLine = text.trim().split('\n')[0] ?? ''
  return firstLine.length > MAX_TITLE_CHARS ? `${firstLine.slice(0, MAX_TITLE_CHARS - 1)}…` : firstLine
}

async function ensureConversation(supabase, userId, conversationId, firstUserText) {
  if (conversationId) return { id: conversationId }

  const { data, error } = await supabase
    .from('ai_conversations')
    .insert({ user_id: userId, title: buildTitle(firstUserText) })
    .select('id')
    .single()

  if (error) throw error
  return { id: data.id }
}

/**
 * Saves one user/assistant exchange. Returns the (possibly newly created)
 * conversation id, or null when persistence is unavailable.
 */
export async function saveAiExchange({ userId, conversationId, userText, assistantText }) {
  if (!isSupabaseConfigured || !userId) return null

  try {
    const supabase = getSupabase()
    const { id } = await ensureConversation(supabase, userId, conversationId, userText)

    // Explicit timestamps guarantee stable ordering of the pair.
    const baseTime = new Date()
    const assistantTime = new Date(baseTime.getTime() + 1)

    const { error } = await supabase.from('ai_messages').insert([
      { conversation_id: id, user_id: userId, role: 'user', content: userText, created_at: baseTime.toISOString() },
      {
        conversation_id: id,
        user_id: userId,
        role: 'assistant',
        content: assistantText,
        created_at: assistantTime.toISOString(),
      },
    ])
    if (error) throw error

    return id
  } catch (error) {
    console.warn('[aiChatStore] Could not save the conversation:', error?.message ?? error)
    return conversationId ?? null
  }
}
