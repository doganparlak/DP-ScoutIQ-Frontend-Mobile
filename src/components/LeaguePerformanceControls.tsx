import { createThemedStyles,useThemedStyles,type ThemeColors } from '@/theme';
import { ArrowUpRight,LockKeyhole,Play,Trophy,UserRound,X } from 'lucide-react-native';
import React from 'react';
import { ActivityIndicator,Image,Modal,Pressable,ScrollView,StyleSheet,Text,TextInput,View } from 'react-native';

import type { LeagueBestPlayer } from '@/services/leaguePerformance';
import { sportmonksTeamImage } from '@/utils/sportmonksImages';

export const fold = (s: string) => s.replace(/ı/g, 'i').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();
export function Badge({url, size = 36, player = false}: {url?: string | null; size?: number; player?: boolean}) {
  const themed = useThemedStyles(getModuleTheme);
  const {ACCENT} = themed;

  const [failed, setFailed] = React.useState('');
  return <View style={{width: size, height: size, alignItems: 'center', justifyContent: 'center'}}>{url && failed !== url ? <Image source={{uri: url}} style={{width: size, height: size}} resizeMode="contain" onError={() => setFailed(url)} /> : player ? <UserRound size={size * .7} color={ACCENT} /> : <Trophy size={size * .65} color={ACCENT} />}</View>;
}
export function Action({label, onPress, disabled = false, danger = false, icon}: {label: string; onPress: () => void; disabled?: boolean; danger?: boolean; icon?: React.ReactNode}) {
  const themed = useThemedStyles(getModuleTheme);
  const {styles, DANGER} = themed;

  return <Pressable accessibilityRole="button" accessibilityState={{disabled}} disabled={disabled} onPress={onPress} style={[styles.action, danger && {borderColor: DANGER}, disabled && {opacity: .5}]}><View style={{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8}}>{icon}<Text style={[styles.actionText,{flexShrink:1,textAlign:'center'}, danger && {color: DANGER}]}>{label}</Text></View></Pressable>;
}
export function SelectField({label, value, onPress, valueContent, compact = false, additionalCount = 0, workspace = false, disabled = false, testID}: {workspace?: boolean; disabled?: boolean; testID?: string; label: string; value: string; onPress: () => void; valueContent?: React.ReactNode; compact?: boolean; additionalCount?: number}) {
  const themed = useThemedStyles(getModuleTheme);
  const {styles, ACCENT, MUTED} = themed;

  return <View style={{gap: workspace ? 4 : 7, flexGrow: 1}}><Text style={styles.hint}>{label}</Text><Pressable testID={testID} accessibilityRole="button" accessibilityLabel={`${label}: ${value}`} accessibilityState={{disabled}} disabled={disabled} onPress={onPress} style={[styles.field, compact && {minHeight:44,alignItems:'center'}, workspace && styles.workspaceField, disabled && {opacity:0.48}]}>{compact ? <View style={{flex:1,minWidth:0,flexDirection:'row',alignItems:'center',gap:4}}><Text numberOfLines={1} ellipsizeMode="tail" style={[styles.text,{flexShrink:1}]}>{valueContent ?? value}</Text>{additionalCount>0&&<Text style={[styles.text,{flexShrink:0}]}>+ {additionalCount}</Text>}</View> : <Text style={styles.text}>{valueContent ?? value}</Text>}<Text style={{color: workspace ? MUTED : ACCENT}}>⌄</Text></Pressable></View>;
}
export function PlanUnlockBadges({plan, rewardedUnlock, tr}: {plan?: 'plus' | 'pro'; rewardedUnlock?: boolean; tr: boolean}) {
  const {styles, ACCENT, themeColor} = useThemedStyles(getModuleTheme);
  if (!plan && !rewardedUnlock) return null;
  const plusColor = themeColor('#86AACC', 'text');
  return <View style={styles.badgeGroup}>
      {plan === 'plus' && <View style={[styles.planBadge, {
        borderColor: plusColor,
      }]}><Text style={[styles.badgeText, {color: plusColor}]}>PLUS</Text></View>}
      {plan && <View style={[styles.planBadge, {
        borderColor: ACCENT,
      }]}><Text style={[styles.badgeText, {color: ACCENT}]}>PRO</Text></View>}
      {rewardedUnlock && <View style={[styles.planBadge, styles.adUnlock]}>
        <Play size={10} color={ACCENT} strokeWidth={2.3}/>
        <Text style={[styles.badgeText, {color: ACCENT}]}>{tr ? 'Aç' : 'Unlock'}</Text>
      </View>}
    </View>;
}
export function Selector({title, options, selected, selectedKeys, searchPlaceholder, onSelect, onClose, tr, columns = 1, maxSelections, showSearch = true, workspace = false}: {title: string; options: {key: string; label: string; category?: string; locked?: boolean; rewardedUnlock?: boolean; plan?: 'plus' | 'pro'}[]; selected: string; selectedKeys?: string[]; searchPlaceholder?: string; onSelect: (key: string) => void; onClose: () => void; tr: boolean; columns?: 1 | 3; maxSelections?: number; showSearch?: boolean; workspace?: boolean}) {
  const themed = useThemedStyles(getModuleTheme);
  const {styles, ACCENT, CARD, MUTED, DANGER, themeColor} = themed;

  const [query, setQuery] = React.useState('');
  const isSelected = (key: string) => selectedKeys ? (key === '' ? selectedKeys.length === 0 : selectedKeys.includes(key)) : key === selected;
  const results = options.filter(item => fold(item.label).includes(fold(query)));
  const renderOption = (item: typeof options[number]) => {
    const active = isSelected(item.key);
    const disabled = !!item.key && !active && maxSelections !== undefined && (selectedKeys?.length ?? 0) >= maxSelections;
    return <Pressable accessibilityRole="button" accessibilityState={{selected: active, disabled}} accessibilityHint={item.rewardedUnlock ? (tr ? 'Reklam izleyerek açma ve plan seçeneklerini gösterir.' : 'Shows ad unlock and plan options.') : undefined} disabled={disabled} key={item.key} onPress={() => onSelect(item.key)} style={[styles.option, workspace && styles.workspaceOption, columns === 3 && {flex:1,minWidth:0,minHeight:48,marginBottom:0,paddingHorizontal:6,justifyContent:'center'}, active && {borderColor:ACCENT,backgroundColor:columns===3?themeColor('rgba(22,163,74,.1)', 'surface'):CARD}, disabled && {opacity:.35}]}><Text style={[styles.text, {flex:1}, columns===3 && {textAlign:'center',fontSize:14}, active && {color:ACCENT}]}>{item.label}</Text><PlanUnlockBadges plan={item.plan} rewardedUnlock={item.rewardedUnlock} tr={tr}/>{item.locked && !item.rewardedUnlock && <LockKeyhole size={16} color={MUTED}/>}</Pressable>;
  };
  const gridOptions = results.filter(item=>item.key);
  return <Modal visible transparent animationType="fade" onRequestClose={onClose}><View style={styles.backdrop}><Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel={tr?'Kapat':'Close'} accessibilityRole="button"/><View style={[styles.modal, workspace && styles.workspaceModal]} accessibilityViewIsModal><View style={styles.row}><Text style={styles.title}>{title}</Text>{maxSelections!==undefined && <Text style={{color:ACCENT,fontSize:12,fontWeight:'800'}}>{selectedKeys?.length ?? 0}/{maxSelections}</Text>}<Pressable onPress={onClose} accessibilityLabel={tr?'Kapat':'Close'} accessibilityRole="button" style={{padding:10}}><X color={workspace ? MUTED : DANGER} size={22}/></Pressable></View>{columns===1 && showSearch && <TextInput style={[styles.field, workspace && styles.workspaceField]} placeholder={searchPlaceholder ?? (tr?'Ara':'Search')} placeholderTextColor={MUTED} value={query} onChangeText={setQuery} autoFocus accessibilityLabel={tr?'Seçeneklerde ara':'Search options'}/>}<ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={columns===3?{gap:8}:undefined}>{columns===3 ? <>{results.filter(item=>!item.key).map(renderOption)}{Array.from({length:Math.ceil(gridOptions.length/3)},(_,row)=><View key={row} style={{flexDirection:'row',gap:8}}>{gridOptions.slice(row*3,row*3+3).map(renderOption)}</View>)}</> : results.map((item, index) => <React.Fragment key={item.key}>{item.category && item.category !== results[index - 1]?.category ? <Text accessibilityRole="header" style={[styles.hint, {color: ACCENT, fontWeight: '900', marginTop: 14, marginBottom: 10}]}>{item.category}</Text> : null}{renderOption(item)}</React.Fragment>)}{!results.length && <Text style={styles.empty}>{tr?'Sonuç bulunamadı.':'No results found.'}</Text>}</ScrollView></View></View></Modal>;
}
export function Status({text, busy = false, error = false, workspace = false}: {text: string; busy?: boolean; error?: boolean; workspace?: boolean}) {
  const themed = useThemedStyles(getModuleTheme);
  const {styles, ACCENT, DANGER} = themed;

  return <View style={[styles.row, workspace ? styles.workspaceStatus : {justifyContent: 'center', padding: 22}]}>{busy && <ActivityIndicator color={ACCENT} />}<Text style={[styles.hint, {flexShrink: 1}, error && {color: DANGER}]} accessibilityLiveRegion="polite">{text}</Text></View>;
}
export function Winner({ player, title, subtitle, pending, unavailable, tr, onPlayer }: {
  player?: LeagueBestPlayer | null;
  title: string;
  subtitle?: string;
  pending?: boolean;
  unavailable?: boolean;
  tr: boolean;
  onPlayer: (player: LeagueBestPlayer) => void;
}) {
  const { styles, ACCENT } = useThemedStyles(getModuleTheme);
  const locale = tr ? 'tr-TR' : 'en-GB';
  return (
    <View style={styles.winner} testID="league-analysis-award">
      <View style={styles.winnerHeader}>
        <Text style={styles.winnerTitle}>{title}</Text>
        {!!subtitle && <Text style={styles.hint}>{subtitle}</Text>}
      </View>
      {player ? (
        <>
          <Pressable accessibilityRole="button" accessibilityLabel={`${player.name}, ${tr ? 'Oyuncu Kartı' : 'Player Card'}`}
            onPress={() => onPlayer(player)} style={({ pressed }) => [styles.winnerPlayer, pressed && { opacity: 0.75 }]}>
            <View style={styles.winnerPortrait}><Badge url={player.imageUrl} size={42} player /></View>
            <View style={styles.winnerIdentity}>
              <Text style={styles.winnerName}>{player.name}</Text>
              <View style={styles.winnerClub}>
                {!!player.teamId && <Badge url={sportmonksTeamImage(player.teamId)} size={15} />}
                <Text style={[styles.hint, styles.winnerIdentity]}>{player.teamName}</Text>
              </View>
            </View>
            <View style={styles.winnerRating}>
              <Text style={styles.winnerStatLabel}>{tr ? 'Ort. puan' : 'Avg. rating'}</Text>
              <Text style={styles.winnerValue}>{player.averageRating.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</Text>
            </View>
            <ArrowUpRight size={14} color={ACCENT} />
          </Pressable>
          <View style={styles.winnerStats}>
            <View style={styles.winnerStat}>
              <Text style={styles.winnerStatLabel}>{tr ? 'Puanlı maç' : 'Rated matches'}</Text>
              <Text style={styles.winnerStatValue}>{player.ratedAppearances}/{player.appearances}</Text>
            </View>
            <View style={[styles.winnerStat, styles.winnerStatDivider]}>
              <Text style={styles.winnerStatLabel}>{tr ? 'Dakika' : 'Minutes'}</Text>
              <Text style={styles.winnerStatValue}>{Math.round(player.minutes).toLocaleString(locale)}</Text>
            </View>
          </View>
        </>
      ) : (
        <View style={styles.winnerPlayer}>
          {pending && <ActivityIndicator size="small" color={ACCENT} />}
          <Text style={[styles.hint, styles.winnerIdentity]}>
            {pending ? (tr ? 'Oyuncu hesaplanıyor…' : 'Calculating player…')
              : unavailable ? (tr ? 'Oyuncu bilgisi yüklenemedi.' : 'Player data unavailable.')
              : (tr ? 'Puanlı oyuncu verisi yok.' : 'No rated player data.')}
          </Text>
        </View>
      )}
    </View>
  );
}

const getModuleTheme = createThemedStyles((colors: ThemeColors) => {
  const {JADE: ACCENT, CARD, CONTROL_LINE, LINE, MUTED, PANEL, TEXT, DANGER, themeColor} = colors;

  function standingRuleMeta(rule: {name: string; code: string} | null, tr: boolean) {
  if (!rule) return null;
  const code = rule.code || '';
  let label = rule.name, color = themeColor('#C4B5FD');
  if (/relegation|bottom/i.test(code)) { color = themeColor('#F87171'); label = tr ? (code.includes('possible') ? 'Olası Küme Düşme' : 'Küme Düşme') + (code.includes('play-off') ? ' Play-off’u' : '') : label; }
  else if (/promotion/i.test(code)) { color = themeColor('#38BDF8'); label = tr ? (code.includes('possible') ? 'Olası Yükselme' : code === 'promotion' ? 'Doğrudan Yükselme' : 'Yükselme') + (code.includes('play-off') ? ' Play-off’u' : '') : label; }
  else if (/champions.league/i.test(code)) { color = themeColor('#22C55E'); label = tr ? 'Şampiyonlar Ligi' : label; }
  else if (/europa.league/i.test(code)) { color = themeColor('#38BDF8'); label = tr ? 'Avrupa Ligi' : label; }
  else if (/conference/i.test(code)) { color = themeColor('#A78BFA'); label = tr ? 'Konferans Ligi' : label; }
  else if (/libertadores|sudamericana|continental/i.test(code)) { color = themeColor('#22C55E'); label = tr ? 'Kıta Kupası' : label; }
  else if (/play.off/i.test(code)) { color = MUTED; label = tr ? 'Play-off' : label; }
  return label ? {label, color} : null;
}

  const styles = StyleSheet.create({
  row: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10},
  text: {color: TEXT, fontSize: 13, fontWeight: '700'}, title: {color: TEXT, fontSize: 18, fontWeight: '800', flexShrink: 1}, hint: {color: MUTED, fontSize: 12, lineHeight: 18},
  action: {borderWidth: 1, borderColor: LINE, backgroundColor: CARD, borderRadius: 0, minHeight: 44, paddingHorizontal: 14, paddingVertical: 11, justifyContent: 'center', alignItems: 'center'},
  actionText: {color: ACCENT, fontSize: 12, fontWeight: '800'},
  field: {borderWidth: 1, borderColor: CONTROL_LINE, backgroundColor: CARD, borderRadius: 4, minHeight: 46, padding: 12, color: TEXT, flexDirection: 'row', justifyContent: 'space-between', gap: 8},
  backdrop: {flex: 1, backgroundColor: themeColor('rgba(0,0,0,.75)', 'surface'), justifyContent: 'center', padding: 18},
  modal: {width: '100%', maxWidth: 540, maxHeight: '85%', alignSelf: 'center', backgroundColor: PANEL, borderRadius: 0, borderWidth: 1, borderColor: LINE, padding: 16, gap: 12},
  badgeGroup: {flexDirection: 'row', gap: 4, flexShrink: 0},
  adUnlock: { flexDirection: 'row', gap: 3, borderColor: CONTROL_LINE, backgroundColor: colors.SELECTED },
  workspaceField: { borderRadius: 4, minHeight: 44, borderColor: CONTROL_LINE },
  workspaceOption: { borderRadius: 0 },
  workspaceModal: { borderRadius: 0, borderColor: LINE },
  workspaceStatus: { justifyContent: 'flex-start', padding: 12, borderWidth: 1, borderColor: LINE, backgroundColor: CARD },
  badgeText: {fontSize: 10, fontWeight: '900'},
  planBadge: {minWidth: 45, minHeight: 23, paddingHorizontal: 4, borderWidth: 1, backgroundColor: CARD, alignItems: 'center', justifyContent: 'center'},
  option: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, minHeight: 46, marginBottom: 8, padding: 14, borderRadius: 4, backgroundColor: CARD, borderWidth: 1, borderColor: LINE},
  empty: {padding: 24, textAlign: 'center', color: MUTED, fontSize: 13},
  winner: {borderWidth: 1, borderColor: LINE, backgroundColor: PANEL},
  winnerHeader: {padding: 12, gap: 2, borderBottomWidth: 1, borderColor: LINE, backgroundColor: CARD},
  winnerTitle: {color: TEXT, fontSize: 14, fontWeight: '600'},
  winnerPlayer: {flexDirection: 'row', alignItems: 'center', padding: 12, gap: 8},
  winnerIdentity: {flex: 1, minWidth: 0, gap: 2},
  winnerClub: {flexDirection: 'row', alignItems: 'center', gap: 4},
  winnerPortrait: {overflow: 'hidden', backgroundColor: CARD, borderWidth: 1, borderColor: LINE},
  winnerName: {color: TEXT, fontSize: 14, fontWeight: '600'},
  winnerRating: {alignItems: 'flex-end', gap: 2},
  winnerValue: {color: ACCENT, fontSize: 20, fontWeight: '700', fontVariant: ['tabular-nums']},
  winnerStats: {flexDirection: 'row', borderTopWidth: 1, borderColor: LINE},
  winnerStat: {flex: 1, minWidth: 0, gap: 3, paddingHorizontal: 12, paddingVertical: 8},
  winnerStatDivider: {borderLeftWidth: 1, borderColor: LINE},
  winnerStatValue: {color: TEXT, fontSize: 13, fontWeight: '600', fontVariant: ['tabular-nums']},
  winnerStatLabel: {color: MUTED, fontSize: 11},
});
  return {ACCENT, CARD, LINE, MUTED, PANEL, TEXT, DANGER, standingRuleMeta, styles, themeColor};
});
export const getThemed_standingRuleMeta = (colors: ThemeColors) => getModuleTheme(colors).standingRuleMeta;
export const getThemed_styles = (colors: ThemeColors) => getModuleTheme(colors).styles;
