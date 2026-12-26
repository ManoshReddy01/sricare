export interface AuthData {
  token: string
  email: string
  role: string
  linkedId?: number | null
}

export const ROLE_LABEL: Record<string, string> = {
  PATIENT: 'Patient',
  DONOR: 'Donor',
  BLOODBANK: 'Blood bank',
  HOSPITAL: 'Hospital',
  ADMIN: 'Admin',
}

export function saveSession(data: AuthData) {
  localStorage.setItem('token', data.token)
  localStorage.setItem('role', data.role)
  localStorage.setItem('email', data.email)
  if (data.linkedId !== null && data.linkedId !== undefined) {
    localStorage.setItem('linkedId', String(data.linkedId))
  } else {
    localStorage.removeItem('linkedId')
  }
}

export function clearSession() {
  ;['token', 'role', 'email', 'linkedId', 'hospitalName'].forEach((k) => localStorage.removeItem(k))
}

export function homePathFor(role: string) {
  return role === 'BLOODBANK' ? '/bloodbank/dashboard' : '/dashboard'
}
