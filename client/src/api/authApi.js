import axiosClient from './axiosClient';

export const authApi = {
  register(payload) {
    return axiosClient.post('/auth/register', payload);
  },
  login(payload) {
    return axiosClient.post('/auth/login', payload);
  },
  getMe() {
    return axiosClient.get('/auth/me');
  },
};

export default authApi;
