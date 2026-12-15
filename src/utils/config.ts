export const API_CONFIG = {
  baseURL: import.meta.env.VITE_API_BASE_URL,
  timeout: 30000,
  
  endpoints: {
    snippets: '/snippet',
    users: '/users',
    format: '/format',
    linting: '/linting',
    testing: '/testing',
    fileTypes: '/file-types',
    rules: '/rules'
  }
};

export const buildURL = (endpoint: string): string => {
  return `${API_CONFIG.baseURL}${endpoint}`;
};


