# Reverse-Engineering Google Gemini for Open Gemini

This document guides you through collecting network traffic data to convert Open Claude to use Google Gemini.

---

## Overview

We need to capture:

1.  **Authentication cookies** – Session identification
2.  **API endpoints** – URLs for sending messages and getting responses
3.  **Request headers** – Custom headers Gemini requires
4.  **Request payloads** – JSON structure for posting messages
5.  **Response format** – How Gemini streams responses (SSE events, JSON)

---

## How to Collect the Data

### Step 1: Open Chrome DevTools Network Tab

1.  Open **Google Chrome** → [gemini.google.com](https://gemini.google.com)
2.  Log in with your Google account
3.  Open **DevTools** (`Cmd + Option + I` on Mac, `F12` on Windows)
4.  Go to **Network** tab
5.  Check **Preserve log**
6.  Filter by **Fetch/XHR**

### Step 2: Capture a New Message

1.  Start a **new conversation**
2.  Send: "Hello, how are you?"
3.  Watch Network tab for new requests

### Step 3: Identify Key Requests

Look for URLs containing:
-   `/batchexecute`
-   `/conversation` or `/chat`
-   `generate`, `stream`, or `completion`

Right-click → **Copy → Copy as cURL (bash)** for each important request.

---

## Data to Paste Below

### 1. Authentication Cookies

> DevTools → Application tab → Cookies → `gemini.google.com`. List session-related cookies (e.g., `SID`, `HSID`, `SSID`, `__Secure-1PSID`).

```
[PASTE COOKIE NAMES HERE]
```

---

### 2. Request to Send a Message (cURL)

> Find the main POST request that sends your prompt. Copy as cURL.

```bash
[PASTE CURL COMMAND HERE]
```

---

### 3. Response Format Sample

> Click request from Step 2 → Response tab → copy first 50-100 lines.

```
[PASTE RESPONSE SAMPLE HERE]
```

---

### 4. Conversation List Endpoint

> Look for a request that loads past conversations on page load.

```bash
[PASTE CURL COMMAND OR URL HERE, OR "NOT FOUND"]
```

---

### 5. Additional Headers or Tokens

> Look for `X-Goog-...`, `Authorization`, or custom tokens in request headers.

```
[PASTE ANY INTERESTING HEADERS HERE]
```

---

## Questions

1.  Do you have a **Google AI Studio API key**?
2.  Are you using **Gemini Advanced** (paid) or free tier?
