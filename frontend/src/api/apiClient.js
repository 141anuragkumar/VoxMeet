import axios from 'axios';

const apiClient = axios.create({
  baseURL: 'http://localhost:8080/api', //these two line change after testing(esko use kea hai sirf testing ke lea taaki alag alag device per test ker sake ki application properly work kr rha ai ya nhi)
  // const apiClient = axios.create({
  // baseURL: 'http://10.227.106.58:8080/api', //⬅️yahan tek
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('accessToken');

    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
  },
  (error) => Promise.reject(error)
);

export default apiClient; 