const SOUND_PREF_KEY = 'bookly_admin_sound_alert';

export function getSoundAlertEnabled(): boolean {
  try {
    return localStorage.getItem(SOUND_PREF_KEY) !== 'off';
  } catch {
    return true;
  }
}

export function setSoundAlertEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(SOUND_PREF_KEY, enabled ? 'on' : 'off');
  } catch {
    // Ignore storage quota errors
  }
}
