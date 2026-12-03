import { getMe,type Plan } from '@/services/api';
import { getSavedTeamReport,type SavedTeamReport } from '@/services/teamPortfolio';
import { createThemedStyles,useThemedStyles,type ThemeColors } from '@/theme';
import { X } from 'lucide-react-native';
import React from 'react';
import { Modal,Pressable,StyleSheet,Text,View } from 'react-native';

import ActionSpinner from './ActionSpinner';
import TeamAnalysisReportModal from './TeamAnalysisReportModal';
export default function SavedTeamReportModal({reportId, tr, onClose, onOpenPlans}: {reportId: string; tr: boolean; onClose: () => void; onOpenPlans: () => void}) {
  const { styles, JADE, MUTED } = useThemedStyles(getModuleTheme);

  const [report, setReport] = React.useState<SavedTeamReport | null>(null);
  const [plan, setPlan] = React.useState<Plan>('Free');
  const [error, setError] = React.useState('');
  React.useEffect(() => {
    let alive = true;
    Promise.all([getSavedTeamReport(reportId), getMe()]).then(([saved, user]) => {if (alive) {setReport(saved); setPlan(user.plan === 'No Ads Monthly' || user.plan === 'Pro Monthly' || user.plan === 'Pro Yearly' ? user.plan : 'Free');}}).catch(reason => {if (alive) setError(reason instanceof Error ? reason.message : String(reason));});
    return () => {alive = false;};
  }, [reportId]);
  if (report) return <TeamAnalysisReportModal team={report.team} matches={report.matches} data={{...report.content, reportId: report.id}} loading={false} error="" tr={report.language === 'tr'} plan={plan} onClose={onClose} onOpenPlans={onOpenPlans} />;
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.panel} accessibilityViewIsModal>
          <View style={styles.header}>
            <Text style={styles.title}>{tr ? 'Takım Analiz Raporu' : 'Team Analysis Report'}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={tr ? 'Kapat' : 'Close'} onPress={onClose} style={styles.close}>
              <X color={MUTED} size={21}/>
            </Pressable>
          </View>
          <View style={styles.body}>
            {!error && <ActionSpinner color={JADE} size={28}/>}
            <Text style={styles.status}>{error || (tr ? 'Rapor yükleniyor…' : 'Loading report…')}</Text>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const getModuleTheme = createThemedStyles(({ JADE, LINE, MUTED, PANEL, RAIL, TEXT }: ThemeColors) => ({
  JADE, MUTED,
  styles: StyleSheet.create({
    backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,.60)', padding: 20, justifyContent: 'center' },
    panel: { width: '100%', maxWidth: 560, alignSelf: 'center', borderWidth: 1, borderColor: LINE, backgroundColor: PANEL },
    header: { flexDirection: 'row', alignItems: 'center', paddingLeft: 12, backgroundColor: RAIL, borderBottomWidth: 1, borderColor: LINE },
    title: { flex: 1, color: TEXT, fontSize: 15, fontWeight: '600' },
    close: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
    body: { alignItems: 'center', gap: 12, padding: 20 },
    status: { color: MUTED, fontSize: 13, lineHeight: 19, textAlign: 'center' },
  }),
}));
