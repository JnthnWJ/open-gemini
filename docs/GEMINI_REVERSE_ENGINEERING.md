# Reverse-Engineering Google Gemini

Follow these steps to capture the network data I need to convert Open Claude → Open Gemini.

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

   ![Network tab location](https://i.imgur.com/example.png) *(It's usually the 4th or 5th tab)*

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

```

---

## 2. Message Request (cURL)

> The full cURL command from Step 3.1

```bash

```

---

## 3. Response Sample

> First ~100 lines of the response from Step 3.2

```

```

---

## 4. Conversation History Request (if found)

> cURL or URL for loading past chats. Write "NOT FOUND" if you can't find it.

```bash

```

---

## 5. Any Interesting Headers

> Look in the Request Headers section for anything starting with `X-Goog-` or containing `Authorization`

```

```

---

# Questions

When you paste the data above, please also answer:

1. **Do you have a Google AI Studio API key?** (Yes/No)
2. **What Gemini plan are you on?** (Free / Gemini Advanced / Google One AI Premium)
