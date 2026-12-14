import type { CropSuggestion, LiveCropProfile } from '../types/krishi';
import {
  isBotanicalCropArticle,
  matchLocalCropAliases,
  resolveCropAlias,
  sanitizeExternalUrl,
  scoreCropCandidate,
} from '../utils/agronomy';

interface WikiSummaryResponse {
  title?: string;
  extract?: string;
  description?: string;
  thumbnail?: {
    source?: string;
  };
  content_urls?: {
    desktop?: {
      page?: string;
    };
  };
}

interface WikiSearchResponse {
  query?: {
    search?: Array<{
      title?: string;
      snippet?: string;
    }>;
  };
}

function stripHtmlTags(input: string): string {
  return input.replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&amp;/g, '&').trim();
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit & { signal?: AbortSignal } = {},
  timeoutMs = 5500,
): Promise<Response> {
  const controller = new AbortController();
  const timer = globalThis.setTimeout(() => controller.abort(), timeoutMs);
  const onParentAbort = () => controller.abort();
  options.signal?.addEventListener('abort', onParentAbort, { once: true });
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    globalThis.clearTimeout(timer);
    options.signal?.removeEventListener('abort', onParentAbort);
  }
}

export async function searchCropSuggestions(
  query: string,
  signal?: AbortSignal,
): Promise<CropSuggestion[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  const aliasMatches: CropSuggestion[] = matchLocalCropAliases(trimmed).map((entry) => {
    const matchedAlias = entry.aliases.find(
      (a) =>
        a.toLowerCase().includes(trimmed.toLowerCase()) &&
        a.toLowerCase() !== entry.canonical.toLowerCase(),
    );
    return {
      title: entry.canonical,
      canonicalName: entry.canonical,
      localAlias: matchedAlias
        ? matchedAlias.charAt(0).toUpperCase() + matchedAlias.slice(1)
        : undefined,
      description: entry.category,
      source: 'alias',
    };
  });

  const resolved = resolveCropAlias(trimmed);
  const searchTerm = resolved.matchedAlias ? resolved.canonicalName : trimmed;

  try {
    // Query both Wikipedia OpenSearch and a botanically scoped Wikipedia search in parallel
    const openSearchUrl = `https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(
      searchTerm,
    )}&limit=6&format=json&origin=*`;
    const botanicalSearchUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
      `${searchTerm} (plant OR crop OR fruit OR vegetable OR grain OR spice OR herb)`,
    )}&srlimit=6&format=json&origin=*`;

    const [openRes, botRes] = await Promise.allSettled([
      fetchWithTimeout(openSearchUrl, { signal }, 4000),
      fetchWithTimeout(botanicalSearchUrl, { signal }, 4000),
    ]);

    const rawCandidates: Array<{ title: string; description: string }> = [];

    if (botRes.status === 'fulfilled' && botRes.value.ok) {
      const botData = (await botRes.value.json()) as WikiSearchResponse;
      for (const item of botData.query?.search ?? []) {
        if (!item.title) continue;
        rawCandidates.push({
          title: item.title,
          description: stripHtmlTags(item.snippet || '').slice(0, 110),
        });
      }
    }

    if (openRes.status === 'fulfilled' && openRes.value.ok) {
      const payload = (await openRes.value.json()) as [string, string[], string[], string[]];
      const titles = Array.isArray(payload[1]) ? payload[1] : [];
      const descriptions = Array.isArray(payload[2]) ? payload[2] : [];
      titles.forEach((title, idx) => {
        if (!title) return;
        rawCandidates.push({
          title,
          description: descriptions[idx] || '',
        });
      });
    }

    const existingKeys = new Set(aliasMatches.map((m) => m.canonicalName.toLowerCase()));
    const botanicalTitles = new Map<string, string>();
    for (const c of rawCandidates) {
      if (c.description.trim().length > 0 && isBotanicalCropArticle(c.title, c.description)) {
        const key = c.title.toLowerCase();
        if (!botanicalTitles.has(key)) {
          botanicalTitles.set(key, c.description);
        }
      }
    }

    const rankedWiki = rawCandidates
      .map((c) => {
        const key = c.title.toLowerCase();
        const enrichedDesc = c.description.trim() || botanicalTitles.get(key) || '';
        return { title: c.title, description: enrichedDesc };
      })
      .filter((c) => {
        const key = c.title.toLowerCase();
        if (existingKeys.has(key)) return false;
        // OpenSearch returns empty descriptions; require either a verified botanical snippet
        // or a botanical keyword directly in the title so non-crop topics (e.g. Apple Watch,
        // Christina Applegate, Apple II) never slip into the dropdown.
        const hasEvidence =
          c.description.length > 0
            ? isBotanicalCropArticle(c.title, c.description)
            : isBotanicalCropArticle(c.title, `${c.title} ${c.title}`) &&
              /\b(plant|crop|fruit|vegetable|grain|spice|herb|tree|berry|melon|gourd|bean|pea|nut|seed|grass|millet|rice|wheat|corn|maize|palm|citrus|pepper|chili|mint|basil|tea|coffee|cocoa)\b/i.test(
                c.title,
              );
        if (!hasEvidence) return false;
        existingKeys.add(key);
        return true;
      })
      .map((c) => ({
        ...c,
        score: scoreCropCandidate(searchTerm, c.title, c.description),
      }))
      .filter((c) => c.score >= 30)
      .sort((a, b) => b.score - a.score)
      .map<CropSuggestion>((c) => ({
        title: c.title,
        canonicalName: c.title,
        description: c.description || 'Botanical crop profile',
        source: 'wikipedia',
      }));

    return [...aliasMatches, ...rankedWiki].slice(0, 6);
  } catch {
    return aliasMatches;
  }
}

async function fetchWikiRestSummary(
  pageTitle: string,
  signal?: AbortSignal,
): Promise<WikiSummaryResponse | null> {
  const encoded = encodeURIComponent(pageTitle.replace(/\s+/g, '_'));
  const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encoded}`;
  const response = await fetchWithTimeout(url, {
    signal,
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) return null;
  const data = (await response.json()) as WikiSummaryResponse;
  if (!data.extract) return null;
  const checkTitle = data.title || pageTitle;
  const checkText = `${data.description || ''} ${data.extract}`;
  if (!isBotanicalCropArticle(checkTitle, checkText)) {
    return null;
  }
  return data;
}

async function fetchWikiBotanicalCandidates(
  cropName: string,
  signal?: AbortSignal,
): Promise<string[]> {
  const srsearch = `${cropName} (plant OR crop OR fruit OR vegetable OR spice OR grain OR herb)`;
  const url = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
    srsearch,
  )}&srlimit=5&format=json&origin=*`;
  const response = await fetchWithTimeout(url, { signal });
  if (!response.ok) return [];
  const data = (await response.json()) as WikiSearchResponse;
  const results = data.query?.search ?? [];

  return results
    .filter((item) => item.title && isBotanicalCropArticle(item.title, stripHtmlTags(item.snippet || '')))
    .sort(
      (a, b) =>
        scoreCropCandidate(cropName, b.title || '', stripHtmlTags(b.snippet || '')) -
        scoreCropCandidate(cropName, a.title || '', stripHtmlTags(a.snippet || '')),
    )
    .map((item) => item.title as string);
}

function truncateSummary(text: string, maxChars = 260): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxChars) return clean;
  const cut = clean.slice(0, maxChars);
  const lastPeriod = cut.lastIndexOf('.');
  if (lastPeriod > 120) return cut.slice(0, lastPeriod + 1);
  return `${cut.trimEnd()}…`;
}

export async function fetchLiveCropProfile(
  rawQuery: string,
  signal?: AbortSignal,
): Promise<LiveCropProfile> {
  const resolved = resolveCropAlias(rawQuery);
  const now = new Date().toISOString();

  try {
    const directSummary = await fetchWikiRestSummary(resolved.wikiTitle, signal);
    if (directSummary) {
      return {
        query: resolved.originalQuery,
        canonicalName: resolved.canonicalName,
        localAlias: resolved.matchedAlias,
        title: directSummary.title || resolved.canonicalName,
        summary: truncateSummary(directSummary.extract || ''),
        thumbnailUrl: sanitizeExternalUrl(directSummary.thumbnail?.source),
        pageUrl: sanitizeExternalUrl(directSummary.content_urls?.desktop?.page),
        category: resolved.category,
        source: 'wikipedia-rest',
        fetchedAt: now,
      };
    }

    // Botanically filtered search fallback so ambiguous names (Kiwi, Date, Mint, etc.) always resolve to plants
    const candidates = await fetchWikiBotanicalCandidates(resolved.canonicalName, signal);
    for (const candidateTitle of candidates.slice(0, 3)) {
      const fallbackSummary = await fetchWikiRestSummary(candidateTitle, signal);
      if (fallbackSummary) {
        return {
          query: resolved.originalQuery,
          canonicalName: resolved.canonicalName,
          localAlias: resolved.matchedAlias,
          title: fallbackSummary.title || candidateTitle,
          summary: truncateSummary(fallbackSummary.extract || ''),
          thumbnailUrl: sanitizeExternalUrl(fallbackSummary.thumbnail?.source),
          pageUrl: sanitizeExternalUrl(fallbackSummary.content_urls?.desktop?.page),
          category: resolved.category,
          source: 'wikipedia-search',
          fetchedAt: now,
        };
      }
    }
  } catch {
    // Graceful inline fallback below
  }

  return {
    query: resolved.originalQuery,
    canonicalName: resolved.canonicalName,
    localAlias: resolved.matchedAlias,
    title: resolved.canonicalName,
    summary: `${resolved.canonicalName} (${resolved.category}) selected for hyperlocal agronomic advisory. Live encyclopedia summary is currently unavailable; recommendations continue using local climate and soil telemetry.`,
    category: resolved.category,
    source: 'fallback',
    fetchedAt: now,
  };
}
