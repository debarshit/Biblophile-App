import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Feather } from '@expo/vector-icons';
import instance from '../../../../services/axios';
import requests from '../../../../services/requests';
import { useStore } from '../../../../store/store';
import { BORDERRADIUS, COLORS, FONTFAMILY, FONTSIZE, SPACING } from '../../../../theme/theme';
import CustomPicker, { PickerOption } from '../../../../components/CustomPickerComponent';
import { useAnalytics } from '../../../../utils/analytics';
import { useTheme } from '../../../../contexts/ThemeContext';

const goalTypeOptions: PickerOption[] = [
  { label: 'Books', value: 'books', icon: 'menu-book' },
  { label: 'Pages', value: 'pages', icon: 'menu' },
];

const ReadingGoals = () => {
  const analytics = useAnalytics();
  const userDetails = useStore((state: any) => state.userDetails);
  const userId = userDetails[0].userId;
  const token = userDetails[0].accessToken;
  const { COLORS } = useTheme();
  const styles = useMemo(() => createStyles(COLORS), [COLORS]);

  const [state, setState] = useState({
    books: { goal: '', progress: 0 },
    pages: { goal: '', progress: 0 },
    activeType: 'books',
    isGoalSet: false,
    isFormVisible: false,
    isLoading: false,
    isResetting: false,
    error: null,
  });

  const activeGoal = state[state.activeType];
  const progressPercentage = activeGoal.goal && activeGoal.progress 
    ? Math.min((activeGoal.progress / activeGoal.goal) * 100, 100) : 0;
  const showGoalTypeSelector = state.isGoalSet && state.books.goal && state.pages.goal;
  const isGoalSet = state.isGoalSet && !state.isResetting;

  const updateState = (updates: Partial<typeof state>) => 
    setState(prev => ({ ...prev, ...updates }));

  const fetchGoalData = useCallback(async () => {
    if (state.isResetting || !userId) return;
    
    updateState({ isLoading: true, error: null });
    
    try {
      const [goalsRes, progressRes] = await Promise.all([
        instance.get(requests.fetchUserGoals, { headers: { Authorization: `Bearer ${token}` }}),
        instance.get(requests.fetchCurrentProgress, { headers: { Authorization: `Bearer ${token}` }})
      ]);
  
      const goals = goalsRes.data.data?.goals || {};
      const progress = progressRes.data.data || {};
      
      let activeType = 'books';
      if (!goals.booksGoal?.goal && goals.pagesGoal?.goal) activeType = 'pages';
      else if (goals.booksGoal?.goal && goals.pagesGoal?.goal) activeType = state.activeType;

      updateState({
        books: { goal: goals.booksGoal?.goal || '', progress: progress.progressBooks || 0 },
        pages: { goal: goals.pagesGoal?.goal || '', progress: Number(progress.progressPages) || 0 },
        activeType,
        isGoalSet: !!(goals.booksGoal?.goal || goals.pagesGoal?.goal),
        isLoading: false
      });
    } catch (error) {
      updateState({ error: `Failed to fetch data: ${error.message || 'Unknown error'}`, isLoading: false });
    }
  }, [state.isResetting, userId, state.activeType, token]);  

  const handleSubmit = async () => {
    const goalValue = activeGoal.goal;
    
    if (!goalValue || !userId) {
      updateState({ error: !userId ? 'User ID not found' : 'Please enter a valid goal' });
      return;
    }

    updateState({ isLoading: true, error: null });
    
    try {
      const res = await instance.post(requests.submitGoal, 
        { goal: goalValue, goalType: state.activeType },
        { headers: { Authorization: `Bearer ${token}` }}
      );

      if (res.data.data?.message?.includes('successfully')) {
        updateState({ isFormVisible: false, isResetting: false });
        await fetchGoalData();
        analytics.track('goal_set');
      } else {
        throw new Error(res.data.data?.message || 'Failed to submit goal');
      }
    } catch (error) {
      updateState({ error: `Error: ${error.message || 'Unknown error'}`, isLoading: false });
    }
  };

  const handleReset = () => {
    updateState({
      books: { goal: '', progress: 0 },
      pages: { goal: '', progress: 0 },
      activeType: 'books',
      isGoalSet: false,
      isResetting: true,
      isFormVisible: true,
      error: null
    });
  };

  const handleCancel = () => {
    updateState({ isResetting: false, isFormVisible: false });
    fetchGoalData();
  };

  useEffect(() => {
    if (!state.isResetting && userId) fetchGoalData();
  }, [fetchGoalData, state.isResetting, userId]);

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>2026 Reading Goal</Text>
        {isGoalSet && (
          <View style={styles.headerActions}>
            {showGoalTypeSelector && (
              <View style={styles.miniToggle}>
                {(['books', 'pages'] as const).map((type) => (
                  <TouchableOpacity
                    key={type}
                    onPress={() => updateState({ activeType: type })}
                    style={[
                      styles.miniToggleBtn,
                      state.activeType === type && styles.miniToggleBtnActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.miniToggleText,
                        state.activeType === type && styles.miniToggleTextActive,
                      ]}
                    >
                      {type === 'books' ? 'Books' : 'Pages'}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
            <TouchableOpacity
              style={[styles.resetIconBtn, state.isLoading && styles.disabled]}
              onPress={handleReset}
              disabled={state.isLoading}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Feather name="edit-2" size={14} color={COLORS.secondaryLightGreyHex} />
            </TouchableOpacity>
          </View>
        )}
      </View>

      {state.error && (
        <View style={styles.errorMessage}>
          <Text style={styles.errorText}>{state.error}</Text>
        </View>
      )}

      {!isGoalSet ? (
        !state.isFormVisible ? (
          <View style={styles.emptyRow}>
            <Text style={styles.promptText}>Set a reading goal for 2026</Text>
            <TouchableOpacity style={styles.compactPrimaryBtn} onPress={() => updateState({ isFormVisible: true })}>
              <Text style={styles.buttonText}>Set Goal</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.section}>
            <View style={styles.row}>
              <Text style={styles.label}>Type:</Text>
              <View style={styles.pickerWrapper}>
                <CustomPicker
                  options={goalTypeOptions}
                  selectedValue={state.activeType}
                  onValueChange={(value) => updateState({ activeType: value })}
                />
              </View>
            </View>

            <View style={styles.row}>
              <Text style={styles.label}>Goal:</Text>
              <TextInput
                style={styles.input}
                value={String(activeGoal.goal)}
                onChangeText={(value) => updateState({ 
                  [state.activeType]: { ...activeGoal, goal: value }
                })}
                placeholder={`# of ${state.activeType}`}
                placeholderTextColor={COLORS.secondaryLightGreyHex}
                keyboardType="numeric"
              />
            </View>

            <View style={styles.buttonRow}>
              <TouchableOpacity 
                style={[styles.primaryButton, state.isLoading && styles.disabled]}
                onPress={handleSubmit}
                disabled={state.isLoading}
              >
                <Text style={styles.buttonText}>Save</Text>
              </TouchableOpacity>
              
              <TouchableOpacity 
                style={[styles.secondaryButton, state.isLoading && styles.disabled]}
                onPress={handleCancel}
                disabled={state.isLoading}
              >
                <Text style={styles.secondaryButtonText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        )
      ) : (
        <View style={styles.compactProgressWrap}>
          <View style={styles.progressInfo}>
            <Text style={styles.progressText}>
              <Text style={styles.progressBold}>{activeGoal.progress}</Text>
              /{activeGoal.goal} {state.activeType}
            </Text>
            <Text style={styles.progressPercent}>{Math.round(progressPercentage)}%</Text>
          </View>

          <View style={styles.progressBarBg}>
            <View style={[styles.progressBar, { width: `${progressPercentage}%` }]} />
          </View>
        </View>
      )}
    </View>
  );
};

export default ReadingGoals;

const createStyles = (COLORS) => StyleSheet.create({
  container: {
    backgroundColor: COLORS.primaryDarkGreyHex,
    padding: SPACING.space_15,
    borderRadius: BORDERRADIUS.radius_15,
    borderWidth: 1,
    borderColor: COLORS.secondaryDarkGreyHex,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.space_10,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.space_10,
  },
  title: {
    fontSize: FONTSIZE.size_14,
    fontFamily: FONTFAMILY.poppins_semibold,
    color: COLORS.primaryWhiteHex,
  },
  miniToggle: {
    flexDirection: 'row',
    backgroundColor: COLORS.secondaryDarkGreyHex,
    borderRadius: BORDERRADIUS.radius_8,
    padding: 2,
  },
  miniToggleBtn: {
    paddingHorizontal: SPACING.space_8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  miniToggleBtnActive: {
    backgroundColor: COLORS.primaryOrangeHex,
  },
  miniToggleText: {
    fontSize: FONTSIZE.size_10,
    fontFamily: FONTFAMILY.poppins_medium,
    color: COLORS.secondaryLightGreyHex,
  },
  miniToggleTextActive: {
    color: COLORS.primaryWhiteHex,
  },
  resetIconBtn: {
    padding: SPACING.space_4,
  },
  emptyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.space_12,
  },
  compactPrimaryBtn: {
    backgroundColor: COLORS.primaryOrangeHex,
    paddingVertical: SPACING.space_8,
    paddingHorizontal: SPACING.space_15,
    borderRadius: BORDERRADIUS.radius_8,
  },
  compactProgressWrap: {
    gap: SPACING.space_4,
  },
  errorMessage: {
    backgroundColor: COLORS.primaryRedHex,
    padding: SPACING.space_8,
    borderRadius: BORDERRADIUS.radius_8,
    marginBottom: SPACING.space_8,
  },
  errorText: {
    color: COLORS.primaryWhiteHex,
    fontSize: FONTSIZE.size_12,
    fontFamily: FONTFAMILY.poppins_regular,
    textAlign: 'center',
  },
  section: {
    backgroundColor: COLORS.secondaryDarkGreyHex,
    padding: SPACING.space_12,
    borderRadius: BORDERRADIUS.radius_8,
  },
  promptText: {
    fontSize: FONTSIZE.size_12,
    color: COLORS.secondaryLightGreyHex,
    fontFamily: FONTFAMILY.poppins_regular,
    flex: 1,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.space_10,
  },
  label: {
    fontSize: FONTSIZE.size_14,
    color: COLORS.primaryWhiteHex,
    flex: 1,
    fontFamily: FONTFAMILY.poppins_regular,
  },
  pickerWrapper: {
    flex: 2,
    backgroundColor: COLORS.primaryGreyHex,
    borderRadius: BORDERRADIUS.radius_8,
    borderWidth: 1,
    borderColor: COLORS.primaryLightGreyHex,
  },
  input: {
    flex: 2,
    padding: SPACING.space_8,
    backgroundColor: COLORS.primaryGreyHex,
    color: COLORS.primaryWhiteHex,
    borderWidth: 1,
    borderColor: COLORS.primaryLightGreyHex,
    borderRadius: BORDERRADIUS.radius_8,
    fontSize: FONTSIZE.size_14,
    fontFamily: FONTFAMILY.poppins_regular,
  },
  buttonRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: SPACING.space_10,
    gap: SPACING.space_8,
  },
  primaryButton: {
    backgroundColor: COLORS.primaryOrangeHex,
    padding: SPACING.space_10,
    borderRadius: BORDERRADIUS.radius_8,
    flex: 1,
    alignItems: 'center',
  },
  buttonText: {
    color: COLORS.primaryWhiteHex,
    fontSize: FONTSIZE.size_14,
    fontFamily: FONTFAMILY.poppins_medium,
  },
  secondaryButton: {
    backgroundColor: COLORS.primaryGreyHex,
    padding: SPACING.space_10,
    borderRadius: BORDERRADIUS.radius_8,
    borderWidth: 1,
    borderColor: COLORS.primaryLightGreyHex,
    flex: 1,
    alignItems: 'center',
  },
  secondaryButtonText: {
    color: COLORS.secondaryLightGreyHex,
    fontSize: FONTSIZE.size_14,
    fontFamily: FONTFAMILY.poppins_medium,
  },
  disabled: {
    opacity: 0.5,
  },
  selectorWrapper: {
    backgroundColor: COLORS.primaryGreyHex,
    borderRadius: BORDERRADIUS.radius_8,
    borderWidth: 1,
    borderColor: COLORS.primaryLightGreyHex,
    width: 180,
    alignSelf: 'center',
    marginBottom: SPACING.space_10,
  },
  progressInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.space_8,
  },
  progressText: {
    fontSize: FONTSIZE.size_14,
    color: COLORS.secondaryLightGreyHex,
    fontFamily: FONTFAMILY.poppins_regular,
  },
  progressBold: {
    color: COLORS.primaryWhiteHex,
    fontFamily: FONTFAMILY.poppins_semibold,
  },
  progressPercent: {
    fontSize: FONTSIZE.size_16,
    fontFamily: FONTFAMILY.poppins_semibold,
    color: COLORS.primaryOrangeHex,
  },
  progressBarBg: {
    height: 8,
    backgroundColor: COLORS.primaryGreyHex,
    borderRadius: BORDERRADIUS.radius_8,
    marginVertical: SPACING.space_8,
    overflow: 'hidden',
  },
  progressBar: {
    height: '100%',
    backgroundColor: COLORS.primaryOrangeHex,
    borderRadius: BORDERRADIUS.radius_8,
  },
  resetButton: {
    backgroundColor: 'transparent',
    padding: SPACING.space_8,
    borderRadius: BORDERRADIUS.radius_8,
    borderWidth: 1,
    borderColor: COLORS.primaryLightGreyHex,
    alignSelf: 'center',
    marginTop: SPACING.space_4,
  },
  resetText: {
    color: COLORS.secondaryLightGreyHex,
    fontSize: FONTSIZE.size_12,
    fontFamily: FONTFAMILY.poppins_regular,
  },
});