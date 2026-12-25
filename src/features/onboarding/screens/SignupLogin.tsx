import React, { useState, useRef, useMemo } from 'react';
import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    StyleSheet,
    ActivityIndicator,
    Platform,
} from 'react-native';
import { KeyboardAwareScrollView, KeyboardToolbar } from 'react-native-keyboard-controller';
import { notificationService } from '../../../utils/notificationUtils';
import { FontAwesome as FaIcon, MaterialCommunityIcons as MdIcon } from '@expo/vector-icons';
import instance from '../../../services/axios';
import requests from '../../../services/requests';
import { useStore } from '../../../store/store';
import { FONTSIZE, SPACING } from '../../../theme/theme';
import Mascot from '../../../components/Mascot';
import CustomPicker from '../../../components/CustomPickerComponent';
import { useAnalytics } from '../../../utils/analytics';
import { useTheme } from '../../../contexts/ThemeContext';
import { SafeText } from '../../../components/safeText';
import ReadingReminderSetupModal from '../components/ReadingReminderSetupModal';

const EyeIcon: React.FC<{ visible: boolean; onPress: () => void; styles: any }> = ({
    visible,
    onPress,
    styles,
}) => (
    <TouchableOpacity onPress={onPress}>
        {visible ? (
            <MdIcon name="eye" style={[styles.icon, styles.eyeIcon]} />
        ) : (
            <MdIcon name="eye-off" style={[styles.icon, styles.eyeIcon]} />
        )}
    </TouchableOpacity>
);
const LOGIN_INPUTS = ['loginEmail', 'loginPass'] as const;
const SIGNUP_INPUTS = [
    'signupName',
    'signupUserName',
    'signupEmail',
    'signupPass',
    'signupPassCnf',
] as const;

const SignupLogin: React.FC = ({ navigation, route }: any) => {
    const login = useStore((state: any) => state.login);
    const onboardingData = useStore((state: any) => state.onboardingData);
    const setReminderSetupShown = useStore((state: any) => state.setReminderSetupShown);
    const setPreferredReminderTime = useStore((state: any) => state.setPreferredReminderTime);
    const clearOnboardingData = useStore((state: any) => state.clearOnboardingData);
    const analytics = useAnalytics();
    const { COLORS } = useTheme();
    const styles = useMemo(() => createStyles(COLORS), [COLORS]);

    const [isRegistration, setIsRegistration] = useState<boolean>(
        route?.params?.initialMode === 'login' ? false : (route?.params?.fromOnboarding ?? true),
    );
    const [passwordVisible, setPasswordVisible] = useState<boolean>(false);
    const [focusedInput, setFocusedInput] = useState<string>('');
    const [mascotEmotion, setMascotEmotion] = useState<string>('welcome');

    // Input states
    const [loginEmail, setLoginEmail] = useState('');
    const [loginPass, setLoginPass] = useState('');
    const [signupName, setSignupName] = useState('');
    const [signupUserName, setSignupUserName] = useState('');
    const [signupEmail, setSignupEmail] = useState('');
    const [signupPhone, setSignupPhone] = useState('');
    const [signupPass, setSignupPass] = useState('');
    const [signupPassCnf, setSignupPassCnf] = useState('');
    const [source, setSource] = useState<string | null>(null);
    const [loginMessage, setLoginMessage] = useState({ text: '', color: COLORS.primaryBlackHex });
    const [signupMessage, setSignupMessage] = useState({ text: '', color: COLORS.primaryBlackHex });
    const [isLoading, setIsLoading] = useState(false);
    const [newsletterOptIn, setNewsletterOptIn] = useState(true);
    const [selectedGoals, setSelectedGoals] = useState<string[]>([]);
    const [otherGoalText, setOtherGoalText] = useState('');
    const [signupStep, setSignupStep] = useState<1 | 2>(1);

    const SIGNUP_GOAL_OPTIONS = [
        'Start / get back into reading',
        'Track & stay consistent',
        'Discover new books',
        'Read with friends',
        'ARCs & giveaways',
        'Rent or buy books',
        'Read with Yomi',
        'Other',
    ];

    const toggleGoal = (goal: string) => {
        setSelectedGoals((prev) =>
            prev.includes(goal) ? prev.filter((g) => g !== goal) : [...prev, goal]
        );
    };
    const [showReminderModal, setShowReminderModal] = useState(false);
    const [pendingUserData, setPendingUserData] = useState<any>(null);

    const reminderSetupShown = useStore((state: any) => state.reminderSetupShown);

    // Refs for toolbar prev/next focus management
    const inputRefs = useRef<Record<string, TextInput | null>>({});

    const activeInputList = isRegistration ? SIGNUP_INPUTS : LOGIN_INPUTS;

    const focusNext = () => {
        const idx = activeInputList.indexOf(focusedInput as any);
        if (idx !== -1 && idx < activeInputList.length - 1) {
            inputRefs.current[activeInputList[idx + 1]]?.focus();
        }
    };

    const focusPrev = () => {
        const idx = activeInputList.indexOf(focusedInput as any);
        if (idx > 0) {
            inputRefs.current[activeInputList[idx - 1]]?.focus();
        }
    };

    const isFirstInput = activeInputList.indexOf(focusedInput as any) <= 0;
    const isLastInput =
        activeInputList.indexOf(focusedInput as any) >= activeInputList.length - 1;

    const handleNotificationPermission = async (userData: any, isNewSignup = false) => {
        try {
            // Use the notification service's permission flow
            const result = await notificationService.requestPermissions('general');
            const token = result.success ? notificationService.getPushToken() : null;
            completeLogin(userData, token, isNewSignup);
        } catch {
            completeLogin(userData, null, isNewSignup);
        }
    };

    const flushOnboardingData = async (userData: any) => {
        const token = userData?.accessToken;
        if (!token || !onboardingData) return;

        try {
            const tasks: Promise<any>[] = [];

            if (onboardingData.goal) {
                tasks.push(
                    instance.post(
                        requests.submitGoal,
                        { goal: onboardingData.goal.goal, goalType: onboardingData.goal.goalType },
                        { headers: { Authorization: `Bearer ${token}` } },
                    ),
                );
            }

            if (tasks.length > 0) {
                await Promise.allSettled(tasks);
            }

            if (onboardingData.reminderPreset) {
                const { hour, minute } = onboardingData.reminderPreset;
                await notificationService.schedulePreferredReminder(hour, minute);
                const formatted = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
                setPreferredReminderTime(formatted);
                setReminderSetupShown(true);
            }

            clearOnboardingData();
        } catch (err) {
            console.warn('[SignupLogin] Failed to flush onboarding data:', err);
        }
    };

    // Complete login process
    const completeLogin = async (userData: any, notificationToken: string | null, isNewSignup = false) => {
        const newUser = {
            ...userData,
            notificationToken: notificationToken,
        };

        if (isNewSignup) {
            await flushOnboardingData(newUser);
        } else {
            // Returning user logging in: don't overwrite their existing goal or reminder
            clearOnboardingData();
        }
        login(newUser);

        // Update notification token on server if we have one
        if (notificationToken) {
            try {
                const updateResponse = await instance.post(requests.registerNotificationToken, {
                    userId: userData.userId,
                    token: notificationToken,
                    device: Platform.OS,
                });
                if (updateResponse.data.message !== 'Notification token saved') {
                    console.log('Failed to update notification token');
                }
            } catch (error) {
                console.log('Error updating notification token:', error);
            }
        }
    };

    // ----- Focus / mascot -----
    const handleFocus = (inputName: string) => {
        setFocusedInput(inputName);
        if (['loginPass', 'signupPass', 'signupPassCnf'].includes(inputName)) {
            setMascotEmotion(passwordVisible ? 'eyesPeeping' : 'eyesClosed');
        } else {
            setMascotEmotion('welcome');
        }
    };

    const togglePasswordVisibility = () => {
        setPasswordVisible((v) => !v);
        setMascotEmotion((e) => (e === 'eyesClosed' ? 'eyesPeeping' : 'eyesClosed'));
    };

    const toggleRegistration = () => {
        const nextMode = !isRegistration;
        setIsRegistration(nextMode);
        setSignupStep(1);
        setLoginMessage({ text: '', color: COLORS.primaryBlackHex });
        setSignupMessage({ text: '', color: COLORS.primaryBlackHex });
        analytics.track('auth_mode_switched', { isRegistration: nextMode });
    };

    const validateEmail = (email: string) => /\S+@\S+\.\S+/.test(email);
    const validatePhone = (phone: string) => /^\+?[1-9]\d{6,14}$/.test(phone.replace(/[\s\-()]/g, ''));

    const handleLogin = async () => {
        if (!loginEmail || !loginPass) {
            setLoginMessage({ text: 'Please fill all the details', color: COLORS.primaryRedHex });
            analytics.track('login_failed', { error: 'Validation Error: Missing details' });
            return;
        }
        setIsLoading(true);
        analytics.track('login_initiated');
        try {
            const localTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
            const { data } = await instance.post(requests.userLogin, {
                email: loginEmail,
                pass: loginPass,
                userTimezone: localTimezone,
            });
            if (data.data.message === 1) {
                const userData = {
                    accessToken: data.data.accessToken,
                    refreshToken: data.data.refreshToken,
                    userId: data.data.userId,
                    userEmail: data.data.email,
                    userAddress: data.data.address,
                    userPhone: data.data.phone,
                    userName: data.data.fullName,
                    userUniqueUserName: data.data.name,
                    deposit: data.data.deposit,
                    profilePic: data.data.profilePic,
                    userTimezone: data.data.userTimezone || localTimezone,
                };
                await handleNotificationPermission(userData);
                await analytics.identifyUser(String(userData.userId), {
                    userId: String(userData.userId),
                    email: userData.userEmail,
                    name: userData.userName,
                    username: userData.userUniqueUserName,
                });
                analytics.login('email');
            } else {
                setLoginMessage({ text: data.data.message, color: COLORS.primaryRedHex });
                analytics.track('login_failed', { error: data.data.message });
            }
        } catch (error: any) {
            const errMsg = error?.response?.data?.message || error.message || 'There was an error! Please try again.';
            setLoginMessage({
                text: errMsg,
                color: COLORS.primaryRedHex,
            });
            analytics.track('login_failed', { error: errMsg });
        } finally {
            setIsLoading(false);
        }
    };

    const handleSignupNextStep = () => {
        if (!signupName.trim() || !signupUserName.trim() || !signupEmail.trim() || !signupPass || !signupPassCnf) {
            setSignupMessage({ text: 'Please fill your name, username, email, and password.', color: COLORS.primaryRedHex });
            analytics.track('signup_failed', { error: 'Validation Error: Incomplete form' });
            return;
        }
        if (!validateEmail(signupEmail)) {
            setSignupMessage({ text: 'Please enter a valid email address.', color: COLORS.primaryRedHex });
            analytics.track('signup_failed', { error: 'Validation Error: Invalid email' });
            return;
        }
        if (signupPass !== signupPassCnf) {
            setSignupMessage({ text: 'Passwords do not match.', color: COLORS.primaryRedHex });
            analytics.track('signup_failed', { error: "Validation Error: Passwords don't match" });
            return;
        }
        setSignupMessage({ text: '', color: COLORS.primaryBlackHex });
        setSignupStep(2);
    };

    const handleSignup = async () => {
        if (!signupName.trim() || !signupUserName.trim() || !signupEmail.trim() || !signupPass || !signupPassCnf) {
            setSignupMessage({ text: 'Please fill your name, username, email, and password.', color: COLORS.primaryRedHex });
            analytics.track('signup_failed', { error: 'Validation Error: Incomplete form' });
            return;
        }
        if (!validateEmail(signupEmail)) {
            setSignupMessage({ text: 'Please enter a valid email address.', color: COLORS.primaryRedHex });
            analytics.track('signup_failed', { error: 'Validation Error: Invalid email' });
            return;
        }
        if (signupPhone && !validatePhone(signupPhone)) {
            setSignupMessage({ text: 'Please enter a valid phone number.', color: COLORS.primaryRedHex });
            analytics.track('signup_failed', { error: 'Validation Error: Invalid phone number' });
            return;
        }
        if (signupPass !== signupPassCnf) {
            setSignupMessage({ text: 'Passwords do not match.', color: COLORS.primaryRedHex });
            analytics.track('signup_failed', { error: "Validation Error: Passwords don't match" });
            return;
        }
        setSignupMessage({ text: '', color: COLORS.primaryBlackHex });

        setIsLoading(true);
        analytics.track('signup_initiated');
        try {
            const localTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
            const payload: any = {
                name: signupName,
                userName: signupUserName,
                email: signupEmail,
                password: signupPass,
                signupPassCnf,
                source: source || 'App Store',
                newsletterOptIn,
                ...(selectedGoals.length > 0 ? { signupGoals: selectedGoals } : {}),
                ...(selectedGoals.includes('Other') && otherGoalText.trim()
                    ? { signupGoalOther: otherGoalText.trim() }
                    : {}),
                userTimezone: localTimezone,
            };
            if (signupPhone) payload.phone = signupPhone;

            const { data } = await instance.post(requests.userSignup, payload);
            if (data.data.message === 1) {
                let sessionData = data.data;

                // Fallback auto-login if tokens were not in the signup response
                if (!sessionData.accessToken) {
                    try {
                        const loginRes = await instance.post(requests.userLogin, {
                            email: signupEmail,
                            pass: signupPass,
                            userTimezone: localTimezone,
                        });
                        if (loginRes.data?.data?.message === 1) {
                            sessionData = { ...sessionData, ...loginRes.data.data };
                        }
                    } catch (loginErr) {
                        console.warn('[SignupLogin] Fallback auto-login error:', loginErr);
                    }
                }

                const newUserId = sessionData.userId || sessionData.data?.userId;
                if (newUserId) {
                    analytics.identifyUser(String(newUserId), {
                        userId: newUserId,
                        email: signupEmail,
                        name: signupName,
                        userName: signupUserName,
                        phone: signupPhone || undefined,
                    });
                }
                analytics.signup('email');

                const userData = {
                    accessToken: sessionData.accessToken,
                    refreshToken: sessionData.refreshToken,
                    userId: sessionData.userId,
                    userEmail: sessionData.email || signupEmail,
                    userAddress: sessionData.address || null,
                    userPhone: sessionData.phone || signupPhone || null,
                    userName: sessionData.fullName || signupName,
                    userUniqueUserName: sessionData.name || signupUserName,
                    deposit: sessionData.deposit || 0,
                    profilePic: sessionData.profilePic || 'https://i.ibb.co/kywWFSC/icon-avatar.png',
                    userTimezone: sessionData.userTimezone || localTimezone,
                };

                // If user hasn't configured reminders yet, prompt them with the reminder modal
                // and finalize auto-login right after they pick a time (or skip)
                if (!reminderSetupShown && !onboardingData?.reminderPreset) {
                    setPendingUserData(userData);
                    setShowReminderModal(true);
                } else {
                    await handleNotificationPermission(userData, true);
                    analytics.login('email');
                }
            } else {
                setSignupMessage({ text: data.data.message, color: COLORS.primaryRedHex });
                analytics.track('signup_failed', { error: data.data.message });
            }
        } catch (error: any) {
            const errMsg = error?.response?.data?.message || error.message || 'Signup failed. Try again.';
            setSignupMessage({
                text: errMsg,
                color: COLORS.primaryRedHex,
            });
            analytics.track('signup_failed', { error: errMsg });
        } finally {
            setIsLoading(false);
        }
    };

    const forgotPassword = async () => {
        if (!loginEmail) {
            setLoginMessage({ text: 'Please fill the email address', color: COLORS.primaryRedHex });
            analytics.track('forgot_password_failed', { error: 'Validation Error: Email missing' });
            return;
        }
        analytics.track('forgot_password_initiated', { email: loginEmail });
        try {
            await instance.post(requests.forgotPassword, { email: loginEmail });
            setLoginMessage({ text: 'Reset link has been sent to this email id.', color: COLORS.primaryRedHex });
            analytics.track('forgot_password_success');
        } catch (error: any) {
            setLoginMessage({ text: 'There was an error! Please try again.', color: COLORS.primaryRedHex });
            analytics.track('forgot_password_failed', { error: error?.message || 'Request failed' });
        }
    };

    const openWebView = (url: string) => navigation.push('Resources', { url });

    // ----- Shared ref setter -----
    const setRef = (name: string) => (ref: TextInput | null) => {
        inputRefs.current[name] = ref;
    };

    // ----- Render -----
    return (
        <>
            <KeyboardAwareScrollView
                style={{ flex: 1, backgroundColor: COLORS.primaryBlackHex }}
                contentContainerStyle={styles.contentContainer}
                keyboardShouldPersistTaps="handled"
                bottomOffset={80}
            >
                <View style={styles.wrapper}>
                    {!isRegistration ? (
                        /* ===== LOGIN ===== */
                        <View style={styles.formContainer}>
                            <Mascot emotion={mascotEmotion} />
                            <Text style={styles.title}>Login</Text>
                            <Text style={styles.subtitle}>Welcome back, reader</Text>
                            {!!loginMessage.text && (
                                <View style={styles.errorBanner}>
                                    <Text style={[styles.statusMessage, { color: loginMessage.color }]}>
                                        {loginMessage.text}
                                    </Text>
                                </View>
                            )}

                            <View style={styles.inputBox}>
                                <View style={[styles.inputWrapper, focusedInput === 'loginEmail' && styles.highlightedInput]}>
                                    <TextInput
                                        ref={setRef('loginEmail')}
                                        style={styles.input}
                                        placeholder="Email id"
                                        placeholderTextColor={COLORS.secondaryLightGreyHex}
                                        autoCapitalize="none"
                                        keyboardType="email-address"
                                        returnKeyType="next"
                                        onFocus={() => handleFocus('loginEmail')}
                                        onSubmitEditing={focusNext}
                                        blurOnSubmit={false}
                                        value={loginEmail}
                                        onChangeText={setLoginEmail}
                                    />
                                    <FaIcon name="user" style={styles.icon} />
                                </View>
                            </View>

                            <View style={styles.inputBox}>
                                <View style={[styles.inputWrapper, focusedInput === 'loginPass' && styles.highlightedInput]}>
                                    <TextInput
                                        ref={setRef('loginPass')}
                                        style={styles.input}
                                        placeholder="Password"
                                        placeholderTextColor={COLORS.secondaryLightGreyHex}
                                        secureTextEntry={!passwordVisible}
                                        autoCapitalize="none"
                                        returnKeyType="done"
                                        onFocus={() => handleFocus('loginPass')}
                                        onSubmitEditing={handleLogin}
                                        value={loginPass}
                                        onChangeText={setLoginPass}
                                    />
                                    <EyeIcon visible={passwordVisible} onPress={togglePasswordVisibility} styles={styles} />
                                </View>
                            </View>

                            <TouchableOpacity onPress={forgotPassword}>
                                <SafeText style={styles.forgotText}>Forgot password?</SafeText>
                            </TouchableOpacity>

                            <TouchableOpacity onPress={handleLogin} style={styles.button} disabled={isLoading}>
                                {isLoading
                                    ? <ActivityIndicator size="small" color={COLORS.primaryWhiteHex} />
                                    : <Text style={styles.buttonText}>Login</Text>}
                            </TouchableOpacity>

                            <View style={styles.registerLink}>
                                <Text style={styles.switchText}>
                                    Don't have an account?{' '}
                                    <SafeText style={styles.linkText} onPress={toggleRegistration}>Register </SafeText>
                                </Text>
                            </View>
                        </View>
                    ) : (
                        /* ===== SIGN UP ===== */
                        <View style={styles.formContainer}>
                            <Mascot emotion={mascotEmotion} />
                            <View style={styles.progressBarTrack}>
                                <View style={[styles.progressBarSegment, styles.progressBarActive]} />
                                <View
                                    style={[
                                        styles.progressBarSegment,
                                        signupStep === 2 && styles.progressBarActive,
                                    ]}
                                />
                            </View>
                            <Text style={styles.title}>Create account</Text>
                            <Text style={styles.subtitle}>
                                {signupStep === 1
                                    ? 'Start your reading journey'
                                    : 'Tailor Biblophile to your reading'}
                            </Text>
                            {!!signupMessage.text && (
                                <View style={styles.errorBanner}>
                                    <Text style={[styles.statusMessage, { color: signupMessage.color }]}>
                                        {signupMessage.text}
                                    </Text>
                                </View>
                            )}

                            {signupStep === 1 ? (
                                <>
                            <View style={styles.inputBox}>
                                <View style={[styles.inputWrapper, focusedInput === 'signupName' && styles.highlightedInput]}>
                                    <TextInput
                                        ref={setRef('signupName')}
                                        style={styles.input}
                                        placeholder="Full Name"
                                        placeholderTextColor={COLORS.secondaryLightGreyHex}
                                        autoCapitalize="words"
                                        returnKeyType="next"
                                        onFocus={() => handleFocus('signupName')}
                                        onSubmitEditing={focusNext}
                                        blurOnSubmit={false}
                                        value={signupName}
                                        onChangeText={setSignupName}
                                    />
                                    <FaIcon name="user" style={styles.icon} />
                                </View>
                            </View>

                            <View style={styles.inputBox}>
                                <View style={[styles.inputWrapper, focusedInput === 'signupUserName' && styles.highlightedInput]}>
                                    <TextInput
                                        ref={setRef('signupUserName')}
                                        style={styles.input}
                                        placeholder="Unique Username"
                                        placeholderTextColor={COLORS.secondaryLightGreyHex}
                                        autoCapitalize="none"
                                        returnKeyType="next"
                                        onFocus={() => handleFocus('signupUserName')}
                                        onSubmitEditing={focusNext}
                                        blurOnSubmit={false}
                                        value={signupUserName}
                                        onChangeText={setSignupUserName}
                                    />
                                    <FaIcon name="user" style={styles.icon} />
                                </View>
                            </View>

                            <View style={styles.inputBox}>
                                <View style={[styles.inputWrapper, focusedInput === 'signupEmail' && styles.highlightedInput]}>
                                    <TextInput
                                        ref={setRef('signupEmail')}
                                        style={styles.input}
                                        placeholder="Email id"
                                        placeholderTextColor={COLORS.secondaryLightGreyHex}
                                        autoCapitalize="none"
                                        keyboardType="email-address"
                                        returnKeyType="next"
                                        onFocus={() => handleFocus('signupEmail')}
                                        onSubmitEditing={focusNext}
                                        blurOnSubmit={false}
                                        value={signupEmail}
                                        onChangeText={setSignupEmail}
                                    />
                                    <MdIcon name="email" style={styles.icon} />
                                </View>
                            </View>

                            <View style={styles.inputBox}>
                                <View style={[styles.inputWrapper, focusedInput === 'signupPass' && styles.highlightedInput]}>
                                    <TextInput
                                        ref={setRef('signupPass')}
                                        style={styles.input}
                                        placeholder="Password"
                                        placeholderTextColor={COLORS.secondaryLightGreyHex}
                                        secureTextEntry={!passwordVisible}
                                        autoCapitalize="none"
                                        returnKeyType="next"
                                        onFocus={() => handleFocus('signupPass')}
                                        onSubmitEditing={focusNext}
                                        blurOnSubmit={false}
                                        value={signupPass}
                                        onChangeText={setSignupPass}
                                    />
                                    <EyeIcon
                                        visible={passwordVisible}
                                        onPress={() => setPasswordVisible(!passwordVisible)}
                                        styles={styles}
                                    />
                                </View>
                            </View>

                            <View style={styles.inputBox}>
                                <View style={[styles.inputWrapper, focusedInput === 'signupPassCnf' && styles.highlightedInput]}>
                                    <TextInput
                                        ref={setRef('signupPassCnf')}
                                        style={styles.input}
                                        placeholder="Confirm password"
                                        placeholderTextColor={COLORS.secondaryLightGreyHex}
                                        secureTextEntry
                                        autoCapitalize="none"
                                        returnKeyType="done"
                                        onFocus={() => handleFocus('signupPassCnf')}
                                        onSubmitEditing={handleSignup}
                                        value={signupPassCnf}
                                        onChangeText={setSignupPassCnf}
                                    />
                                    <FaIcon name="lock" style={styles.icon} />
                                </View>
                            </View>

                            <TouchableOpacity onPress={handleSignupNextStep} style={styles.button}>
                                <Text style={styles.buttonText}>Continue</Text>
                            </TouchableOpacity>
                                </>
                            ) : (
                                <>
                            <Text style={styles.promptText}>How did you find us? (Optional)</Text>
                            <View style={styles.inputBox}>
                                <CustomPicker
                                    selectedValue={source}
                                    onValueChange={setSource}
                                    options={[
                                        { label: 'Yomi (Reader)', value: 'Yomi', icon: 'menu-book' },
                                        { label: 'Social Media', value: 'Social Media', icon: 'share' },
                                        { label: 'Friends/Word of Mouth', value: 'Word of Mouth', icon: 'people' },
                                        { label: 'Online Ads', value: 'Online Ads', icon: 'campaign' },
                                        { label: 'App Store', value: 'App Store', icon: 'store' },
                                        { label: 'Influencer/Online Communities', value: 'Forums or Online Communities', icon: 'forum' },
                                        { label: 'Print Media', value: 'Print Media', icon: 'local-library' },
                                        { label: 'Other', value: 'Other', icon: 'more-horiz' },
                                    ]}
                                />
                            </View>

                            <View style={styles.goalsSection}>
                                <Text style={styles.promptText}>What do you want Biblophile to help you with? (Optional)</Text>
                                <View style={styles.chipsWrap}>
                                    {SIGNUP_GOAL_OPTIONS.map((goal) => {
                                        const isSelected = selectedGoals.includes(goal);
                                        return (
                                            <TouchableOpacity
                                                key={goal}
                                                onPress={() => toggleGoal(goal)}
                                                style={[styles.goalChip, isSelected && styles.goalChipSelected]}
                                            >
                                                <Text style={[styles.goalChipText, isSelected && styles.goalChipTextSelected]}>
                                                    {goal}
                                                </Text>
                                            </TouchableOpacity>
                                        );
                                    })}
                                </View>
                                {selectedGoals.includes('Other') && (
                                    <View style={[styles.inputBox, { marginTop: 10, marginBottom: 4 }]}>
                                        <TextInput
                                            style={styles.input}
                                            placeholder="Tell us what you're looking for (optional)"
                                            placeholderTextColor={COLORS.secondaryLightGreyHex}
                                            value={otherGoalText}
                                            onChangeText={setOtherGoalText}
                                            maxLength={255}
                                        />
                                    </View>
                                )}
                            </View>

                            <View style={styles.newsletterContainer}>
                                <TouchableOpacity
                                    style={styles.checkboxRow}
                                    onPress={() => setNewsletterOptIn((v) => !v)}
                                >
                                    <MdIcon
                                        name={newsletterOptIn ? 'checkbox-marked' : 'checkbox-blank-outline'}
                                        size={22}
                                        color={COLORS.primaryOrangeHex}
                                    />
                                    <Text style={styles.newsletterText}>
                                        Send me book recommendations & reader updates
                                    </Text>
                                </TouchableOpacity>
                            </View>

                            <View style={styles.stepActionsRow}>
                                <TouchableOpacity
                                    onPress={() => setSignupStep(1)}
                                    style={styles.backButton}
                                    disabled={isLoading}
                                >
                                    <Text style={styles.backButtonText}>Back</Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                    onPress={handleSignup}
                                    style={[styles.button, { flex: 1, width: undefined, marginTop: 0 }]}
                                    disabled={isLoading}
                                >
                                    {isLoading
                                        ? <ActivityIndicator size="small" color={COLORS.primaryWhiteHex} />
                                        : <Text style={styles.buttonText}>Signup</Text>}
                                </TouchableOpacity>
                            </View>
                                </>
                            )}

                            <View style={styles.registerLink}>
                                <Text style={styles.switchText}>
                                    Already have an account?{' '}
                                    <SafeText style={styles.linkText} onPress={toggleRegistration}>Login</SafeText>
                                </Text>
                            </View>
                        </View>
                    )}

                    <Text style={styles.agreementFooterText}>
                        By continuing, you agree to our{' '}
                        <SafeText
                            style={styles.agreementFooterLink}
                            onPress={() => openWebView('https://biblophile.com/policies/terms-of-service.php')}
                        >
                            Terms of Service
                        </SafeText>
                        {' '}and{' '}
                        <SafeText
                            style={styles.agreementFooterLink}
                            onPress={() => openWebView('https://biblophile.com/policies/privacy-policy.php')}
                        >
                            Privacy Policy
                        </SafeText>
                        .
                    </Text>
                </View>
            </KeyboardAwareScrollView>

            {/* Keyboard toolbar — appears above the software keyboard */}
            <KeyboardToolbar
                onPrevCallback={focusPrev}
                onNextCallback={focusNext}
                isPrevDisabled={isFirstInput}
                isNextDisabled={isLastInput}
                onDoneCallback={() => inputRefs.current[focusedInput]?.blur()}
            />

            {/* Reading reminder setup — shown once after successful signup */}
            <ReadingReminderSetupModal
                visible={showReminderModal}
                onDone={async () => {
                    setShowReminderModal(false);
                    if (pendingUserData) {
                        const userToLogin = pendingUserData;
                        setPendingUserData(null);
                        await handleNotificationPermission(userToLogin, true);
                        analytics.login('email');
                    }
                }}
            />
        </>
    );
};

const createStyles = (COLORS: any) =>
    StyleSheet.create({
        contentContainer: {
            flexGrow: 1,
            justifyContent: 'center',
        },
        wrapper: {
            flex: 1,
            justifyContent: 'center',
            alignItems: 'center',
            paddingHorizontal: 24,
            paddingVertical: 24,
            backgroundColor: COLORS.primaryBlackHex,
        },
        formContainer: {
            width: '100%',
            maxWidth: 420,
            alignItems: 'center',
        },
        progressBarTrack: {
            flexDirection: 'row',
            width: '100%',
            gap: 8,
            marginBottom: 16,
        },
        progressBarSegment: {
            flex: 1,
            height: 4,
            borderRadius: 4,
            backgroundColor: 'rgba(255, 255, 255, 0.15)',
        },
        progressBarActive: {
            backgroundColor: COLORS.primaryOrangeHex,
        },
        errorBanner: {
            width: '100%',
            backgroundColor: 'rgba(220, 53, 53, 0.12)',
            borderWidth: 1,
            borderColor: 'rgba(220, 53, 53, 0.35)',
            borderRadius: 12,
            paddingVertical: 10,
            paddingHorizontal: 14,
            marginBottom: 14,
        },
        statusMessage: {
            fontSize: FONTSIZE.size_12,
            textAlign: 'center',
        },
        title: {
            fontSize: 28,
            fontWeight: '700',
            marginTop: 0,
            marginBottom: 4,
            textAlign: 'center',
            color: COLORS.primaryWhiteHex,
        },
        subtitle: {
            fontSize: FONTSIZE.size_14,
            color: COLORS.secondaryLightGreyHex,
            textAlign: 'center',
            marginBottom: 20,
        },
        inputBox: {
            marginBottom: 14,
            width: '100%',
        },
        inputWrapper: {
            flexDirection: 'row-reverse',
            alignItems: 'center',
            borderWidth: 1.5,
            backgroundColor: COLORS.secondaryDarkGreyHex,
            borderColor: 'rgba(255, 255, 255, 0.16)',
            borderRadius: 14,
            paddingHorizontal: 14,
            height: 52,
        },
        input: {
            flex: 1,
            height: '100%',
            paddingHorizontal: 10,
            fontSize: FONTSIZE.size_14,
            color: COLORS.primaryWhiteHex,
        },
        highlightedInput: {
            borderColor: COLORS.primaryOrangeHex,
            borderWidth: 1.5,
        },
        icon: {
            fontSize: 18,
            marginLeft: 6,
            color: COLORS.primaryOrangeHex,
        },
        eyeIcon: {
            marginLeft: 6,
        },
        button: {
            backgroundColor: COLORS.primaryOrangeHex,
            height: 52,
            justifyContent: 'center',
            alignItems: 'center',
            paddingHorizontal: 20,
            borderRadius: 26,
            marginTop: 8,
            width: '100%',
        },
        buttonText: {
            color: COLORS.primaryWhiteHex,
            fontSize: FONTSIZE.size_16,
            fontWeight: '700',
            textAlign: 'center',
        },
        registerLink: {
            marginTop: 20,
            alignItems: 'center',
        },
        switchText: {
            color: COLORS.secondaryLightGreyHex,
            fontSize: FONTSIZE.size_14,
        },
        linkText: {
            color: COLORS.primaryOrangeHex,
            fontWeight: '600',
            textDecorationLine: 'underline',
        },
        forgotText: {
            color: COLORS.primaryOrangeHex,
            fontSize: FONTSIZE.size_14,
            textDecorationLine: 'underline',
            alignSelf: 'flex-end',
            marginBottom: 8,
        },
        agreementFooterText: {
            marginTop: 20,
            fontSize: FONTSIZE.size_12,
            lineHeight: 18,
            color: COLORS.primaryLightGreyHex,
            textAlign: 'center',
            maxWidth: 340,
        },
        agreementFooterLink: {
            color: COLORS.secondaryLightGreyHex,
            textDecorationLine: 'underline',
        },
        promptText: {
            fontSize: FONTSIZE.size_14,
            fontWeight: '600',
            marginBottom: SPACING.space_10,
            textAlign: 'left',
            color: COLORS.primaryWhiteHex,
        },
        newsletterContainer: {
            width: '100%',
            marginBottom: 14,
        },
        checkboxRow: {
            flexDirection: 'row',
            alignItems: 'center',
        },
        newsletterText: {
            marginLeft: 10,
            color: COLORS.primaryWhiteHex,
            fontSize: FONTSIZE.size_14,
            flex: 1,
        },
        goalsSection: {
            width: '100%',
            marginBottom: 16,
        },
        chipsWrap: {
            flexDirection: 'row',
            flexWrap: 'wrap',
            justifyContent: 'flex-start',
            gap: 8,
        },
        goalChip: {
            paddingHorizontal: 14,
            paddingVertical: 9,
            borderRadius: 20,
            borderWidth: 1,
            borderColor: 'rgba(255, 255, 255, 0.2)',
            backgroundColor: COLORS.secondaryDarkGreyHex,
        },
        goalChipSelected: {
            backgroundColor: COLORS.primaryOrangeHex,
            borderColor: COLORS.primaryOrangeHex,
        },
        goalChipText: {
            color: COLORS.secondaryLightGreyHex,
            fontSize: FONTSIZE.size_12,
        },
        goalChipTextSelected: {
            color: COLORS.primaryWhiteHex,
            fontWeight: '600',
        },
        stepActionsRow: {
            flexDirection: 'row',
            alignItems: 'center',
            width: '100%',
            gap: 12,
            marginTop: 8,
        },
        backButton: {
            height: 52,
            paddingHorizontal: 22,
            borderRadius: 26,
            borderWidth: 1.5,
            borderColor: 'rgba(255, 255, 255, 0.25)',
            justifyContent: 'center',
            alignItems: 'center',
        },
        backButtonText: {
            color: COLORS.primaryWhiteHex,
            fontSize: FONTSIZE.size_14,
            fontWeight: '600',
        },
    });

export default SignupLogin;