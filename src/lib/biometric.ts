import { authenticate, checkStatus } from '@tauri-apps/plugin-biometric';

import { isTauriRuntime } from '@/lib/tauri';

export async function isBiometricAvailable(): Promise<boolean> {
  if (!isTauriRuntime()) return false;
  try {
    const status = await checkStatus();
    return status.isAvailable;
  } catch {
    return false;
  }
}

export async function authenticateWithBiometric(
  reason: string = 'Unlock LifeOS',
): Promise<boolean> {
  if (!isTauriRuntime()) return false;
  await authenticate(reason, {
    allowDeviceCredential: false,
    title: 'LifeOS Security',
    subtitle: 'Verify with your fingerprint or biometrics',
    cancelTitle: 'Use PIN',
    confirmationRequired: false,
  });
  return true;
}
