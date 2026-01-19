# Open Claude → Open Gemini Conversion Plan

## Status

- [x] Create reverse-engineering guide
- [x] Collect network data from Gemini web app
- [x] Document API endpoints, headers, payload structures
- [x] Refactor authentication for Google login
- [x] Update `src/api/client.ts` with Gemini endpoints
- [x] Update `src/streaming/parser.ts` for Gemini SSE format
- [x] Update `src/main.ts` IPC handlers
- [x] Rebrand UI (package.json, HTML, icons)
- [ ] Test login, messaging, streaming, and history


## Files to Modify

| File | Changes |
|------|---------|
| `package.json` | Rename to "Open Gemini", update appId |
| `src/api/client.ts` | Replace Claude endpoints with Gemini |
| `src/streaming/parser.ts` | Parse Gemini's response format |
| `src/main.ts` | Update IPC handlers for new API shape |
| `src/preload.ts` | May need updates for new IPC channels |
| `static/*.html` | Rebrand UI text and styling |
| `build/icon.*` | Replace with Gemini-themed icons |

## Notes

- See `docs/GEMINI_REVERSE_ENGINEERING.md` for data collection instructions
- Gemini may use `/batchexecute` (Google's standard RPC format) which is more complex than Claude's REST API
