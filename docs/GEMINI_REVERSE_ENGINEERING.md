# Reverse-Engineering Google Gemini

Follow these steps to capture the network data needed to understand the Gemini web API.

---

## Part 1: Setup Chrome DevTools

### Step 1.1: Open Gemini in Chrome
1. Open **Google Chrome** (not Safari or Firefox—we need Chrome's DevTools)
2. Go to: **https://gemini.google.com**
3. If prompted, **sign in** with your Google account

### Step 1.2: Open Developer Tools
1. Press `Cmd + Option + I` (Mac) or `F12` (Windows) to open DevTools
2. A panel will appear on the right or bottom of your browser
3. Click the **"Network"** tab at the top of the DevTools panel

### Step 1.3: Configure the Network Tab
1. ✅ Check the box that says **"Preserve log"** (this keeps requests visible across page changes)
2. Click the **"Fetch/XHR"** filter button (this hides images, CSS, and other noise)
3. You should see a mostly empty list—this is where requests will appear

---

## Part 2: Capture a Chat Message

### Step 2.1: Start a New Conversation
1. In Gemini, click the **"New chat"** button (or just refresh the page)
2. Make sure your Network tab is still open and "Preserve log" is checked

### Step 2.2: Send a Test Message
1. In the chat input box, type exactly:
   ```
   Hello, what is 2+2?
   ```
2. Press **Enter** to send

### Step 2.3: Watch the Network Tab
1. As soon as you send the message, you'll see new rows appear in the Network tab
2. Look for rows that:
   - Have a **POST** method (shown in the "Method" column)
   - Have a URL containing words like `generate`, `stream`, `batch`, or `conversation`
3. The **main request** is usually the largest one or the one that takes the longest

---

## Part 3: Copy the Request Data

### Step 3.1: Copy the cURL Command
1. **Right-click** on the main POST request row
2. Hover over **"Copy"** in the context menu
3. Click **"Copy as cURL (bash)"**
4. Paste it below in the "Message Request" section

### Step 3.2: Copy the Response Body
1. Click on the same request row to select it
2. In the panel that appears on the right, click the **"Response"** tab
3. You'll see the raw response data (probably starts with `)]}'` or is JSON)
4. **Select all** the text (`Cmd+A` or `Ctrl+A`) and copy it
5. Paste the **first 100 lines** below in the "Response Sample" section

---

## Part 4: Find the Cookie Names

### Step 4.1: Open the Application Tab
1. In DevTools, click the **"Application"** tab (might be hidden under `>>`)
2. In the left sidebar, expand **"Cookies"**
3. Click on **"https://gemini.google.com"**

### Step 4.2: List Session Cookies
1. Look for cookies with names like:
   - `SID`
   - `HSID`
   - `SSID`
   - `__Secure-1PSID`
   - `__Secure-3PSID`
   - Any cookie starting with `__Secure-` or containing `SID`
2. Write down just the **names** (not the values!) and paste them below

---

## Part 5: Look for Extra Requests (Optional)

### Conversation History
1. Refresh the Gemini page
2. Look in the Network tab for a request that fetches your old conversations
3. If found, copy it as cURL and paste below

### File Upload (if needed later)
1. If you attach a file, watch for an upload request
2. Copy that as cURL too

---

# ✏️ Paste Your Data Here

## 1. Cookie Names

> Just the names, separated by commas

```
EXAMPLE: SID, HSID, SSID, __Secure-1PSID
```

**Your cookies:**
```
__Secure-1PAPISID, __Secure-1PSID, __Secure-1PSIDCC, __Secure-1PSIDTS,
__Secure-3PAPISID, __Secure-3PSID, __Secure-3PSIDCC, __Secure-3PSIDTS,
__Secure-BUCKET, AEC, APISID, COMPASS, HSID, NID, S, SAPISID,
SEARCH_SAMESITE, SID, SIDCC, SSID
```

---

## 2. Message Request (cURL)

> The full cURL command from Step 3.1

```bash
curl 'https://gemini.google.com/_/BardChatUi/data/assistant.lamda.BardFrontendService/StreamGenerate?bl=<BUILD_VERSION>&f.sid=<SESSION_ID>&hl=en&_reqid=<REQUEST_ID>&rt=c' \
  -H 'accept: */*' \
  -H 'accept-language: en-US,en;q=0.9' \
  -H 'content-type: application/x-www-form-urlencoded;charset=UTF-8' \
  -b '<COOKIES_REDACTED>' \
  -H 'origin: https://gemini.google.com' \
  -H 'referer: https://gemini.google.com/' \
  -H 'sec-ch-ua: "Google Chrome";v="143", "Chromium";v="143", "Not A(Brand";v="24"' \
  -H 'sec-ch-ua-mobile: ?0' \
  -H 'sec-ch-ua-platform: "macOS"' \
  -H 'sec-fetch-dest: empty' \
  -H 'sec-fetch-mode: cors' \
  -H 'sec-fetch-site: same-origin' \
  -H 'user-agent: Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36' \
  -H 'x-goog-ext-525001261-jspb: [1,null,null,null,"<SESSION_HASH>",null,null,0,[4],null,null,2]' \
  -H 'x-goog-ext-525005358-jspb: ["<UUID>",1]' \
  -H 'x-goog-ext-73010989-jspb: [0]' \
  -H 'x-same-domain: 1' \
  --data-raw 'f.req=<URL_ENCODED_REQUEST_BODY>&at=<CSRF_TOKEN>'
```

---

## 3. Response Sample

> First ~100 lines of the response from Step 3.2

The response format is:
```
<byte_length>
[["wrb.fr",null,"<escaped JSON response>"]]
<byte_length>
[["wrb.fr",null,"<next chunk of escaped JSON>"]]
...
```

Each chunk is prefixed with its byte length. The inner JSON contains:
- Conversation ID (e.g., `c_xxxxxxxxxxxxxxxx`)
- Response ID (e.g., `r_xxxxxxxxxxxxxxxx`)
- Response candidate ID (e.g., `rc_xxxxxxxxxxxxxxxx`)
- The actual response text
- User context (location, language, custom instructions)
- UI action buttons (Longer, Shorter, Try again)

---

## 4. Conversation History Request (if found)

> cURL or URL for loading past chats. Write "NOT FOUND" if you can't find it.

```bash
NOT FOUND - Still need to capture this
```

---

## 5. Any Interesting Headers

> Look in the Request Headers section for anything starting with `X-Goog-` or containing `Authorization`

```
x-goog-ext-525001261-jspb: Session/context header
x-goog-ext-525005358-jspb: UUID tracking header  
x-goog-ext-73010989-jspb: Feature flags
x-same-domain: CORS indicator
```

---

# Questions

When you paste the data above, please also answer:

1. **Do you have a Google AI Studio API key?** (Optional - web API doesn't require one)
2. **What Gemini plan are you on?** (Free / Gemini Advanced / Google One AI Premium)
