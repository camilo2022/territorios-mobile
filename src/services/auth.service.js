import api, { toApiError } from '../api/api'

// Mismas rutas que kanri-frontend/src/services/auth.service.js

const login = async (auth) => {
  try {
    const response = await api.post(`/auth/login`, auth)
    return response.data
  } catch (error) {
    throw toApiError(error)
  }
}

const user = async () => {
  try {
    const response = await api.get(`/auth/user`)
    return response.data
  } catch (error) {
    throw toApiError(error)
  }
}

const logout = async () => {
  try {
    const response = await api.post(`/auth/logout`, {})
    return response.data
  } catch (error) {
    throw toApiError(error)
  }
}

const AuthService = {
  login,
  user,
  logout,
}

export default AuthService
