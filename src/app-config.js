// Generated from app-config.json by scripts/app-config.mjs; edit the JSON.
export const app = {
  "slug": "calendars",
  "name": "Calendars",
  "storagePrefix": "calendars",
  "canonicalOrigin": "https://curtcox.github.io/calendar/",
  "recoveryOrigin": "https://curtcox.github.io/calendar/",
  "repo": "curtcox/calendar",
  "docs": "https://github.com/curtcox/calendar#readme",
  "gallery": "gallery.html",
  "hashbinClientId": "",
  "documentType": "calendar",
  "ai": {
    "deployments": {
      "https://curtcox.github.io/calendar/": {
        "connection": "direct"
      },
      "http://127.0.0.1:4173/": {
        "connection": "direct"
      },
      "http://localhost:4173/": {
        "connection": "direct"
      }
    },
    "routes": [
      "paste",
      "openrouter",
      "openai",
      "anthropic",
      "gemini",
      "local"
    ],
    "budget": {
      "total": 0,
      "day": 0,
      "month": 0
    },
    "models": [
      {
        "ref": "openai:gpt-4.1-mini-2025-04-14",
        "name": "GPT-4.1 mini",
        "capabilities": [
          "generate",
          "decide"
        ],
        "destination": "OpenAI",
        "pinned": true,
        "prices": {
          "input": 0.4,
          "output": 1.6
        }
      }
    ]
  }
};
