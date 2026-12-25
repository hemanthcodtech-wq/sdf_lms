import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, shadows } from '../../theme/colors';
import { CustomInput } from '../../components/CustomInput';
import { CustomButton } from '../../components/CustomButton';
import { TermsModal } from '../../components/TermsModal';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { authService } from '../../services/authService';

export const RegisterScreen = ({ navigation, route }) => {
  const insets = useSafeAreaInsets();
  const { verifyRegisterOtp } = useAuth();
  const { t } = useLanguage();

  const prefillEmail = route?.params?.prefillEmail || '';
  const prefillName = route?.params?.prefillName || '';
  const fromGoogleNotRegistered = route?.params?.fromGoogleNotRegistered || false;

  const [formData, setFormData] = useState({
    name: prefillName,
    email: prefillEmail,
    phone: '',
    password: '',
    confirmPassword: '',
  });
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpLoading, setOtpLoading] = useState(false);
  const [verifyLoading, setVerifyLoading] = useState(false);
  const [emailVerified, setEmailVerified] = useState(false);
  const [otpMessage, setOtpMessage] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);

  const [agreed, setAgreed] = useState(false);
  const [termsModalVisible, setTermsModalVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(
    fromGoogleNotRegistered && prefillEmail
      ? `The email "${prefillEmail}" is not registered yet. Please complete Sign Up below.`
      : ''
  );

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setTimeout(() => setResendCooldown((prev) => prev - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  const handleChange = (key, value) => {
    setFormData((prev) => ({ ...prev, [key]: value }));
    if (key === 'email' && (otpSent || emailVerified)) {
      setOtpSent(false);
      setEmailVerified(false);
      setOtp('');
      setOtpMessage('');
    }
    setError('');
  };

  const handleSendOtp = async () => {
    const cleanEmail = formData.email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please enter a valid email address first.');
      return;
    }

    try {
      setOtpLoading(true);
      setError('');
      setOtpMessage('');
      setEmailVerified(false);
      const res = await authService.sendRegisterOtp({
        email: cleanEmail,
        name: formData.name.trim(),
        phone: formData.phone.trim(),
        password: formData.password,
      });
      setOtpSent(true);
      setOtp('');
      setResendCooldown(60);
      setOtpMessage(res?.message || `6-digit OTP sent to ${cleanEmail}.`);
    } catch (err) {
      setError(err?.response?.data?.message || err.message || 'Failed to send OTP. Please try again.');
    } finally {
      setOtpLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    const cleanEmail = formData.email.trim().toLowerCase();
    if (otp.trim().length !== 6) {
      setError('Please enter the 6-digit OTP sent to your email.');
      return;
    }

    try {
      setVerifyLoading(true);
      setError('');
      await authService.checkRegisterOtp({
        email: cleanEmail,
        otp: otp.trim(),
      });
      setEmailVerified(true);
      setOtpMessage('Email verified successfully!');
    } catch (err) {
      setError(err?.response?.data?.message || err.message || 'Invalid or expired OTP.');
    } finally {
      setVerifyLoading(false);
    }
  };

  const handleRegister = async () => {
    if (!agreed) {
      setError('Please check and agree to the Terms & Conditions to create an account.');
      return;
    }

    if (!formData.name.trim()) {
      setError('Please enter your full name.');
      return;
    }

    if (!formData.email.trim()) {
      setError('Please enter your email address.');
      return;
    }

    if (!emailVerified) {
      setError('Please verify your email with OTP before signing up.');
      return;
    }

    if (!formData.phone.trim()) {
      setError('Please enter your phone number.');
      return;
    }

    if (!formData.password.trim()) {
      setError('Please create a password.');
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    if (formData.password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    try {
      setLoading(true);
      setError('');
      await verifyRegisterOtp({
        name: formData.name.trim(),
        email: formData.email.trim().toLowerCase(),
        phone: formData.phone.trim(),
        password: formData.password,
        otp: otp.trim(),
      });
      navigation.reset({
        index: 0,
        routes: [{ name: 'Main' }],
      });
    } catch (err) {
      setError(err?.response?.data?.message || err.message || 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: insets.top + 20, paddingBottom: insets.bottom + 20 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Main'))}
          activeOpacity={0.7}
        >
          <Ionicons name="arrow-back" size={22} color={colors.textPrimary} />
        </TouchableOpacity>

        <View style={styles.header}>
          <Text style={styles.title}>Create Account</Text>
          <Text style={styles.subtitle}>Join thousands of students learning today</Text>
        </View>

        <View style={[styles.card, shadows.lg]}>
          {error ? (
            <View style={styles.errorBanner}>
              <Ionicons name="alert-circle" size={18} color={colors.error} />
              <View style={{ flex: 1 }}>
                <Text style={styles.errorBannerText}>{error}</Text>
                {error.toLowerCase().includes('already exists') && (
                  <TouchableOpacity
                    onPress={() => navigation.navigate('Login')}
                    style={{ marginTop: 4 }}
                  >
                    <Text style={{ color: colors.primary, fontWeight: '700', fontSize: 12 }}>
                      👉 Tap here to Login with this account
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          ) : null}

          <CustomInput
            label="Full Name *"
            placeholder="e.g. Akhil Kumar"
            value={formData.name}
            onChangeText={(text) => handleChange('name', text)}
            leftIcon={<Ionicons name="person-outline" size={20} color={colors.primary} />}
          />

          <View style={styles.emailSection}>
            <Text style={styles.inputLabel}>Email Address *</Text>
            <View style={styles.emailRow}>
              <View style={styles.emailInputWrap}>
                <Ionicons name="mail-outline" size={19} color={colors.primary} style={{ marginRight: 8 }} />
                <TextInput
                  style={styles.emailInput}
                  placeholder="name@example.com"
                  placeholderTextColor={colors.textMuted}
                  value={formData.email}
                  onChangeText={(text) => handleChange('email', text)}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              </View>
              <TouchableOpacity
                style={[
                  styles.sendOtpBtn,
                  emailVerified && styles.verifiedBtn,
                  (otpLoading || resendCooldown > 0 || emailVerified) && styles.sendOtpBtnDisabled,
                ]}
                onPress={handleSendOtp}
                disabled={otpLoading || resendCooldown > 0 || emailVerified}
                activeOpacity={0.8}
              >
                {otpLoading ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Text style={styles.sendOtpBtnText} numberOfLines={1}>
                    {emailVerified
                      ? 'Verified ✓'
                      : resendCooldown > 0
                      ? `${resendCooldown}s`
                      : otpSent
                      ? 'Resend'
                      : 'Send OTP'}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
            {otpMessage ? (
              <View style={styles.otpSuccessBanner}>
                <Ionicons name="checkmark-circle" size={16} color={colors.primary} />
                <Text style={styles.otpSuccessText}>{otpMessage}</Text>
              </View>
            ) : null}
          </View>

          {otpSent && !emailVerified ? (
            <View style={styles.emailSection}>
              <Text style={styles.inputLabel}>Enter OTP *</Text>
              <View style={styles.emailRow}>
                <View style={styles.emailInputWrap}>
                  <Ionicons name="key-outline" size={19} color={colors.primary} style={{ marginRight: 8 }} />
                  <TextInput
                    style={styles.emailInput}
                    placeholder="Enter 6-digit OTP"
                    placeholderTextColor={colors.textMuted}
                    value={otp}
                    onChangeText={(text) => {
                      setOtp(text.replace(/[^0-9]/g, ''));
                      setError('');
                    }}
                    keyboardType="number-pad"
                    maxLength={6}
                  />
                </View>
                <TouchableOpacity
                  style={[
                    styles.verifyOtpBtn,
                    verifyLoading && styles.sendOtpBtnDisabled,
                  ]}
                  onPress={handleVerifyOtp}
                  disabled={verifyLoading}
                  activeOpacity={0.8}
                >
                  {verifyLoading ? (
                    <ActivityIndicator size="small" color="#ffffff" />
                  ) : (
                    <Text style={styles.sendOtpBtnText} numberOfLines={1}>
                      Verify
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          ) : null}

          <CustomInput
            label="Phone / WhatsApp Number *"
            placeholder="e.g. 9876543210"
            value={formData.phone}
            onChangeText={(text) => handleChange('phone', text)}
            keyboardType="phone-pad"
            leftIcon={<Ionicons name="call-outline" size={20} color={colors.primary} />}
          />

          <CustomInput
            label="Password *"
            placeholder="Minimum 6 characters"
            value={formData.password}
            onChangeText={(text) => handleChange('password', text)}
            isPassword
            leftIcon={<Ionicons name="lock-closed-outline" size={20} color={colors.textSecondary} />}
          />

          <CustomInput
            label="Confirm Password *"
            placeholder="Re-enter your password"
            value={formData.confirmPassword}
            onChangeText={(text) => handleChange('confirmPassword', text)}
            isPassword
            leftIcon={<Ionicons name="lock-closed-outline" size={20} color={colors.textSecondary} />}
          />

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
            title={t('register')}
            onPress={handleRegister}
            loading={loading}
            variant="primary"
            size="lg"
            style={styles.submitBtn}
          />
        </View>

        <View style={styles.footerRow}>
          <Text style={styles.footerText}>Already have an account? </Text>
          <TouchableOpacity
            onPress={() => navigation.navigate('Login')}
            activeOpacity={0.7}
          >
            <Text style={styles.loginLink}>Login</Text>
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
    paddingHorizontal: 20,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 16,
  },
  header: {
    marginBottom: 20,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    color: colors.primaryDark,
  },
  subtitle: {
    fontSize: 14,
    color: colors.textSecondary,
    marginTop: 4,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.errorLight,
    padding: 12,
    borderRadius: 10,
    marginBottom: 16,
    gap: 8,
  },
  errorBannerText: {
    color: colors.error,
    fontSize: 13,
    flex: 1,
    fontWeight: '500',
  },
  submitBtn: {
    marginTop: 10,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginVertical: 20,
  },
  footerText: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  loginLink: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.primary,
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
  emailSection: {
    marginBottom: 14,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: 6,
  },
  emailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  emailInputWrap: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 12,
    height: 48,
    paddingHorizontal: 12,
  },
  emailInput: {
    flex: 1,
    minWidth: 0,
    fontSize: 14,
    color: colors.textPrimary,
    paddingVertical: 0,
  },
  sendOtpBtn: {
    flexShrink: 0,
    height: 48,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  verifyOtpBtn: {
    flexShrink: 0,
    height: 48,
    paddingHorizontal: 18,
    borderRadius: 12,
    backgroundColor: '#059669',
    alignItems: 'center',
    justifyContent: 'center',
  },
  verifiedBtn: {
    backgroundColor: '#059669',
    opacity: 1,
  },
  sendOtpBtnDisabled: {
    opacity: 0.65,
  },
  sendOtpBtnText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },
  otpSuccessBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ecfdf5',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginTop: 8,
    gap: 6,
  },
  otpSuccessText: {
    flex: 1,
    fontSize: 12,
    color: colors.primaryDark,
    fontWeight: '600',
  },
});
