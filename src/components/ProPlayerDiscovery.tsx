import { PLAYER_ROLE_GRID_ORDER } from '@/services/api';
import { createThemedStyles,useThemedStyles,type ThemeColors } from '@/theme';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { Keyboard,Pressable,StyleSheet,Switch,Text,TextInput,View,useWindowDimensions } from 'react-native';
import { TutorialPageGuide } from './Tutorial';

import { getPlayerPoolOptions,normalizeProPlayer,proWorkspaceRequest,type PlayerPoolFilterOptions } from '@/services/api';
import PortfolioFilters from './PortfolioFilters';
import { ContractDateFilter,ContractStatusFilter } from './ContractFilters';
import { SelectField,Selector,Status } from './LeaguePerformanceControls';
import LeaguePlayerCardModal from './LeaguePlayerCardModal';
import PlayerCard from './PlayerCard';
import ProSaveReportActions from './ProSaveReportActions';
import { ProButton,ProTrialHint,getThemed_proStyles as __getThemed_proStyles,workspaceRequestId,type ProPlayerEntry } from './ProWorkspaceControls';
type Category={key:string;tr:string;en:string;groups:{key:string;metrics:string[]}[]};
type Filters={nationality:string[];league:string[];minAge:string;maxAge:string;contractStatus:''|'loan'|'permanent';loanEndDate:string;contractEndDate:string};
const emptyFilters=():Filters=>({nationality:[],league:[],minAge:'',maxAge:'',contractStatus:'',loanEndDate:'',contractEndDate:''});
const ROLES = PLAYER_ROLE_GRID_ORDER;
export function discoveryPriorityShares(keys:string[],levels:Record<string,number>){
 const strengths=[0,1,3,5],total=keys.reduce((sum,key)=>sum+strengths[levels[key]??1],0);
 if(!total)return Object.fromEntries(keys.map(key=>[key,0]));
 const entries=keys.map(key=>({key,value:strengths[levels[key]??1]*100/total}));
 const shares=Object.fromEntries(entries.map(({key,value})=>[key,Math.floor(value)]));
 entries.sort((a,b)=>(b.value-Math.floor(b.value))-(a.value-Math.floor(a.value))).slice(0,100-Object.values(shares).reduce((sum,value)=>sum+value,0)).forEach(({key})=>shares[key]++);
 return shares;
}
export default function ProPlayerDiscovery({trial=false,sessionId,strategy,onEditStrategy,onInspect,onSimilar,onAccessRequired,onCreditsChanged,onBusyChange,onResultsShown}:{trial?:boolean;sessionId:string;strategy:string;onEditStrategy:()=>void;onInspect:(entry:ProPlayerEntry)=>void;onSimilar:(entry:ProPlayerEntry)=>void;onAccessRequired:()=>void;onCreditsChanged:()=>void;onBusyChange:(value:boolean)=>void;onResultsShown:(offset:number)=>void}){
  const themed = useThemedStyles(getModuleTheme);
  const { proStyles, fitStyles, ACCENT, LINE, MUTED, SELECTED } = themed;

 const {i18n}=useTranslation(),tr=i18n.language.startsWith('tr'),{width,fontScale}=useWindowDimensions(),paired=width/Math.max(fontScale,1)>=360;
 const [filters,setFilters]=React.useState(emptyFilters),[roles,setRoles]=React.useState<string[]>([]),[levels,setLevels]=React.useState<Record<string,number>>({});
 const [useWeights,setUseWeights]=React.useState(false),[useStrategy,setUseStrategy]=React.useState(false),[categories,setCategories]=React.useState<Category[]>([]),[options,setOptions]=React.useState<PlayerPoolFilterOptions|null>(null),[setupError,setSetupError]=React.useState(false),[setupRetry,setSetupRetry]=React.useState(0);
 const [selector,setSelector]=React.useState<'nationality'|'league'|'roles'|null>(null),[rows,setRows]=React.useState<ProPlayerEntry[]>([]),[searched,setSearched]=React.useState(false),[lastKey,setLastKey]=React.useState(''),[busy,setBusy]=React.useState(false),[error,setError]=React.useState('');
 const mounted=React.useRef(true),epoch=React.useRef(0),lock=React.useRef(false),pending=React.useRef<{key:string;id:string}|null>(null),resultY=React.useRef(0),reveal=React.useRef(false);
 const callbacks=React.useRef({onBusyChange,onAccessRequired,onCreditsChanged,onResultsShown});callbacks.current={onBusyChange,onAccessRequired,onCreditsChanged,onResultsShown};
 React.useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;epoch.current++;callbacks.current.onBusyChange(false);};},[]);
 React.useEffect(()=>{callbacks.current.onBusyChange(busy);},[busy]);
 React.useEffect(()=>{let active=true;setSetupError(false);Promise.all([getPlayerPoolOptions(false),proWorkspaceRequest<{categories:Category[]}>('discovery-config',{})]).then(([pool,config])=>{if(active){setOptions(pool);setCategories(config.categories);}}).catch(()=>{if(active)setSetupError(true);});return()=>{active=false;};},[setupRetry]);
 const visible=categories.filter(c=>roles.length===1&&roles[0]==='GK'?['goalkeeping','passing','security'].includes(c.key):c.key!=='goalkeeping'||roles.includes('GK')).sort((a,b)=>roles.includes('GK')?Number(b.key==='goalkeeping')-Number(a.key==='goalkeeping'):0);
 const shares=discoveryPriorityShares(visible.map(c=>c.key),levels),decisive=visible.filter(c=>levels[c.key]===3).length;
 const normalizedFilters={...filters,nationality:[...filters.nationality].sort(),league:[...filters.league].sort(),minAge:filters.minAge?Number(filters.minAge):null,maxAge:filters.maxAge?Number(filters.maxAge):null,contractEndDate:filters.contractEndDate||null,loanEndDate:filters.loanEndDate||null};
 const criteriaKey=JSON.stringify([normalizedFilters,[...roles].sort(),useWeights?shares:{},useWeights,useStrategy,useStrategy?strategy:'',i18n.language]);
 function change(key:keyof Filters,value:string|string[]){if(busy)return;setError('');setFilters(current=>({...current,[key]:value,...(key==='contractStatus'&&value==='permanent'?{loanEndDate:''}:{})}));}
 function reset(){setFilters(emptyFilters());setRoles([]);setError('');}
 function toggle(value:string){if(!selector||busy)return;if(selector==='roles'){setRoles(current=>!value?[]:current.includes(value)?current.filter(v=>v!==value):current.length<4?[...current,value]:current);return;}
  const key=selector;setFilters(current=>({...current,[key]:!value?[]:current[key].includes(value)?current[key].filter(v=>v!==value):current[key].length<50?[...current[key],value]:current[key]}));}
 async function search(){
  if(lock.current||!categories.length||(searched&&lastKey===criteriaKey&&!error))return;
  const ages=[filters.minAge,filters.maxAge].filter(Boolean);
  if(ages.some(age=>!/^\d+$/.test(age)||Number(age)<14||Number(age)>60)||(filters.minAge&&filters.maxAge&&Number(filters.minAge)>Number(filters.maxAge))){setError(tr?'Yaş aralığı 14–60 olmalı; minimum yaş maksimumdan büyük olamaz.':'Ages must be 14–60, with minimum no greater than maximum.');return;}
  const hasCriteria=roles.length>0||Object.values(filters).some(value=>Array.isArray(value)?value.length>0:!!value.trim());
  if(!hasCriteria&&!useWeights&&!(useStrategy&&strategy.trim())){setError(tr?'En az bir kriter belirle, arama önceliklerini aç veya takım stratejini kullan.':'Set at least one criterion, enable priorities or use your team strategy.');return;}
  if(useWeights&&!Object.values(shares).some(value=>value>0)){setError(tr?'En az bir ana kategori için öncelik belirle.':'Enable at least one main category.');return;}
  if(useStrategy&&!strategy.trim()){onEditStrategy();return;}
  Keyboard.dismiss();lock.current=true;setBusy(true);setError('');const version=++epoch.current;
  const excludedPlayerKeys:string[]=[],key=criteriaKey;
  if(pending.current?.key!==key)pending.current={key,id:workspaceRequestId()};
  try{
   const response=await proWorkspaceRequest<{players:{id:number;content:Record<string,unknown>}[];hasMore:boolean}>('discovery',{filters:normalizedFilters,roles,weights:useWeights?shares:{},useWeights,useStrategy,strategy:useStrategy?strategy:'',excludedPlayerKeys,sessionId,requestId:pending.current.id});
   if(!mounted.current||version!==epoch.current)return;
   const context={strategy:useStrategy?strategy:'',expectations:'',priorities:useWeights?visible.filter(c=>(levels[c.key]??1)>=2&&shares[c.key]>0).map(c=>({category:c.en,importance:levels[c.key]===3?'decisive' as const:'important' as const,metrics:c.groups.flatMap(g=>g.metrics)})):[]};
   const previous=new Set(excludedPlayerKeys),incoming=response.players.map(raw=>{const id=Number(raw.content.player_id);return {...normalizeProPlayer(raw),discoveryIdentity:Number.isInteger(id)&&id>0?`player:${id}`:`row:${raw.id}`};}).filter(row=>{const identity=row.discoveryIdentity;if(previous.has(identity))return false;previous.add(identity);return true;}).map(row=>({...row,discoveryContext:context}));
   reveal.current=true;setRows(incoming.slice(0,10));setSearched(true);setLastKey(criteriaKey);pending.current=null;callbacks.current.onCreditsChanged();
  }catch(reason){if(mounted.current&&version===epoch.current){if(String(reason).includes('CHAT_TRIAL_EXHAUSTED'))callbacks.current.onAccessRequired();else setError(tr?'Keşif tamamlanamadı. Lütfen yeniden dene.':'Discovery could not be completed. Please retry.');}}
  finally{lock.current=false;if(mounted.current)setBusy(false);}
 }
 const field = (key: 'nationality' | 'league' | 'roles', label: string) => {
   const selected = key === 'roles' ? roles : filters[key];
   return <SelectField workspace compact testID={`pro-discovery-${key}`} label={label}
     value={selected[0] || (tr ? 'Tümü' : 'All')} additionalCount={Math.max(0, selected.length - 1)}
     disabled={busy} onPress={() => setSelector(key)} />;
 };
 const pair = (left: React.ReactNode, right: React.ReactNode) => (
   <View style={{ flexDirection: paired ? 'row' : 'column', gap: 10 }}>
     <View style={{ flex: paired ? 1 : undefined, minWidth: 0 }}>{left}</View>
     <View style={{ flex: paired ? 1 : undefined, minWidth: 0 }}>{right}</View>
   </View>
 );
 const toggleRow = (testID: string, label: string, value: boolean, onChange: () => void) => (
   <View style={proStyles.heading}>
     <Text style={[proStyles.title, { flex: 1 }]}>{label}</Text>
     <Switch testID={testID} accessibilityLabel={label} value={value} onValueChange={onChange}
       disabled={busy} trackColor={{ false: LINE, true: SELECTED }} thumbColor={value ? ACCENT : MUTED} />
   </View>
 );
 const advancedCount = [filters.contractStatus, filters.contractEndDate, filters.loanEndDate].filter(Boolean).length;
 const hasFilters = roles.length > 0 || Object.values(filters).some(value => value.length > 0);
 const pendingSearch = busy || !categories.length || (searched && lastKey === criteriaKey && !error);

 return (
   <View style={{ gap: 12 }} testID="pro-discovery-workspace">
     <TutorialPageGuide page="proDiscovery" frame={0} />
     <PortfolioFilters title={tr ? 'Oyuncu Kriterleri' : 'Player Criteria'} active={hasFilters}
       clearDisabled={busy} onClear={reset} advancedCount={advancedCount} advancedTestID="pro-discovery-advanced"
       advanced={<>
         <ContractStatusFilter aligned value={filters.contractStatus} disabled={busy} onChange={value => change('contractStatus', value)} />
         {pair(
           <ContractDateFilter testID="discovery-contract-end" aligned label={tr ? 'Bonservis bitişi' : 'Contract end date'}
             value={filters.contractEndDate} disabled={busy} onChange={value => change('contractEndDate', value)} />,
           <ContractDateFilter testID="discovery-loan-end" aligned label={tr ? 'Kiralık bitişi' : 'Loan end date'}
             value={filters.loanEndDate} disabled={busy || filters.contractStatus === 'permanent'} onChange={value => change('loanEndDate', value)} />,
         )}
       </>}>
       {pair(field('nationality', tr ? 'Ülke / Uyruk' : 'Country / Nationality'), field('league', tr ? 'Lig' : 'League'))}
       {pair(field('roles', tr ? 'Roller' : 'Roles'), (
         <View style={{ gap: 4 }}>
           <Text style={proStyles.hint}>{tr ? 'Yaş' : 'Age'}</Text>
           <View style={{ flexDirection: 'row', gap: 6 }}>
             {(['minAge', 'maxAge'] as const).map((key, index) => (
               <TextInput key={key} accessibilityLabel={index ? (tr ? 'Maksimum yaş' : 'Maximum age') : (tr ? 'Minimum yaş' : 'Minimum age')}
                 editable={!busy} keyboardType="number-pad" maxLength={2} value={filters[key]} onChangeText={value => change(key, value)}
                 placeholder={index ? (tr ? 'Maks' : 'Max') : 'Min'} placeholderTextColor={MUTED} style={[proStyles.input, fitStyles.age]} />
             ))}
           </View>
         </View>
       ))}
     </PortfolioFilters>
     <View style={proStyles.frame}>
       {toggleRow('pro-discovery-priorities', tr ? 'Arama Öncelikleri' : 'Search Priorities', useWeights, () => setUseWeights(value => !value))}
       {useWeights && <Text style={proStyles.hint}>{tr ? 'En fazla iki kategori belirleyici olabilir.' : 'Up to two categories can be decisive.'}</Text>}
       {useWeights && visible.map(category => {
         const value = levels[category.key] ?? 1;
         return (
           <View key={category.key} style={[proStyles.divider, fitStyles.category]}>
             <Text style={proStyles.title}>{tr ? category.tr : category.en}</Text>
             <View accessibilityRole="radiogroup" style={fitStyles.levels}>
               {(tr ? ['Dikkate alma', 'Destekleyici', 'Önemli', 'Belirleyici'] : ['Ignore', 'Supporting', 'Important', 'Decisive']).map((label, index) => {
                 const disabled = busy || (index === 3 && decisive >= 2 && value !== 3);
                 return <Pressable key={label} accessibilityRole="radio" accessibilityLabel={`${tr ? category.tr : category.en}, ${label}`}
                   accessibilityState={{ selected: value === index, disabled }} disabled={disabled}
                   onPress={() => setLevels(current => ({ ...current, [category.key]: index }))}
                   style={[fitStyles.level, value === index && fitStyles.selected, disabled && fitStyles.disabled]}>
                   <Text style={[fitStyles.levelLabel, value === index && fitStyles.activeLabel]}>{label}</Text>
                 </Pressable>;
               })}
             </View>
           </View>
         );
       })}
     </View>
     <View style={proStyles.frame}>
       {toggleRow('pro-discovery-strategy', tr ? 'Takım Stratejimi Kullan' : 'Use My Team Strategy', useStrategy, () => setUseStrategy(value => !value))}
       {useStrategy && <>
         <Text style={proStyles.hint}>{tr ? 'Strateji yalnızca son seçimde kullanılır.' : 'Your strategy is applied in the final selection.'}</Text>
         <Text style={fitStyles.strategy}>{strategy.trim() || (tr ? 'Önce takım stratejini belirle.' : 'Set your team strategy first.')}</Text>
         <ProButton label={tr ? 'Takım Stratejisini Düzenle' : 'Edit Team Strategy'} onPress={onEditStrategy} disabled={busy} />
       </>}
     </View>
     <TutorialPageGuide page="proDiscovery" frame={1} />
     {setupError && <ProButton label={tr ? 'Arama seçeneklerini yeniden yükle' : 'Reload search options'} onPress={() => setSetupRetry(value => value + 1)} disabled={busy} />}
     {!!error && <Status workspace error text={error} />}
     <ProTrialHint trial={trial} />
     <ProButton testID="pro-discovery-search" primary label={busy ? (tr ? 'Oyuncular değerlendiriliyor…' : 'Assessing players…') : (tr ? 'Oyuncuları Keşfet' : 'Discover Players')}
       onPress={() => void search()} disabled={pendingSearch} />
     {busy && <Status workspace busy text={tr ? 'Oyuncular değerlendiriliyor…' : 'Assessing players…'} />}
     {searched && (
       <View style={proStyles.frame} onLayout={event => {
         resultY.current = event.nativeEvent.layout.y;
         if (reveal.current) { reveal.current = false; callbacks.current.onResultsShown(resultY.current); }
       }}>
         <View style={proStyles.heading}>
           <Text accessibilityRole="header" style={[proStyles.title, { flex: 1 }]}>{tr ? 'Önerilen Oyuncular' : 'Recommended Players'}</Text>
           <Text style={proStyles.hint}>{rows.length}</Text>
           <Pressable accessibilityRole="button" disabled={busy} onPress={() => { setRows([]); setSearched(false); setLastKey(''); pending.current = null; }}
             style={fitStyles.clear}>
             <Text style={fitStyles.levelLabel}>{tr ? 'Listeyi temizle' : 'Clear list'}</Text>
           </Pressable>
         </View>
         {!rows.length && <Text style={proStyles.hint}>{tr ? 'Bu kriterlerle yeterli verisi olan oyuncu bulunamadı.' : 'No players with sufficient data match these criteria.'}</Text>}
         {!!rows.length && <ProTrialHint trial={trial} action={tr ? 'İncele' : 'Inspect'} />}
         {rows.map(entry => (
           <View key={entry.id} style={fitStyles.resultCard}>
             <LeaguePlayerCardModal inline workspace proMode initialEntry={entry} actionsDisabled={busy} onClose={() => {}}
               renderPlayerCard={card => (
                 <View style={fitStyles.category}>
                   <PlayerCard portfolio player={entry.player} hideActions hideScores />
                   <View style={fitStyles.levels}>
                     <View style={fitStyles.action}><ProButton primary toolbar label={tr ? 'İncele' : 'Inspect'} onPress={() => onInspect(entry)} disabled={busy} /></View>
                     <ProSaveReportActions card={card} />
                     <View style={fitStyles.action}><ProButton toolbar label={tr ? 'Benzeri' : 'Similar'} onPress={() => onSimilar(entry)} disabled={busy} /></View>
                   </View>
                 </View>
               )} />
           </View>
         ))}
         {lastKey !== criteriaKey && <Text style={proStyles.hint}>{tr ? 'Mevcut sonuçlar önceki aramaya ait.' : 'These results are from the previous search.'}</Text>}
       </View>
     )}
     {selector && <Selector workspace columns={selector === 'roles' ? 3 : 1} maxSelections={selector === 'roles' ? 4 : undefined}
       tr={tr} title={selector === 'roles' ? (tr ? 'Rol Seç' : 'Choose Roles') : selector === 'nationality' ? (tr ? 'Ülke / Uyruk' : 'Country / Nationality') : (tr ? 'Lig' : 'League')}
       selected="" selectedKeys={selector === 'roles' ? roles : filters[selector]}
       options={[{ key: '', label: tr ? 'Tümü / Seçimi temizle' : 'All / Clear selection' }, ...(selector === 'roles' ? ROLES : selector === 'nationality' ? options?.nationalities || [] : options?.leagues || []).map(key => ({ key, label: key }))]}
       onSelect={toggle} onClose={() => setSelector(null)} />}
   </View>
 );
}

const getModuleTheme = createThemedStyles((colors: ThemeColors) => {
  const { CARD, JADE: ACCENT, LINE, MUTED, SELECTED, TEXT } = colors;
  const fitStyles = StyleSheet.create({
    age: { flex: 1, minWidth: 0 },
    category: { gap: 9 },
    levels: { flexDirection: 'row', gap: 5 },
    level: { flex: 1, minWidth: 0, minHeight: 44, justifyContent: 'center', paddingHorizontal: 3, paddingVertical: 6, backgroundColor: CARD, borderWidth: 1, borderColor: LINE },
    levelLabel: { color: MUTED, fontSize: 11, fontWeight: '600', textAlign: 'center' },
    selected: { backgroundColor: SELECTED },
    activeLabel: { color: ACCENT },
    disabled: { opacity: 0.45 },
    strategy: { color: TEXT, fontSize: 13, lineHeight: 20 },
    clear: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 7 },
    resultCard: { borderWidth: 1, borderColor: LINE, padding: 10, backgroundColor: CARD },
    action: { flex: 1, minWidth: 0 },
  });
  return { proStyles: __getThemed_proStyles(colors), fitStyles, ACCENT, LINE, MUTED, SELECTED };
});
