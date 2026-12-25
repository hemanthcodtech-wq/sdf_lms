import { GoogleSignin, statusCodes } from '@react-native-google-signin/google-signin';

const WEB_CLIENT_ID =
  process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID ||
  '473693349273-r3lct54ccv5pfeppqkes57odmni6nvh4.apps.googleusercontent.com';

let isConfigured = false;

function ensureConfigured() {
  if (isConfigured) return;
  GoogleSignin.configure({
    webClientId: WEB_CLIENT_ID,
    offlineAccess: false,
  });
  isConfigured = true;
}

/**
 * Triggers native in-app Google account picker (no browser redirect).
 * Returns { cancelled: true } on user cancellation, or
 * { idToken, email, name, avatar, googleId } on success.
 */
export async function signInWithGoogleNative() {
  ensureConfigured();
  await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });

  // Clear cached selection so the native account picker always lets the user choose an account
  try {
    await GoogleSignin.signOut();
  } catch (_) {}

  try {
    const response = await GoogleSignin.signIn();

    // v13+ returns { type: 'success' | 'cancelled', data }
    if (response?.type === 'cancelled') {
      return { cancelled: true };
    }

    const payload = response?.type === 'success' ? response.data : response;
    const user = payload?.user;
    const idToken = payload?.idToken;

    if (!user?.email) {
      throw new Error('Could not retrieve Google account details.');
    }

    return {
      cancelled: false,
      idToken,
      email: user.email,
      name: user.name || user.givenName || 'Google User',
      avatar: user.photo || '',
      googleId: user.id,
    };
  } catch (err) {
    if (err?.code === statusCodes.SIGN_IN_CANCELLED) {
      return { cancelled: true };
    }
    if (err?.code === statusCodes.IN_PROGRESS) {
      return { cancelled: true };
    }
    if (err?.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
      throw new Error('Google Play Services is not available or needs an update on this device.');
    }
    throw err;
  }
}
