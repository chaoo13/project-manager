// =====================================================
// Base Path Utility
// Provides helpers to prepend BASE_PATH to URLs
// so the app works under a sub-path (e.g. /project-manager/)
// =====================================================

const BASE_PATH = window.BASE_PATH || "";

/**
 * Prepend BASE_PATH to an API or page path.
 * e.g. url("/api/auth/me") => "/project-manager/api/auth/me"
 */
function url(path) {
  if (!BASE_PATH) return path;
  // Avoid double slashes
  return BASE_PATH + (path.startsWith("/") ? path : "/" + path);
}

/**
 * Navigate to a page path with BASE_PATH prepended.
 */
function navigate(path) {
  window.location.href = url(path);
}
