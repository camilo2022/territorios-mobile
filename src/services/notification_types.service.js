import { get, put } from '../api/call'

export default {
  all: (params) => get('/notification_types/all', params),
  find: (id) => get(`/notification_types/find/${id}`),
  /** { active?, recipients: [{ type: user|permission|role|rank|assignment, id }] } */
  update: (id, data) => put(`/notification_types/update/${id}`, data),
}
