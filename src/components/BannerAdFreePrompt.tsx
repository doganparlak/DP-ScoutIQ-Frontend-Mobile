import { createThemedStyles, useThemedStyles, type ThemeColors } from '@/theme';
import type { MainTabsParamList } from '@/types';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { useNavigation, type NavigatorScreenParams } from '@react-navigation/native';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import PlanManagementButton from './PlanManagementButton';

export default function BannerAdFreePrompt({visible, tr, onClose, onOpenPlans}: {
 visible: boolean;
 tr: boolean;
 onClose: () => void;
 onOpenPlans?: () => void;
}) {
 const {s}=useThemedStyles(getTheme);
 const navigation=useNavigation<BottomTabNavigationProp<Omit<MainTabsParamList,'Profile'> & {
  Profile: NavigatorScreenParams<{ManagePlan:undefined}>;
 }>>();
 return <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
   <View style={s.backdrop}>
    <View testID="ad-free-prompt" style={s.bannerPrompt} accessibilityViewIsModal>
     <Text accessibilityRole="header" style={s.bannerPromptTitle}>{tr ? 'ScoutWise’ı Reklamsız Kullan' : 'Use ScoutWise Ad-Free'}</Text>
     <Text style={s.bannerPromptBody}>{tr ? 'Reklamsız kullanım için planını ' : 'For an ad-free experience, upgrade to '}
      <Text style={s.bannerPlus}>PLUS</Text>{tr ? ' veya ' : ' or '}<Text style={s.bannerPro}>PRO</Text>{tr ? '’ya yükselt.' : '.'}
     </Text>
     <View style={s.bannerPromptActions}>
      <Pressable accessibilityRole="button" testID="ad-free-dismiss" onPress={onClose} style={s.bannerLater}>
       <Text style={s.bannerPromptBody}>{tr ? 'Şimdi Değil' : 'Not Now'}</Text>
      </Pressable>
      <PlanManagementButton highlighted onPress={()=>{
       onClose();
       setTimeout(()=>{
        if(!navigation.isFocused())return;
        if(onOpenPlans)onOpenPlans();
        else navigation.navigate('Profile',{screen:'ManagePlan'});
       },350);
      }}/>
     </View>
    </View>
   </View>
  </Modal>;
}

const getTheme=createThemedStyles(({JADE,TEXT,MUTED,PANEL,CARD,LINE}:ThemeColors)=>({
 s:StyleSheet.create({
 backdrop:{flex:1,justifyContent:'center',padding:18,backgroundColor:'rgba(0,0,0,.55)'},
 bannerPrompt:{width:'100%',maxWidth:420,alignSelf:'center',backgroundColor:PANEL,borderWidth:1,borderColor:LINE,padding:18,gap:12},
 bannerPromptTitle:{color:TEXT,fontSize:17,lineHeight:23,fontWeight:'600'},
 bannerPromptBody:{color:MUTED,fontSize:14,lineHeight:20},
 bannerPlus:{color:TEXT,fontWeight:'600'},bannerPro:{color:JADE,fontWeight:'600'},
 bannerPromptActions:{flexDirection:'row',gap:8},
 bannerLater:{flex:1,minHeight:44,alignItems:'center',justifyContent:'center',padding:10,backgroundColor:CARD,borderWidth:1,borderColor:LINE},
 }),
}));
