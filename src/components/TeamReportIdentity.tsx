import { createThemedStyles,useThemedStyles,type ThemeColors } from '@/theme';
import { Shield } from 'lucide-react-native';
import { useEffect,useState } from 'react';
import { Image,StyleSheet,Text,View } from 'react-native';

import type { Team } from '@/services/teamPool';
export default function TeamReportIdentity({ team, accent, reportTitle }: {
  team: Pick<Team, 'name' | 'logoUrl'>;
  accent?: string;
  reportTitle?: string;
}) {
  const { JADE, styles } = useThemedStyles(getModuleTheme);
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [team.logoUrl]);

  return (
    <View style={styles.identity}>
      <View style={[styles.crest, reportTitle && styles.compactCrest]}>
        {team.logoUrl && !failed
          ? <Image accessible={false} source={{ uri: team.logoUrl }} resizeMode="contain" style={styles.logo} onError={() => setFailed(true)} />
          : <Shield size={reportTitle ? 20 : 30} color={accent ?? JADE} />}
      </View>
      <View style={styles.labels}>
        {!!reportTitle && <Text style={styles.reportTitle}>{reportTitle}</Text>}
        <Text style={[styles.name, !reportTitle && styles.largeName]} numberOfLines={2}>{team.name}</Text>
      </View>
    </View>
  );
}

const getModuleTheme = createThemedStyles(({ JADE, LINE, MUTED, PANEL, TEXT }: ThemeColors) => ({
  JADE,
  styles: StyleSheet.create({
    identity: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10 },
    crest: { width: 48, height: 50, flexShrink: 0, alignItems: 'center', justifyContent: 'center',
      borderWidth: 1, borderColor: LINE, backgroundColor: PANEL, padding: 5 },
    compactCrest: { width: 38, height: 42 },
    logo: { width: '100%', height: '100%' },
    labels: { flex: 1, minWidth: 0, gap: 2 },
    reportTitle: { color: MUTED, fontSize: 12, fontWeight: '500' },
    name: { color: TEXT, fontSize: 17, fontWeight: '600' },
    largeName: { fontSize: 19 },
  }),
}));
