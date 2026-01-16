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
x-goog-ext-525001261-jspb: [1,null,null,null,"<session_hash>",null,null,0,[4],null,null,2]
x-goog-ext-525005358-jspb: ["<uuid>",1]
x-goog-ext-73010989-jspb: [0]
```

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

## Still Needed

### To Complete Implementation

1. [x] **Response text extraction** - Completed via network analysis
2. [x] **Conversation history endpoint** - Identified as RPC `MaZiqc`
3. [ ] **New conversation creation** - How to start a fresh conversation
4. [x] **Session token extraction** - Extracts `at=` CSRF token via `SNlM0e` key
5. [x] **Build version extraction** - Extracts `bl=` from page scripts or Network tab
6. [ ] **File upload endpoint** - For image/document inputs
7. [ ] **Model selection** - How to switch between Gemini models (if applicable)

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
