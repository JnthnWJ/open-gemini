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
export function getSessionTokens(): {
  csrfToken: string;
  buildVersion: string;
  frontendSessionId: string;
  sessionHash: string;
  clientUuid: string;
} | null {
  const csrfToken = store.get('csrfToken');
  const buildVersion = store.get('buildVersion');
  const frontendSessionId = store.get('frontendSessionId');
  const sessionHash = store.get('sessionHash');
  const clientUuid = store.get('clientUuid');

  if (!csrfToken || !buildVersion) return null;
  return {
    csrfToken,
    buildVersion,
    frontendSessionId: frontendSessionId || '-1',
    sessionHash: sessionHash || '',
    clientUuid: clientUuid || crypto.randomUUID()
  };
}

// Extract tokens from Gemini page (called after login)
export async function extractGeminiTokens(webContents: Electron.WebContents): Promise<{
  csrfToken: string;
  buildVersion: string;
  sessionHash: string;
  clientUuid: string;
}> {
  const result = await webContents.executeJavaScript(`
    (function() {
      let csrfToken = null;
      let buildVersion = null;
      let sessionHash = null;
      
      const scripts = document.querySelectorAll('script');
      for (let script of scripts) {
        const text = script.textContent || '';
        
        // Extract SNlM0e CSRF token
        const csrfMatch = text.match(/"SNlM0e":"([^"]+)"/);
        if (csrfMatch) csrfToken = csrfMatch[1];
        
        // Extract build version
        const blMatch = text.match(/boq_assistant-bard-web-server_[\\d._a-z]+/i);
        if (blMatch) buildVersion = blMatch[0];
        
        // Extract WIZ_global_data.cfb (session hash)
        // Patterns to try: "cfb":"xxx" or WIZ_global_data.cfb = "xxx"
        const cfbMatch = text.match(/"cfb":"([^"]+)"/);
        if (cfbMatch) sessionHash = cfbMatch[1];
        
        // Also try looking for session hash in x-goog-ext header format references
        const hashMatch = text.match(/\\[1,null,null,null,"([^"]+)",null,null,0/);
        if (hashMatch && !sessionHash) sessionHash = hashMatch[1];
      }
      
      return { csrfToken, buildVersion, sessionHash };
    })()
  `);

  if (!result.csrfToken) throw new Error('Failed to extract CSRF token');
  if (!result.buildVersion) throw new Error('Failed to extract build version');

  // Generate a client UUID if not already stored
  const clientUuid = store.get('clientUuid') || crypto.randomUUID();

  // Store tokens
  store.set('csrfToken', result.csrfToken);
  store.set('buildVersion', result.buildVersion);
  store.set('frontendSessionId', String(-Math.floor(Math.random() * 1e9)));
  store.set('sessionHash', result.sessionHash || '');
  store.set('clientUuid', clientUuid);

  console.log('[Auth] Stored tokens - CSRF:', result.csrfToken.substring(0, 20) + '...', 'Build:', result.buildVersion);
  console.log('[Auth] Session hash:', result.sessionHash ? result.sessionHash.substring(0, 20) + '...' : 'not found');
  console.log('[Auth] Client UUID:', clientUuid);

  return {
    csrfToken: result.csrfToken,
    buildVersion: result.buildVersion,
    sessionHash: result.sessionHash || '',
    clientUuid
  };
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
function setCommonHeaders(
  request: Electron.ClientRequest,
  options?: { modelId?: string; clientUuid?: string }
): void {
  request.setHeader('Content-Type', 'application/x-www-form-urlencoded;charset=UTF-8');
  request.setHeader('Origin', BASE_URL);
  request.setHeader('X-Same-Domain', '1');
  request.setHeader('User-Agent', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36');

  // x-goog-ext-525001261-jspb contains model selection context
  // Format: [1,null,null,null,"<model_id>",null,null,0,[4],null,null,2]
  // Default to Fast model (56fdd199312815e2)
  const modelId = options?.modelId || '56fdd199312815e2';
  const contextHeader = JSON.stringify([1, null, null, null, modelId, null, null, 0, [4], null, null, 2]);
  request.setHeader('x-goog-ext-525001261-jspb', contextHeader);

  // x-goog-ext-525005358-jspb contains client UUID for tracking
  // Format: ["<uuid>",1]
  const uuid = options?.clientUuid || crypto.randomUUID();
  const uuidHeader = JSON.stringify([uuid, 1]);
  request.setHeader('x-goog-ext-525005358-jspb', uuidHeader);

  // Feature flags header
  request.setHeader('x-goog-ext-73010989-jspb', '[0]');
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

  // Split by line and process each JSON chunk separately
  // Format: )]}'  (XSSI prefix)
  //         <length>
  //         [[JSON array]]
  //         <length>
  //         [[JSON array]]
  const lines = rawData.split('\n');

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();

    // Skip XSSI prefix and empty lines
    if (!line || line.startsWith(")]}'")) continue;

    // Skip length indicators (just numbers)
    if (/^\d+$/.test(line)) continue;

    // This should be a JSON array line
    if (!line.startsWith('[[')) continue;

    try {
      const parsed = JSON.parse(line);

      // Iterate through the wrapped responses
      if (Array.isArray(parsed)) {
        for (const wrapper of parsed) {
          // Each wrapper is ["wrb.fr", null, "<escaped JSON>", ...]
          if (Array.isArray(wrapper) && wrapper[0] === 'wrb.fr' && wrapper[2]) {
            try {
              const inner = JSON.parse(wrapper[2]);
              const result: GeminiParsedChunk = {};

              // Extract conversation and response IDs
              // They can be at inner[1] as [convId, respId] OR at inner[0][1] position
              if (Array.isArray(inner)) {
                // Check inner[1] for IDs: [convId, respId]
                if (Array.isArray(inner[1]) && inner[1].length >= 2) {
                  const ids = inner[1];
                  if (typeof ids[0] === 'string' && ids[0].startsWith('c_')) {
                    result.conversationId = ids[0];
                  }
                  if (typeof ids[1] === 'string' && ids[1].startsWith('r_')) {
                    result.responseId = ids[1];
                  }
                }
              }

              // Extract response text - it's typically at inner[4][0][1][0]
              // Format: inner[4] = [[candidateId, [textContent, ...], ...], ...]
              if (Array.isArray(inner) && Array.isArray(inner[4])) {
                const candidates = inner[4];
                if (Array.isArray(candidates[0])) {
                  const candidate = candidates[0];
                  // Text is at candidate[1][0]
                  if (Array.isArray(candidate[1]) && typeof candidate[1][0] === 'string') {
                    result.text = candidate[1][0];
                  }
                }
              }

              // Fallback: search for longest string recursively
              if (!result.text) {
                const findLongestText = (obj: unknown, depth = 0): string | null => {
                  if (depth > 15) return null;

                  let longest: string | null = null;

                  if (typeof obj === 'string' && obj.length > 10) {
                    // Skip IDs and control strings
                    if (!obj.startsWith('c_') && !obj.startsWith('r_') && !obj.startsWith('rc_')) {
                      return obj;
                    }
                  }

                  if (Array.isArray(obj)) {
                    for (const item of obj) {
                      const found = findLongestText(item, depth + 1);
                      if (found && (!longest || found.length > longest.length)) {
                        longest = found;
                      }
                    }
                  }

                  return longest;
                };

                const foundText = findLongestText(inner);
                if (foundText && foundText.length > 20) {
                  result.text = foundText;
                }
              }

              // Check for title in response - look in inner[6]
              // Title is often at inner[6][5][0] or similar positions
              if (Array.isArray(inner) && Array.isArray(inner[6])) {
                const titleSection = inner[6];
                if (Array.isArray(titleSection[5]) && typeof titleSection[5][0] === 'string') {
                  result.title = titleSection[5][0];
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
      // JSON parse failed for this line - may be incomplete
    }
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

    // Get tokens for context headers
    const tokens = getSessionTokens();
    setCommonHeaders(request, tokens ? { clientUuid: tokens.clientUuid } : undefined);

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

  console.log('[StreamCompletion] URL:', url);
  console.log('[StreamCompletion] Build version:', tokens.buildVersion);
  console.log('[StreamCompletion] CSRF Token (first 20 chars):', tokens.csrfToken?.substring(0, 20));

  const body = buildMessagePayload(
    prompt,
    conversationId || undefined,
    responseId || undefined,
    options.files
  );

  console.log('[StreamCompletion] Body length:', body.length);

  return new Promise((resolve, reject) => {
    const request = net.request({
      url,
      method: 'POST',
      useSessionCookies: true,
    });

    setCommonHeaders(request, { clientUuid: tokens.clientUuid });

    let fullText = '';
    let newConversationId = conversationId || '';
    let newResponseId = responseId || '';
    let buffer = '';

    request.on('response', (response) => {
      console.log('[StreamCompletion] Response status:', response.statusCode);
      console.log('[StreamCompletion] Response headers:', JSON.stringify(response.headers));

      if (response.statusCode !== 200) {
        let errorData = '';
        response.on('data', (chunk) => { errorData += chunk.toString(); });
        response.on('end', () => {
          console.error('[StreamCompletion] Error response:', errorData);
          reject(new Error(`StreamGenerate failed: ${response.statusCode} - ${errorData}`));
        });
        return;
      }

      response.on('data', (chunk) => {
        const chunkStr = chunk.toString();
        buffer += chunkStr;
        console.log('[StreamCompletion] Received chunk, size:', chunkStr.length);

        // Try to parse accumulated buffer
        const chunks = parseGeminiChunk(buffer);
        console.log('[StreamCompletion] Parsed', chunks.length, 'chunks');
        for (const parsed of chunks) {
          console.log('[StreamCompletion] Parsed chunk:', JSON.stringify(parsed).substring(0, 200));
          if (parsed.conversationId) newConversationId = parsed.conversationId;
          if (parsed.responseId) newResponseId = parsed.responseId;
          // Only update text if it's longer (to avoid titles/hashes overwriting response)
          if (parsed.text && parsed.text.length > fullText.length) {
            fullText = parsed.text;
          }

          // Send chunk with the best text we have so far
          onData({ ...parsed, text: parsed.text && parsed.text.length > 20 ? parsed.text : undefined });
        }
      });

      response.on('end', () => {
        console.log('[StreamCompletion] Response ended, buffer size:', buffer.length);
        console.log('[StreamCompletion] Buffer preview:', buffer.substring(0, 500));

        // Final parse of any remaining buffer
        const finalChunks = parseGeminiChunk(buffer);
        console.log('[StreamCompletion] Final parse found', finalChunks.length, 'chunks');
        for (const parsed of finalChunks) {
          if (parsed.conversationId) newConversationId = parsed.conversationId;
          if (parsed.responseId) newResponseId = parsed.responseId;
          if (parsed.text && parsed.text.length > fullText.length) {
            fullText = parsed.text;
          }
        }

        console.log('[StreamCompletion] Final result - convId:', newConversationId, 'respId:', newResponseId, 'text length:', fullText.length);

        resolve({
          conversationId: newConversationId,
          responseId: newResponseId,
          text: fullText
        });
      });

      response.on('error', (err) => {
        console.error('[StreamCompletion] Response error:', err);
        reject(err);
      });
    });

    request.on('error', (err) => {
      console.error('[StreamCompletion] Request error:', err);
      reject(err);
    });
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
