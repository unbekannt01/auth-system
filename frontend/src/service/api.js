import axios from "axios";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

const api = axios.create({
  baseURL: API_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

// Add token to requests
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("accessToken");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle token refresh
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      const refreshToken = localStorage.getItem("refreshToken");
      if (refreshToken) {
        try {
          const response = await axios.post(`${API_URL}/auth/refresh-token`, {
            refreshToken,
          });

          localStorage.setItem("accessToken", response.data.data.accessToken);
          originalRequest.headers.Authorization = `Bearer ${response.data.data.accessToken}`;
          return api(originalRequest);
        } catch (refreshError) {
          localStorage.removeItem("accessToken");
          localStorage.removeItem("refreshToken");
          window.location.href = "/login";
        }
      }
    }

    return Promise.reject(error);
  },
);

// Auth API calls
export const authAPI = {
  register: (data) => api.post("/auth/register", data),
  login: (data) => api.post("/auth/login", data),
  logout: () => api.post("/auth/logout"),
  refreshToken: (data) => api.post("/auth/refresh-token", data),
  getCurrentUser: () => api.get("/auth/me"),
  
  // FIXED: Correct endpoint path
  completeProfile: (profileData) => api.post("/auth/profile", profileData),
};

// Profile API calls
export const profileAPI = {
  getProfile: () => api.get("/profile/me"),
  completeProfile: (data) => api.post("/profile/complete", data),
  updateProfile: (data) => api.put("/profile/update", data),
};

// QR API calls
export const qrAPI = {
  generate: (data) => api.post("/qr/generate", data),
  getList: () => api.get("/qr/list"),
  decrypt: (data) => api.post("/qr/decrypt", data),
  delete: (id) => api.delete(`/qr/${id}`),
};

// Audit API calls
export const auditAPI = {
  getLogs: (page = 1, limit = 50) =>
    api.get(`/audit/logs?page=${page}&limit=${limit}`),
};

export default api;