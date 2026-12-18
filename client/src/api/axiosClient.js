import axios from 'axios';

export const TOKEN_STORAGE_KEY = 'opspulse_token';
export const UNAUTHORIZED_EVENT = 'opspulse:unauthorized';

const API_BASE_URL =
  import.meta.env.VITE_API_URL?.trim() || 'http://localhost:5000/api';

export class ApiError extends Error {
  constructor({ message, code = 'UNKNOWN_ERROR', status = 500, details = null }) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    this.details = details;
    this.error = { code, message, details };
  }
}

const axiosClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

axiosClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (token) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

axiosClient.interceptors.response.use(
  (response) => {
    const payload = response.data;
    if (payload && typeof payload === 'object' && 'success' in payload) {
      if (payload.success) {
        return payload.data;
      }
      const errBody = payload.error || {};
      return Promise.reject(
        new ApiError({
          message: errBody.message || payload.message || 'Request failed',
          code: errBody.code || 'API_ERROR',
          status: response.status,
          details: errBody.details ?? null,
        })
      );
    }
    return payload;
  },
  (error) => {
    const status = error.response?.status ?? 0;
    const responseData = error.response?.data;
    const apiErr = responseData?.error;

    const reqUrl = String(error.config?.url || '');
    const isAuthCredentialRoute = /(^|\/)auth\/(login|register)(\?|$)/.test(reqUrl);

    if (status === 401 && !isAuthCredentialRoute) {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent(UNAUTHORIZED_EVENT));
      }
    }

    const fallbackMessage =
      error.code === 'ECONNABORTED'
        ? 'Request timed out. Please try again.'
        : !error.response
          ? 'Unable to reach the OpsPulse server. Check your connection.'
          : 'An unexpected error occurred.';

    const message =
      apiErr?.message || responseData?.message || fallbackMessage;
    const code =
      apiErr?.code ||
      (error.code === 'ECONNABORTED'
        ? 'TIMEOUT'
        : !error.response
          ? 'NETWORK_ERROR'
          : 'HTTP_ERROR');

    return Promise.reject(
      new ApiError({
        message,
        code,
        status,
        details: apiErr?.details ?? null,
      })
    );
  }
);

export default axiosClient;
