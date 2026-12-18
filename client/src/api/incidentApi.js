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

export const incidentApi = {
  listIncidents(params = {}) {
    return axiosClient.get('/incidents', { params: cleanParams(params) });
  },
  getIncident(id) {
    return axiosClient.get(`/incidents/${id}`);
  },
  updateIncident(id, payload) {
    return axiosClient.patch(`/incidents/${id}`, payload);
  },
};

export default incidentApi;
