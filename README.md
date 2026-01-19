# Open Gemini

A native macOS desktop client for Google Gemini with a clean, minimal interface and system-wide quick access.

## Disclaimer

This project is an independent, open-source research and educational project. It is not affiliated with, endorsed by, or sponsored by Google. "Gemini" is a trademark of Google LLC.

This client requires a valid Google account with access to gemini.google.com and authenticates through the official web login. It does not bypass any authentication or access controls. Usage is subject to Google's [Terms of Service](https://policies.google.com/terms).

This software is provided "as is" for educational and personal productivity purposes. The authors make no warranties and assume no liability for its use.

## Features

### Native macOS Experience
- Transparent window with vibrancy effects (under-window blur)
- Native traffic light controls with custom positioning
- System font rendering with SF Pro Display
- Dark mode support

### Spotlight Search
Press `Cmd+Shift+G` from anywhere to open a floating Spotlight-style search bar. Ask quick questions without leaving your current workflow.

- Always-on-top floating window
- Closes automatically when clicking outside
- Uses Gemini Flash for fast responses
- Maintains conversation context within a session
- Auto-resizes based on response length

### Conversation Management
- Create, rename, and delete conversations
- Star important conversations
- Auto-generated titles based on conversation content
- Conversation history with timestamps

### Streaming Responses
- Real-time streaming text display
- Extended thinking support with collapsible summaries
- Tool use visualization
- Stop generation at any time

### Model Support
- **Fast** - Gemini 3.0 Flash (default)
- **Thinking** - Gemini 3.0 Flash with Deep Thinking
- **Pro** - Gemini 3 Pro with Deep Thinking

## Installation

### Pre-built Releases
Download the latest DMG for your architecture:
- `Open Gemini-x.x.x-arm64.dmg` - Apple Silicon (M1/M2/M3)
- `Open Gemini-x.x.x.dmg` - Intel

### Build from Source

```bash
# Clone the repository
git clone https://github.com/yourname/open-gemini.git
cd open-gemini

# Install dependencies
pnpm install

# Development
pnpm dev

# Build from source to desktop app
pnpm dist
```

## Authentication

Open Gemini uses your existing Google account. Click "Continue" to authenticate through the standard web login flow. Your session is stored securely using electron-store.

## Roadmap

- [ ] MCP (Model Context Protocol) server support
- [x] File attachments and image uploads
- [ ] Custom keyboard shortcuts configuration
- [ ] Multiple conversation windows
- [ ] Export conversations to Markdown

## Tech Stack

- Electron 39
- TypeScript
