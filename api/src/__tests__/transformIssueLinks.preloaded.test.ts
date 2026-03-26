import { describe, it, expect, beforeEach, vi } from 'vitest';

// Mock pool before importing the module
const { mockPoolQuery } = vi.hoisted(() => ({
  mockPoolQuery: vi.fn(),
}));

vi.mock('../db/client.js', () => ({
  pool: {
    query: mockPoolQuery,
  },
}));

import { transformIssueLinks } from '../utils/transformIssueLinks.js';

describe('transformIssueLinks with preloadedIssueMap', () => {
  const workspaceId = 'ws-preloaded-test';

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('uses provided preloadedIssueMap and does not query the DB', async () => {
    const content = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'See #42 for details' }],
        },
      ],
    };

    const preloaded = new Map<number, { id: string; ticket_number: number }>([
      [42, { id: 'issue-uuid-42', ticket_number: 42 }],
    ]);

    const result = (await transformIssueLinks(content, workspaceId, preloaded)) as any;

    // Should not call the database when preloaded map is provided
    expect(mockPoolQuery).not.toHaveBeenCalled();

    const paragraph = result.content[0];
    const paragraphContent = paragraph.content;

    // Expect the #42 to be transformed into a link using the preloaded id
    expect(paragraphContent).toHaveLength(3);
    expect(paragraphContent[1].text).toBe('#42');
    expect(paragraphContent[1].marks).toBeDefined();
    expect(paragraphContent[1].marks[0].attrs.href).toBe('/issues/issue-uuid-42');
  });

  it('returns unchanged content when preloadedIssueMap has no matching tickets and does not query DB', async () => {
    const content = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'Refer to #99' }],
        },
      ],
    };

    const preloaded = new Map<number, { id: string; ticket_number: number }>();

    const result = await transformIssueLinks(content, workspaceId, preloaded);

    // No DB query should be made because preloaded map was supplied
    expect(mockPoolQuery).not.toHaveBeenCalled();

    // When no matching issues in the preloaded map, function returns the original content
    expect(result).toEqual(content);
  });
});
