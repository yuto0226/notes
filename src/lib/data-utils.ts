import { getCollection, type CollectionEntry } from 'astro:content'
import { defaultLang } from '@/i18n/ui'
import { getPublicEssays } from '@/lib/essays'
import { isLocaleVariant } from '@/lib/locale-variant'
import { parseMilestoneDate } from '@/lib/milestones'
import {
  getAllSeries,
  getSeriesById,
  getSeriesEntry,
  getSeriesPostId,
  isSeriesContent,
  isSeriesEntry,
  isSeriesParent,
  isSeriesSubpost,
} from '@/lib/series'
import { readingTime, calculateWordCountFromHtml } from '@/lib/utils'

export type TagEntry = CollectionEntry<'notes'> | CollectionEntry<'essays'>

export async function getAllAuthors(): Promise<CollectionEntry<'authors'>[]> {
  return await getCollection('authors')
}

export async function getAllFriends(): Promise<CollectionEntry<'friends'>[]> {
  return await getCollection('friends')
}

export async function getAllNotes(): Promise<CollectionEntry<'notes'>[]> {
  const notes = await getCollection('notes')
  return notes
    .filter(
      (note) =>
        !note.data.draft &&
        !isSeriesContent(note.id) &&
        !isSubpost(note.id) &&
        !isLocaleVariant(note.id),
    )
    .sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf())
}

export async function getPinnedNotes(): Promise<CollectionEntry<'notes'>[]> {
  const notes = await getAllNotes()
  return notes.filter((note) => note.data.pinned === true)
}

export async function getRegularNotes(): Promise<CollectionEntry<'notes'>[]> {
  const notes = await getAllNotes()
  return notes.filter((note) => !note.data.pinned)
}

async function getAllDiscoverableNotes(): Promise<CollectionEntry<'notes'>[]> {
  const [notes, series] = await Promise.all([getAllNotes(), getAllSeries()])

  return [...notes, ...series.flatMap(({ entries }) => entries)].toSorted(
    (a, b) => b.data.date.valueOf() - a.data.date.valueOf(),
  )
}

export async function getAllNotesAndSubposts(): Promise<
  CollectionEntry<'notes'>[]
> {
  const notes = await getCollection('notes')
  return notes
    .filter(
      (note) =>
        !note.data.draft &&
        !isSeriesContent(note.id) &&
        !isLocaleVariant(note.id),
    )
    .sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf())
}

export async function getAllProjects(): Promise<CollectionEntry<'projects'>[]> {
  const projects = await getCollection('projects')
  return projects
    .filter((project) => !isLocaleVariant(project.id))
    .sort((a, b) => {
      const dateA = a.data.startDate?.getTime() || 0
      const dateB = b.data.startDate?.getTime() || 0
      return dateB - dateA
    })
}

export async function getProjectTranslation(
  canonicalId: string,
  targetLocale: string,
): Promise<CollectionEntry<'projects'> | null> {
  const flatId = `${canonicalId}.${targetLocale}`
  const projects = await getCollection('projects')
  const translation = projects.find((project) => project.id === flatId)
  return translation ?? null
}

export type DisplayProject = {
  entry: CollectionEntry<'projects'>
  isTranslated: boolean
  hasTranslation: boolean
}

export async function getDisplayProject(
  entry: CollectionEntry<'projects'>,
  locale: string,
): Promise<DisplayProject> {
  const translation = await getProjectTranslation(entry.id, 'en')
  const isTranslated = locale === 'en' && translation !== null
  return {
    entry: isTranslated ? translation! : entry,
    isTranslated,
    hasTranslation: translation !== null,
  }
}

export async function getAllAdvisories(): Promise<
  CollectionEntry<'advisories'>[]
> {
  const advisories = await getCollection('advisories')
  return advisories
    .filter((advisory) => !advisory.data.draft && !isLocaleVariant(advisory.id))
    .sort((a, b) => b.data.published.valueOf() - a.data.published.valueOf())
}

export async function getAdvisoryTranslation(
  canonicalId: string,
  targetLocale: string,
): Promise<CollectionEntry<'advisories'> | null> {
  const flatId = `${canonicalId}.${targetLocale}`
  const advisories = await getCollection('advisories')
  const translation = advisories.find(
    (advisory) => advisory.id === flatId && !advisory.data.draft,
  )
  return translation ?? null
}

export type DisplayAdvisory = {
  entry: CollectionEntry<'advisories'>
  isTranslated: boolean
  hasTranslation: boolean
}

export async function getDisplayAdvisory(
  entry: CollectionEntry<'advisories'>,
  locale: string,
): Promise<DisplayAdvisory> {
  const translation = await getAdvisoryTranslation(entry.id, 'en')
  const isTranslated = locale === 'en' && translation !== null
  return {
    entry: isTranslated ? translation! : entry,
    isTranslated,
    hasTranslation: translation !== null,
  }
}

export async function getAllMilestones(): Promise<
  CollectionEntry<'milestones'>[]
> {
  const milestones = await getCollection('milestones')
  return milestones
    .filter(
      (milestone) => !milestone.data.draft && !isLocaleVariant(milestone.id),
    )
    .sort(
      (a, b) =>
        parseMilestoneDate(b.data.startDate).value.valueOf() -
        parseMilestoneDate(a.data.startDate).value.valueOf(),
    )
}

export async function getMilestoneTranslation(
  canonicalId: string,
  targetLocale: string,
): Promise<CollectionEntry<'milestones'> | null> {
  const flatId = `${canonicalId}.${targetLocale}`
  const milestones = await getCollection('milestones')
  const translation = milestones.find(
    (milestone) => milestone.id === flatId && !milestone.data.draft,
  )
  return translation ?? null
}

export type DisplayMilestone = {
  entry: CollectionEntry<'milestones'>
  isTranslated: boolean
  hasTranslation: boolean
}

export async function getDisplayMilestone(
  entry: CollectionEntry<'milestones'>,
  locale: string,
): Promise<DisplayMilestone> {
  const translation = await getMilestoneTranslation(entry.id, 'en')
  const isTranslated = locale === 'en' && translation !== null
  return {
    entry: isTranslated ? translation! : entry,
    isTranslated,
    hasTranslation: translation !== null,
  }
}

export async function getAllTags(): Promise<Map<string, number>> {
  const entries = await getAllTagEntries()
  return entries.reduce((acc, entry) => {
    entry.data.tags?.forEach((tag) => {
      acc.set(tag, (acc.get(tag) || 0) + 1)
    })
    return acc
  }, new Map<string, number>())
}

export async function getEntriesByTag(tag: string): Promise<TagEntry[]> {
  const entries = await getAllTagEntries()
  return entries.filter((entry) => entry.data.tags?.includes(tag))
}

async function getAllTagEntries(): Promise<TagEntry[]> {
  const [notes, essays] = await Promise.all([
    getAllDiscoverableNotes(),
    getPublicEssays(),
  ])

  return [...notes, ...essays].toSorted(
    (a, b) => b.data.date.valueOf() - a.data.date.valueOf(),
  )
}

export async function getAdjacentNotes(currentId: string): Promise<{
  newer: CollectionEntry<'notes'> | null
  older: CollectionEntry<'notes'> | null
  parent: CollectionEntry<'notes'> | null
}> {
  if (isSeriesEntry(currentId) || isSeriesSubpost(currentId)) {
    const result = await getSeriesEntry(currentId)
    return result
      ? {
          ...result.navigation,
          parent: result.parentEntry,
        }
      : { newer: null, older: null, parent: null }
  }

  const allNotes = await getAllNotes()

  if (isSubpost(currentId)) {
    const parentId = getParentId(currentId)
    const allNotes = await getAllNotes()
    const parent = allNotes.find((note) => note.id === parentId) || null

    const notes = await getCollection('notes')
    const subposts = notes
      .filter(
        (note) =>
          isSubpost(note.id) &&
          !isLocaleVariant(note.id) &&
          getParentId(note.id) === parentId &&
          !note.data.draft,
      )
      .sort((a, b) => {
        const dateDiff = a.data.date.valueOf() - b.data.date.valueOf()
        if (dateDiff !== 0) return dateDiff

        const orderA = a.data.order ?? 0
        const orderB = b.data.order ?? 0
        return orderA - orderB
      })

    const currentIndex = subposts.findIndex((post) => post.id === currentId)
    if (currentIndex === -1) {
      return { newer: null, older: null, parent }
    }

    return {
      newer:
        currentIndex < subposts.length - 1 ? subposts[currentIndex + 1] : null,
      older: currentIndex > 0 ? subposts[currentIndex - 1] : null,
      parent,
    }
  }

  const parentNotes = allNotes.filter((note) => !isSubpost(note.id))
  const currentIndex = parentNotes.findIndex((note) => note.id === currentId)

  if (currentIndex === -1) {
    return { newer: null, older: null, parent: null }
  }

  return {
    newer: currentIndex > 0 ? parentNotes[currentIndex - 1] : null,
    older:
      currentIndex < parentNotes.length - 1
        ? parentNotes[currentIndex + 1]
        : null,
    parent: null,
  }
}

export async function getEntriesByAuthor(authorId: string): Promise<{
  essays: CollectionEntry<'essays'>[]
  notes: CollectionEntry<'notes'>[]
}> {
  const [essays, notes] = await Promise.all([
    getPublicEssays(),
    getAllDiscoverableNotes(),
  ])

  return {
    essays: essays.filter((essay) => essay.data.authors?.includes(authorId)),
    notes: notes.filter((note) => note.data.authors?.includes(authorId)),
  }
}

export async function getNotesByTag(
  tag: string,
): Promise<CollectionEntry<'notes'>[]> {
  const notes = await getAllDiscoverableNotes()
  return notes.filter((note) => note.data.tags?.includes(tag))
}

export async function getRecentNotes(
  count: number,
): Promise<CollectionEntry<'notes'>[]> {
  const notes = await getAllNotes()
  return notes.slice(0, count)
}

export async function getSortedTags(): Promise<
  { tag: string; count: number }[]
> {
  const tagCounts = await getAllTags()
  return [...tagCounts.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => {
      const countDiff = b.count - a.count
      return countDiff !== 0 ? countDiff : a.tag.localeCompare(b.tag)
    })
}

export function getParentId(subpostId: string): string {
  if (isSeriesSubpost(subpostId)) return getSeriesPostId(subpostId)
  return subpostId.split('/')[0]
}

export async function getSubpostsForParent(
  parentId: string,
): Promise<CollectionEntry<'notes'>[]> {
  if (isSeriesEntry(parentId)) {
    const result = await getSeriesEntry(parentId)
    return result
      ? result.series.subposts.filter(
          (subpost) => getSeriesPostId(subpost.id) === parentId,
        )
      : []
  }

  if (isSeriesContent(parentId)) return []

  const notes = await getCollection('notes')
  return notes
    .filter(
      (note) =>
        !note.data.draft &&
        isSubpost(note.id) &&
        !isLocaleVariant(note.id) &&
        getParentId(note.id) === parentId,
    )
    .sort((a, b) => {
      const dateDiff = a.data.date.valueOf() - b.data.date.valueOf()
      if (dateDiff !== 0) return dateDiff

      const orderA = a.data.order ?? 0
      const orderB = b.data.order ?? 0
      return orderA - orderB
    })
}

export function groupNotesByYear(
  notes: CollectionEntry<'notes'>[],
): Record<string, CollectionEntry<'notes'>[]> {
  return notes.reduce(
    (acc: Record<string, CollectionEntry<'notes'>[]>, note) => {
      const year = note.data.date.getFullYear().toString()
      ;(acc[year] ??= []).push(note)
      return acc
    },
    {},
  )
}

export async function hasSubposts(postId: string): Promise<boolean> {
  const subposts = await getSubpostsForParent(postId)
  return subposts.length > 0
}

export function isSubpost(postId: string): boolean {
  return (
    isSeriesSubpost(postId) ||
    (!isSeriesContent(postId) && postId.includes('/'))
  )
}

export async function getNoteTranslation(
  canonicalId: string,
  targetLocale: string,
): Promise<CollectionEntry<'notes'> | null> {
  const flatId = `${canonicalId}.${targetLocale}`
  const dirId = `${canonicalId}/${targetLocale}`
  const notes = await getCollection('notes')
  const translation = notes.find(
    (note) => (note.id === flatId || note.id === dirId) && !note.data.draft,
  )
  return translation ?? null
}

export type DisplayNote = {
  entry: CollectionEntry<'notes'>
  isTranslated: boolean
  hasTranslation: boolean
}

// Single entry point for "what should render for this note under the
// current locale" (title, description, image, authors, ...). Every card
// or detail view should read display data through this instead of
// branching on getNoteTranslation() itself, so a translated note is
// resolved the same way everywhere.
export async function getDisplayNote(
  entry: CollectionEntry<'notes'>,
  locale: string,
): Promise<DisplayNote> {
  const translation = await getNoteTranslation(entry.id, 'en')
  const isTranslated = locale === 'en' && translation !== null
  return {
    entry: isTranslated ? translation! : entry,
    isTranslated,
    hasTranslation: translation !== null,
  }
}

export async function getParentNote(
  subpostId: string,
): Promise<CollectionEntry<'notes'> | null> {
  if (!isSubpost(subpostId)) {
    return null
  }

  if (isSeriesSubpost(subpostId)) {
    const result = await getSeriesEntry(subpostId)
    return result?.kind === 'subpost' ? result.parentEntry : null
  }

  const parentId = getParentId(subpostId)
  const allNotes = await getAllNotes()
  return allNotes.find((note) => note.id === parentId) || null
}

export async function parseAuthors(authorIds: string[] = []) {
  if (!authorIds.length) return []

  const allAuthors = await getAllAuthors()
  const authorMap = new Map(allAuthors.map((author) => [author.id, author]))

  return authorIds.map((id) => {
    const author = authorMap.get(id)
    return {
      id,
      name: author?.data?.name || id,
      avatar: author?.data?.avatar || '/static/logo.png',
      isRegistered: !!author,
    }
  })
}

export async function getNoteById(
  noteId: string,
): Promise<CollectionEntry<'notes'> | null> {
  if (isSeriesParent(noteId)) {
    return (await getSeriesById(noteId))?.parent ?? null
  }

  if (isSeriesEntry(noteId) || isSeriesSubpost(noteId)) {
    return (await getSeriesEntry(noteId))?.entry ?? null
  }

  const allNotes = await getAllNotesAndSubposts()
  return allNotes.find((note) => note.id === noteId) || null
}

export async function getSubpostCount(parentId: string): Promise<number> {
  const subposts = await getSubpostsForParent(parentId)
  return subposts.length
}

// Subposts don't currently have their own translation lookup, so their word
// count is always taken from the original body regardless of locale.
async function getDisplayBody(
  note: CollectionEntry<'notes'>,
  locale: string,
): Promise<string> {
  if (locale !== 'en') return note.body ?? ''
  const translation = await getNoteTranslation(note.id, 'en')
  return translation?.body ?? note.body ?? ''
}

export async function getCombinedReadingTime(
  postId: string,
  locale = defaultLang,
): Promise<string> {
  const note = await getNoteById(postId)
  if (!note) return readingTime(0, locale)

  let totalWords = calculateWordCountFromHtml(
    await getDisplayBody(note, locale),
  )

  if (!isSubpost(postId)) {
    const subposts = await getSubpostsForParent(postId)
    for (const subpost of subposts) {
      totalWords += calculateWordCountFromHtml(
        await getDisplayBody(subpost, locale),
      )
    }
  }

  return readingTime(totalWords, locale)
}

export async function getNoteReadingTime(
  noteId: string,
  locale = defaultLang,
): Promise<string> {
  const note = await getNoteById(noteId)
  if (!note) return readingTime(0, locale)

  const wordCount = calculateWordCountFromHtml(
    await getDisplayBody(note, locale),
  )
  return readingTime(wordCount, locale)
}

export type TOCHeading = {
  slug: string
  text: string
  depth: number
  isSubpostTitle?: boolean
}

export type TOCSection = {
  type: 'parent' | 'subpost'
  title: string
  headings: TOCHeading[]
  subpostId?: string
}
