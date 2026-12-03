import axios from "axios";

// Keep auth token strictly in JS memory rather than localStorage
let authToken = null;
const mutationListeners = new Set();

export function setAuthToken(token) {
  authToken = token || null;
}

export function getAuthToken() {
  return authToken;
}

export function onApiMutation(listener) {
  mutationListeners.add(listener);
  return () => mutationListeners.delete(listener);
}

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api",
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use((config) => {
  if (authToken) {
    config.headers.Authorization = `Bearer ${authToken}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => {
    const method = (response.config?.method || "").toLowerCase();
    const url = response.config?.url || "";
    if (
      ["post", "put", "patch", "delete"].includes(method) &&
      !url.startsWith("/auth/login") &&
      !url.startsWith("/auth/register") &&
      !url.startsWith("/undo")
    ) {
      mutationListeners.forEach((fn) => {
        try {
          fn();
        } catch {}
      });
    }
    return response;
  },
  (error) => Promise.reject(error)
);

export default api;
