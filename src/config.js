import { createConfig, createUrlState } from '../vendor/fragment-kit-v0.12.1/src/index.js';
import { normalize, isDefault } from './document.js';
import { app } from './app-config.js';
import { AI } from './ai-type.js';

export const config = createConfig(app);
export const type = { type: 'calendar', settingsKeys: [], fileName: 'calendar.json', contentType: 'application/json',
  normalize, isDefault,
  // The page adds ai.renderProposal (a calendar preview of a proposal) when it starts.
  ai: { ...AI },
};
export const urlState = createUrlState({ config, type });
// Presentation, not document state: which workspace panel fills the window.
export const VIEWS = Object.freeze(['split', 'source', 'calendar', 'ask']);
