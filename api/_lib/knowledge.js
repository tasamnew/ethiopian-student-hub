// Lightweight keyword retrieval over the site's existing institutions dataset.
//
// The dataset is small (~a dozen entries), so a scoring-based keyword search
// injected into the system prompt is all the "RAG" this project needs. It
// reuses src/data/institutions.js directly - no duplicated data, no embeddings.

import { INSTITUTIONS, TYPE_LABELS, STATS } from '../../src/data/institutions.js'

const STOP_WORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'of', 'in', 'on', 'for', 'to', 'is', 'are',
  'do', 'does', 'what', 'which', 'who', 'where', 'when', 'how', 'can', 'tell',
  'me', 'about', 'i', 'my', 'want', 'need', 'know', 'there', 'any', 'with',
  'it', 'at', 'by', 'from', 'be', 'has', 'have',
])

function tokenize(text) {
  return String(text)
    .toLowerCase()
    .split(/[^a-z0-9+]+/)
    .filter((word) => word.length > 1 && !STOP_WORDS.has(word))
}

function scoreInstitution(institution, words) {
  if (words.length === 0) return 0

  const name = institution.name.toLowerCase()
  const city = institution.city.toLowerCase()
  const region = institution.region.toLowerCase()
  const typeLabel = (TYPE_LABELS[institution.type] ?? '').toLowerCase()
  const programs = institution.programs.map((program) => program.toLowerCase())
  const description = institution.description.toLowerCase()

  let score = 0
  for (const word of words) {
    if (name.includes(word)) score += 6
    else if (name.split(/\s+/).some((part) => part.startsWith(word))) score += 3
    if (typeLabel.includes(word)) score += 3
    if (city.includes(word)) score += 4
    if (region.includes(word)) score += 2
    score += programs.filter((program) => program.includes(word)).length * 3
    if (description.includes(word)) score += 1
  }
  return score
}

export function findRelevantInstitutions(query, max = 3) {
  const words = tokenize(query)
  if (words.length === 0) return []

  return INSTITUTIONS.map((institution) => ({ institution, score: scoreInstitution(institution, words) }))
    .filter((entry) => entry.score >= 4)
    .sort((a, b) => b.score - a.score)
    .slice(0, max)
    .map((entry) => entry.institution)
}

function formatInstitution(institution) {
  const lines = [
    `- ${institution.name} (${TYPE_LABELS[institution.type] ?? institution.type})`,
    `  Location: ${institution.city}, ${institution.region}. Established ${institution.established}. Students: ${institution.students}.`,
    `  Duration: ${institution.duration}`,
    `  Programs: ${institution.programs.join('; ')}`,
    `  Admission requirements: ${institution.admissionRequirements.join('; ')}`,
    `  Contact: ${institution.contact.email}, ${institution.contact.phone}, ${institution.website}`,
  ]
  return lines.join('\n')
}

export function buildSiteKnowledge(query) {
  const matches = findRelevantInstitutions(query)

  const overview = [
    'WEBSITE KNOWLEDGE (verified facts about this website and its data):',
    `- This is the Ethiopian Student Hub, a React website that helps students explore higher-education options in Ethiopia.`,
    `- It lists ${STATS.universities} universities and ${STATS.tvets} TVET colleges across ${STATS.regions} Ethiopian regions.`,
    `- Visitors can search/filter institutions by name, region and type, open detail pages with programs, admission requirements, durations and contacts.`,
    `- Registered users get an account (email/password via Supabase), a dashboard and a profile with institution, department, study level, skills and interests.`,
    '- Admins manage users from a dedicated admin area.',
  ].join('\n')

  if (matches.length === 0) {
    const knownNames = INSTITUTIONS.map((inst) => inst.name).join(', ')
    return `${overview}\n\nNo institution in the database matched this question. The institutions currently listed on the site are: ${knownNames}. If the user asks about an institution that is not in this list or not in the facts above, say clearly that the website does not have that information.`
  }

  const details = matches.map(formatInstitution).join('\n')
  return `${overview}\n\nThe following entries from the website's institution directory are most relevant to the user's question:\n${details}`
}
