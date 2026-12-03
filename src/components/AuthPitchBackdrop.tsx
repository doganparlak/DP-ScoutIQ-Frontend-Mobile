import { createThemedStyles, useThemedStyles, type ThemeColors } from '@/theme';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

const PENALTY_AREA_DEPTH = '12%';

export default function AuthPitchBackdrop({ testIDPrefix }: { testIDPrefix: string }) {
  const { styles, pitchLine } = useThemedStyles(getModuleTheme);
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={styles.pitch} testID={`${testIDPrefix}-pitch-backdrop`}>
      <View style={styles.bands}>
        {Array.from({ length: 9 }, (_, index) => (
          <View key={index} style={[styles.band, index % 2 === 0 && styles.shadedBand]} />
        ))}
      </View>
      <View style={styles.halfwayLine} />
      <View style={styles.midfield}>
        <View style={styles.centerCircle}><View style={styles.centerSpot} /></View>
      </View>
      {(['top', 'bottom'] as const).map(end => (
        <View key={end} style={StyleSheet.absoluteFill}>
          <View style={[styles.penaltyArea, end === 'top' ? styles.topArea : styles.bottomArea]}>
            <View style={[styles.goalArea, end === 'top' ? styles.topArea : styles.bottomArea]} />
          </View>
          <View testID={`${testIDPrefix}-penalty-arc-${end}`} style={[styles.penaltyArc, end === 'top' ? styles.topArc : styles.bottomArc]}>
            <Svg width="100%" height="100%" viewBox="0 0 18 5">
              <Path d="M1 0.1 A10 10 0 0 0 17 0.1" fill="none" stroke={pitchLine} strokeWidth={0.23} />
            </Svg>
          </View>
        </View>
      ))}
    </View>
  );
}

const getModuleTheme = createThemedStyles(({ mode }: ThemeColors) => {
  const pitchFill = mode === 'dark' ? '#171E21' : '#E1E9E5';
  const pitchLine = mode === 'dark' ? '#354147' : '#A7BAB0';
  return {
    pitchLine,
    styles: StyleSheet.create({
      pitch: { position: 'absolute', top: 24, bottom: 20, width: '91%', maxWidth: 470,
        alignSelf: 'center', borderWidth: 1, borderColor: pitchLine, backgroundColor: pitchFill },
      bands: { ...StyleSheet.absoluteFillObject },
      band: { flex: 1 },
      shadedBand: { backgroundColor: mode === 'dark' ? '#1A2225' : '#E6EDE9' },
      halfwayLine: { position: 'absolute', top: '50%', width: '100%', height: 1, backgroundColor: pitchLine },
      midfield: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
      centerCircle: { width: '37%', aspectRatio: 1, borderRadius: 999, borderWidth: 1, borderColor: pitchLine,
        alignItems: 'center', justifyContent: 'center' },
      centerSpot: { width: 5, height: 5, borderRadius: 3, backgroundColor: pitchLine },
      penaltyArea: { position: 'absolute', height: PENALTY_AREA_DEPTH, width: '57%', alignSelf: 'center', borderWidth: 1, borderColor: pitchLine },
      goalArea: { position: 'absolute', height: '45%', width: '47%', alignSelf: 'center', borderWidth: 1, borderColor: pitchLine },
      topArea: { top: 0, borderTopWidth: 0 },
      bottomArea: { bottom: 0, borderBottomWidth: 0 },
      penaltyArc: { position: 'absolute', width: '24%', aspectRatio: 18 / 5, alignSelf: 'center' },
      topArc: { top: PENALTY_AREA_DEPTH },
      bottomArc: { bottom: PENALTY_AREA_DEPTH, transform: [{scaleY: -1}] },
    }),
  };
});
