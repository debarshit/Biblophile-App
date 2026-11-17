import React, { useMemo, useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  Modal,
  Image,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Share,
  ActivityIndicator,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  FlatList,
  Linking,
} from 'react-native';
import Toast from 'react-native-toast-message';
import { useTheme } from '../../../../contexts/ThemeContext';
import {
  FONTFAMILY,
  FONTSIZE,
  SPACING,
  BORDERRADIUS,
} from '../../../../theme/theme';
import { AntDesign, Feather, Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import instance from '../../../../services/axios';
import requests from '../../../../services/requests';
import { useAnalytics } from '../../../../utils/analytics';
import { useStore } from '../../../../store/store';

export interface ArcCampaign {
  id: number;
  title: string;
  description: string;
  quantityLimit: number;
  startDate: string;
  endDate: string;
  startDateFormatted?: string;
  endDateFormatted?: string;
  bookId: number;
  bookName: string;
  bookPhoto: string;
  bookDescription: string;
  format?: string;
  amazonUrl?: string;
  goodreadsUrl?: string;
  storygraphUrl?: string;
}

export interface UserApplication {
  applicationId: number;
  campaignId: number;
  status: 'pending' | 'approved' | 'rejected';
  reviewStatus: 'pending' | 'submitted' | 'dnf' | 'overdue';
  reviewDueDate: string | null;
  dnfReason?: string | null;
  dnfSubmittedAt?: string | null;
  externalReviewPlatform?: 'amazon' | 'goodreads' | 'storygraph' | 'bookbub' | 'other' | null;
  externalReviewUrl?: string | null;
  externalReviewStatus?: 'none' | 'submitted' | 'verified' | 'rejected';
  externalReviewSubmittedAt?: string | null;
  title: string;
  bookName: string;
  bookPhoto: string;
  bookId: string;
  workId: string;
}

interface FeedbackMessage {
  id: number;
  senderId: number;
  senderName: string;
  senderRole: 'reader' | 'author';
  message: string;
  createdAt: string;
}

interface Props {
  visible: boolean;
  onClose: () => void;
  arc: ArcCampaign | null;
  userApplication?: UserApplication | null;
  showPrivateNotes?: boolean;
  navigation?: any;
}

const formatDate = (dateStr: string) => {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });
};

const getDaysLeft = (endDate: string) => {
  const diff = new Date(endDate).getTime() - Date.now();
  return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
};

type ModalView = 'detail' | 'apply' | 'chat' | 'dnf' | 'externalProof';

const REVIEWER_EXPECTATIONS = [
  'Read the book before its publication date',
  'Share an honest review on Biblophile',
  'Submit your review before the due date',
  'Provide private feedback to the author',
];

export default function ArcModal({ visible, onClose, arc, userApplication, showPrivateNotes = false, navigation }: Props) {
  const { COLORS } = useTheme();
  const styles = useMemo(() => createStyles(COLORS), [COLORS]);
  const analytics = useAnalytics();
  const userDetails = useStore((state: any) => state.userDetails);
  const userId = userDetails[0]?.userId;
  const accessToken = userDetails[0].accessToken;

  const [view, setView] = useState<ModalView>('detail');
  const [applying, setApplying] = useState(false);
  const [applicationFeedback, setApplicationFeedback] = useState('');

  // Local application state to reflect immediate changes (DNF, Proof)
  const [localApp, setLocalApp] = useState<UserApplication | null>(userApplication || null);
  useEffect(() => {
    setLocalApp(userApplication || null);
  }, [userApplication]);

  const activeAppId = localApp?.applicationId;
  const isApplied = Boolean(localApp);

  // DNF State
  const [dnfReason, setDnfReason] = useState('');
  const [dnfLoading, setDnfLoading] = useState(false);

  // External Review Proof State
  const [proofPlatform, setProofPlatform] = useState<'amazon' | 'goodreads' | 'storygraph' | 'other'>('amazon');
  const [proofUrl, setProofUrl] = useState('');
  const [proofLoading, setProofLoading] = useState(false);

  // Chat state
  const [messages, setMessages] = useState<FeedbackMessage[]>([]);
  const [chatLoading, setChatLoading] = useState(false);
  const [newMessage, setNewMessage] = useState('');
  const [sending, setSending] = useState(false);
  const flatListRef = useRef<FlatList>(null);

  useEffect(() => {
    if (view === 'chat' && activeAppId) {
      fetchMessages();
    }
  }, [view, activeAppId]);

  const fetchMessages = async () => {
    if (!activeAppId) return;
    try {
      setChatLoading(true);
      const res = await instance.get(requests.getArcFeedbackMessages(activeAppId));
      setMessages(res.data.data || []);
    } catch {
      Toast.show({ type: 'error', text1: 'Failed to load messages', position: 'bottom' });
    } finally {
      setChatLoading(false);
    }
  };

  const sendMessage = async () => {
    if (!newMessage.trim() || !activeAppId) return;
    const text = newMessage.trim();
    setNewMessage('');
    setSending(true);
    try {
      await instance.post(requests.sendArcFeedbackMessage(activeAppId), {
        message: text,
      });
      await fetchMessages();
      setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
    } catch {
      Toast.show({ type: 'error', text1: 'Failed to send message', position: 'bottom' });
    } finally {
      setSending(false);
    }
  };

  useEffect(() => {
  if (!arc?.id) return;
    instance.post(requests.trackArcEvent(arc.id), { eventType: 'impression' }, {
        headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {}
    }).catch(err => console.error("Error logging impression:", err));

    instance.post(requests.trackArcEvent(arc.id), { eventType: 'arc_pageview' }, {
        headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {}
    }).catch(err => console.error("Error logging pageview:", err));
  }, [arc?.id, accessToken]);

  if (!arc) return null;

  const daysLeft = getDaysLeft(arc.endDate);

  const handleApply = async () => {
    try {
      setApplying(true);
      await instance.post(requests.applyForArc(arc.id), {
        feedback: applicationFeedback,
      });
      analytics.track('arc_applied', { arc_id: arc.id, title: arc.title });
      Toast.show({ type: 'success', text1: 'Application sent! ✉️', text2: 'You\'ll hear back soon.', position: 'bottom' });
      setView('detail');
      setApplicationFeedback('');
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Application failed. Please try again.';
      Toast.show({ type: 'error', text1: msg, position: 'bottom' });
    } finally {
      setApplying(false);
    }
  };

  const handleShare = () => {
    const url = `https://biblophile.com/advance-reading-copies/${arc.id}`;
    Share.share({
      title: arc.title,
      message: `Check out this ARC opportunity 📖\n\n${arc.title}\n${url}`,
    });
    analytics.track('arc_shared', { arc_id: arc.id });
  };

  const handleOpenRetailUrl = (url?: string) => {
    if (!url) return;
    Linking.openURL(url).catch(() => {
      Toast.show({ type: 'error', text1: 'Could not open link', position: 'bottom' });
    });
  };

  const handleDnfSubmit = async () => {
    if (!activeAppId) return;
    if (!dnfReason.trim()) {
      Toast.show({ type: 'error', text1: 'Please provide constructive feedback', position: 'bottom' });
      return;
    }
    try {
      setDnfLoading(true);
      await instance.post(requests.markArcDnf(activeAppId), {
        feedback: dnfReason.trim(),
      });
      analytics.track('arc_dnf_submitted', { arc_id: arc.id, app_id: activeAppId });
      setLocalApp(prev => prev ? {
        ...prev,
        reviewStatus: 'dnf',
        dnfReason: dnfReason.trim(),
        dnfSubmittedAt: new Date().toISOString(),
      } : prev);
      Toast.show({
        type: 'success',
        text1: 'Marked as DNF',
        text2: 'Thank you for your feedback! Your karma is protected. 🛡️',
        position: 'bottom',
      });
      setView('detail');
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Failed to submit DNF feedback. Please try again.';
      Toast.show({ type: 'error', text1: msg, position: 'bottom' });
    } finally {
      setDnfLoading(false);
    }
  };

  const handleExternalProofSubmit = async () => {
    if (!activeAppId) return;
    if (!proofUrl.trim()) {
      Toast.show({ type: 'error', text1: 'Please enter your review link', position: 'bottom' });
      return;
    }
    if (!proofUrl.trim().startsWith('http://') && !proofUrl.trim().startsWith('https://')) {
      Toast.show({ type: 'error', text1: 'Link must start with https:// or http://', position: 'bottom' });
      return;
    }
    try {
      setProofLoading(true);
      await instance.post(requests.submitExternalReviewProof(activeAppId), {
        platform: proofPlatform,
        url: proofUrl.trim(),
      });
      analytics.track('arc_external_proof_submitted', { arc_id: arc.id, app_id: activeAppId, platform: proofPlatform });
      setLocalApp(prev => prev ? {
        ...prev,
        externalReviewPlatform: proofPlatform,
        externalReviewUrl: proofUrl.trim(),
        externalReviewStatus: 'submitted',
        externalReviewSubmittedAt: new Date().toISOString(),
      } : prev);
      Toast.show({
        type: 'success',
        text1: 'Review Proof Submitted! 🌟',
        text2: 'Author will be notified to verify your external review.',
        position: 'bottom',
      });
      setView('detail');
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Failed to submit review proof. Please try again.';
      Toast.show({ type: 'error', text1: msg, position: 'bottom' });
    } finally {
      setProofLoading(false);
    }
  };

  const handleClose = () => {
    setView('detail');
    setApplicationFeedback('');
    setNewMessage('');
    setMessages([]);
    setDnfReason('');
    setProofUrl('');
    onClose();
  };

  const handleViewBook = () => {
    if (!arc?.bookId || !navigation) return;
    handleClose();
    navigation.navigate('Details', {
      id: String(arc.bookId),
      type: 'Book',
      arcId: arc.id,
    });
  };

  const renderMessage = ({ item }: { item: FeedbackMessage }) => {
    const isMe = item.senderId === userId || item.senderRole === 'reader';
    return (
      <View style={[styles.msgBubble, isMe ? styles.msgMe : styles.msgThem]}>
        {!isMe && (
          <Text style={styles.msgSender}>{item.senderName}</Text>
        )}
        <Text style={[styles.msgText, isMe && styles.msgTextMe]}>{item.message}</Text>
        <Text style={[styles.msgTime, isMe && styles.msgTimeMe]}>
          {new Date(item.createdAt).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
        </Text>
      </View>
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={handleClose}
    >
      <View style={styles.backdrop}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.kavWrapper}
        >
          <View style={styles.modalContainer}>

            {/* ─── CHAT VIEW ─── */}
            {view === 'chat' ? (
              <>
                <View style={styles.header}>
                  <TouchableOpacity onPress={() => setView('detail')} style={styles.iconBtn}>
                    <AntDesign name="arrow-left" size={18} color={COLORS.primaryWhiteHex} />
                  </TouchableOpacity>
                  <View style={styles.headerCenter}>
                    <Text style={styles.headerTitle}>Private Notes</Text>
                    <Text style={styles.headerSub}>{arc.bookName}</Text>
                  </View>
                  <TouchableOpacity onPress={handleClose} style={styles.iconBtn}>
                    <AntDesign name="close" size={18} color={COLORS.primaryWhiteHex} />
                  </TouchableOpacity>
                </View>

                {chatLoading ? (
                  <View style={styles.chatLoading}>
                    <ActivityIndicator color={COLORS.primaryOrangeHex} />
                  </View>
                ) : (
                  <FlatList
                    ref={flatListRef}
                    data={messages}
                    keyExtractor={m => String(m.id)}
                    renderItem={renderMessage}
                    contentContainerStyle={styles.messagesList}
                    ListEmptyComponent={
                      <View style={styles.emptyChat}>
                        <MaterialCommunityIcons name="chat-outline" size={40} color={COLORS.primaryLightGreyHex} />
                        <Text style={styles.emptyChatText}>
                          No messages yet. Start the conversation with the author!
                        </Text>
                      </View>
                    }
                    onLayout={() => messages.length > 0 && flatListRef.current?.scrollToEnd({ animated: false })}
                  />
                )}

                {/* Input bar */}
                <View style={styles.chatInputRow}>
                  <TextInput
                    style={styles.chatInput}
                    placeholder="Share private feedback…"
                    placeholderTextColor={COLORS.primaryLightGreyHex}
                    value={newMessage}
                    onChangeText={setNewMessage}
                    multiline
                    maxLength={1000}
                    onFocus={() => setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 300)}
                  />
                  <TouchableOpacity
                    style={[styles.sendBtn, (!newMessage.trim() || sending) && styles.sendBtnDisabled]}
                    onPress={sendMessage}
                    disabled={!newMessage.trim() || sending}
                  >
                    {sending
                      ? <ActivityIndicator size="small" color="#fff" />
                      : <Ionicons name="send" size={18} color="#fff" />
                    }
                  </TouchableOpacity>
                </View>
              </>
            ) : view === 'apply' ? (
              /* ─── APPLY VIEW ─── */
              <>
                <View style={styles.header}>
                  <TouchableOpacity onPress={() => setView('detail')} style={styles.iconBtn}>
                    <AntDesign name="arrow-left" size={18} color={COLORS.primaryWhiteHex} />
                  </TouchableOpacity>
                  <Text style={styles.headerTitle}>Request ARC Copy</Text>
                  <TouchableOpacity onPress={handleClose} style={styles.iconBtn}>
                    <AntDesign name="close" size={18} color={COLORS.primaryWhiteHex} />
                  </TouchableOpacity>
                </View>
                <ScrollView
                  contentContainerStyle={styles.applyScrollContent}
                  showsVerticalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                >
                  <Text style={styles.applySubtitle}>
                    Tell the author why you'd love to read{' '}
                    <Text style={styles.highlight}>{arc.bookName}</Text> before anyone else.
                    A thoughtful pitch increases your chances of approval.
                  </Text>

                  <Text style={styles.fieldLabel}>Your Pitch (optional)</Text>
                  <TextInput
                    style={styles.textArea}
                    placeholder="e.g. I read in this genre regularly, have a blog with 2k followers, and always submit reviews on time…"
                    placeholderTextColor={COLORS.primaryLightGreyHex}
                    multiline
                    numberOfLines={5}
                    value={applicationFeedback}
                    onChangeText={setApplicationFeedback}
                    maxLength={500}
                  />
                  <Text style={styles.charCount}>{applicationFeedback.length}/500</Text>

                  <TouchableOpacity
                    style={[styles.primaryBtn, applying && styles.btnDisabled]}
                    onPress={handleApply}
                    disabled={applying}
                  >
                    {applying
                      ? <ActivityIndicator size="small" color={COLORS.primaryWhiteHex} />
                      : <Text style={styles.primaryBtnText}>Send Application</Text>
                    }
                  </TouchableOpacity>
                </ScrollView>
              </>
            ) : view === 'dnf' ? (
              /* ─── DNF VIEW ─── */
              <>
                <View style={styles.header}>
                  <TouchableOpacity onPress={() => setView('detail')} style={styles.iconBtn}>
                    <AntDesign name="arrow-left" size={18} color={COLORS.primaryWhiteHex} />
                  </TouchableOpacity>
                  <View style={styles.headerCenter}>
                    <Text style={styles.headerTitle}>Did Not Finish (DNF)</Text>
                    <Text style={styles.headerSub}>{arc.bookName}</Text>
                  </View>
                  <TouchableOpacity onPress={handleClose} style={styles.iconBtn}>
                    <AntDesign name="close" size={18} color={COLORS.primaryWhiteHex} />
                  </TouchableOpacity>
                </View>
                <ScrollView
                  contentContainerStyle={styles.applyScrollContent}
                  showsVerticalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                >
                  <View style={styles.karmaShieldNotice}>
                    <Text style={styles.karmaShieldTitle}>🛡️ Karma Protection</Text>
                    <Text style={styles.karmaShieldText}>
                      DNF-ing is completely okay! Books aren't one-size-fits-all. Submitting constructive private feedback ensures you aren't marked overdue and protects your 80%+ Reviewer Karma standing for future ARC selections.
                    </Text>
                  </View>

                  <Text style={styles.fieldLabel}>Private Constructive Feedback for Author</Text>
                  <TextInput
                    style={styles.textArea}
                    placeholder="Share what didn't work for you (e.g. pacing, character development, genre mismatch, or tone). This is kept private between you and the author."
                    placeholderTextColor={COLORS.primaryLightGreyHex}
                    multiline
                    numberOfLines={6}
                    value={dnfReason}
                    onChangeText={setDnfReason}
                    maxLength={1000}
                  />
                  <Text style={styles.charCount}>{dnfReason.length}/1000</Text>

                  <TouchableOpacity
                    style={[styles.primaryBtn, (!dnfReason.trim() || dnfLoading) && styles.btnDisabled]}
                    onPress={handleDnfSubmit}
                    disabled={!dnfReason.trim() || dnfLoading}
                  >
                    {dnfLoading ? (
                      <ActivityIndicator size="small" color={COLORS.primaryWhiteHex} />
                    ) : (
                      <Text style={styles.primaryBtnText}>Submit DNF & Protect Karma</Text>
                    )}
                  </TouchableOpacity>
                </ScrollView>
              </>
            ) : view === 'externalProof' ? (
              /* ─── EXTERNAL REVIEW PROOF VIEW ─── */
              <>
                <View style={styles.header}>
                  <TouchableOpacity onPress={() => setView('detail')} style={styles.iconBtn}>
                    <AntDesign name="arrow-left" size={18} color={COLORS.primaryWhiteHex} />
                  </TouchableOpacity>
                  <View style={styles.headerCenter}>
                    <Text style={styles.headerTitle}>External Review Proof</Text>
                    <Text style={styles.headerSub}>{arc.bookName}</Text>
                  </View>
                  <TouchableOpacity onPress={handleClose} style={styles.iconBtn}>
                    <AntDesign name="close" size={18} color={COLORS.primaryWhiteHex} />
                  </TouchableOpacity>
                </View>
                <ScrollView
                  contentContainerStyle={styles.applyScrollContent}
                  showsVerticalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                >
                  <Text style={styles.applySubtitle}>
                    Cross-posting your review to Amazon, Goodreads, or StoryGraph makes a huge difference for author book launches and boosts your reviewer reputation!
                  </Text>

                  {/* Retail Links Helper */}
                  {(arc.amazonUrl || arc.goodreadsUrl || arc.storygraphUrl) && (
                    <View style={styles.externalLinksBox}>
                      <Text style={styles.externalLinksTitle}>Author's Book Listings:</Text>
                      <View style={styles.externalLinksRow}>
                        {arc.amazonUrl ? (
                          <TouchableOpacity
                            style={styles.retailLinkBadge}
                            onPress={() => handleOpenRetailUrl(arc.amazonUrl)}
                          >
                            <Feather name="external-link" size={12} color={COLORS.primaryOrangeHex} />
                            <Text style={styles.retailLinkText}>Amazon</Text>
                          </TouchableOpacity>
                        ) : null}
                        {arc.goodreadsUrl ? (
                          <TouchableOpacity
                            style={styles.retailLinkBadge}
                            onPress={() => handleOpenRetailUrl(arc.goodreadsUrl)}
                          >
                            <Feather name="external-link" size={12} color={COLORS.primaryOrangeHex} />
                            <Text style={styles.retailLinkText}>Goodreads</Text>
                          </TouchableOpacity>
                        ) : null}
                        {arc.storygraphUrl ? (
                          <TouchableOpacity
                            style={styles.retailLinkBadge}
                            onPress={() => handleOpenRetailUrl(arc.storygraphUrl)}
                          >
                            <Feather name="external-link" size={12} color={COLORS.primaryOrangeHex} />
                            <Text style={styles.retailLinkText}>StoryGraph</Text>
                          </TouchableOpacity>
                        ) : null}
                      </View>
                    </View>
                  )}

                  <Text style={styles.fieldLabel}>Platform</Text>
                  <View style={styles.platformPillsRow}>
                    {(['amazon', 'goodreads', 'storygraph', 'other'] as const).map(p => (
                      <TouchableOpacity
                        key={p}
                        style={[
                          styles.platformPill,
                          proofPlatform === p && styles.platformPillActive,
                        ]}
                        onPress={() => setProofPlatform(p)}
                      >
                        <Text
                          style={[
                            styles.platformPillText,
                            proofPlatform === p && styles.platformPillTextActive,
                          ]}
                        >
                          {p === 'amazon'
                            ? 'Amazon'
                            : p === 'goodreads'
                            ? 'Goodreads'
                            : p === 'storygraph'
                            ? 'StoryGraph'
                            : 'Other'}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  <Text style={styles.fieldLabel}>Link to your Review</Text>
                  <TextInput
                    style={styles.input}
                    placeholder={`https://${proofPlatform === 'amazon' ? 'amazon.com/review/...' : proofPlatform === 'goodreads' ? 'goodreads.com/review/show/...' : '...'}`}
                    placeholderTextColor={COLORS.primaryLightGreyHex}
                    value={proofUrl}
                    onChangeText={setProofUrl}
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="url"
                  />

                  <TouchableOpacity
                    style={[styles.primaryBtn, (!proofUrl.trim() || proofLoading) && styles.btnDisabled]}
                    onPress={handleExternalProofSubmit}
                    disabled={!proofUrl.trim() || proofLoading}
                  >
                    {proofLoading ? (
                      <ActivityIndicator size="small" color={COLORS.primaryWhiteHex} />
                    ) : (
                      <Text style={styles.primaryBtnText}>Submit Proof Link</Text>
                    )}
                  </TouchableOpacity>
                </ScrollView>
              </>
            ) : (
              /* ─── DETAIL VIEW ─── */
              <>
                {/* Cover image */}
                <View style={styles.imageContainer}>
                  {arc.bookPhoto ? (
                    <Image source={{ uri: arc.bookPhoto }} style={styles.image} resizeMode="cover" />
                  ) : (
                    <View style={[styles.image, styles.imagePlaceholder]}>
                      <Ionicons name="book-outline" size={48} color={COLORS.primaryLightGreyHex} />
                    </View>
                  )}
                  {/* ARC badge */}
                  <View style={styles.formatBadge}>
                    <Text style={styles.formatBadgeText}>{arc.format}</Text>
                  </View>
                  <View style={[styles.daysBadge, daysLeft <= 3 && styles.daysBadgeUrgent]}>
                    <Text style={styles.daysBadgeText}>
                      {daysLeft === 0 ? 'Ends today!' : `${daysLeft}d left`}
                    </Text>
                  </View>
                  <TouchableOpacity style={styles.shareBtn} onPress={handleShare}>
                    <AntDesign name="share-alt" size={16} color="#fff" />
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.closeFloating} onPress={handleClose}>
                    <AntDesign name="close" size={16} color="#fff" />
                  </TouchableOpacity>
                </View>

                <ScrollView
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={styles.scrollContent}
                >
                  {/* Meta tags */}
                  <View style={styles.metaRow}>
                    <View style={styles.metaTag}>
                      <Text style={styles.metaTagText}>📖 ARC</Text>
                    </View>
                    <View style={styles.metaTag}>
                      <Text style={styles.metaTagText}>👥 {arc.quantityLimit} reviewer slots</Text>
                    </View>
                  </View>

                  <Text style={styles.title}>{arc.title}</Text>
                  <TouchableOpacity onPress={handleViewBook} activeOpacity={0.7}>
                    <Text style={[styles.bookName, navigation && styles.bookNameLink]}>{arc.bookName}</Text>
                  </TouchableOpacity>

                  <View style={styles.datesRow}>
                    <Feather name="calendar" size={13} color={COLORS.primaryOrangeHex} />
                    <Text style={styles.dateText}>
                      {formatDate(arc.startDate)} — {formatDate(arc.endDate)}
                    </Text>
                  </View>

                  {arc.description ? (
                    <Text style={styles.description}>{arc.description}</Text>
                  ) : null}

                  {/* Reviewer expectations */}
                  <View style={styles.expectBox}>
                    <Text style={styles.expectTitle}>What's expected of you</Text>
                    {REVIEWER_EXPECTATIONS.map((exp, i) => (
                      <View key={i} style={styles.expectRow}>
                        <Text style={styles.expectArrow}>→</Text>
                        <Text style={styles.expectText}>{exp}</Text>
                      </View>
                    ))}
                  </View>

                  {/* ARC Application & Review Status Cards */}
                  {localApp?.status === 'approved' && (
                    <View style={styles.readerStatusCardContainer}>
                      {localApp.reviewStatus === 'dnf' ? (
                        <View style={styles.dnfBanner}>
                          <View style={styles.statusRow}>
                            <MaterialCommunityIcons name="shield-check" size={20} color="#22c55e" />
                            <Text style={styles.dnfBannerTitle}>Marked as Did Not Finish (DNF)</Text>
                          </View>
                          <Text style={styles.dnfBannerText}>
                            Your constructive feedback was shared with the author. Your Reviewer Karma is protected 🛡️
                          </Text>
                        </View>
                      ) : localApp.reviewStatus === 'submitted' ? (
                        <View style={styles.reviewCompletedBanner}>
                          <View style={styles.statusRow}>
                            <Ionicons name="checkmark-circle" size={20} color="#22c55e" />
                            <Text style={styles.reviewCompletedTitle}>Biblophile Review Completed</Text>
                          </View>
                          <Text style={styles.reviewCompletedText}>
                            Thank you for sharing your thoughts on Biblophile!
                          </Text>
                          {localApp.externalReviewUrl ? (
                            <View style={styles.proofVerifiedBox}>
                              <Feather name="check" size={14} color="#22c55e" />
                              <Text style={styles.proofVerifiedText}>
                                External proof submitted ({localApp.externalReviewPlatform}) • {localApp.externalReviewStatus || 'submitted'}
                              </Text>
                            </View>
                          ) : (
                            <TouchableOpacity
                              style={styles.externalProofBtn}
                              onPress={() => setView('externalProof')}
                            >
                              <Feather name="external-link" size={14} color={COLORS.primaryWhiteHex} />
                              <Text style={styles.externalProofBtnText}>Submit Amazon / Goodreads Proof</Text>
                            </TouchableOpacity>
                          )}
                        </View>
                      ) : (
                        <View style={styles.reviewPendingCard}>
                          <View style={styles.statusRow}>
                            <Feather name="clock" size={16} color={COLORS.primaryOrangeHex} />
                            <Text style={styles.reviewPendingTitle}>
                              Review Due: {localApp.reviewDueDate ? formatDate(localApp.reviewDueDate) : formatDate(arc.endDate)}
                            </Text>
                          </View>
                          <Text style={styles.reviewPendingText}>
                            Read your copy on Yomi and submit your review before the deadline to keep your Reviewer Karma at 80%+.
                          </Text>

                          {/* Read on Yomi Button */}
                          <TouchableOpacity
                            style={styles.yomiReaderBtn}
                            onPress={() => Linking.openURL('https://biblophile.com/yomi')}
                          >
                            <Ionicons name="book-outline" size={16} color={COLORS.primaryWhiteHex} />
                            <Text style={styles.yomiReaderBtnText}>Read on Yomi Reader</Text>
                          </TouchableOpacity>

                          {/* DNF Option */}
                          <TouchableOpacity
                            style={styles.dnfLinkBtn}
                            onPress={() => setView('dnf')}
                          >
                            <MaterialCommunityIcons name="book-cancel-outline" size={16} color={COLORS.primaryOrangeHex} />
                            <Text style={styles.dnfLinkBtnText}>Can't finish this book? (DNF with feedback)</Text>
                          </TouchableOpacity>

                          {/* External Proof Option */}
                          <TouchableOpacity
                            style={styles.submitProofLinkBtn}
                            onPress={() => setView('externalProof')}
                          >
                            <Feather name="link" size={14} color={COLORS.primaryOrangeHex} />
                            <Text style={styles.submitProofLinkBtnText}>Cross-post review on Amazon / Goodreads</Text>
                          </TouchableOpacity>
                        </View>
                      )}
                    </View>
                  )}

                  {localApp?.status === 'pending' && (
                    <View style={styles.pendingApplicationBadge}>
                      <Text style={styles.pendingApplicationText}>⏳ Application Pending Author Review</Text>
                    </View>
                  )}

                  {localApp?.status === 'rejected' && (
                    <View style={styles.rejectedApplicationBadge}>
                      <Text style={styles.rejectedApplicationText}>Application Not Selected</Text>
                    </View>
                  )}

                  {/* CTAs */}
                  {!isApplied && (
                    <TouchableOpacity style={styles.primaryBtn} onPress={() => setView('apply')}>
                      <Text style={styles.primaryBtnText}>📋 Request ARC Copy</Text>
                    </TouchableOpacity>
                  )}

                  <TouchableOpacity style={styles.secondaryBtn} onPress={handleShare}>
                    <AntDesign name="share-alt" size={14} color={COLORS.primaryOrangeHex} />
                    <Text style={styles.secondaryBtnText}>Share</Text>
                  </TouchableOpacity>

                  {/* Private notes — only if user has an approved application */}
                  {showPrivateNotes && localApp?.status === 'approved' && (
                    <TouchableOpacity
                      style={styles.chatBtn}
                      onPress={() => setView('chat')}
                    >
                      <MaterialCommunityIcons name="chat-outline" size={16} color={COLORS.primaryOrangeHex} />
                      <Text style={styles.chatBtnText}>Private Notes with Author</Text>
                    </TouchableOpacity>
                  )}
                </ScrollView>
              </>
            )}
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const createStyles = (COLORS: any) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.7)',
      justifyContent: 'flex-end',
    },
    kavWrapper: {
      flex: 1,
      justifyContent: 'flex-end',
    },
    modalContainer: {
      backgroundColor: COLORS.primaryDarkGreyHex,
      borderTopLeftRadius: 28,
      borderTopRightRadius: 28,
      maxHeight: '92%',
      overflow: 'hidden',
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: SPACING.space_16,
      paddingTop: SPACING.space_20,
      paddingBottom: SPACING.space_16,
      borderBottomWidth: 1,
      borderBottomColor: 'rgba(255,255,255,0.08)',
    },
    headerCenter: {
      flex: 1,
      alignItems: 'center',
    },
    headerTitle: {
      fontSize: FONTSIZE.size_18,
      fontFamily: FONTFAMILY.poppins_semibold,
      color: COLORS.primaryWhiteHex,
    },
    headerSub: {
      fontSize: FONTSIZE.size_12,
      fontFamily: FONTFAMILY.poppins_regular,
      color: COLORS.secondaryLightGreyHex,
    },
    iconBtn: {
      backgroundColor: 'rgba(255,255,255,0.1)',
      borderRadius: 20,
      padding: SPACING.space_8,
    },
    // Image
    imageContainer: { position: 'relative' },
    image: { width: '100%', height: 220 },
    imagePlaceholder: {
      backgroundColor: COLORS.secondaryDarkGreyHex,
      justifyContent: 'center',
      alignItems: 'center',
    },
    formatBadge: {
      position: 'absolute',
      top: 10,
      left: 10,
      backgroundColor: 'rgba(53,99,220,0.85)',
      borderRadius: 8,
      paddingHorizontal: 8,
      paddingVertical: 3,
    },
    formatBadgeText: {
      color: '#fff',
      fontFamily: FONTFAMILY.poppins_bold,
      fontSize: FONTSIZE.size_10,
      letterSpacing: 1,
    },
    daysBadge: {
      position: 'absolute', bottom: 12, left: 12,
      backgroundColor: 'rgba(209,120,66,0.9)',
      borderRadius: 20, paddingHorizontal: 10, paddingVertical: 4,
    },
    daysBadgeUrgent: { backgroundColor: 'rgba(220,53,53,0.9)' },
    daysBadgeText: { color: '#fff', fontFamily: FONTFAMILY.poppins_semibold, fontSize: FONTSIZE.size_12 },
    shareBtn: {
      position: 'absolute', top: 12, right: 52,
      backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 20, padding: 10,
    },
    closeFloating: {
      position: 'absolute', top: 12, right: 12,
      backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 20, padding: 10,
    },
    // Content
    scrollContent: { padding: SPACING.space_20, paddingBottom: SPACING.space_36 },
    metaRow: { flexDirection: 'row', gap: SPACING.space_8, marginBottom: SPACING.space_10 },
    metaTag: {
      backgroundColor: 'rgba(209,120,66,0.15)', borderRadius: 20,
      paddingHorizontal: SPACING.space_10, paddingVertical: 4,
      borderWidth: 1, borderColor: 'rgba(209,120,66,0.3)',
    },
    metaTagText: { fontSize: FONTSIZE.size_12, fontFamily: FONTFAMILY.poppins_medium, color: COLORS.primaryOrangeHex },
    title: { fontSize: FONTSIZE.size_20, fontFamily: FONTFAMILY.poppins_semibold, color: COLORS.primaryWhiteHex, marginBottom: SPACING.space_4 },
    bookName: { fontSize: FONTSIZE.size_14, fontFamily: FONTFAMILY.poppins_regular, color: COLORS.secondaryLightGreyHex, marginBottom: SPACING.space_10 },
    bookNameLink: { color: COLORS.primaryOrangeHex, textDecorationLine: 'underline' },
    datesRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: SPACING.space_12 },
    dateText: { fontSize: FONTSIZE.size_12, fontFamily: FONTFAMILY.poppins_regular, color: COLORS.primaryOrangeHex },
    description: { fontSize: FONTSIZE.size_14, fontFamily: FONTFAMILY.poppins_regular, color: COLORS.secondaryLightGreyHex, lineHeight: 22, marginBottom: SPACING.space_16 },
    expectBox: { backgroundColor: COLORS.secondaryDarkGreyHex, borderRadius: BORDERRADIUS.radius_15, padding: SPACING.space_16, marginBottom: SPACING.space_20 },
    expectTitle: { fontSize: FONTSIZE.size_14, fontFamily: FONTFAMILY.poppins_semibold, color: COLORS.primaryWhiteHex, marginBottom: SPACING.space_10 },
    expectRow: { flexDirection: 'row', gap: SPACING.space_8, marginBottom: SPACING.space_8 },
    expectArrow: { color: COLORS.primaryOrangeHex, fontFamily: FONTFAMILY.poppins_semibold, fontSize: FONTSIZE.size_14 },
    expectText: { flex: 1, fontSize: FONTSIZE.size_14, fontFamily: FONTFAMILY.poppins_regular, color: COLORS.secondaryLightGreyHex, lineHeight: 22 },
    // Buttons
    primaryBtn: { backgroundColor: COLORS.primaryOrangeHex, borderRadius: BORDERRADIUS.radius_25, paddingVertical: SPACING.space_16, alignItems: 'center', marginBottom: SPACING.space_12 },
    btnDisabled: { opacity: 0.6 },
    primaryBtnText: { color: COLORS.primaryWhiteHex, fontFamily: FONTFAMILY.poppins_semibold, fontSize: FONTSIZE.size_16 },
    secondaryBtn: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SPACING.space_8,
      borderWidth: 1, borderColor: COLORS.primaryOrangeHex, borderRadius: BORDERRADIUS.radius_25,
      paddingVertical: SPACING.space_12, marginBottom: SPACING.space_12,
    },
    secondaryBtnText: { color: COLORS.primaryOrangeHex, fontFamily: FONTFAMILY.poppins_semibold, fontSize: FONTSIZE.size_14 },
    chatBtn: {
      flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SPACING.space_8,
      backgroundColor: 'rgba(209,120,66,0.1)', borderWidth: 1, borderColor: 'rgba(209,120,66,0.3)',
      borderRadius: BORDERRADIUS.radius_25, paddingVertical: SPACING.space_12,
    },
    chatBtnText: { color: COLORS.primaryOrangeHex, fontFamily: FONTFAMILY.poppins_semibold, fontSize: FONTSIZE.size_14 },
    // Apply view
    applyScrollContent: { padding: SPACING.space_20, paddingBottom: SPACING.space_36 },
    applySubtitle: { fontSize: FONTSIZE.size_14, fontFamily: FONTFAMILY.poppins_regular, color: COLORS.secondaryLightGreyHex, lineHeight: 22, marginBottom: SPACING.space_20 },
    highlight: { color: COLORS.primaryOrangeHex, fontFamily: FONTFAMILY.poppins_semibold },
    fieldLabel: { fontSize: FONTSIZE.size_14, fontFamily: FONTFAMILY.poppins_semibold, color: COLORS.primaryWhiteHex, marginBottom: SPACING.space_8 },
    textArea: {
      backgroundColor: COLORS.secondaryDarkGreyHex, borderRadius: BORDERRADIUS.radius_15,
      paddingHorizontal: SPACING.space_16, paddingTop: SPACING.space_12,
      color: COLORS.primaryWhiteHex, fontFamily: FONTFAMILY.poppins_regular, fontSize: FONTSIZE.size_14,
      height: 130, textAlignVertical: 'top', marginBottom: SPACING.space_4,
      borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)',
    },
    charCount: { fontSize: FONTSIZE.size_12, fontFamily: FONTFAMILY.poppins_regular, color: COLORS.primaryLightGreyHex, textAlign: 'right', marginBottom: SPACING.space_20 },
    input: {
      backgroundColor: COLORS.secondaryDarkGreyHex, borderRadius: BORDERRADIUS.radius_15,
      paddingHorizontal: SPACING.space_16, height: 52, color: COLORS.primaryWhiteHex,
      fontFamily: FONTFAMILY.poppins_regular, fontSize: FONTSIZE.size_14, marginBottom: SPACING.space_20,
      borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)',
    },
    // Chat view
    chatLoading: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: SPACING.space_36 },
    messagesList: { padding: SPACING.space_16, gap: SPACING.space_8, flexGrow: 1 },
    emptyChat: { alignItems: 'center', justifyContent: 'center', paddingVertical: SPACING.space_36, gap: SPACING.space_12 },
    emptyChatText: { fontSize: FONTSIZE.size_14, fontFamily: FONTFAMILY.poppins_regular, color: COLORS.primaryLightGreyHex, textAlign: 'center', maxWidth: 260 },
    msgBubble: { maxWidth: '80%', borderRadius: 18, padding: SPACING.space_12, marginBottom: SPACING.space_4 },
    msgMe: { alignSelf: 'flex-end', backgroundColor: COLORS.primaryOrangeHex, borderBottomRightRadius: 4 },
    msgThem: { alignSelf: 'flex-start', backgroundColor: COLORS.secondaryDarkGreyHex, borderBottomLeftRadius: 4 },
    msgSender: { fontSize: FONTSIZE.size_10, fontFamily: FONTFAMILY.poppins_semibold, color: COLORS.primaryOrangeHex, marginBottom: 2 },
    msgText: { fontSize: FONTSIZE.size_14, fontFamily: FONTFAMILY.poppins_regular, color: COLORS.secondaryLightGreyHex, lineHeight: 20 },
    msgTextMe: { color: '#fff' },
    msgTime: { fontSize: FONTSIZE.size_10, fontFamily: FONTFAMILY.poppins_regular, color: 'rgba(174,174,174,0.7)', marginTop: 4, textAlign: 'right' },
    msgTimeMe: { color: 'rgba(255,255,255,0.6)' },
    chatInputRow: {
      flexDirection: 'row', alignItems: 'flex-end', gap: SPACING.space_10,
      paddingHorizontal: SPACING.space_12, paddingVertical: SPACING.space_10,
      borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.08)',
      backgroundColor: COLORS.primaryDarkGreyHex,
    },
    chatInput: {
      flex: 1, backgroundColor: COLORS.secondaryDarkGreyHex, borderRadius: 20,
      paddingHorizontal: SPACING.space_16, paddingVertical: SPACING.space_10,
      color: COLORS.primaryWhiteHex, fontFamily: FONTFAMILY.poppins_regular, fontSize: FONTSIZE.size_14,
      maxHeight: 100, minHeight: 44,
    },
    sendBtn: { backgroundColor: COLORS.primaryOrangeHex, borderRadius: 22, width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
    sendBtnDisabled: { opacity: 0.4 },

    // Karma shield notice
    karmaShieldNotice: {
      backgroundColor: 'rgba(34, 197, 94, 0.12)',
      borderRadius: BORDERRADIUS.radius_15,
      padding: SPACING.space_16,
      marginBottom: SPACING.space_20,
      borderWidth: 1,
      borderColor: 'rgba(34, 197, 94, 0.3)',
    },
    karmaShieldTitle: {
      fontSize: FONTSIZE.size_14,
      fontFamily: FONTFAMILY.poppins_semibold,
      color: '#22c55e',
      marginBottom: SPACING.space_4,
    },
    karmaShieldText: {
      fontSize: FONTSIZE.size_12,
      fontFamily: FONTFAMILY.poppins_regular,
      color: COLORS.secondaryLightGreyHex,
      lineHeight: 18,
    },
    // External Links Box & Platform pills
    externalLinksBox: {
      backgroundColor: COLORS.secondaryDarkGreyHex,
      borderRadius: BORDERRADIUS.radius_15,
      padding: SPACING.space_16,
      marginBottom: SPACING.space_20,
    },
    externalLinksTitle: {
      fontSize: FONTSIZE.size_12,
      fontFamily: FONTFAMILY.poppins_medium,
      color: COLORS.primaryLightGreyHex,
      marginBottom: SPACING.space_10,
    },
    externalLinksRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: SPACING.space_8,
    },
    retailLinkBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: 'rgba(209,120,66,0.15)',
      paddingHorizontal: SPACING.space_12,
      paddingVertical: 6,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: 'rgba(209,120,66,0.3)',
    },
    retailLinkText: {
      fontSize: FONTSIZE.size_12,
      fontFamily: FONTFAMILY.poppins_medium,
      color: COLORS.primaryOrangeHex,
    },
    platformPillsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: SPACING.space_8,
      marginBottom: SPACING.space_20,
    },
    platformPill: {
      paddingHorizontal: SPACING.space_16,
      paddingVertical: SPACING.space_8,
      borderRadius: 20,
      backgroundColor: COLORS.secondaryDarkGreyHex,
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.1)',
    },
    platformPillActive: {
      backgroundColor: COLORS.primaryOrangeHex,
      borderColor: COLORS.primaryOrangeHex,
    },
    platformPillText: {
      fontSize: FONTSIZE.size_12,
      fontFamily: FONTFAMILY.poppins_medium,
      color: COLORS.secondaryLightGreyHex,
    },
    platformPillTextActive: {
      color: COLORS.primaryWhiteHex,
      fontFamily: FONTFAMILY.poppins_semibold,
    },
    // Reader Status Cards
    readerStatusCardContainer: {
      marginBottom: SPACING.space_20,
    },
    statusRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.space_8,
      marginBottom: 6,
    },
    dnfBanner: {
      backgroundColor: 'rgba(34, 197, 94, 0.1)',
      borderRadius: BORDERRADIUS.radius_15,
      padding: SPACING.space_16,
      borderWidth: 1,
      borderColor: 'rgba(34, 197, 94, 0.25)',
    },
    dnfBannerTitle: {
      fontSize: FONTSIZE.size_14,
      fontFamily: FONTFAMILY.poppins_semibold,
      color: '#22c55e',
    },
    dnfBannerText: {
      fontSize: FONTSIZE.size_12,
      fontFamily: FONTFAMILY.poppins_regular,
      color: COLORS.secondaryLightGreyHex,
      lineHeight: 18,
    },
    reviewCompletedBanner: {
      backgroundColor: 'rgba(34, 197, 94, 0.1)',
      borderRadius: BORDERRADIUS.radius_15,
      padding: SPACING.space_16,
      borderWidth: 1,
      borderColor: 'rgba(34, 197, 94, 0.25)',
    },
    reviewCompletedTitle: {
      fontSize: FONTSIZE.size_14,
      fontFamily: FONTFAMILY.poppins_semibold,
      color: '#22c55e',
    },
    reviewCompletedText: {
      fontSize: FONTSIZE.size_12,
      fontFamily: FONTFAMILY.poppins_regular,
      color: COLORS.secondaryLightGreyHex,
      lineHeight: 18,
      marginBottom: SPACING.space_10,
    },
    proofVerifiedBox: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: 'rgba(34, 197, 94, 0.15)',
      paddingHorizontal: SPACING.space_10,
      paddingVertical: 6,
      borderRadius: 12,
      alignSelf: 'flex-start',
    },
    proofVerifiedText: {
      fontSize: FONTSIZE.size_12,
      fontFamily: FONTFAMILY.poppins_medium,
      color: '#22c55e',
    },
    externalProofBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      backgroundColor: COLORS.primaryOrangeHex,
      paddingVertical: SPACING.space_10,
      paddingHorizontal: SPACING.space_16,
      borderRadius: BORDERRADIUS.radius_20,
      alignSelf: 'flex-start',
      marginTop: 4,
    },
    externalProofBtnText: {
      fontSize: FONTSIZE.size_12,
      fontFamily: FONTFAMILY.poppins_semibold,
      color: COLORS.primaryWhiteHex,
    },
    reviewPendingCard: {
      backgroundColor: COLORS.secondaryDarkGreyHex,
      borderRadius: BORDERRADIUS.radius_15,
      padding: SPACING.space_16,
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.08)',
    },
    reviewPendingTitle: {
      fontSize: FONTSIZE.size_14,
      fontFamily: FONTFAMILY.poppins_semibold,
      color: COLORS.primaryOrangeHex,
    },
    reviewPendingText: {
      fontSize: FONTSIZE.size_12,
      fontFamily: FONTFAMILY.poppins_regular,
      color: COLORS.secondaryLightGreyHex,
      lineHeight: 18,
      marginBottom: SPACING.space_12,
    },
    yomiReaderBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: SPACING.space_8,
      backgroundColor: COLORS.primaryOrangeHex,
      borderRadius: BORDERRADIUS.radius_20,
      paddingVertical: SPACING.space_12,
      marginBottom: SPACING.space_12,
    },
    yomiReaderBtnText: {
      color: COLORS.primaryWhiteHex,
      fontFamily: FONTFAMILY.poppins_semibold,
      fontSize: FONTSIZE.size_14,
    },
    dnfLinkBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingVertical: 6,
      marginBottom: 4,
    },
    dnfLinkBtnText: {
      fontSize: FONTSIZE.size_12,
      fontFamily: FONTFAMILY.poppins_regular,
      color: COLORS.secondaryLightGreyHex,
      textDecorationLine: 'underline',
    },
    submitProofLinkBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingVertical: 6,
    },
    submitProofLinkBtnText: {
      fontSize: FONTSIZE.size_12,
      fontFamily: FONTFAMILY.poppins_medium,
      color: COLORS.primaryOrangeHex,
    },
    pendingApplicationBadge: {
      backgroundColor: 'rgba(209,120,66,0.15)',
      borderRadius: BORDERRADIUS.radius_15,
      padding: SPACING.space_12,
      marginBottom: SPACING.space_16,
      borderWidth: 1,
      borderColor: 'rgba(209,120,66,0.3)',
      alignItems: 'center',
    },
    pendingApplicationText: {
      fontSize: FONTSIZE.size_12,
      fontFamily: FONTFAMILY.poppins_medium,
      color: COLORS.primaryOrangeHex,
    },
    rejectedApplicationBadge: {
      backgroundColor: 'rgba(255,255,255,0.06)',
      borderRadius: BORDERRADIUS.radius_15,
      padding: SPACING.space_12,
      marginBottom: SPACING.space_16,
      alignItems: 'center',
    },
    rejectedApplicationText: {
      fontSize: FONTSIZE.size_12,
      fontFamily: FONTFAMILY.poppins_medium,
      color: COLORS.primaryLightGreyHex,
    },
  });
