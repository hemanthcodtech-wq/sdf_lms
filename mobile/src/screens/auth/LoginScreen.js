import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  Image,
  ActivityIndicator,
  Linking,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as WebBrowser from 'expo-web-browser';
import { colors, shadows } from '../../theme/colors';
import { CustomInput } from '../../components/CustomInput';
import { CustomButton } from '../../components/CustomButton';
import { TermsModal } from '../../components/TermsModal';
import { useAuth } from '../../context/AuthContext';
import { signInWithGoogleNative } from '../../services/nativeGoogleAuth';

WebBrowser.maybeCompleteAuthSession();

export const LoginScreen = ({ navigation }) => {
  const insets = useSafeAreaInsets();
  const { login, loginWithGoogle } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [termsModalVisible, setTermsModalVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState('');
  const isProcessingGoogle = React.useRef(false);

  // Load Google Identity Services script on Web
  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const scriptId = 'google-identity-sdk';
      if (!document.getElementById(scriptId)) {
        const script = document.createElement('script');
        script.id = scriptId;
        script.src = 'https://accounts.google.com/gsi/client';
        script.async = true;
        script.defer = true;
        document.body.appendChild(script);
      }
    }
  }, []);

  // Listen for native app deep links (e.g. sdflms://oauth#access_token=...)
  useEffect(() => {
    const handleDeepLink = async (event) => {
      const url = event?.url;
      if (url && (url.includes('access_token=') || url.includes('token='))) {
        const match = url.match(/access_token=([^&]+)/) || url.match(/token=([^&]+)/);
        if (match && match[1]) {
          try {
            await WebBrowser.dismissAuthSession();
          } catch (e) {}
          setGoogleLoading(true);
          await handleGoogleAccessToken(match[1]);
        }
      }
    };

    const sub = Linking.addEventListener('url', handleDeepLink);
    Linking.getInitialURL().then((url) => {
      if (url) handleDeepLink({ url });
    });

    return () => sub.remove();
  }, []);

  const handleLogin = async () => {
    if (!agreed) {
      setError('Please check and agree to the Terms & Conditions to log in.');
      return;
    }

    if (!email.trim() || !password.trim()) {
      setError('Please enter both email and password.');
      return;
    }

    try {
      setLoading(true);
      setError('');
      const data = await login(email.trim(), password);
      const role = data?.role || data?.user?.role;
      if (role === 'instructor') {
        navigation.reset({
          index: 0,
          routes: [{ name: 'InstructorDashboard' }],
        });
      } else if (role === 'moderator') {
        navigation.reset({
          index: 0,
          routes: [{ name: 'ModeratorDashboard' }],
        });
      } else {
        navigation.reset({
          index: 0,
          routes: [{ name: 'Main', params: { screen: 'HomeTab' } }],
        });
      }
    } catch (err) {
      console.error('Login error:', err);
      setError(
        err?.response?.data?.message ||
          err.message ||
          'Invalid email or password. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleAccessToken = async (token) => {
    if (isProcessingGoogle.current) return;
    isProcessingGoogle.current = true;
    try {
      const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const profile = await res.json();
      if (profile?.email) {
        const data = await loginWithGoogle({
          email: profile.email,
          name: profile.name || profile.given_name || 'Google User',
          avatar: profile.picture,
          googleId: profile.sub,
          accessToken: token,
        });
        const role = data?.role || data?.user?.role;
        if (role === 'instructor') {
          navigation.reset({
            index: 0,
            routes: [{ name: 'InstructorDashboard' }],
          });
        } else if (role === 'moderator') {
          navigation.reset({
            index: 0,
            routes: [{ name: 'ModeratorDashboard' }],
          });
        } else {
          navigation.reset({
            index: 0,
            routes: [{ name: 'Main', params: { screen: 'HomeTab' } }],
          });
        }
      } else {
        throw new Error('Failed to retrieve Google profile information');
      }
    } catch (authErr) {
      console.error('Google Sign-In backend sync error:', authErr);
      if (authErr?.response?.status === 404 || authErr?.response?.data?.notRegistered) {
        setGoogleLoading(false);
        isProcessingGoogle.current = false;
        navigation.navigate('Register', {
          prefillEmail: authErr?.response?.data?.email || '',
          fromGoogleNotRegistered: true,
        });
        return;
      }
      setError(authErr?.response?.data?.message || authErr.message || 'Google Sign-In failed');
    } finally {
      setGoogleLoading(false);
      isProcessingGoogle.current = false;
    }
  };

  const handleGoogleLogin = async () => {
    if (!agreed) {
      setError('Please check and agree to the Terms & Conditions to sign in with Google.');
      return;
    }

    const clientId = process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID || '473693349273-r3lct54ccv5pfeppqkes57odmni6nvh4.apps.googleusercontent.com';
    try {
      setError('');
      setGoogleLoading(true);

      if (Platform.OS === 'web' && typeof window !== 'undefined' && window.google?.accounts?.oauth2) {
        // Web: Use Google OAuth2 Token Client popup
        const tokenClient = window.google.accounts.oauth2.initTokenClient({
          client_id: clientId,
          scope: 'email profile openid',
          callback: async (tokenResponse) => {
            if (tokenResponse?.error) {
              setError(tokenResponse.error_description || 'Google authorization cancelled');
              setGoogleLoading(false);
              return;
            }
            if (tokenResponse?.access_token) {
              await handleGoogleAccessToken(tokenResponse.access_token);
            }
          },
        });
        tokenClient.requestAccessToken({ prompt: 'select_account' });
      } else {
        // Native Android APK & iOS: True in-app Google Account Picker (no browser redirect)
        const googleUser = await signInWithGoogleNative();
        if (googleUser.cancelled) {
          setGoogleLoading(false);
          return;
        }
        try {
          const data = await loginWithGoogle({
            idToken: googleUser.idToken,
            email: googleUser.email,
            name: googleUser.name,
            avatar: googleUser.avatar,
            googleId: googleUser.googleId,
          });
          const role = data?.role || data?.user?.role;
          if (role === 'instructor') {
            navigation.reset({
              index: 0,
              routes: [{ name: 'InstructorDashboard' }],
            });
          } else if (role === 'moderator') {
            navigation.reset({
              index: 0,
              routes: [{ name: 'ModeratorDashboard' }],
            });
          } else {
            navigation.reset({
              index: 0,
              routes: [{ name: 'Main', params: { screen: 'HomeTab' } }],
            });
          }
        } catch (authErr) {
          if (authErr?.response?.status === 404 || authErr?.response?.data?.notRegistered) {
            setGoogleLoading(false);
            navigation.navigate('Register', {
              prefillEmail: googleUser.email,
              prefillName: googleUser.name,
              fromGoogleNotRegistered: true,
            });
            return;
          }
          throw authErr;
        }
        setGoogleLoading(false);
      }
    } catch (err) {
      console.error('Google Sign-In Error:', err);
      setError(err?.response?.data?.message || err.message || 'Google Sign-In error');
      setGoogleLoading(false);
    }
  };

  if (googleLoading) {
    return (
      <View style={[styles.container, styles.googleLoadingScreen]}>
        <View style={styles.googleLoadingCenter}>
          <View style={[styles.logoBadge, shadows.brandGlow, { borderColor: '#ffffff', marginBottom: 20 }]}>
            <Image
              source={require('../../../assets/logo.png')}
              style={styles.brandLogo}
              resizeMode="contain"
            />
          </View>
          <ActivityIndicator size="large" color="#ffffff" style={{ marginVertical: 18 }} />
          <Text style={styles.googleLoadingTitle}>Signing In with Google...</Text>
          <Text style={styles.googleLoadingSub}>Opening your learning dashboard</Text>
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 24 },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Top Navigation */}
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Main'))}
          activeOpacity={0.7}
        >
          <Ionicons name="arrow-back" size={22} color={colors.textPrimary} />
        </TouchableOpacity>

        {/* Brand Header */}
        <View style={styles.brandHeader}>
          <View style={[styles.logoBadge, shadows.brandGlow]}>
            <Image
              source={require('../../../assets/logo.png')}
              style={styles.brandLogo}
              resizeMode="contain"
            />
          </View>
          <Text style={styles.brandTitle}>Swamy Dwija Foundation</Text>
          <Text style={styles.brandSubtitle}>Empowering Your Learning Journey</Text>
        </View>

        {/* Login Card */}
        <View style={[styles.card, shadows.md]}>
          <Text style={styles.cardTitle}>User Account Login</Text>
          <Text style={styles.cardSubtitle}>
            Enter your email and password to continue
          </Text>

          {error ? (
            <View style={styles.errorBanner}>
              <Ionicons name="alert-circle" size={18} color={colors.error} />
              <View style={{ flex: 1 }}>
                <Text style={styles.errorBannerText}>{error}</Text>
                {(error.toLowerCase().includes('not registered') || error.toLowerCase().includes('sign up') || error.toLowerCase().includes('register')) && (
                  <TouchableOpacity
                    onPress={() => navigation.navigate('Register')}
                    style={{ marginTop: 6 }}
                  >
                    <Text style={{ color: colors.primaryDark || '#0d5c31', fontWeight: '800', fontSize: 13, textDecorationLine: 'underline' }}>
                      👉 Tap here to Sign Up
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          ) : null}

          {/* Email Address */}
          <CustomInput
            label="Email Address"
            placeholder="name@example.com"
            value={email}
            onChangeText={(text) => {
              setEmail(text);
              setError('');
            }}
            keyboardType="email-address"
            autoCapitalize="none"
            leftIcon={<Ionicons name="mail-outline" size={20} color={colors.primary} />}
          />

          {/* Password */}
          <CustomInput
            label="Password"
            placeholder="Enter your password"
            value={password}
            onChangeText={(text) => {
              setPassword(text);
              setError('');
            }}
            isPassword
            leftIcon={<Ionicons name="lock-closed-outline" size={20} color={colors.primary} />}
          />

          <TouchableOpacity
            style={styles.forgotBtn}
            onPress={() => navigation.navigate('ForgotPassword')}
            activeOpacity={0.7}
          >
            <Text style={styles.forgotText}>Forgot Password?</Text>
          </TouchableOpacity>

          {/* Terms and Conditions Checkbox */}
          <TouchableOpacity
            style={styles.termsCheckboxRow}
            activeOpacity={0.8}
            onPress={() => {
              setAgreed((prev) => !prev);
              setError('');
            }}
          >
            <View style={[styles.checkbox, agreed && styles.checkboxChecked]}>
              {agreed && <Ionicons name="checkmark" size={13} color="#ffffff" />}
            </View>
            <Text style={styles.termsText}>
              I agree to the{' '}
              <Text
                style={styles.termsLink}
                onPress={() => setTermsModalVisible(true)}
              >
                Terms & Conditions
              </Text>
            </Text>
          </TouchableOpacity>

          <CustomButton
            title="Login to Account"
            onPress={handleLogin}
            loading={loading}
            size="lg"
            style={styles.loginButton}
          />

          {/* Divider */}
          <View style={styles.dividerRow}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>OR CONTINUE WITH</Text>
            <View style={styles.dividerLine} />
          </View>

          {/* Sign In With Google Button */}
          <TouchableOpacity
            style={[styles.googleBtn, shadows.sm]}
            onPress={handleGoogleLogin}
            disabled={googleLoading || loading}
            activeOpacity={0.8}
          >
            {googleLoading ? (
              <ActivityIndicator size="small" color="#4285F4" />
            ) : (
              <View style={styles.googleBtnContent}>
                <Ionicons name="logo-google" size={20} color="#EA4335" style={{ marginRight: 10 }} />
                <Text style={styles.googleBtnText}>Sign In with Google</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>

        {/* Footer Link to Register & Staff */}
        <View style={styles.footerRow}>
          <Text style={styles.footerText}>Don't have an account? </Text>
          <TouchableOpacity onPress={() => navigation.navigate('Register')}>
            <Text style={styles.registerLink}>Sign Up</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.staffLinkRow}>
          <TouchableOpacity
            onPress={() => navigation.navigate('InstructorLogin')}
            activeOpacity={0.7}
          >
            <Text style={styles.staffLinkText}>
              Staff / Faculty? <Text style={styles.staffLinkHighlight}>Sign into Staff Portal →</Text>
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Terms & Conditions Modal */}
      <TermsModal
        visible={termsModalVisible}
        onClose={() => setTermsModalVisible(false)}
        onAccept={() => {
          setAgreed(true);
          setError('');
        }}
        role="user"
      />
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 20,
    justifyContent: 'center',
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 8,
    alignSelf: 'flex-start',
  },
  brandHeader: {
    alignItems: 'center',
    marginBottom: 24,
    marginTop: 4,
  },
  logoBadge: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.primary,
    padding: 6,
    marginBottom: 12,
    overflow: 'hidden',
  },
  brandLogo: {
    width: 80,
    height: 80,
  },
  brandContainer: {
    alignItems: 'center',
    marginBottom: 24,
  },
  officialLogo: {
    width: '100%',
    height: '100%',
  },
  brandTitle: {
    fontSize: 21,
    fontWeight: '800',
    color: colors.primaryDark,
    textAlign: 'center',
    letterSpacing: -0.3,
  },
  brandSubtitle: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 6,
    marginBottom: 12,
    textAlign: 'center',
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 24,
    padding: 22,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  cardTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: colors.textPrimary,
    marginBottom: 4,
  },
  cardSubtitle: {
    fontSize: 13,
    color: colors.textSecondary,
    marginBottom: 18,
    lineHeight: 18,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.errorLight,
    padding: 12,
    borderRadius: 12,
    marginBottom: 16,
    gap: 8,
  },
  errorBannerText: {
    flex: 1,
    color: colors.error,
    fontSize: 13,
    fontWeight: '600',
  },
  forgotBtn: {
    alignSelf: 'flex-end',
    marginBottom: 16,
  },
  forgotText: {
    color: colors.secondaryDark || colors.primary,
    fontSize: 13,
    fontWeight: '700',
  },
  loginButton: {
    marginBottom: 12,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 14,
    gap: 10,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: colors.border,
  },
  dividerText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textMuted,
    letterSpacing: 0.5,
  },
  googleBtn: {
    backgroundColor: '#ffffff',
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    borderRadius: 14,
    paddingVertical: 13,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  googleBtnContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  googleBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#334155',
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 20,
  },
  footerText: {
    color: colors.textSecondary,
    fontSize: 14,
  },
  registerLink: {
    color: colors.primary,
    fontSize: 14,
    fontWeight: '800',
  },
  staffLinkRow: {
    alignItems: 'center',
    marginTop: 14,
    marginBottom: 6,
  },
  staffLinkText: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  staffLinkHighlight: {
    color: colors.secondaryDark || '#c25e17',
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
  googleLoadingScreen: {
    backgroundColor: '#0d5c31',
    alignItems: 'center',
    justifyContent: 'center',
  },
  googleLoadingCenter: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  googleLoadingTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#ffffff',
    marginTop: 8,
    textAlign: 'center',
  },
  googleLoadingSub: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.85)',
    marginTop: 6,
    textAlign: 'center',
  },
  termsCheckboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 14,
    marginBottom: 16,
    paddingHorizontal: 2,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 5,
    borderWidth: 1.8,
    borderColor: '#cbd5e1',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
    backgroundColor: '#ffffff',
  },
  checkboxChecked: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  termsText: {
    fontSize: 13,
    color: colors.textSecondary,
    flex: 1,
    lineHeight: 18,
  },
  termsLink: {
    color: colors.primary,
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
});
