import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { SPACING, FONTFAMILY, FONTSIZE, BORDERRADIUS } from '../../../../theme/theme';
import instance from '../../../../services/axios';
import requests from '../../../../services/requests';
import { useTheme } from '../../../../contexts/ThemeContext';
import InteractiveBarChart from './charts/InteractiveBarChart';
import EmptyStatState from './EmptyStatState';

interface PageStatsChartProps {
  pagesRead: any[];
  timeFrame: string;
  userDetails: any[];
  fetchPagesRead: () => void;
  analytics: any;
}

const PageStatsChart: React.FC<PageStatsChartProps> = ({
  pagesRead,
  timeFrame,
  userDetails,
  fetchPagesRead,
  analytics,
}) => {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editPageCount, setEditPageCount] = useState('');
  const { COLORS } = useTheme();
  const styles = useMemo(() => createStyles(COLORS), [COLORS]);

  const labelCount = timeFrame === 'last-week' ? 7 : 30;
  const userTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  const { dates, dataPoints } = useMemo(() => {
    const dateList: string[] = [];
    const points = Array(labelCount).fill(0);

    for (let i = labelCount - 1; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      dateList.push(date.toLocaleDateString('en-CA', { timeZone: userTimezone }));
    }

    if (Array.isArray(pagesRead)) {
      pagesRead.forEach((item) => {
        const itemDate = new Date(item.dateRead).toLocaleDateString('en-CA', {
          timeZone: userTimezone,
        });
        const idx = dateList.indexOf(itemDate);
        if (idx !== -1) {
          points[idx] = item.pagesRead;
        }
      });
    }

    return { dates: dateList, dataPoints: points };
  }, [pagesRead, labelCount, userTimezone]);

  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayFormatted = yesterday.toLocaleDateString('en-CA', {
    timeZone: userTimezone,
  });

  const selectedDate = selectedIndex !== null ? dates[selectedIndex] : '';

  const handleSave = async () => {
    try {
      const updatedPageCount = parseInt(editPageCount, 10);
      if (isNaN(updatedPageCount) || updatedPageCount < 0) return;

      const response = await instance.post(
        `${requests.updatePagesRead}?timezone=${userTimezone}`,
        { pageCount: updatedPageCount, date: selectedDate },
        { headers: { Authorization: `Bearer ${userDetails[0].accessToken}` } },
      );

      if (
        response.data.data.message === 'Updated' ||
        response.data.data.message === 'Inserted'
      ) {
        alert('Page count updated successfully');
        setIsEditing(false);
        setSelectedIndex(null);
        fetchPagesRead();
        analytics.track('pages_read_updated');
      }
    } catch (error) {
      console.error('Failed to update page count:', error);
    }
  };

  if (!Array.isArray(pagesRead) || pagesRead.length === 0) {
    return (
      <View style={styles.statContainer}>
        <Text style={styles.title}>
          Pages Read ({timeFrame === 'last-week' ? 'Last 7 Days' : 'Last 30 Days'})
        </Text>
        <EmptyStatState
          icon="bar-chart-outline"
          variant="bars-vertical"
          title="No pages logged in this period"
          subtitle="Log your daily reading progress or switch the timeframe above."
        />
      </View>
    );
  }

  const totalPages = dataPoints.reduce((sum, p) => sum + p, 0);
  const avgPages = Math.round(totalPages / dataPoints.length);
  const peakPages = Math.max(...dataPoints, 0);

  const barData = dates.map((d, i) => {
    const [, month, day] = d.split('-');
    return {
      label: `${Number(month)}/${Number(day)}`,
      value: dataPoints[i],
    };
  });

  const handleSelectBar = (index: number) => {
    if (selectedIndex === index) {
      setSelectedIndex(null);
      setIsEditing(false);
    } else {
      setSelectedIndex(index);
      setEditPageCount(String(dataPoints[index]));
      setIsEditing(false);
    }
  };

  return (
    <View style={styles.statContainer}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Pages Read</Text>
        <Text style={styles.subtitle}>
          {timeFrame === 'last-week' ? 'Last 7 Days' : 'Last 30 Days'}
        </Text>
      </View>

      <View style={styles.summaryRow}>
        <View style={styles.summaryPill}>
          <Text style={styles.summaryVal}>{totalPages.toLocaleString()}</Text>
          <Text style={styles.summaryLbl}>Total</Text>
        </View>
        <View style={styles.summaryPill}>
          <Text style={styles.summaryVal}>{avgPages}</Text>
          <Text style={styles.summaryLbl}>Avg / day</Text>
        </View>
        <View style={styles.summaryPill}>
          <Text style={[styles.summaryVal, styles.peakVal]}>{peakPages}</Text>
          <Text style={styles.summaryLbl}>Peak</Text>
        </View>
      </View>

      <InteractiveBarChart
        data={barData}
        height={185}
        showAvgLine={true}
        selectedIndex={selectedIndex}
        onSelectBar={handleSelectBar}
      />

      {selectedIndex !== null && (
        <View style={styles.selectionBar}>
          {isEditing ? (
            <View style={styles.editRow}>
              <Text style={styles.selectionText}>{selectedDate}:</Text>
              <TextInput
                style={styles.input}
                value={editPageCount}
                onChangeText={setEditPageCount}
                keyboardType="numeric"
              />
              <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
                <Text style={styles.saveBtnText}>Save</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.editRow}>
              <Text style={styles.selectionText}>
                {selectedDate}:{' '}
                <Text style={styles.selectionBold}>
                  {dataPoints[selectedIndex]} pages
                </Text>
              </Text>
              {selectedDate === yesterdayFormatted && (
                <TouchableOpacity
                  style={styles.editBtn}
                  onPress={() => setIsEditing(true)}
                >
                  <Feather name="edit-2" size={12} color={COLORS.primaryOrangeHex} />
                  <Text style={styles.editBtnText}>Edit</Text>
                </TouchableOpacity>
              )}
            </View>
          )}
        </View>
      )}
    </View>
  );
};

export default PageStatsChart;

const createStyles = (COLORS: any) =>
  StyleSheet.create({
    statContainer: {
      gap: SPACING.space_10,
    },
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    title: {
      fontFamily: FONTFAMILY.poppins_semibold,
      fontSize: FONTSIZE.size_16,
      color: COLORS.primaryWhiteHex,
    },
    subtitle: {
      fontFamily: FONTFAMILY.poppins_regular,
      fontSize: FONTSIZE.size_12,
      color: COLORS.secondaryLightGreyHex,
    },
    summaryRow: {
      flexDirection: 'row',
      gap: SPACING.space_8,
    },
    summaryPill: {
      flex: 1,
      backgroundColor: COLORS.secondaryDarkGreyHex,
      borderRadius: BORDERRADIUS.radius_10,
      paddingVertical: SPACING.space_8,
      alignItems: 'center',
    },
    summaryVal: {
      fontFamily: FONTFAMILY.poppins_bold,
      fontSize: FONTSIZE.size_16,
      color: COLORS.primaryWhiteHex,
    },
    peakVal: {
      color: COLORS.primaryOrangeHex,
    },
    summaryLbl: {
      fontFamily: FONTFAMILY.poppins_regular,
      fontSize: FONTSIZE.size_10,
      color: COLORS.secondaryLightGreyHex,
    },
    selectionBar: {
      backgroundColor: COLORS.secondaryDarkGreyHex,
      borderRadius: BORDERRADIUS.radius_8,
      paddingVertical: SPACING.space_8,
      paddingHorizontal: SPACING.space_12,
    },
    editRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: SPACING.space_8,
    },
    selectionText: {
      fontFamily: FONTFAMILY.poppins_regular,
      fontSize: FONTSIZE.size_12,
      color: COLORS.secondaryLightGreyHex,
    },
    selectionBold: {
      fontFamily: FONTFAMILY.poppins_semibold,
      color: COLORS.primaryWhiteHex,
    },
    editBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    editBtnText: {
      fontFamily: FONTFAMILY.poppins_medium,
      fontSize: FONTSIZE.size_12,
      color: COLORS.primaryOrangeHex,
    },
    input: {
      flex: 1,
      backgroundColor: COLORS.primaryGreyHex,
      color: COLORS.primaryWhiteHex,
      borderRadius: BORDERRADIUS.radius_8,
      paddingHorizontal: SPACING.space_8,
      paddingVertical: SPACING.space_4,
      fontFamily: FONTFAMILY.poppins_regular,
      fontSize: FONTSIZE.size_12,
    },
    saveBtn: {
      backgroundColor: COLORS.primaryOrangeHex,
      borderRadius: BORDERRADIUS.radius_8,
      paddingHorizontal: SPACING.space_12,
      paddingVertical: SPACING.space_4,
    },
    saveBtnText: {
      color: COLORS.primaryWhiteHex,
      fontFamily: FONTFAMILY.poppins_medium,
      fontSize: FONTSIZE.size_12,
    },
    emptyText: {
      fontFamily: FONTFAMILY.poppins_regular,
      fontSize: FONTSIZE.size_12,
      color: COLORS.secondaryLightGreyHex,
      textAlign: 'center',
      paddingVertical: SPACING.space_20,
    },
  });
