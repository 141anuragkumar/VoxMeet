import axios from 'axios';

export const BACKEND_URL = 'https://voxmeet-stit.onrender.com';

// const BACKEND_URL = proscess.env.REACT_APP_BACKEND_URL || 'http://localhost:8080';

// const BACKEND_URL = 'https://voxmeet-st1t.onrender.com';

const apiClient = axios.create({
  baseURL: `${BACKEND_URL}/api`,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('accessToken');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export default apiClient;
