import api, { unwrapResponse } from './api';

const cleanParams = (obj = {}) =>
  Object.fromEntries(
    Object.entries(obj).filter(([, value]) => value !== undefined && value !== null && value !== '')
  );

const customerService = {
  async getCustomers(filters = {}, page = 1, limit = 20) {
    const params = cleanParams({ ...filters, page, limit });
    const response = await api.get('/customers', { params });
    const raw = response.data;

    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      if (Array.isArray(raw.data)) {
        return {
          items: raw.data,
          customers: raw.data,
          pagination: raw.pagination || {
            total: raw.total ?? raw.count ?? raw.data.length,
            page: raw.page ?? page,
            limit: raw.limit ?? limit,
            totalPages: raw.totalPages ?? Math.max(1, Math.ceil((raw.total ?? raw.data.length) / limit)),
          },
          summary: raw.summary || raw.radar || null,
        };
      }
      if (Array.isArray(raw.customers)) {
        return {
          items: raw.customers,
          customers: raw.customers,
          pagination: raw.pagination || {
            total: raw.total ?? raw.customers.length,
            page: raw.page ?? page,
            limit: raw.limit ?? limit,
            totalPages: raw.totalPages ?? Math.max(1, Math.ceil((raw.total ?? raw.customers.length) / limit)),
          },
          summary: raw.summary || raw.radar || null,
        };
      }
    }

    const unwrapped = unwrapResponse(response);
    if (Array.isArray(unwrapped)) {
      return {
        items: unwrapped,
        customers: unwrapped,
        pagination: { total: unwrapped.length, page, limit, totalPages: 1 },
        summary: null,
      };
    }
    return unwrapped;
  },

  async getCustomer360(id) {
    const response = await api.get(`/customers/${id}/360`);
    return unwrapResponse(response);
  },

  async getRisk(id) {
    const response = await api.get(`/customers/${id}/risk`);
    return unwrapResponse(response);
  },

  async getRecommendations(id) {
    const response = await api.get(`/customers/${id}/recommendations`);
    return unwrapResponse(response);
  },

  async getOutreachPreview(id, params = {}) {
    const response = await api.get(`/customers/${id}/outreach-preview`, {
      params: cleanParams(params),
    });
    return unwrapResponse(response);
  },

  async suppress(id, payload = { reason: 'Customer opted out / Do Not Contact' }) {
    const response = await api.post(`/customers/${id}/suppress`, payload);
    return unwrapResponse(response);
  },

  async exportCSV(filters = {}) {
    const params = cleanParams(filters);
    const response = await api.get('/customers/export', {
      params,
      responseType: 'blob',
    });

    const blob =
      response.data instanceof Blob
        ? response.data
        : new Blob([response.data], { type: 'text/csv;charset=utf-8;' });

    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dateStamp = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.setAttribute('download', `serviceguard-retention-${dateStamp}.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);

    return true;
  },
};

export default customerService;
