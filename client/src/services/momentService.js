import api from './api';

const momentService = {
  async getMomentsOverview(params = {}) {
    const response = await api.get('/moments', { params });
    return response.data;
  },

  async simulateEvent(customerId, eventType) {
    const response = await api.post('/moments/simulate', { customerId, eventType });
    return response.data;
  },

  async runPlaybookSweep(enabledRuleIds, maxToQueue = 10) {
    const response = await api.post('/moments/sweep', { enabledRuleIds, maxToQueue });
    return response.data;
  },
};

export default momentService;
