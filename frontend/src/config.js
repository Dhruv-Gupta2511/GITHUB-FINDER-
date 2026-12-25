// Use explicit VITE_API_BASE_URL when set; otherwise same-origin '/api' in production
// and localhost Express server during Vite local development.
const defaultApiBase = import.meta.env.DEV ? 'http://localhost:5000/api' : '/api';
export const API_BASE = (import.meta.env.VITE_API_BASE_URL || defaultApiBase).replace(/\/+$/, '');

export const STORAGE_KEY = 'github_finder_preferences_v1';

export const THEMES = [
  {
    id: 'champagne',
    name: 'Champagne Gold',
    description: 'Obsidian & warm gold',
    darkSwatch: '#D6AD60',
    darkBg: '#090909',
    lightSwatch: '#9E7428',
    lightBg: '#FAF8F3',
  },
  {
    id: 'emerald',
    name: 'Emerald',
    description: 'Obsidian & forest emerald',
    darkSwatch: '#4BA87C',
    darkBg: '#080A09',
    lightSwatch: '#22734E',
    lightBg: '#F6F9F7',
  },
  {
    id: 'sapphire',
    name: 'Sapphire',
    description: 'Obsidian & deep sapphire',
    darkSwatch: '#6390E0',
    darkBg: '#080A0F',
    lightSwatch: '#2A57A8',
    lightBg: '#F5F7FB',
  },
  {
    id: 'platinum',
    name: 'Platinum',
    description: 'Graphite & brushed silver',
    darkSwatch: '#C7CBD3',
    darkBg: '#09090A',
    lightSwatch: '#3F444E',
    lightBg: '#F7F7F8',
  },
];

export const DEFAULT_PREFS = {
  theme: 'champagne',
  mode: 'dark',
  customName: '',
  showAvatar: true,
  rememberPrefs: true,
};

export const LANGUAGE_COLORS = {
  JavaScript: '#D9BC62',
  TypeScript: '#5B92CC',
  Python: '#5C8EB3',
  Java: '#B87B58',
  Go: '#55A8B8',
  Rust: '#C48164',
  C: '#8E97A4',
  'C++': '#B86E8C',
  'C#': '#5E9C76',
  HTML: '#C9755A',
  CSS: '#7C74B8',
  SCSS: '#B86C94',
  Ruby: '#B85A60',
  PHP: '#7E82B8',
  Swift: '#CF7E5A',
  Kotlin: '#8F7AC4',
  Shell: '#6DA878',
  Vue: '#5AA886',
  Svelte: '#CC7152',
  Dart: '#5AA2C4',
  Jupyter: '#C98552',
};

export const USERNAME_REGEX = /^[a-zA-Z0-9](?:[a-zA-Z0-9]|-(?=[a-zA-Z0-9])){0,38}$/;
