// Onboarding form validation utilities

const ALLOWED_FILE_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];
const ALLOWED_EXTENSIONS = ['.pdf', '.jpg', '.jpeg', '.png'];
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

export function validateFile(file: File): string | null {
  const ext = '.' + file.name.split('.').pop()?.toLowerCase();
  if (!ALLOWED_EXTENSIONS.includes(ext) && !ALLOWED_FILE_TYPES.includes(file.type)) {
    return 'Only PDF, JPG, and PNG files are accepted.';
  }
  if (file.size > MAX_FILE_SIZE) {
    return 'File size must be under 10MB.';
  }
  return null;
}

export function validateEIN(ein: string): string | null {
  if (!ein) return null; // optional unless required by context
  const cleaned = ein.replace(/\s/g, '');
  if (!/^\d{2}-\d{7}$/.test(cleaned)) {
    return 'EIN must be in XX-XXXXXXX format.';
  }
  return null;
}

export function formatPhone(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 10);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
  return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
}

export function validatePhone(phone: string): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, '');
  if (digits.length !== 10) {
    return 'Phone must be 10 digits.';
  }
  return null;
}

export function validateACHRouting(routing: string): string | null {
  if (!routing) return 'Routing number is required.';
  const digits = routing.replace(/\D/g, '');
  if (digits.length !== 9) {
    return 'Routing number must be exactly 9 digits.';
  }
  return null;
}

export function validateACHAccount(account: string): string | null {
  if (!account) return 'Account number is required.';
  const digits = account.replace(/\D/g, '');
  if (digits.length < 4 || digits.length > 17) {
    return 'Account number must be 4–17 digits.';
  }
  return null;
}

export function validateInsuranceDate(date: string): string | null {
  if (!date) return null;
  const d = new Date(date);
  if (isNaN(d.getTime())) return 'Invalid date.';
  if (d <= new Date()) {
    return 'This insurance appears to be expired. Please upload a current policy.';
  }
  return null;
}
