import { app, BrowserWindow, ipcMain, session, globalShortcut, screen, dialog } from 'electron';
import fs from 'fs';
import path from 'path';
import { isAuthenticated, makeRequest, streamCompletion, store, BASE_URL, uploadFile, extractGeminiTokens, hasGoogleSession, getConversationHistory, getSessionTokens, selectModel } from './api/client';
import type { GeminiParsedChunk, GeminiFileRef } from './api/client';
import type { SettingsSchema, UploadFilePayload } from './types';

// Track multiple main windows
const mainWindows: Map<number, BrowserWindow> = new Map();
let spotlightWindow: BrowserWindow | null = null;
let settingsWindow: BrowserWindow | null = null;

// Default settings
const DEFAULT_SETTINGS: SettingsSchema = {
  spotlightKeybind: 'CommandOrControl+Shift+C',
  spotlightPersistHistory: true,
  newWindowKeybind: 'CommandOrControl+Shift+N',
};

// Get settings with defaults
function getSettings(): SettingsSchema {
  const stored = store.get('settings');
  return { ...DEFAULT_SETTINGS, ...stored };
}

// Save settings
function saveSettings(settings: Partial<SettingsSchema>) {
  const current = getSettings();
  store.set('settings', { ...current, ...settings });
}

// Register global shortcuts
function registerShortcuts() {
  globalShortcut.unregisterAll();
  const settings = getSettings();

  // Spotlight shortcut (toggle)
  const spotlightKeybind = settings.spotlightKeybind || DEFAULT_SETTINGS.spotlightKeybind;
  try {
    globalShortcut.register(spotlightKeybind, () => {
      toggleSpotlightWindow();
    });
  } catch (e) {
    console.error('Failed to register spotlight keybind:', spotlightKeybind, e);
    globalShortcut.register(DEFAULT_SETTINGS.spotlightKeybind, () => {
      toggleSpotlightWindow();
    });
  }

  // New window shortcut
  const newWindowKeybind = settings.newWindowKeybind || DEFAULT_SETTINGS.newWindowKeybind;
  try {
    globalShortcut.register(newWindowKeybind, () => {
      createMainWindow();
    });
  } catch (e) {
    console.error('Failed to register new window keybind:', newWindowKeybind, e);
    globalShortcut.register(DEFAULT_SETTINGS.newWindowKeybind, () => {
      createMainWindow();
    });
  }
}

// Backwards compatibility alias
function registerSpotlightShortcut() {
  registerShortcuts();
}

// Toggle spotlight window (open if closed, close if open)
function toggleSpotlightWindow() {
  if (spotlightWindow && !spotlightWindow.isDestroyed()) {
    spotlightWindow.close();
    return;
  }
  createSpotlightWindow();
}

// Create spotlight search window
function createSpotlightWindow() {
  if (spotlightWindow && !spotlightWindow.isDestroyed()) {
    spotlightWindow.focus();
    return;
  }

  const primaryDisplay = screen.getPrimaryDisplay();
  const { width: screenWidth } = primaryDisplay.workAreaSize;

  const isMac = process.platform === 'darwin';

  spotlightWindow = new BrowserWindow({
    width: 600,
    height: 56,
    x: Math.round((screenWidth - 600) / 2),
    y: 180,
    frame: false,
    transparent: isMac,
    ...(isMac ? {
      vibrancy: 'under-window',
      visualEffectState: 'active',
      backgroundColor: '#00000000',
    } : {
      backgroundColor: '#1a1a1a',
    }),
    resizable: false,
    movable: true,
    minimizable: false,
    maximizable: false,
    closable: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  spotlightWindow.loadFile(path.join(__dirname, '../static/spotlight.html'));

  // Close on blur (clicking outside)
  spotlightWindow.on('blur', () => {
    if (spotlightWindow && !spotlightWindow.isDestroyed()) {
      spotlightWindow.close();
    }
  });

  spotlightWindow.on('closed', () => {
    spotlightWindow = null;
  });
}

function createMainWindow(): BrowserWindow {
  const isMac = process.platform === 'darwin';

  const newWindow = new BrowserWindow({
    width: 900,
    height: 700,
    ...(isMac ? {
      transparent: true,
      vibrancy: 'under-window',
      visualEffectState: 'active',
      backgroundColor: '#00000000',
      titleBarStyle: 'hiddenInset',
      trafficLightPosition: { x: 16, y: 16 },
    } : {
      backgroundColor: '#1a1a1a',
    }),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  const windowId = newWindow.id;
  mainWindows.set(windowId, newWindow);

  newWindow.loadFile(path.join(__dirname, '../static/index.html'));

  newWindow.on('closed', () => {
    mainWindows.delete(windowId);
  });

  return newWindow;
}

// Get the first main window (for backwards compatibility)
function getMainWindow(): BrowserWindow | null {
  const windows = Array.from(mainWindows.values());
  return windows.length > 0 ? windows[0] : null;
}

// Create settings window
function createSettingsWindow() {
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    settingsWindow.focus();
    return;
  }

  const isMac = process.platform === 'darwin';

  settingsWindow = new BrowserWindow({
    width: 480,
    height: 520,
    minWidth: 400,
    minHeight: 400,
    ...(isMac ? {
      transparent: true,
      vibrancy: 'under-window',
      visualEffectState: 'active',
      backgroundColor: '#00000000',
      titleBarStyle: 'hiddenInset',
      trafficLightPosition: { x: 16, y: 16 },
    } : {
      backgroundColor: '#1a1a1a',
    }),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  settingsWindow.loadFile(path.join(__dirname, '../static/settings.html'));

  settingsWindow.on('closed', () => {
    settingsWindow = null;
  });
}

// IPC handlers

// Spotlight window resize
ipcMain.handle('spotlight-resize', async (_event, height: number) => {
  if (spotlightWindow && !spotlightWindow.isDestroyed()) {
    const maxHeight = 700;
    const newHeight = Math.min(height, maxHeight);
    spotlightWindow.setSize(600, newHeight);
  }
});

// Spotlight conversation state (Gemini uses c_xxx IDs)
let spotlightConversationId: string | null = null;
let spotlightResponseId: string | null = null;
let spotlightMessages: Array<{ role: 'user' | 'assistant'; text: string }> = [];
let spotlightDraftInput: string = '';

// Spotlight send message
ipcMain.handle('spotlight-send', async (_event, message: string) => {
  const tokens = getSessionTokens();
  if (!tokens) throw new Error('Not authenticated');

  // Store user message
  spotlightMessages.push({ role: 'user', text: message });

  let fullText = '';

  const result = await streamCompletion(
    spotlightConversationId,
    spotlightResponseId,
    message,
    (chunk: GeminiParsedChunk) => {
      if (chunk.text) {
        fullText = chunk.text;
        spotlightWindow?.webContents.send('spotlight-stream', { text: chunk.text, fullText: chunk.text });
      }
    }
  );

  // Update conversation state
  spotlightConversationId = result.conversationId;
  spotlightResponseId = result.responseId;

  // Store assistant response
  spotlightMessages.push({ role: 'assistant', text: result.text });
  spotlightWindow?.webContents.send('spotlight-complete', { fullText: result.text, messageUuid: result.responseId });

  return { conversationId: result.conversationId, fullText: result.text, messageUuid: result.responseId };
});

// Reset spotlight conversation when window is closed
ipcMain.handle('spotlight-reset', async () => {
  const settings = getSettings();
  // Only reset if persist history is disabled
  if (!settings.spotlightPersistHistory) {
    spotlightConversationId = null;
    spotlightResponseId = null;
    spotlightMessages = [];
  }
});

// Get spotlight conversation history from local state
ipcMain.handle('spotlight-get-history', async () => {
  const settings = getSettings();
  if (!settings.spotlightPersistHistory) {
    return { hasHistory: false, messages: [], draftInput: '' };
  }

  return {
    hasHistory: spotlightMessages.length > 0,
    messages: spotlightMessages,
    draftInput: spotlightDraftInput
  };
});

// Save spotlight draft input
ipcMain.handle('spotlight-save-draft', async (_event, draft: string) => {
  spotlightDraftInput = draft;
});

// Force new spotlight conversation
ipcMain.handle('spotlight-new-chat', async () => {
  spotlightConversationId = null;
  spotlightResponseId = null;
  spotlightMessages = [];
  spotlightDraftInput = '';
});

ipcMain.handle('get-auth-status', async () => {
  return isAuthenticated();
});

ipcMain.handle('login', async () => {
  const authWindow = new BrowserWindow({
    width: 600,
    height: 700,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
    title: 'Sign in to Google',
  });

  authWindow.loadURL('https://gemini.google.com/');

  const checkLoginAndExtractTokens = async (): Promise<{ success: boolean; error?: string } | null> => {
    // Check if we have Google session cookies
    const hasSession = await hasGoogleSession();
    if (!hasSession) return null;

    // Check if we're on the main Gemini page (not login redirect)
    const currentUrl = authWindow.webContents.getURL();
    if (!currentUrl.includes('gemini.google.com') || currentUrl.includes('accounts.google.com')) {
      return null;
    }

    try {
      // Extract tokens from the page
      await extractGeminiTokens(authWindow.webContents);
      console.log('[Auth] Successfully extracted Gemini tokens');
      authWindow.close();
      return { success: true };
    } catch (err) {
      console.error('[Auth] Token extraction failed:', err);
      return null; // Keep waiting
    }
  };

  return new Promise((resolve) => {
    authWindow.webContents.on('did-finish-load', async () => {
      const result = await checkLoginAndExtractTokens();
      if (result) resolve(result);
    });

    const interval = setInterval(async () => {
      if (authWindow.isDestroyed()) {
        clearInterval(interval);
        return;
      }
      const result = await checkLoginAndExtractTokens();
      if (result) {
        clearInterval(interval);
        resolve(result);
      }
    }, 1000);

    authWindow.on('closed', () => {
      clearInterval(interval);
      resolve({ success: false, error: 'Window closed' });
    });
  });
});

ipcMain.handle('logout', async () => {
  store.clear();
  // Clear Google cookies
  await session.defaultSession.clearStorageData({ storages: ['cookies'] });
  return { success: true };
});

// Conversation state tracking for main window
const conversationStates: Map<string, { conversationId: string; responseId: string }> = new Map();

// Create a new conversation - Gemini creates conversations on first message
// This now just returns a placeholder that will be replaced when the first message is sent
ipcMain.handle('create-conversation', async () => {
  const tokens = getSessionTokens();
  if (!tokens) throw new Error('Not authenticated');

  // Generate a temporary client-side ID
  // The real Gemini conversation ID will be assigned when the first message is sent
  const tempId = `temp_${Date.now()}`;

  return {
    conversationId: tempId,
    parentMessageUuid: tempId,
    uuid: tempId
  };
});

// Get list of conversations
ipcMain.handle('get-conversations', async () => {
  const tokens = getSessionTokens();
  if (!tokens) throw new Error('Not authenticated');

  const conversations = await getConversationHistory();

  // Convert to the format expected by the UI
  return conversations.map(conv => ({
    uuid: conv.id,
    name: conv.title,
    created_at: new Date(conv.timestamp).toISOString(),
    updated_at: new Date(conv.timestamp).toISOString()
  }));
});

// Load a specific conversation with messages
// Note: Gemini doesn't have a direct "load conversation" API like Claude
// For now, we return a stub - full implementation would require RPC discovery
ipcMain.handle('load-conversation', async (_event, convId: string) => {
  const tokens = getSessionTokens();
  if (!tokens) throw new Error('Not authenticated');

  console.log('[API] Load conversation requested:', convId);

  // TODO: Implement Gemini conversation loading RPC
  // For now, return a minimal structure
  return {
    uuid: convId,
    name: 'Loaded Conversation',
    chat_messages: []
  };
});

// Delete a conversation
// Note: Gemini RPC for deletion not yet discovered
ipcMain.handle('delete-conversation', async (_event, convId: string) => {
  const tokens = getSessionTokens();
  if (!tokens) throw new Error('Not authenticated');

  console.log('[API] Delete conversation requested:', convId);

  // TODO: Implement Gemini delete RPC when discovered
  console.warn('[API] Delete conversation not yet implemented for Gemini');

  return { success: true };
});

// Rename a conversation
// Note: Gemini RPC for renaming not yet discovered
ipcMain.handle('rename-conversation', async (_event, convId: string, name: string) => {
  const tokens = getSessionTokens();
  if (!tokens) throw new Error('Not authenticated');

  console.log('[API] Rename conversation requested:', convId, '->', name);

  // TODO: Implement Gemini rename RPC when discovered
  console.warn('[API] Rename conversation not yet implemented for Gemini');

  return { uuid: convId, name };
});

// Star/unstar a conversation (not supported in Gemini)
ipcMain.handle('star-conversation', async (_event, convId: string, isStarred: boolean) => {
  console.log('[API] Star conversation requested:', convId, isStarred);
  console.warn('[API] Star conversation not supported in Gemini');

  return { uuid: convId, is_starred: isStarred };
});

// Export conversation to Markdown
ipcMain.handle('export-conversation-markdown', async (event, conversationData: { title: string; messages: Array<{ role: string; content: string; timestamp?: string }> }) => {
  const { title, messages } = conversationData;

  // Get the window that sent this request
  const senderWindow = BrowserWindow.fromWebContents(event.sender);

  // Build markdown content
  let markdown = `# ${title || 'Conversation'}\n\n`;
  markdown += `_Exported on ${new Date().toLocaleString()}_\n\n---\n\n`;

  for (const msg of messages) {
    const role = msg.role === 'human' ? 'You' : 'Gemini';
    const timestamp = msg.timestamp ? ` _(${new Date(msg.timestamp).toLocaleString()})_` : '';
    markdown += `## ${role}${timestamp}\n\n`;
    markdown += `${msg.content}\n\n---\n\n`;
  }

  // Show save dialog
  const result = await dialog.showSaveDialog(senderWindow || getMainWindow()!, {
    title: 'Export Conversation',
    defaultPath: `${title || 'conversation'}.md`,
    filters: [
      { name: 'Markdown', extensions: ['md'] },
      { name: 'All Files', extensions: ['*'] }
    ]
  });

  if (result.canceled || !result.filePath) {
    return { success: false, canceled: true };
  }

  // Write file
  try {
    fs.writeFileSync(result.filePath, markdown, 'utf-8');
    return { success: true, filePath: result.filePath };
  } catch (error) {
    console.error('Failed to write file:', error);
    return { success: false, error: 'Failed to write file' };
  }
});

// Create a new window
ipcMain.handle('new-window', async () => {
  const newWindow = createMainWindow();
  return { windowId: newWindow.id };
});

// Upload file attachments
ipcMain.handle('upload-attachments', async (_event, files: UploadFilePayload[]) => {
  const uploads: GeminiFileRef[] = [];
  for (const file of files || []) {
    const fileRef = await uploadFile(file);
    uploads.push(fileRef);
  }

  return uploads;
});

// Send a message and stream response
ipcMain.handle('send-message', async (event, conversationId: string, message: string, parentMessageUuid: string, attachments: GeminiFileRef[] = []) => {
  const tokens = getSessionTokens();
  if (!tokens) throw new Error('Not authenticated');

  // Get the window that sent this message
  const senderWindow = BrowserWindow.fromWebContents(event.sender);

  // Get existing conversation state
  const state = conversationStates.get(conversationId);
  const actualConvId = state?.conversationId || (conversationId.startsWith('temp_') ? null : conversationId);
  const actualResponseId = state?.responseId || null;

  console.log('[API] Sending message to conversation:', conversationId);
  console.log('[API] Actual Gemini conversation ID:', actualConvId);
  console.log('[API] Message:', message.substring(0, 50) + '...');
  if (attachments?.length) {
    console.log('[API] Attachments:', attachments.map(a => a.filename).join(', '));
  }

  let fullText = '';
  let blockIndex = 0;

  const result = await streamCompletion(
    actualConvId,
    actualResponseId,
    message,
    (chunk: GeminiParsedChunk) => {
      if (chunk.text) {
        fullText = chunk.text;
        senderWindow?.webContents.send('message-stream', {
          conversationId,
          blockIndex,
          text: chunk.text,
          fullText: chunk.text
        });
      }
    },
    { files: attachments }
  );

  // Store the real conversation/response IDs
  conversationStates.set(conversationId, {
    conversationId: result.conversationId,
    responseId: result.responseId
  });

  // Send completion event
  senderWindow?.webContents.send('message-complete', {
    conversationId,
    fullText: result.text,
    steps: [],
    messageUuid: result.responseId
  });

  return { text: result.text, messageUuid: result.responseId };
});

// Stop a streaming response (not yet supported in Gemini)
ipcMain.handle('stop-response', async (_event, conversationId: string) => {
  console.log('[API] Stop response requested for:', conversationId);
  console.warn('[API] Stop response not yet implemented for Gemini');
  return { success: true };
});

// Generate title for a conversation (Gemini auto-generates titles)
ipcMain.handle('generate-title', async (_event, conversationId: string) => {
  console.log('[API] Generate title requested for:', conversationId);
  // Gemini auto-generates titles, so we return a placeholder
  return { title: 'New Conversation' };
});

// Switch Gemini model
ipcMain.handle('select-model', async (_event, model: 'fast' | 'thinking' | 'pro') => {
  const success = await selectModel(model);
  return { success };
});

// Settings IPC handlers
ipcMain.handle('open-settings', async () => {
  createSettingsWindow();
});

ipcMain.handle('get-settings', async () => {
  return getSettings();
});

ipcMain.handle('save-settings', async (_event, settings: Partial<SettingsSchema>) => {
  saveSettings(settings);
  // Re-register shortcuts if any keybind changed
  if (settings.spotlightKeybind !== undefined || settings.newWindowKeybind !== undefined) {
    registerShortcuts();
  }
  return getSettings();
});

// Handle deep link on Windows (single instance)
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    const mainWindow = getMainWindow();
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}

app.whenReady().then(() => {
  createMainWindow();

  // Register spotlight shortcut from settings
  registerSpotlightShortcut();

  app.on('activate', () => {
    if (mainWindows.size === 0) {
      createMainWindow();
    }
  });
});

// Unregister shortcuts when app quits
app.on('will-quit', () => {
  globalShortcut.unregisterAll();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
