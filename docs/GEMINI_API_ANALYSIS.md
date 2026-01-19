# Gemini Web API Analysis

This document summarizes our reverse-engineering findings for the Google Gemini web interface API.

---

## Overview

Google Gemini's web interface at `gemini.google.com` uses an internal RPC-style API that differs from the official Gemini API. This allows us to potentially build an unofficial client that uses a user's existing Gemini subscription (including Gemini Advanced) without requiring a separate API key.

---

## Authentication

### Method
- **Cookie-based authentication** using Google account session cookies
- No API key required - uses the user's logged-in session

### Required Cookies
The following cookies are essential for authentication:

| Cookie Name | Purpose |
|-------------|---------|
| `__Secure-1PSID` | Primary session ID |
| `__Secure-3PSID` | Secondary session ID |
| `__Secure-1PSIDTS` | Session timestamp |
| `__Secure-3PSIDTS` | Session timestamp |
| `SAPISID` | API session ID |
| `APISID` | API session ID |
| `HSID`, `SSID`, `SID` | Standard Google session cookies |
| `__Secure-1PSIDCC`, `__Secure-3PSIDCC` | Session cookie checksums |
| `NID` | Preferences/settings cookie |

### CSRF Protection
- Uses an `at=` parameter containing a timestamp-based token
- Format: `APwZiaqhUDJJlfMnnDE_h3LNY_G-:<timestamp>`
- This token must be extracted from the page and included in requests

---

## Endpoints

### Chat/Message Generation

```
POST /_/BardChatUi/data/assistant.lamda.BardFrontendService/StreamGenerate
```

**Query Parameters:**
| Parameter | Description |
|-----------|-------------|
| `bl` | Build/version identifier (e.g., `boq_assistant-bard-web-server_20260114.01_p1`) |
| `f.sid` | Frontend session ID (negative integer) |
| `hl` | Language code (e.g., `en`) |
| `_reqid` | Request ID (incrementing integer) |
| `rt` | Response type (`c` for chunked/streaming) |

**Request Headers:**
```
Content-Type: application/x-www-form-urlencoded;charset=UTF-8
Origin: https://gemini.google.com
X-Same-Domain: 1
x-goog-ext-525001261-jspb: [1,null,null,null,"<model_id>",null,null,0,[4],null,null,2]
x-goog-ext-525005358-jspb: ["<client_uuid>",1]
x-goog-ext-73010989-jspb: [0]
```

> [!IMPORTANT]
> The `x-goog-ext-*` headers are **required for personal context/memory** to work. Without these headers, Gemini treats the request as anonymous and won't include information it knows about the user.

**Request Body:**
- URL-encoded form data with `f.req` containing nested JSON arrays
- The message text is embedded within the nested structure
- Includes conversation context, language settings, and session tokens

### Conversation History

```
POST /_/BardChatUi/data/batchexecute?rpcids=MaZiqc
```

**Query Parameters:**
| Parameter | Description |
|-----------|-------------|
| `rpcids` | Request ID for the specific RPC (`MaZiqc` for history) |
| `bl` | Build/version identifier |
| `f.sid` | Frontend session ID |
| `_reqid` | Request ID |

**Response Structure:**
- Returns a list of conversation objects within a `wrb.fr` wrapper.
- Each item contains:
  1. `[0]` - Conversation ID (`c_...`)
  2. `[1]` - Conversation Title
  3. `[5]` - Timestamp array `[seconds, nanoseconds]`

### New Conversation Creation

Creating a new conversation uses the **same endpoint** as continuing a conversation, but with key differences in the request payload.

**Endpoint:** Same as message generation
```
POST /_/BardChatUi/data/assistant.lamda.BardFrontendService/StreamGenerate
```

**Key Difference:** 
- **No conversation ID is sent in the request**
- The server generates both a new conversation ID and response ID
- Gemini auto-generates a conversation title based on the first message

**Request Structure:**
The `f.req` payload for a new conversation omits any conversation reference:
```json
[null, "[[\"<message>\", 0, null, null, null, null, 0], [\"<language>\"], [...session_data...]]"]
```

**Response Flow:**

1. **First Chunk** - Response ID Generation:
```json
[["wrb.fr", null, "[null,[null,\"r_083a2ae4e83782de\"]]"]]
```
The server assigns a new **response ID** (format: `r_<16_hex_chars>`)

2. **Second Chunk** - Conversation ID Generation:
```json
[["wrb.fr", null, "[null,[\"c_eb1af6b9f22ead64\",\"r_083a2ae4e83782de\"]]"]]
```
The server assigns a new **conversation ID** (format: `c_<16_hex_chars>`)

3. **Later Chunk** - Auto-Generated Title:
```json
[null, [...], null, null, null, null, null, null, null, null, ["Auto Generated Title"]]
```
Gemini creates a title based on the conversation content

**Implementation Notes:**
- Store the conversation ID from the response for subsequent messages
- The title can be extracted from the response but is optional for API usage
- Continuing a conversation requires including the conversation ID in the session token field

---

## Response Format

### Structure
Responses use a custom streaming format beginning with an XSSI prefix:

```
)]}'\n
<length>\n
[[JSON array content]]
<length>\n
[[JSON array content]]
...
```

1. **XSSI Prefix**: The stream always starts with `)]}'` followed by a new line. Standard JSON parsers will fail unless this is stripped.
2. **Chunk Format**: Each subsequent chunk is indented with its byte length, followed by a newline, then the JSON content.

### JSON Wrapper
All response data is wrapped in a standard array structure:
```json
[["wrb.fr", null, "<escaped JSON string>"]]
```

The inner escaped JSON string contains the actual response data.

### Key Response Fields

| Field Path | Description |
|------------|-------------|
| `[0][1][0]` | Conversation ID (e.g., `c_e1599224614d6603`) |
| `[0][1][1]` | Response ID (e.g., `r_a5f8db449d8d5a78`) |
| `[0][4][0][0]` | Response candidate ID |
| `[wrb.fr][2]` | Raw JSON string containing the response block |
| `inner[0][0][0][z][2]` | Response text is often buried deep in the structure. |

### User Context & Personalization (Gems)
The response includes detailed user metadata and "Gems" (custom instructions). These are found in a specific array structure:

```json
[
  [
    "UUID",
    "Instruction Text",
    [Timestamp1, Timestamp2],
    null,
    [Timestamp3, Timestamp4],
    ...
  ],
  ...
]
```

**Example Gem Data:**
> "In a nutshell, be like a sharp, friendly, and efficient colleague with a good, natural sense of humor..."

**Other Context:**
- **Location**: JSON string containing city/state/country (e.g., `["Grass Valley, CA, USA", ...]`).
- **UI Actions**: Array of available buttons like `1004` (Longer), `1005` (Shorter), `1001` (Try again).

---

## Request Payload Structure

The `f.req` parameter contains a deeply nested JSON structure:

```
[null, "[[<message>, 0, null, null, null, null, 0], [<language>], [<empty strings and settings>], <session_token>, <hash>, null, [0], 1, ...]"]
```

Key elements:
1. **Message text** - The user's input
2. **Language code** - e.g., `"en"`
3. **Session token** - Long base64-encoded token for conversation continuity
4. **Request hash** - MD5-like hash for request validation
5. **Timestamp** - Unix timestamp with nanoseconds `[seconds, nanoseconds]`

---

## Token Extraction

### CSRF Token (`at=` parameter)

The CSRF token is embedded in the page JavaScript and must be extracted on each session. It follows the format: `<identifier>:<timestamp>`.

**Example:** `APwZiaqfFnSvU3oMFLcIM04ROPhW:1768591567337`

**Extraction Method (JavaScript):**
```javascript
let atToken = null;
const scripts = document.querySelectorAll('script');
for (let script of scripts) {
  const match = script.textContent.match(/"SNlM0e":"([^"]+)"/);
  if (match) {
    atToken = match[1];
    break;
  }
}
```

**Key Details:**
- The token is stored under the key `SNlM0e` in page script data
- Format: `<hash>:<unix_timestamp_ms>`
- Must be extracted **after** login (not present on landing page)
- Required in the `at=` query parameter of POST requests

### Build Version (`bl=` parameter)

The build version identifies the current Gemini web server version and is required in all API requests.

**Example:** `boq_assistant-bard-web-server_20260114.01_p1`

**Extraction Method (JavaScript):**
```javascript
let buildVersion = null;
const scripts = document.querySelectorAll('script');
for (let script of scripts) {
  const match = script.textContent.match(/boq_assistant-bard-web-server_[\d._a-z]+/i);
  if (match) {
    buildVersion = match[0];
    break;
  }
}
```

**Alternative: From Network Requests**
- Send any message and inspect the `StreamGenerate` request URL
- The `bl=` parameter contains the current build version
- Format: `boq_assistant-bard-web-server_YYYYMMDD.XX_pY`

**Key Details:**
- Changes periodically with Gemini deployments
- Should be extracted dynamically on app initialization
- Required in the `bl=` query parameter of all requests

---

## File Upload

Gemini uses Google's **resumable upload protocol** to handle image and document uploads. This is a two-step process:

### Upload Flow

#### Step 1: Initialize Upload

```
POST https://push.clients6.google.com/upload/
```

**Request Headers:**
```
Content-Type: application/x-www-form-urlencoded;charset=UTF-8
Origin: https://gemini.google.com
push-id: feeds/<session_id>
x-goog-upload-command: start
x-goog-upload-header-content-length: <file_size_bytes>
x-goog-upload-protocol: resumable
x-tenant-id: bard-storage
```

**Request Body:**
```
File name: <original_filename>
```

**Response:**
- Empty response body
- Sets up the upload session
- Returns `upload_id` in subsequent request

#### Step 2: Upload File Data

```
POST https://push.clients6.google.com/upload/?upload_id=<upload_id>&upload_protocol=resumable
```

**Request Body:**
- Raw file binary data (PNG, JPG, PDF, etc.)

**Response:**
Returns a storage path in the format:
```
/contrib_service/ttl_1d/<hash><timestamp>_<token>
```

**Path Components:**
- `contrib_service` - Gemini's user content storage
- `ttl_1d` - Time To Live: 1 day (temporary storage)
- `<hash>` - Content/session identifier
- `<timestamp>` - Unix timestamp
- `<token>` - Unique authentication token

**Example:**
```
/contrib_service/ttl_1d/ybosrxxems5dleehk6apcip5uylfii1768592492_AfrohUVT6p58aIzlZA3ZDA4GtgbxTcU1jWjaBEiXitb4nhq9cHDsxEVvuSIW
```

### Referencing Files in Messages

Once uploaded, the file is referenced in the message `f.req` payload:

```json
[
  "What is in this image?",
  0,
  null,
  [
    [
      [
        "/contrib_service/ttl_1d/<file_path>",
        1,
        null,
        "image/png"
      ],
      "original_filename.png",
      null,
      null,
      null,
      null,
      null,
      null,
      [0]
    ]
  ],
  null,
  null,
  0
]
```

**File Reference Structure:**
| Index | Field | Description |
|-------|-------|-------------|
| `[3][0][0][0]` | File path | Storage path from upload response |
| `[3][0][0][1]` | Index | Always `1` for single file |
| `[3][0][0][3]` | MIME type | e.g., `image/png`, `image/jpeg`, `application/pdf` |
| `[3][0][1]` | Filename | Original filename for display |

### Key Implementation Notes

1. **Two-step process**: Initialize first, then upload file data
2. **Temporary storage**: Files are stored for 1 day (`ttl_1d`)
3. **Different domain**: Upload uses `push.clients6.google.com`, not `gemini.google.com`
4. **Session correlation**: `push-id` header links upload to Gemini session
5. **Standard cookies**: Same Google session cookies required as for chat requests
6. **Multiple files**: To upload multiple files, repeat the process and add multiple file references to the message payload

---

## Model Selection

Gemini allows users to switch between different models (Fast/Thinking/Pro modes). This is handled through a user preference RPC that stores the selected mode.

### Endpoint

```
POST /_/BardChatUi/data/batchexecute?rpcids=L5adhe
```

**Query Parameters:**
| Parameter | Description |
|-----------|-------------|
| `rpcids` | Fixed value: `L5adhe` |
| `bl` | Build/version identifier (same as other endpoints) |
| `f.sid` | Frontend session ID |
| `_reqid` | Request ID (incrementing integer) |
| `rt` | Response type (`c` for chunked) |

### Available Models (as of January 2026)

| Display Name | Model | Mode ID |
|--------------|-------|---------|
| **Fast** | Gemini 3.0 Flash | `56fdd199312815e2` |
| **Thinking** | Gemini 3.0 Flash with Deep Thinking | `e051ce1aa80aa576` |
| **Pro** | Gemini 3 Pro with Deep Thinking | `e6fa609c3fa255c0` |

### Request Structure

The `f.req` parameter contains a deeply nested array structure with 99 `null` padding values, followed by the mode ID and setting name:

```json
[[["L5adhe","[[null,null,null,...(99 nulls total)...,\"<mode_id>\"],[[\"last_selected_mode_id_on_web\"]]]",null,"generic"]]]
```

**Example (switching to Thinking mode):**
```
f.req=[[["L5adhe","[[null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,\"e051ce1aa80aa576\"],[[\"last_selected_mode_id_on_web\"]]]",null,"generic"]]]
```

### Response Format

Simple success response:
```json
[[\"wrb.fr\",\"L5adhe\",\"[1]\",null,null,null,\"generic\"]]
```

The `[1]` indicates successful update of the preference.

### Implementation Notes

1. **Preference persistence**: The mode selection is saved server-side and persists across sessions
2. **UI-only change**: Switching modes does NOT start a new conversation
3. **No immediate effect**: The selected model takes effect on the **next** message sent
4. **Client storage**: The UI likely caches this preference locally as well
5. **Badge management**: Additional RPC calls may track which "new model" badges have been dismissed

### How to Switch Models

**Client Implementation:**
1. Send the RPC request to `batchexecute?rpcids=L5adhe`
2. Include the desired mode ID in the payload at position 99
3. Wait for success response (`[1]`)
4. Update local UI to reflect the selected model
5. Subsequent chat messages will use the newly selected model

**No authentication changes needed** - uses the same cookie-based auth as all other endpoints.

---

## Still Needed

### To Complete Implementation

1. [x] **Response text extraction** - Completed via network analysis
2. [x] **Conversation history endpoint** - Identified as RPC `MaZiqc`
3. [x] **New conversation creation** - Simply omit conversation ID from request; server generates new IDs
4. [x] **Session token extraction** - Extracts `at=` CSRF token via `SNlM0e` key
5. [x] **Build version extraction** - Extracts `bl=` from page scripts or Network tab
6. [x] **File upload endpoint** - Uses resumable upload protocol to `push.clients6.google.com`
7. [x] **Model selection** - RPC `L5adhe` with mode IDs for Fast/Thinking/Pro models

### Optional Enhancements

- [ ] Streaming response parsing
- [ ] Gems/custom instructions management
- [ ] Conversation export
- [ ] Multi-turn conversation handling

---

## Comparison: Web API vs Official API

| Feature | Web API | Official Gemini API |
|---------|---------|---------------------|
| Authentication | Cookies (Google account) | API Key |
| Cost | Included with subscription | Pay per token |
| Rate Limits | Browser-based | Published quotas |
| Streaming | Custom chunked format | SSE |
| Features | Full Gemini Advanced | Varies by tier |

---

## Security Notes

> [!CAUTION]
> - Never commit actual cookie values to version control
> - Session cookies should be stored securely (system keychain, encrypted config)
> - Cookies expire and must be refreshed periodically
> - This is an unofficial API and may break without notice

---

## References

- Captured from: `gemini.google.com` web interface
- Chrome DevTools Network tab analysis
- Date: January 2026
