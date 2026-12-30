import { cleanDescription, cleanTags, cleanRedTags, validateAndCleanBlocks, isUploadedImageUrl, MAX_TITLE_LENGTH, MAX_URL_LENGTH } from './validation';

export const MAX_DRAFTS = 50;

// Cleans an unfinished piece. Unlike publishing, an empty title is fine.
export function cleanDraft(body: any) {
  const data = body?.data ?? {};
  const blocks = validateAndCleanBlocks(data.blocks);
  if (!blocks.ok) return { ok: false as const, error: blocks.error };
  return {
    ok: true as const,
    title: typeof body?.title === 'string' ? body.title.slice(0, MAX_TITLE_LENGTH) : '',
    data: {
      description: cleanDescription(data.description) ?? '',
      tags: cleanTags(data.tags),
      redTags: cleanRedTags(data.redTags),
      blocks: blocks.blocks ?? [],
      avUrl: typeof data.avUrl === 'string' ? data.avUrl.slice(0, MAX_URL_LENGTH) : '',
      thumbnail: isUploadedImageUrl(data.thumbnail) ? data.thumbnail : null,
      issueId: typeof data.issueId === 'string' ? data.issueId.slice(0, 50) : '',
      format: data.format === 'AV' ? 'AV' : 'ARTICLE',
    },
  };
}
