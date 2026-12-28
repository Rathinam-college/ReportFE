// Base path configured in Vite (e.g. '/Report/')
const rawBase = import.meta.env.BASE_URL || '/Report/';
export const APP_BASE = rawBase.endsWith('/') ? rawBase.slice(0, -1) : rawBase; // '/Report'

// Global fetch interceptor:
// 1) Scopes '/api/...' calls under '/Report/api/...' for sub-path deployments (rguedu.in/Report)
// 2) Includes HttpOnly session cookie (credentials: 'include') without exposing tokens to JS/localStorage
// 3) Fires 'rathinam:unauthorized' on 401 (excluding login/logout) so stale local state returns to Login cleanly
if (typeof window !== 'undefined' && window.fetch) {
  const originalFetch = window.fetch;
  window.fetch = async function (input, init) {
    let resolvedUrl = '';
    if (typeof input === 'string') {
      if (input.startsWith('/api/')) {
        input = `${APP_BASE}${input}`;
      } else if (input.startsWith('api/')) {
        input = `${APP_BASE}/${input}`;
      }
      resolvedUrl = input;
    } else if (input instanceof Request) {
      try {
        const urlObj = new URL(input.url);
        if (urlObj.pathname.startsWith('/api/')) {
          const newUrl = `${urlObj.origin}${APP_BASE}${urlObj.pathname}${urlObj.search}`;
          input = new Request(newUrl, input);
        }
        resolvedUrl = input.url;
      } catch {
        resolvedUrl = input.url || '';
      }
    }

    const isApiCall =
      resolvedUrl.includes(`${APP_BASE}/api/`) ||
      resolvedUrl.startsWith('/api/') ||
      resolvedUrl.includes('/api/');

    if (isApiCall) {
      init = { ...(init || {}), credentials: 'include' };
    }

    const response = await originalFetch.call(this, input, init);

    if (
      isApiCall &&
      response.status === 401 &&
      !resolvedUrl.includes('/api/auth/login') &&
      !resolvedUrl.includes('/api/auth/logout') &&
      !resolvedUrl.includes('/api/presentations/shared/')
    ) {
      try {
        window.dispatchEvent(new CustomEvent('rathinam:unauthorized'));
      } catch {
        // ignore event dispatch errors
      }
    }

    return response;
  };
}

export function getAssetUrl(relativePath) {
  const clean = relativePath.startsWith('/') ? relativePath.slice(1) : relativePath;
  return `${rawBase}${clean}`;
}

export function getAttachmentDownloadUrl(att) {
  if (!att) return '#';
  if (att.is_link) return att.file_path;
  if (att.id) return `${APP_BASE}/api/attachments/${att.id}/download`;
  return att.file_path || '#';
}

export function getAttachmentViewUrl(att) {
  if (!att) return '#';
  if (att.is_link) return att.file_path;
  if (att.id) return `${APP_BASE}/api/attachments/${att.id}/view`;
  return att.file_path || '#';
}

export function getMasterSheetDownloadUrl(item) {
  if (!item) return '#';
  if (item.is_link) return item.file_path;
  if (item.id) return `${APP_BASE}/api/master-sheets/${item.id}/download`;
  return item.file_path || '#';
}

export function getMasterSheetViewUrl(item) {
  if (!item) return '#';
  if (item.is_link) return item.file_path;
  if (item.id) return `${APP_BASE}/api/master-sheets/${item.id}/view`;
  return item.file_path || '#';
}

