import type {
  AuthResponseData,
  ForgotPasswordResponse,
} from '@bookly/shared-types';
import { apiRequest } from './httpClient';

export const authApi = {
  register(payload: {
    email: string;
    password: string;
    fullName: string;
    phone?: string;
  }) {
    return apiRequest<AuthResponseData>('/auth/register', {
      method: 'POST',
      body: payload,
      skipAuth: true,
    });
  },

  login(payload: { email: string; password: string }) {
    return apiRequest<AuthResponseData>('/auth/login', {
      method: 'POST',
      body: payload,
      skipAuth: true,
    });
  },

  forgotPassword(email: string) {
    return apiRequest<ForgotPasswordResponse>('/auth/forgot-password', {
      method: 'POST',
      body: { email },
      skipAuth: true,
    });
  },

  resetPassword(payload: { email: string; otp: string; newPassword: string }) {
    return apiRequest<{ message: string }>('/auth/reset-password', {
      method: 'POST',
      body: payload,
      skipAuth: true,
    });
  },

  logout(refreshToken: string) {
    return apiRequest<void>('/auth/logout', {
      method: 'POST',
      body: { refreshToken },
    });
  },

  logoutAll() {
    return apiRequest<void>('/auth/logout-all', {
      method: 'POST',
    });
  },
};
