import type { ContentBlock, Step, GeminiParsedChunk } from '../types';

// Event callbacks for stream processing
export interface StreamCallbacks {
  onMessageStart?: (conversationId: string, responseId: string) => void;
  onTextDelta?: (text: string, fullText: string) => void;
  onThinkingDelta?: (thinking: string) => void;
  onConversationId?: (conversationId: string) => void;
  onResponseId?: (responseId: string) => void;
  onTitle?: (title: string) => void;
  onComplete?: (fullText: string, conversationId: string, responseId: string) => void;
}

// Stream parser state for Gemini responses
export interface StreamState {
  fullResponse: string;
  conversationId: string;
  responseId: string;
  title: string;
  buffer: string;
  xssiStripped: boolean;
  contentBlocks: Map<number, ContentBlock>;
}

// Create initial state for a new stream
export function createStreamState(): StreamState {
  return {
    fullResponse: '',
    conversationId: '',
    responseId: '',
    title: '',
    buffer: '',
    xssiStripped: false,
    contentBlocks: new Map()
  };
}

// Build steps array from content blocks for timeline display
// Simplified for Gemini since it doesn't have the same block structure as Claude
export function buildSteps(contentBlocks: Map<number, ContentBlock>): Step[] {
  const steps: Step[] = [];

  const sortedBlocks = Array.from(contentBlocks.entries())
    .sort((a, b) => a[0] - b[0]);

  for (const [idx, block] of sortedBlocks) {
    if (block.type === 'thinking' && (block.thinking || block.thinkingText)) {
      steps.push({
        type: 'thinking',
        index: idx,
        thinkingText: block.thinking || block.thinkingText,
        thinkingSummary: block.thinkingSummary
      });
    } else if (block.type === 'text' && block.text) {
      steps.push({
        type: 'text',
        index: idx,
        text: block.text
      });
    }
  }

  return steps;
}

/**
 * Parse Gemini's streaming response format.
 * 
 * Format:
 * 1. XSSI prefix: )]}'
 * 2. Length-prefixed chunks: <length>\n[[JSON array content]]
 * 3. Data wrapped in: [["wrb.fr", null, "<escaped JSON>"]]
 */
export function parseGeminiStream(
  rawData: string,
  state: StreamState,
  callbacks: StreamCallbacks
): GeminiParsedChunk[] {
  const results: GeminiParsedChunk[] = [];

  // Add new data to buffer
  state.buffer += rawData;

  // Strip XSSI prefix if present and not already stripped
  if (!state.xssiStripped && state.buffer.startsWith(")]}'")) {
    const newlineIndex = state.buffer.indexOf('\n');
    if (newlineIndex !== -1) {
      state.buffer = state.buffer.substring(newlineIndex + 1);
      state.xssiStripped = true;
    }
  }

  // Process complete chunks from buffer
  // Format: <length>\n<json_content>
  while (state.buffer.length > 0) {
    const newlineIndex = state.buffer.indexOf('\n');
    if (newlineIndex === -1) break;

    const lengthStr = state.buffer.substring(0, newlineIndex).trim();

    // Check if this is a length indicator (just digits)
    if (!/^\d+$/.test(lengthStr)) {
      // Not a length indicator, try to parse as JSON directly
      const jsonResult = tryParseJsonLine(state.buffer.substring(0, newlineIndex), state, callbacks);
      if (jsonResult) results.push(...jsonResult);
      state.buffer = state.buffer.substring(newlineIndex + 1);
      continue;
    }

    const chunkLength = parseInt(lengthStr, 10);
    const dataStart = newlineIndex + 1;

    // Check if we have enough data for this chunk
    if (state.buffer.length < dataStart + chunkLength) {
      break; // Wait for more data
    }

    const chunkData = state.buffer.substring(dataStart, dataStart + chunkLength);
    state.buffer = state.buffer.substring(dataStart + chunkLength);

    // Parse the chunk
    const parsed = parseGeminiChunkData(chunkData, state, callbacks);
    if (parsed.length > 0) {
      results.push(...parsed);
    }
  }

  return results;
}

/**
 * Try to parse a line as JSON directly
 */
function tryParseJsonLine(
  line: string,
  state: StreamState,
  callbacks: StreamCallbacks
): GeminiParsedChunk[] | null {
  if (!line.trim().startsWith('[')) return null;

  try {
    return parseWrbFrArray(JSON.parse(line), state, callbacks);
  } catch {
    return null;
  }
}

/**
 * Parse a single chunk of Gemini response data
 */
function parseGeminiChunkData(
  chunkData: string,
  state: StreamState,
  callbacks: StreamCallbacks
): GeminiParsedChunk[] {
  const results: GeminiParsedChunk[] = [];

  try {
    const parsed = JSON.parse(chunkData);
    return parseWrbFrArray(parsed, state, callbacks);
  } catch {
    // JSON parse failed - might be incomplete or invalid
    return results;
  }
}

/**
 * Parse the wrb.fr wrapped array structure
 */
function parseWrbFrArray(
  parsed: unknown,
  state: StreamState,
  callbacks: StreamCallbacks
): GeminiParsedChunk[] {
  const results: GeminiParsedChunk[] = [];

  if (!Array.isArray(parsed)) return results;

  for (const wrapper of parsed) {
    // Each wrapper is ["wrb.fr", null, "<escaped JSON>", ...]
    if (!Array.isArray(wrapper)) continue;
    if (wrapper[0] !== 'wrb.fr') continue;
    if (!wrapper[2]) continue;

    try {
      const inner = JSON.parse(wrapper[2]);
      const result = extractFromInnerPayload(inner, state, callbacks);
      if (result) {
        results.push(result);
      }
    } catch {
      // Inner JSON parse failed
    }
  }

  return results;
}

/**
 * Extract useful data from the inner payload
 */
function extractFromInnerPayload(
  inner: unknown,
  state: StreamState,
  callbacks: StreamCallbacks
): GeminiParsedChunk | null {
  const result: GeminiParsedChunk = {};

  if (!Array.isArray(inner)) return null;

  // Extract conversation and response IDs
  // Common formats:
  // [null, ["c_xxx", "r_xxx"]] - IDs only
  // [[["c_xxx", "r_xxx"]], ...] - Full response with IDs at start
  // [null, [null, "r_xxx"]] - Response ID only (first chunk)
  // [null, ["c_xxx", "r_xxx"]] - Both IDs (second chunk)

  // Try to find IDs in various locations
  const findIds = (obj: unknown, depth = 0): { convId?: string; respId?: string } => {
    if (depth > 5) return {};

    if (Array.isArray(obj)) {
      // Check if this array contains IDs directly
      if (obj.length >= 2) {
        const first = obj[0];
        const second = obj[1];

        // ["c_xxx", "r_xxx"] or [null, "r_xxx"]
        if (typeof first === 'string' && first.startsWith('c_')) {
          return { convId: first, respId: typeof second === 'string' && second.startsWith('r_') ? second : undefined };
        }
        if (first === null && typeof second === 'string' && second.startsWith('r_')) {
          return { respId: second };
        }
      }

      // Recurse into array elements
      for (const item of obj) {
        const found = findIds(item, depth + 1);
        if (found.convId || found.respId) return found;
      }
    }

    return {};
  };

  const ids = findIds(inner);

  if (ids.convId) {
    result.conversationId = ids.convId;
    if (!state.conversationId) {
      state.conversationId = ids.convId;
      callbacks.onConversationId?.(ids.convId);
    }
  }

  if (ids.respId) {
    result.responseId = ids.respId;
    if (!state.responseId) {
      state.responseId = ids.respId;
      callbacks.onResponseId?.(ids.respId);
      if (state.conversationId) {
        callbacks.onMessageStart?.(state.conversationId, ids.respId);
      }
    }
  }

  // Extract text from response
  // The text is often deeply nested. Common locations:
  // inner[4][0][0] - Main response text
  // inner[4][0][1][0] - Alternative location
  const extractText = (obj: unknown, depth = 0): string | null => {
    if (depth > 10) return null;

    if (typeof obj === 'string') {
      // Skip IDs and very short strings
      if (obj.startsWith('c_') || obj.startsWith('r_')) return null;
      // Look for substantial text (likely the response)
      if (obj.length > 20 && !obj.includes('boq_assistant')) {
        return obj;
      }
    }

    if (Array.isArray(obj)) {
      // Check if this looks like a text content array
      // Often the text is at index 0 of a small array
      for (const item of obj) {
        const found = extractText(item, depth + 1);
        if (found) return found;
      }
    }

    return null;
  };

  // Try specific known locations first
  let text: string | null = null;

  // inner[4][0][0] - Common location for response text
  if (Array.isArray(inner[4]) && Array.isArray(inner[4][0])) {
    const candidate = inner[4][0][0];
    if (typeof candidate === 'string' && candidate.length > 0) {
      text = candidate;
    }
  }

  // Fallback to searching
  if (!text) {
    text = extractText(inner);
  }

  if (text) {
    result.text = text;

    // Calculate delta (new text since last update)
    if (text.length > state.fullResponse.length) {
      const delta = text.substring(state.fullResponse.length);
      state.fullResponse = text;
      callbacks.onTextDelta?.(delta, text);

      // Update content blocks for step building
      let textBlock = state.contentBlocks.get(0);
      if (!textBlock) {
        textBlock = { type: 'text', index: 0, text: '' };
        state.contentBlocks.set(0, textBlock);
      }
      textBlock.text = text;
    }
  }

  // Extract title if present
  // Title is often at inner[...][10][0] or as a single-element array
  const extractTitle = (obj: unknown, depth = 0): string | null => {
    if (depth > 8) return null;

    if (Array.isArray(obj)) {
      // Single-element array with a short string is often a title
      if (obj.length === 1 && typeof obj[0] === 'string' && obj[0].length < 100 && obj[0].length > 2) {
        // Skip things that look like IDs
        if (!obj[0].startsWith('c_') && !obj[0].startsWith('r_') && !obj[0].includes('boq_')) {
          return obj[0];
        }
      }

      // Also check at index 10 which is a common title location
      if (obj.length > 10 && Array.isArray(obj[10]) && typeof obj[10][0] === 'string') {
        return obj[10][0];
      }

      // Recurse
      for (let i = 0; i < obj.length && i < 15; i++) {
        const found = extractTitle(obj[i], depth + 1);
        if (found) return found;
      }
    }

    return null;
  };

  const title = extractTitle(inner);
  if (title && !state.title) {
    result.title = title;
    state.title = title;
    callbacks.onTitle?.(title);
  }

  // Return result if we found anything useful
  if (result.conversationId || result.responseId || result.text || result.title) {
    return result;
  }

  return null;
}

/**
 * Process a raw data chunk from the stream (main entry point)
 */
export function processStreamChunk(
  chunk: string,
  state: StreamState,
  callbacks: StreamCallbacks
): void {
  parseGeminiStream(chunk, state, callbacks);
}

/**
 * Finalize the stream and call completion callback
 */
export function finalizeStream(
  state: StreamState,
  callbacks: StreamCallbacks
): void {
  // Process any remaining buffer
  if (state.buffer.trim()) {
    parseGeminiStream('', state, callbacks);
  }

  callbacks.onComplete?.(state.fullResponse, state.conversationId, state.responseId);
}

// Re-export types for compatibility
export type { GeminiParsedChunk };
