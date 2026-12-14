import PlanManagementButton from './PlanManagementButton';
import RewardUnlockButton from './RewardUnlockButton';
import { createThemedStyles,useThemedStyles,type ThemeColors } from '@/theme';
import { LockKeyhole } from 'lucide-react-native';
import { useEffect,useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable,StyleSheet,Text,View } from 'react-native';

import { reportPhaseEnglishLabels, reportPhaseLabels } from '../utils/reportPhaseLabels';

type Phase = {
  phase: string;
  role_views: { role: string; items: { category: string; percentage: number }[] }[];
};

const phaseNames: Record<string, string> = {
  'Build-up': 'Oyun Kurulumu',
  Progression: 'Topu İleri Taşıma',
  'Final Third': 'Hücum Bölgesi',
  'Low Block': 'Derin Blok',
  'Mid Block': 'Orta Blok',
  'High Block': 'İleri Blok',
};

export default function ReportPhaseDistributions({ phases, possession, free = false, primaryRole, onOpenPlans, isRoleUnlocked, rewardForRole }: { phases: Phase[]; possession: boolean; free?: boolean; primaryRole?: string; onOpenPlans?: () => void;
  isRoleUnlocked?: (role: string) => boolean;
  rewardForRole?: (role: string) => { onPress: () => void; loading: boolean; disabled: boolean; prepare: () => void } | undefined;
}) {
  const themed = useThemedStyles(getModuleTheme);
  const { JADE, styles, MUTED } = themed;

  const { t, i18n } = useTranslation();
  const turkish = i18n.language.startsWith('tr');
  const order = possession ? ['Build-up', 'Progression', 'Final Third'] : ['Low Block', 'Mid Block', 'High Block'];
  const [selectedRole, setSelectedRole] = useState('');
  const visible = order.flatMap(name => phases.filter(phase => phase.phase === name));
  const roles = [...new Set(visible.flatMap(phase => phase.role_views.map(view => view.role)))];
  const normalizeRole = (role?: string) => String(role || '').trim().toUpperCase();
  const resolvedPrimaryRole = roles.find(role => normalizeRole(role) === normalizeRole(primaryRole)) || roles[0];
  const orderedRoles = resolvedPrimaryRole ? [resolvedPrimaryRole, ...roles.filter(role => role !== resolvedPrimaryRole)] : roles;
  const activeRole = roles.includes(selectedRole) ? selectedRole : resolvedPrimaryRole;
  const roleIsLocked = (role: string) => free && role !== resolvedPrimaryRole && !isRoleUnlocked?.(role);
  const lockedRole = !!activeRole && roleIsLocked(activeRole);
  const reward = lockedRole && activeRole ? rewardForRole?.(activeRole) : undefined;
  useEffect(() => { reward?.prepare(); }, [reward]);
  useEffect(() => setSelectedRole(''), [free, possession, primaryRole]);

  return <View style={styles.page}>
    {roles.length > 1 && <View style={styles.roleSwitch}>
      {orderedRoles.map(role => <Pressable key={role} testID={`player-report-phase-role-${role}`} accessibilityRole="radio" accessibilityState={{ checked: role === activeRole }}
        onPress={() => setSelectedRole(role)} style={[styles.roleOption, role === activeRole && styles.roleSelected]}>
        <View style={styles.roleLabelRow}>
          {roleIsLocked(role) ? <LockKeyhole size={12} color={role === activeRole ? JADE : MUTED} /> : null}
          <Text style={[styles.roleText, { color: role === activeRole ? JADE : MUTED }]}>{role}</Text>
        </View>
      </Pressable>)}
    </View>}
    {lockedRole ? <View style={styles.lockedRole}>
      <View style={styles.lockedHeading}>
        <LockKeyhole size={16} color={JADE} />
        <View style={{flex:1,gap:3}}>
          <Text style={styles.lockedTitle}>{t('lockedOtherRolesTitle', 'Other Role Analyses')}</Text>
          <Text style={styles.lockedRoleName}>{activeRole}</Text>
        </View>
      </View>
      <Text style={styles.lockedText}>{t('lockedOtherRolesBody', 'Switch to Plus or Pro to reveal this player’s other role analyses.')}</Text>
      {reward && <RewardUnlockButton loading={reward.loading} disabled={reward.disabled} onPress={reward.onPress}/>}
      {reward && onOpenPlans ? <View style={styles.planAction}><PlanManagementButton onPress={onOpenPlans}/></View> : <Pressable onPress={onOpenPlans} style={({pressed})=>[styles.lockedButton,pressed&&{opacity:.82}]}>
        <Text style={styles.lockedButtonText}>{t('managePlan', 'Manage Plan')}</Text>
      </Pressable>}
    </View> : visible.map(phase => {
      const items = [...((phase.role_views.find(view => view.role === activeRole) || phase.role_views[0])?.items || [])]
        .sort((a, b) => b.percentage - a.percentage);
      return <View key={phase.phase} style={styles.frame}>
        <View style={styles.heading}>
          <Text accessibilityRole="header" style={styles.title}>{turkish ? phaseNames[phase.phase] : phase.phase}</Text>
        </View>
        <View style={styles.body}>
          {items.map(item => <View key={item.category} style={styles.distribution}>
            <View style={styles.labelRow}>
              <Text style={styles.label}>
                {(turkish ? reportPhaseLabels : reportPhaseEnglishLabels)[item.category] ?? item.category}
              </Text>
              <Text style={styles.percentage}>{item.percentage}%</Text>
            </View>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${Math.max(0, Math.min(100, item.percentage))}%` }]} />
            </View>
          </View>)}
          {!items.length && <Text style={styles.empty}>{turkish ? 'Faz dağılımı mevcut değil.' : 'Phase distribution unavailable.'}</Text>}
        </View>
      </View>;
    })}
    {!visible.length && <Text style={styles.empty}>{turkish ? 'Faz dağılımı mevcut değil.' : 'Phase distribution unavailable.'}</Text>}
  </View>;
}


const getModuleTheme = createThemedStyles(({CARD, JADE, LINE, MUTED, PANEL, RAIL, SELECTED, TEXT}: ThemeColors) => ({
  JADE, MUTED,
  styles: StyleSheet.create({
    page: { gap: 10 },
    roleSwitch: { flexDirection: 'row', flexWrap: 'wrap', borderWidth: 1, borderColor: LINE, backgroundColor: RAIL },
    roleOption: { minWidth: 64, flexGrow: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center',
      paddingHorizontal: 8, paddingVertical: 6, borderBottomWidth: 2, borderColor: 'transparent' },
    roleSelected: { backgroundColor: SELECTED, borderColor: JADE },
    roleLabelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 },
    roleText: { fontSize: 13, fontWeight: '600' },
    frame: { backgroundColor: PANEL, borderWidth: 1, borderColor: LINE },
    heading: { paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: 1, borderColor: LINE, backgroundColor: RAIL },
    body: { padding: 12, gap: 12 },
    title: { color: TEXT, fontSize: 15, fontWeight: '600' },
    distribution: { gap: 5 },
    labelRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    label: { flex: 1, color: TEXT, fontSize: 13, lineHeight: 18 },
    percentage: { color: JADE, fontSize: 13, fontWeight: '600', fontVariant: ['tabular-nums'] },
    track: { height: 5, overflow: 'hidden', backgroundColor: LINE },
    fill: { height: '100%', backgroundColor: JADE },
    empty: { color: MUTED, fontSize: 13, lineHeight: 19 },
    lockedRole: { gap: 10, padding: 12, borderWidth: 1, borderColor: LINE, backgroundColor: PANEL },
    lockedHeading: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    lockedTitle: { color: TEXT, fontSize: 14, fontWeight: '600' },
    lockedRoleName: { color: JADE, fontSize: 13, fontWeight: '600' },
    lockedText: { color: MUTED, fontSize: 13, lineHeight: 19 },
    planAction: { flexDirection: 'row' },
    lockedButton: { minHeight: 44, borderWidth: 1, borderColor: LINE, backgroundColor: CARD, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
    lockedButtonText: { color: JADE, fontSize: 13, fontWeight: '600' },
  }),
}));
