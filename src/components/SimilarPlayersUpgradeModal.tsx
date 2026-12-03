import type { useReportReward } from '@/ads/useReportReward';
import { createThemedStyles, useThemedStyles } from '@/theme';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ProButton } from './ProWorkspaceControls';
import ReportRewardProvider from './ReportRewardProvider';
import RewardUnlockButton from './RewardUnlockButton';

type Props = {
  required: 'plus' | 'pro' | 'done';
  tr: boolean;
  onClose: () => void;
  reward?: ReturnType<typeof useReportReward>;
  onWatch?: () => void;
  currentLimit?: number;
  onDismissUnavailable?: () => void;
};

export default function SimilarPlayersUpgradeModal({
  required, tr, onClose, reward, onWatch, currentLimit = 6, onDismissUnavailable,
}: Props) {
  const styles = useThemedStyles(getStyles);
  const { t } = useTranslation();
  const navigation = useNavigation<any>();
  function openPlans() {
    onClose();
    setTimeout(() => navigation.navigate('Profile', { screen: 'ManagePlan' }), 350);
  }

  const done = required === 'done';
  const title = done
    ? (tr ? 'Tüm Profiller Gösterildi' : 'All Profiles Shown')
    : (tr ? 'Daha Fazla Benzer Oyuncu' : 'More Similar Players');
  const body = onWatch
    ? (tr ? 'Üç oyuncu daha görmek için reklam izle veya planını yükselt.' : 'Watch an ad to reveal three more players, or upgrade your plan.')
    : done
      ? (tr ? 'Bu aramadaki tüm profilleri gördün. Daha fazla sonuç için filtrelerini genişletebilirsin.' : 'You have seen all profiles for this search. Broaden the filters to find more.')
      : required === 'pro'
        ? (tr ? `Plus planındaki ${currentLimit} oyuncu sınırına ulaştın.` : `You have reached the Plus limit of ${currentLimit} players.`)
        : (tr ? 'Daha fazla oyuncu görmek için Plus veya Pro planına geçebilirsin.' : 'Upgrade to Plus or Pro to see more players.');

  const content = (
    <View style={styles.backdrop}>
      <View style={styles.panel} accessibilityViewIsModal>
        <ScrollView contentContainerStyle={styles.content}>
          <Text accessibilityRole="header" style={styles.title}>{title}</Text>
          <Text style={styles.body}>{body}</Text>
          {!done && (
            <View style={styles.plans}>
              {(required === 'plus' ? [{ name: 'Plus', limit: 6 }, { name: 'Pro', limit: 15 }] : [{ name: 'Pro', limit: 15 }]).map(plan => (
                <View key={plan.name} style={styles.plan}>
                  <Text style={styles.planName}>{plan.name}</Text>
                  <Text style={styles.body}>{tr ? `En fazla ${plan.limit} oyuncu` : `Up to ${plan.limit} players`}</Text>
                </View>
              ))}
            </View>
          )}
          {onWatch && reward && <RewardUnlockButton label={tr ? 'Reklam İzle, 3 Oyuncu Daha Göster' : 'Watch Ad to Show 3 More Players'}
            loading={!!reward.busy} disabled={!!reward.busy} onPress={onWatch}/>}
          {done ? (
            <ProButton primary label={tr ? 'Tamam' : 'OK'} onPress={onClose} />
          ) : (
            <View style={styles.actions}>
              <View style={styles.action}><ProButton toolbar label={tr ? 'Şimdi Değil' : 'Not Now'} onPress={onClose} /></View>
              <View style={styles.action}><ProButton toolbar primary label={t('managePlan', 'Manage plan')} onPress={openPlans} /></View>
            </View>
          )}
        </ScrollView>
      </View>
    </View>
  );

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      {reward ? (
        <ReportRewardProvider reward={reward} onOpenPlans={openPlans} onDismissUnavailable={onDismissUnavailable}
          unavailableSubtitle={tr ? 'Şu anda reklam yok. Bu sayfayı kapatıp sonraki oyuncuları görebilirsin.' : 'No ad is available right now. Close this page to see the next players.'}>
          {content}
        </ReportRewardProvider>
      ) : content}
    </Modal>
  );
}

const getStyles = createThemedStyles(({ CARD, JADE, LINE, MUTED, PANEL, TEXT }) => StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, backgroundColor: 'rgba(0,0,0,0.62)' },
  panel: { width: '100%', maxWidth: 460, maxHeight: '90%', backgroundColor: PANEL, borderWidth: 1, borderColor: LINE },
  content: { padding: 16, gap: 14 },
  title: { color: TEXT, fontSize: 17, lineHeight: 23, fontWeight: '600' },
  body: { color: MUTED, fontSize: 14, lineHeight: 21, flexShrink: 1 },
  plans: { gap: 6 },
  plan: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, padding: 10, backgroundColor: CARD, borderWidth: 1, borderColor: LINE },
  planName: { color: JADE, fontSize: 13, fontWeight: '600' },
  actions: { flexDirection: 'row', gap: 8 },
  action: { flex: 1 },
}));
