import { net, session } from 'electron';
import Store from 'electron-store';
import type { StoreSchema, ApiResponse, UploadFilePayload } from '../types';

const BASE_URL = 'https://gemini.google.com';
const UPLOAD_URL = 'https://push.clients6.google.com';

// Required Google session cookies for authentication
const REQUIRED_COOKIES = ['__Secure-1PSID', '__Secure-3PSID', 'SAPISID'];

// Store instance
const store = new Store<StoreSchema>() as Store<StoreSchema> & {
  get<K extends keyof StoreSchema>(key: K): StoreSchema[K];
  set<K extends keyof StoreSchema>(key: K, value: StoreSchema[K]): void;
  clear(): void;
};

// Request ID counter for Gemini API
let reqIdCounter = Math.floor(Math.random() * 100000);

function getNextReqId(): number {
  reqIdCounter += 100000;
  return reqIdCounter;
}

// Check if we have valid Google session cookies
export async function isAuthenticated(): Promise<boolean> {
  const cookies = await session.defaultSession.cookies.get({ domain: '.google.com' });
  const hasRequiredCookies = REQUIRED_COOKIES.every(name =>
    cookies.some(c => c.name === name && c.value)
  );

  // Also check if we have extracted tokens
  const csrfToken = store.get('csrfToken');
  const buildVersion = store.get('buildVersion');

  return hasRequiredCookies && !!csrfToken && !!buildVersion;
}

// Get stored session tokens for API requests
export function getSessionTokens(): { csrfToken: string; buildVersion: string; frontendSessionId: string } | null {
  const csrfToken = store.get('csrfToken');
  const buildVersion = store.get('buildVersion');
  const frontendSessionId = store.get('frontendSessionId');

  if (!csrfToken || !buildVersion) return null;
  return { csrfToken, buildVersion, frontendSessionId: frontendSessionId || '-1' };
}

// Extract tokens from Gemini page (called after login)
export async function extractGeminiTokens(webContents: Electron.WebContents): Promise<{
  csrfToken: string;
  buildVersion: string;
}> {
  const result = await webContents.executeJavaScript(`
    (function() {
      let csrfToken = null;
      let buildVersion = null;
      
      const scripts = document.querySelectorAll('script');
      for (let script of scripts) {
        const text = script.textContent || '';
        
        // Extract SNlM0e CSRF token
        const csrfMatch = text.match(/"SNlM0e":"([^"]+)"/);
        if (csrfMatch) csrfToken = csrfMatch[1];
        
        // Extract build version
        const blMatch = text.match(/boq_assistant-bard-web-server_[\\d._a-z]+/i);
        if (blMatch) buildVersion = blMatch[0];
      }
      
      return { csrfToken, buildVersion };
    })()
  `);

  if (!result.csrfToken) throw new Error('Failed to extract CSRF token');
  if (!result.buildVersion) throw new Error('Failed to extract build version');

  // Store tokens
  store.set('csrfToken', result.csrfToken);
  store.set('buildVersion', result.buildVersion);
  store.set('frontendSessionId', String(-Math.floor(Math.random() * 1e9)));

  console.log('[Auth] Stored tokens - CSRF:', result.csrfToken.substring(0, 20) + '...', 'Build:', result.buildVersion);

  return result;
}

// Check if we have Google session cookies (without requiring tokens)
export async function hasGoogleSession(): Promise<boolean> {
  const cookies = await session.defaultSession.cookies.get({ domain: '.google.com' });
  return REQUIRED_COOKIES.every(name =>
    cookies.some(c => c.name === name && c.value)
  );
}

// Convert various binary inputs to a Node.js Buffer
function toBuffer(data: UploadFilePayload['data']): Buffer {
  if (Buffer.isBuffer(data)) return data;
  if (data instanceof ArrayBuffer) return Buffer.from(new Uint8Array(data));
  if (data instanceof Uint8Array) return Buffer.from(data);
  return Buffer.from(data);
}

// Set common headers for Gemini requests
function setCommonHeaders(request: Electron.ClientRequest): void {
  request.setHeader('Content-Type', 'application/x-www-form-urlencoded;charset=UTF-8');
  request.setHeader('Origin', BASE_URL);
  request.setHeader('X-Same-Domain', '1');
  request.setHeader('User-Agent', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
}

// Build the f.req payload for a message
function buildMessagePayload(
  message: string,
  conversationId?: string,
  responseId?: string,
  fileRefs?: Array<{ path: string; mimeType: string; filename: string }>
): string {
  // Build message array
  // Format: [message, 0, null, attachments, null, null, 0]
  const messageArray: unknown[] = [message, 0, null];

  // Add file attachments if present
  if (fileRefs && fileRefs.length > 0) {
    const attachments = fileRefs.map(file => [
      [[file.path, 1, null, file.mimeType]],
      file.filename,
      null, null, null, null, null, null, [0]
    ]);
    messageArray.push(attachments);
  } else {
    messageArray.push(null);
  }

  messageArray.push(null, null, 0);

  // Build conversation context
  // For new conversations, we don't include conversation/response IDs
  // For existing conversations, we include them in the context
  let contextArray: unknown[];
  if (conversationId && responseId) {
    contextArray = [conversationId, responseId];
  } else {
    contextArray = [];
  }

  // Build the full f.req structure
  // [[message_array], [language], [context, session_data...], ...]
  const innerPayload = JSON.stringify([
    messageArray,
    ['en'],
    contextArray,
    null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null,
    null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null
  ]);

  const outerPayload = JSON.stringify([null, innerPayload]);
  return `f.req=${encodeURIComponent(outerPayload)}&at=${encodeURIComponent(store.get('csrfToken') || '')}`;
}

// Parse Gemini's streaming response format
// Returns extracted text and IDs from the response
export interface GeminiParsedChunk {
  text?: string;
  conversationId?: string;
  responseId?: string;
  title?: string;
  isComplete?: boolean;
}

function parseGeminiChunk(rawData: string): GeminiParsedChunk[] {
  const results: GeminiParsedChunk[] = [];

  // Split by line and process each chunk
  const lines = rawData.split('\n');
  let currentChunk = '';

  for (const line of lines) {
    // Skip XSSI prefix
    if (line.startsWith(")]}'")) continue;

    // Skip length indicators (just numbers)
    if (/^\d+$/.test(line.trim())) continue;

    if (line.trim()) {
      currentChunk += line;
    }
  }

  if (!currentChunk) return results;

  try {
    const parsed = JSON.parse(currentChunk);

    // Iterate through the wrapped responses
    if (Array.isArray(parsed)) {
      for (const wrapper of parsed) {
        // Each wrapper is ["wrb.fr", null, "<escaped JSON>", ...]
        if (Array.isArray(wrapper) && wrapper[0] === 'wrb.fr' && wrapper[2]) {
          try {
            const inner = JSON.parse(wrapper[2]);
            const result: GeminiParsedChunk = {};

            // Extract conversation and response IDs
            // Format: [null, ["c_xxx", "r_xxx"]]
            if (Array.isArray(inner) && Array.isArray(inner[0])) {
              const ids = inner[0];
              if (Array.isArray(ids) && ids.length >= 2) {
                if (typeof ids[0] === 'string' && ids[0].startsWith('c_')) {
                  result.conversationId = ids[0];
                }
                if (typeof ids[1] === 'string' && ids[1].startsWith('r_')) {
                  result.responseId = ids[1];
                }
              }
            }

            // Try to extract text from various possible locations
            // The text location can vary based on response type
            const findText = (obj: unknown, depth = 0): string | null => {
              if (depth > 10) return null;
              if (typeof obj === 'string' && obj.length > 0 && !obj.startsWith('c_') && !obj.startsWith('r_')) {
                // Skip IDs and very short strings
                if (obj.length > 20) return obj;
              }
              if (Array.isArray(obj)) {
                for (const item of obj) {
                  const found = findText(item, depth + 1);
                  if (found) return found;
                }
              }
              return null;
            };

            // Look for response text in common locations
            if (Array.isArray(inner) && inner[4]) {
              // Try inner[4][0][0] for response text
              const textCandidate = inner[4]?.[0]?.[0];
              if (typeof textCandidate === 'string') {
                result.text = textCandidate;
              }
            }

            // Fallback: search for longest string
            if (!result.text) {
              const foundText = findText(inner);
              if (foundText) result.text = foundText;
            }

            // Check for title in response
            // Title is often at inner[...][10][0] or similar
            if (Array.isArray(inner)) {
              const titleArray = inner.find((item: unknown) =>
                Array.isArray(item) && item.length === 1 && typeof item[0] === 'string'
              );
              if (titleArray && titleArray[0]?.length < 100) {
                result.title = titleArray[0];
              }
            }

            if (result.conversationId || result.responseId || result.text || result.title) {
              results.push(result);
            }
          } catch {
            // Inner JSON parse failed, skip
          }
        }
      }
    }
  } catch {
    // Outer JSON parse failed - might be incomplete chunk
  }

  return results;
}

// Make authenticated request using Electron net (includes session cookies)
export async function makeRequest(
  url: string,
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' = 'GET',
  body?: string
): Promise<ApiResponse> {
  return new Promise((resolve, reject) => {
    const request = net.request({
      url,
      method,
      useSessionCookies: true,
    });

    setCommonHeaders(request);

    let responseData = '';
    let statusCode = 0;

    request.on('response', (response) => {
      statusCode = response.statusCode;

      response.on('data', (chunk) => {
        responseData += chunk.toString();
      });

      response.on('end', () => {
        // Strip XSSI prefix if present
        let cleanData = responseData;
        if (cleanData.startsWith(")]}'")) {
          cleanData = cleanData.substring(cleanData.indexOf('\n') + 1);
        }

        try {
          const data = cleanData ? JSON.parse(cleanData) : null;
          resolve({ status: statusCode, data });
        } catch {
          resolve({ status: statusCode, data: cleanData });
        }
      });
    });

    request.on('error', (error) => {
      reject(error);
    });

    if (body) {
      request.write(body);
    }
    request.end();
  });
}

// Gemini file reference for uploads
export interface GeminiFileRef {
  path: string;        // /contrib_service/ttl_1d/...
  mimeType: string;    // image/png, application/pdf, etc.
  filename: string;    // Original filename
}

// Upload a file to Gemini's storage
export async function uploadFile(file: UploadFilePayload): Promise<GeminiFileRef> {
  const tokens = getSessionTokens();
  if (!tokens) {
    throw new Error('Not authenticated');
  }

  const fileBuffer = toBuffer(file.data);
  const sessionId = `${Date.now()}-${Math.random().toString(36).substring(7)}`;

  // Step 1: Initialize upload
  const initResponse = await new Promise<string>((resolve, reject) => {
    const request = net.request({
      url: `${UPLOAD_URL}/upload/`,
      method: 'POST',
      useSessionCookies: true,
    });

    request.setHeader('Content-Type', 'application/x-www-form-urlencoded;charset=UTF-8');
    request.setHeader('Origin', BASE_URL);
    request.setHeader('push-id', `feeds/${sessionId}`);
    request.setHeader('x-goog-upload-command', 'start');
    request.setHeader('x-goog-upload-header-content-length', String(fileBuffer.length));
    request.setHeader('x-goog-upload-protocol', 'resumable');
    request.setHeader('x-tenant-id', 'bard-storage');

    let uploadUrl = '';

    request.on('response', (response) => {
      // The upload URL comes from the response header
      uploadUrl = response.headers['x-goog-upload-url'] as string || '';

      response.on('data', () => { /* consume */ });
      response.on('end', () => {
        if (uploadUrl) {
          resolve(uploadUrl);
        } else {
          reject(new Error('No upload URL in response'));
        }
      });
    });

    request.on('error', reject);
    request.write(`File name: ${file.name}`);
    request.end();
  });

  // Step 2: Upload file data
  const filePath = await new Promise<string>((resolve, reject) => {
    const request = net.request({
      url: initResponse,
      method: 'POST',
      useSessionCookies: true,
    });

    request.setHeader('Content-Type', file.type || 'application/octet-stream');
    request.setHeader('x-goog-upload-command', 'upload, finalize');
    request.setHeader('x-goog-upload-offset', '0');

    let responseData = '';

    request.on('response', (response) => {
      response.on('data', (chunk) => {
        responseData += chunk.toString();
      });

      response.on('end', () => {
        if (response.statusCode === 200 && responseData) {
          resolve(responseData.trim());
        } else {
          reject(new Error(`Upload failed: ${response.statusCode} - ${responseData}`));
        }
      });
    });

    request.on('error', reject);
    request.write(fileBuffer);
    request.end();
  });

  console.log(`[API] Uploaded file: ${file.name} -> ${filePath}`);

  return {
    path: filePath,
    mimeType: file.type || 'application/octet-stream',
    filename: file.name
  };
}

// Stream response for chat completion
export async function streamCompletion(
  conversationId: string | null,
  responseId: string | null,
  prompt: string,
  onData: (chunk: GeminiParsedChunk) => void,
  options: {
    files?: GeminiFileRef[];
  } = {}
): Promise<{ conversationId: string; responseId: string; text: string }> {
  const tokens = getSessionTokens();
  if (!tokens) {
    throw new Error('Not authenticated');
  }

  const url = `${BASE_URL}/_/BardChatUi/data/assistant.lamda.BardFrontendService/StreamGenerate?bl=${tokens.buildVersion}&f.sid=${tokens.frontendSessionId}&hl=en&_reqid=${getNextReqId()}&rt=c`;

  const body = buildMessagePayload(
    prompt,
    conversationId || undefined,
    responseId || undefined,
    options.files
  );

  return new Promise((resolve, reject) => {
    const request = net.request({
      url,
      method: 'POST',
      useSessionCookies: true,
    });

    setCommonHeaders(request);

    let fullText = '';
    let newConversationId = conversationId || '';
    let newResponseId = responseId || '';
    let buffer = '';

    request.on('response', (response) => {
      if (response.statusCode !== 200) {
        let errorData = '';
        response.on('data', (chunk) => { errorData += chunk.toString(); });
        response.on('end', () => {
          reject(new Error(`StreamGenerate failed: ${response.statusCode} - ${errorData}`));
        });
        return;
      }

      response.on('data', (chunk) => {
        buffer += chunk.toString();

        // Try to parse accumulated buffer
        const chunks = parseGeminiChunk(buffer);
        for (const parsed of chunks) {
          if (parsed.conversationId) newConversationId = parsed.conversationId;
          if (parsed.responseId) newResponseId = parsed.responseId;
          if (parsed.text) fullText = parsed.text;

          onData(parsed);
        }
      });

      response.on('end', () => {
        // Final parse of any remaining buffer
        const finalChunks = parseGeminiChunk(buffer);
        for (const parsed of finalChunks) {
          if (parsed.conversationId) newConversationId = parsed.conversationId;
          if (parsed.responseId) newResponseId = parsed.responseId;
          if (parsed.text && parsed.text.length > fullText.length) {
            fullText = parsed.text;
          }
        }

        resolve({
          conversationId: newConversationId,
          responseId: newResponseId,
          text: fullText
        });
      });

      response.on('error', reject);
    });

    request.on('error', reject);
    request.write(body);
    request.end();
  });
}

// Get conversation history using MaZiqc RPC
export async function getConversationHistory(): Promise<Array<{
  id: string;
  title: string;
  timestamp: number;
}>> {
  const tokens = getSessionTokens();
  if (!tokens) {
    throw new Error('Not authenticated');
  }

  const url = `${BASE_URL}/_/BardChatUi/data/batchexecute?rpcids=MaZiqc&bl=${tokens.buildVersion}&f.sid=${tokens.frontendSessionId}&_reqid=${getNextReqId()}`;

  const body = `f.req=${encodeURIComponent(JSON.stringify([[['MaZiqc', '[]', null, 'generic']]]))}` +
    `&at=${encodeURIComponent(tokens.csrfToken)}`;

  const result = await makeRequest(url, 'POST', body);

  if (result.status !== 200) {
    throw new Error(`Failed to get conversation history: ${result.status}`);
  }

  const conversations: Array<{ id: string; title: string; timestamp: number }> = [];

  try {
    // Parse the nested response structure
    const data = result.data;
    if (Array.isArray(data)) {
      for (const wrapper of data) {
        if (Array.isArray(wrapper) && wrapper[0] === 'wrb.fr' && wrapper[1] === 'MaZiqc' && wrapper[2]) {
          const inner = JSON.parse(wrapper[2]);
          // inner should be an array of conversation arrays
          if (Array.isArray(inner)) {
            for (const conv of inner) {
              if (Array.isArray(conv) && conv[0] && typeof conv[0] === 'string' && conv[0].startsWith('c_')) {
                conversations.push({
                  id: conv[0],
                  title: conv[1] || 'Untitled',
                  timestamp: Array.isArray(conv[5]) ? conv[5][0] * 1000 : Date.now()
                });
              }
            }
          }
        }
      }
    }
  } catch (err) {
    console.error('[API] Failed to parse conversation history:', err);
  }

  return conversations;
}

// Model selection - switch between Fast/Thinking/Pro modes
export type GeminiModel = 'fast' | 'thinking' | 'pro';

const MODEL_IDS: Record<GeminiModel, string> = {
  fast: '56fdd199312815e2',
  thinking: 'e051ce1aa80aa576',
  pro: 'e6fa609c3fa255c0'
};

export async function selectModel(model: GeminiModel): Promise<boolean> {
  const tokens = getSessionTokens();
  if (!tokens) {
    throw new Error('Not authenticated');
  }

  const modeId = MODEL_IDS[model];
  const url = `${BASE_URL}/_/BardChatUi/data/batchexecute?rpcids=L5adhe&bl=${tokens.buildVersion}&f.sid=${tokens.frontendSessionId}&_reqid=${getNextReqId()}&rt=c`;

  // Build the 99-null payload with mode ID at position 99
  const nulls = new Array(99).fill(null);
  const payload = [...nulls, modeId];
  const innerPayload = JSON.stringify([payload, [['last_selected_mode_id_on_web']]]);

  const body = `f.req=${encodeURIComponent(JSON.stringify([[['L5adhe', innerPayload, null, 'generic']]]))}` +
    `&at=${encodeURIComponent(tokens.csrfToken)}`;

  const result = await makeRequest(url, 'POST', body);

  if (result.status !== 200) {
    console.error('[API] Model selection failed:', result.status);
    return false;
  }

  console.log(`[API] Switched to ${model} model`);
  return true;
}

// Export store and BASE_URL for use in other modules
export { store, BASE_URL };
