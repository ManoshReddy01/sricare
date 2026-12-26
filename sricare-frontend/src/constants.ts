export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-']

export const RECORD_TYPES: Record<string, { label: string; chip: string }> = {
  PRESCRIPTION: { label: 'Prescription', chip: 'bg-brand-50 text-brand-700' },
  MEDICAL_REPORT: { label: 'Medical report', chip: 'bg-blue-50 text-blue-700' },
  BILL: { label: 'Bill / invoice', chip: 'bg-amber-50 text-amber-700' },
}
