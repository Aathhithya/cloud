import axiosClient from './axiosClient';

function cleanParams(params = {}) {
  const cleaned = {};
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '' && value !== 'ALL') {
      cleaned[key] = value;
    }
  });
  return cleaned;
}

export const monitorApi = {
  listMonitors(params = {}) {
    return axiosClient.get('/monitors', { params: cleanParams(params) });
  },
  getMonitor(id) {
    return axiosClient.get(`/monitors/${id}`);
  },
  createMonitor(payload) {
    return axiosClient.post('/monitors', payload);
  },
  updateMonitor(id, payload) {
    return axiosClient.patch(`/monitors/${id}`, payload);
  },
  deleteMonitor(id) {
    return axiosClient.delete(`/monitors/${id}`);
  },
  pingMonitor(id) {
    return axiosClient.post(`/monitors/${id}/ping`, undefined, { timeout: 25000 });
  },
};

export default monitorApi;
