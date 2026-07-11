import axios from "axios";

// Helper to get active user details from localStorage
const getSessionUser = () => {
  try {
    return JSON.parse(localStorage.getItem("user") || "{}");
  } catch (e) {
    return {};
  }
};

// Create custom axios instance
const apiInstance = axios.create({
  baseURL: "/api",
  headers: {
    "Content-Type": "application/json"
  }
});

// Interceptor to inject active user headers into requests dynamically
apiInstance.interceptors.request.use(
  (config) => {
    const user = getSessionUser();
    if (user.email) {
      config.headers["x-user-email"] = user.email;
    }
    if (user.role) {
      config.headers["x-user-role"] = user.role;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Defined api methods
export const api = {
  auth: {
    login: async (email, password) => {
      const response = await apiInstance.post("/auth/login", { email, password });
      return response.data;
    },
    register: async (userData) => {
      const response = await apiInstance.post("/auth/register", userData);
      return response.data;
    }
  },
  works: {
    getAll: async () => {
      const response = await apiInstance.get("/works");
      return response.data;
    },
    create: async (workData) => {
      const response = await apiInstance.post("/works", workData);
      return response.data;
    },
    update: async (id, workData) => {
      const response = await apiInstance.put(`/works/${id}`, workData);
      return response.data;
    },
    delete: async (id) => {
      const response = await apiInstance.delete(`/works/${id}`);
      return response.data;
    },
    getVersions: async (id) => {
      const response = await apiInstance.get(`/works/${id}/versions`);
      return response.data;
    }
  },
  submissions: {
    getAll: async () => {
      const response = await apiInstance.get("/submissions");
      return response.data;
    },
    create: async (submissionData) => {
      const response = await apiInstance.post("/submissions", submissionData);
      return response.data;
    },
    update: async (id, updateData) => {
      const response = await apiInstance.put(`/submissions/${id}`, updateData);
      return response.data;
    }
  }
};
