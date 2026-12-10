import { getRequest, patchRequest } from "./apiService";

export const getLatestNotifications = async (limit = 5) => {
  const data = await getRequest(
    `/api/notifications?limit=${encodeURIComponent(limit)}`
  );

  return {
    items: Array.isArray(data?.items) ? data.items : [],
    unreadCount: Number(data?.unreadCount ?? 0),
  };
};

export const markNotificationRead = async (id) => {
  return patchRequest(
    `/api/notifications/${encodeURIComponent(id)}/read`
  );
};
