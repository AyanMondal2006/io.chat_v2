import axios from "axios";

// Vercel forwards /api to Render so session cookies stay on the frontend origin.
const rawBaseUrl = import.meta.env.PROD && window.location.hostname === "io-chat-v2.vercel.app"
  ? "/api"
  : import.meta.env.VITE_API_URL || (import.meta.env.DEV ? "http://localhost:5001/api" : "/api");

let cleanBaseUrl = rawBaseUrl.replace(/\/+$/, "");

// Automatically append /api if the user provided the base URL without /api
if (!cleanBaseUrl.endsWith("/api")) {
  cleanBaseUrl = `${cleanBaseUrl}/api`;
}

export const axiosInstance = axios.create({
  baseURL: cleanBaseUrl,
  withCredentials: true,
});

// Interceptor to attach Authorization Bearer token as a fallback
axiosInstance.interceptors.request.use((config) => {
  const token = localStorage.getItem("iochat_token");
  if (token && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});
let refreshing;
axiosInstance.interceptors.response.use(undefined, async (error) => {
  const cfg = error.config;
  if (
    error.response?.status !== 401 ||
    !cfg ||
    cfg._retried ||
    ["/auth/login", "/auth/signup", "/auth/logout", "/auth/refresh"].includes(
      cfg.url,
    )
  )
    throw error;
  cfg._retried = true;
  refreshing ??= axiosInstance
    .post("/auth/refresh")
    .then(({ data }) => {
      if (localStorage.getItem("iochat_token"))
        localStorage.setItem("iochat_token", data.token);
      return data.token;
    })
    .finally(() => {
      refreshing = null;
    });
  const token = await refreshing;
  cfg.headers.Authorization = "Bearer " + token;
  return axiosInstance.request(cfg);
});
