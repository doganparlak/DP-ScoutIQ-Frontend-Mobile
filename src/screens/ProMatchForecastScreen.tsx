import React from 'react';
import {ActivityIndicator, Pressable, Text, View} from 'react-native';
import {useFocusEffect, useNavigation} from '@react-navigation/native';
import {useTranslation} from 'react-i18next';
import {ArrowLeft} from 'lucide-react-native';
import {ProButton} from '@/components/ProWorkspaceControls';
import ChatAccessModal from '@/components/ChatAccessModal';
import ProAIConsentCard from '@/components/ProAIConsentCard';
import ProMatchForecastFlow from '@/components/ProMatchForecastFlow';
import {ProGuidedScrollView, TutorialPageGuide, useProPageGuide, useTutorial} from '@/components/Tutorial';
import {getMe, updateConsent, type Profile} from '@/services/api';
import {createThemedStyles, useThemedStyles, type ThemeColors} from '@/theme';

export default function ProMatchForecastScreen() {
  const {s, JADE} = useThemedStyles(getTheme);
  const navigation = useNavigation<any>();
  const {i18n} = useTranslation(), tr = i18n.language.startsWith('tr');
  const tutorial = useTutorial();
  useProPageGuide('proForecast');
  const [profile, setProfile] = React.useState<Profile | null>(null);
  const [loading, setLoading] = React.useState(true), [failed, setFailed] = React.useState(false);
  const [busy, setBusy] = React.useState(false), [savingConsent, setSavingConsent] = React.useState(false);
  const [accessModal, setAccessModal] = React.useState(false), [retry, setRetry] = React.useState(0);
  const alive = React.useRef(true);
  React.useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
  useFocusEffect(React.useCallback(()=>{
    let active=true;setLoading(true);setFailed(false);
    getMe().then(value=>{if(active)setProfile(value);}).catch(()=>{if(active)setFailed(true);}).finally(()=>{if(active)setLoading(false);});
    return()=>{active=false;};
  },[retry]));
  const refreshCredits = React.useCallback(()=>{void getMe().then(value=>{if(alive.current)setProfile(value);}).catch(()=>{});},[]);
  const unlimited = !!profile && ['Pro Monthly','Pro Yearly'].includes(profile.plan) && !!profile.subscriptionEndAt && new Date(profile.subscriptionEndAt).getTime()>Date.now();
  function menu(){if(navigation.canGoBack())navigation.goBack();else navigation.navigate('ProHome');}
  function plans(){navigation.getParent()?.navigate('Profile',{screen:'ManagePlan'});}
  async function acceptConsent(){
    if(savingConsent)return;
    setSavingConsent(true);
    try{const updated=await updateConsent(true);if(alive.current){setProfile(updated);setFailed(false);}}
    catch{if(alive.current)setFailed(true);}
    finally{if(alive.current)setSavingConsent(false);}
  }
  return <View style={s.page}>
    <View style={s.toolbar}>
      <Pressable testID="pro-forecast-home" accessibilityRole="button" accessibilityLabel={tr?'ScoutWise Pro menüsüne dön':'Back to ScoutWise Pro menu'} disabled={busy} onPress={menu} style={[s.menu,busy&&s.disabled]}>
        <ArrowLeft size={16} color={JADE}/><Text style={s.menuText}>ScoutWise Pro</Text>
      </Pressable>
      {!!profile && !tutorial.active && <Text style={s.credits}>{tr?'Pro kredisi':'Pro credits'} · {unlimited?'∞':Math.max(0,profile.freeChatMessagesRemaining??0)}</Text>}
    </View>
    <ProGuidedScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.content}>
      <TutorialPageGuide page="proForecast" frame={0}/>
      {loading&&!profile ? <ActivityIndicator color={JADE}/> : failed ? <View style={s.status}>
        <Text style={s.body}>{tr?'Hesap bilgileri yüklenemedi. Yeniden dene.':'Could not load your account. Please try again.'}</Text>
        <ProButton label={tr?'Yeniden Dene':'Retry'} onPress={()=>setRetry(n=>n+1)}/>
      </View> : profile ? <>
        {!tutorial.active&&!profile.consent&&<ProAIConsentCard workspace saving={savingConsent} onAccept={()=>void acceptConsent()}/>}
        <ProMatchForecastFlow key={profile.id} userId={profile.id} unlimited={unlimited} preview={tutorial.active} disabled={savingConsent||(!tutorial.active&&!profile.consent)} onOpenPlans={plans} onAccessRequired={()=>setAccessModal(true)} onCreditsChanged={refreshCredits} onBusyChange={setBusy}/>
      </> : null}
    </ProGuidedScrollView>
    <ChatAccessModal visible={accessModal} tutorial={tutorial.active} onClose={()=>setAccessModal(false)} onAction={()=>{setAccessModal(false);if(tutorial.active){tutorial.completeTutorial();menu();}else plans();}}/>
  </View>;
}

const getTheme=createThemedStyles(({BG, JADE, LINE, MUTED, PANEL}:ThemeColors)=>({
  JADE,
  s:{
    page:{flex:1,backgroundColor:BG},
    toolbar:{flexDirection:'row' as const,alignItems:'center' as const,flexWrap:'wrap' as const,gap:10,paddingHorizontal:14,borderBottomWidth:1,borderColor:LINE},
    menu:{minHeight:44,flexGrow:1,flexDirection:'row' as const,alignItems:'center' as const,gap:6},
    menuText:{color:JADE,fontSize:13,fontWeight:'600' as const},
    credits:{color:MUTED,fontSize:12},
    content:{padding:14,paddingBottom:36,gap:12,width:'100%' as const,maxWidth:720,alignSelf:'center' as const},
    status:{backgroundColor:PANEL,borderWidth:1,borderColor:LINE,padding:12,gap:10},
    body:{color:MUTED,fontSize:13,lineHeight:20},
    disabled:{opacity:.45},
  },
}));
