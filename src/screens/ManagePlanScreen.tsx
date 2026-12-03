import { createThemedStyles,useThemedStyles,type ThemeColors } from '@/theme';
import { useNavigation } from '@react-navigation/native';
import React from 'react';
import { ArrowLeft, ChevronDown } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import type {TFunction} from 'i18next';
import {
Alert,
AppState,
Linking,
KeyboardAvoidingView,
Platform,
Pressable,
ScrollView,
StyleSheet,
Text,
TextInput,
View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';


import type { Plan, ReferralState } from '@/services/api';
import {getReferralOffers, setReferralCode} from '@/services/api';
import {formatMoney, paidPlans, planPeriod, referralPlanKey, subscriptionSavings, subscriptionPrice} from '@/utils/subscriptionOffers';
import { activateIAPSubscription,getMe,type ActivateIAPSubscriptionIn } from '@/services/api';

import {
endConnection,
ErrorCode,
fetchProducts,
finishTransaction,
initConnection,
getStorefront,
getAppTransactionIOS,
presentCodeRedemptionSheetIOS,
purchaseErrorListener,
purchaseUpdatedListener,
requestPurchase,
type EventSubscription,
type Purchase,
type PurchaseAndroid,
type PurchaseIOS,
type ProductSubscription,
} from 'react-native-iap';

// ✅ Monthly SKUs
const IOS_SKU_MONTHLY = 'scoutwise_pro_monthly_ios';
const ANDROID_SKU_MONTHLY = 'scoutwise_pro_monthly_android';

// ✅ No Ads Monthly SKUs
const IOS_SKU_NO_ADS_MONTHLY = 'scoutwise_no_ads_monthly_ios';
const ANDROID_SKU_NO_ADS_MONTHLY = 'scoutwise_no_ads_monthly_android';

// ✅ Yearly SKUs
const IOS_SKU_YEARLY = 'scoutwise_pro_yearly_ios';
const ANDROID_SKU_YEARLY = 'scoutwise_pro_yearly_android';

const isPro = (p: Plan) => p === 'Pro Monthly' || p === 'Pro Yearly';
const isPaidSubscription = (p: Plan) => p === 'No Ads Monthly' || isPro(p);

const proBenefitGroups = [
  { heading: 'proBenefitsScouting', benefits: ['Unlimited', 'Fit', 'Similar'] },
  { heading: 'proBenefitsAnalysis', benefits: ['MatchForecast', 'LeaguePerformance', 'DetailedReports'] },
  { heading: 'proBenefitsComparison', benefits: ['ThreeWay', 'CustomComparison', '1'] },
] as const;

function periodLabel(period: string, t: TFunction) {
  const match = /^P(\d+)([DWMY])$/.exec(period);
  return match ? t(`offerPeriod${match[2]}`, {count: Number(match[1])}) : period;
}

//const log = (...args: any[]) => console.log('[IAP]', ...args);

export default function ManagePlan() {
  const themed = useThemedStyles(getModuleTheme);
  const {styles, JADE, MUTED} = themed;

  const nav = useNavigation();
  const { t, i18n } = useTranslation();
  const goToProfileHome = React.useCallback(() => {
    (nav as any).navigate('Profile', { screen: 'MyProfile' });
  }, [nav]);

  const [currentPlan, setCurrentPlan] = React.useState<Plan>('Free');
  const [selectedPlan, setSelected] = React.useState<Plan>();
  const selected = selectedPlan ?? currentPlan;
  const [proBillingPlan, setProBillingPlan] = React.useState<Plan>('Pro Monthly');

  React.useEffect(() => {
    if (selected === 'Pro Monthly' || selected === 'Pro Yearly') setProBillingPlan(selected);
  }, [selected]);
  const [saving, setSaving] = React.useState(false);
  const [subscriptionEndAt, setSubscriptionEndAt] = React.useState<string | null>(null);
  const [iapReady, setIapReady] = React.useState(false);
  const [products, setProducts] = React.useState<ProductSubscription[]>([]);
  const [referral, setReferral] = React.useState<ReferralState>({code: null, offers: {}});
  const [referralOpen, setReferralOpen] = React.useState(false);
  const [featuresOpen, setFeaturesOpen] = React.useState<string | null>(null);
  const [benefitsOpen, setBenefitsOpen] = React.useState(false);
  const [referralInput, setReferralInput] = React.useState('');
  const [referralBusy, setReferralBusy] = React.useState(false);
  const [referralError, setReferralError] = React.useState('');
  const [storeEnvironment, setStoreEnvironment] = React.useState<'production' | 'sandbox'>('production');
  const platform = Platform.OS === 'ios' ? 'ios' : 'android';
  const pricing = React.useMemo(() => {
    const result: Partial<Record<Plan, ReturnType<typeof subscriptionPrice>>> = {};
    for (const plan of paidPlans) {
      const sku = platform === 'ios'
        ? plan === 'No Ads Monthly' ? IOS_SKU_NO_ADS_MONTHLY : plan === 'Pro Monthly' ? IOS_SKU_MONTHLY : IOS_SKU_YEARLY
        : plan === 'No Ads Monthly' ? ANDROID_SKU_NO_ADS_MONTHLY : plan === 'Pro Monthly' ? ANDROID_SKU_MONTHLY : ANDROID_SKU_YEARLY;
      const product = products.find(item => item.id === sku);
      if (product) result[plan] = subscriptionPrice(product, plan, referral.offers[referralPlanKey(plan)], storeEnvironment);
    }
    return result;
  }, [products, referral, platform, storeEnvironment]);
  const refreshCatalog = React.useCallback(async () => {
    const skus = platform === 'ios'
      ? [IOS_SKU_MONTHLY, IOS_SKU_NO_ADS_MONTHLY, IOS_SKU_YEARLY]
      : [ANDROID_SKU_MONTHLY, ANDROID_SKU_NO_ADS_MONTHLY, ANDROID_SKU_YEARLY];
    const subs = await fetchProducts({skus, type: 'subs'});
    const nextProducts = (subs ?? []).filter((item): item is ProductSubscription => item.type === 'subs');
    const country = await getStorefront().catch(() => '');
    // TestFlight is a release build, but StoreKit identifies its sandbox environment.
    let nextEnvironment: 'production' | 'sandbox' = 'production';
    if (platform === 'ios') {
      const appTransaction = await getAppTransactionIOS().catch(() => null);
      const environment = appTransaction?.environment?.toLowerCase();
      if (environment === 'sandbox' || (!environment && __DEV__)) nextEnvironment = 'sandbox';
    }
    const nextReferral = await getReferralOffers(platform, country, nextEnvironment);
    setProducts(nextProducts);
    setReferral(nextReferral);
    setStoreEnvironment(nextEnvironment);
    setReferralError('');
    return {products: nextProducts, referral: nextReferral, storeEnvironment: nextEnvironment};
  }, [platform]);
  const applyReferral = async () => {
    if (referralBusy || saving || !referralInput.trim()) return;
    setReferralBusy(true);
    setReferralError('');
    try {
      const saved = await setReferralCode(referralInput);
      setReferral(previous => ({...previous, code: saved.code}));
      setReferralInput('');
      await refreshCatalog();
    } catch { setReferralError(t('referralApplyFailed')); }
    finally { setReferralBusy(false); }
  };

  // ✅ plan label for UI
  const planLabel = React.useCallback(
    (p: Plan) => {
      if (p === 'No Ads Monthly') return t('noAdsMonthly', 'No Ads Monthly');
      if (p === 'Pro Monthly') return t('proMonthly', 'Pro Monthly');
      if (p === 'Pro Yearly') return t('proYearly', 'Pro Yearly');
      return t('free', 'Free');
    },
    [t],
  );

  const planFeatures = React.useCallback((plan: Plan) => {
    const keys = plan === 'Free'
      ? ['Ads', 'LimitedPro', 'BasicSimilar', 'BasicLeague', 'LimitedReports', 'TwoWay']
      : plan === 'No Ads Monthly'
        ? ['NoAds', 'LimitedPro', 'MoreSimilar', 'ExtendedLeague', 'DetailedReports', 'ThreeWay']
        : ['NoAds', 'UnlimitedPro', 'ComprehensiveSimilar', 'DetailedLeague', 'DetailedReports', 'FourWay', 'Custom'];
    return keys.map(key => t(`planPill${key}`));
  }, [t]);

  // ✅ pick SKU by selected plan
  const selectedSku = React.useMemo(() => {
    if (selected === 'No Ads Monthly') {
      return Platform.select({ ios: IOS_SKU_NO_ADS_MONTHLY, android: ANDROID_SKU_NO_ADS_MONTHLY })!;
    }
    if (selected === 'Pro Monthly') {
      return Platform.select({ ios: IOS_SKU_MONTHLY, android: ANDROID_SKU_MONTHLY })!;
    }
    if (selected === 'Pro Yearly') {
      return Platform.select({ ios: IOS_SKU_YEARLY, android: ANDROID_SKU_YEARLY })!;
    }
    return null;
  }, [selected]);

  const PLANS: Array<{ name: Plan }> = React.useMemo(
    () => [{ name: 'Free' }, { name: 'No Ads Monthly' }, { name: proBillingPlan }],
    [proBillingPlan],
  );

  // ---- Load /me once ----
  React.useEffect(() => {
    (async () => {
      try {
        const me = await getMe();
        const cp = (me?.plan as Plan) || 'Free';
        setCurrentPlan(cp);
        setSubscriptionEndAt(me.subscriptionEndAt ?? null);
      } catch {
        Alert.alert(t('error', 'Error'));
      }
    })();
  }, [t]);

  ///**
  // ---- IAP init + listeners ----
  React.useEffect(() => {
    let purchaseSub: EventSubscription | null = null;
    let errorSub: EventSubscription | null = null;

    const initIap = async () => {
      setIapReady(false);
      purchaseSub = purchaseUpdatedListener(async (purchase: Purchase) => {
        //log('purchaseUpdatedListener purchase=', JSON.stringify(purchase, null, 2));
        try {
          const platform: 'ios' | 'android' = Platform.OS === 'ios' ? 'ios' : 'android';

          let externalId = '';

          if (platform === 'android') {
            const pAndroid = purchase as PurchaseAndroid;
            externalId = pAndroid.purchaseToken ?? pAndroid.transactionId ?? '';

          } else {
            const pIOS = purchase as PurchaseIOS;
            const originalTxId = pIOS.originalTransactionIdentifierIOS ?? pIOS.transactionId;
            externalId = originalTxId ?? '';
          }

          if (!externalId) {
            throw new Error('Purchase identifier unavailable');
          }

          const payload: ActivateIAPSubscriptionIn = {
            platform,
            product_id: purchase.productId,
            external_id: externalId,
          };

          //log('activateIAPSubscription payload=', payload);
          const res = await activateIAPSubscription(payload);
          //log('activateIAPSubscription response=', res);
          if (res?.ok) {
            await finishTransaction({purchase, isConsumable: false});
            setCurrentPlan(res.plan);
            setSelected(res.plan);
            if (res.subscriptionEndAt) {
              setSubscriptionEndAt(res.subscriptionEndAt);
            }

            Alert.alert(
              t('planUpdated', 'Plan updated'),
              t('planNow', 'Your plan is now {{plan}}.', { plan: planLabel(res.plan) }),
            );

            goToProfileHome();
          } else {
            Alert.alert(
              t('error', 'Error'),
              t('couldNotUpdatePlan', 'Could not update plan. Please try again.'),
            );
          }
        } catch (err: any) {
          Alert.alert(t('error'), t('couldNotUpdatePlan'));
        } finally {
          setSaving(false);
        }
      });

      errorSub = purchaseErrorListener(err => {
        if (err.code === ErrorCode.UserCancelled) {
          setSaving(false);
          return;
        }
        setSaving(false);
        Alert.alert(t('error', 'Error'), err.message || 'Payment failed.');
      });
      try {
        await initConnection({});
        //log('initConnection OK', { platform: Platform.OS});
        await refreshCatalog();
        setIapReady(true);
      } catch (err) {
        setReferralError(t('referralLoadFailed'));
      }
    };

    initIap();

    return () => {
      purchaseSub?.remove();
      errorSub?.remove();
      endConnection();
    };
  }, [nav, t, refreshCatalog]);
  //*/

  React.useEffect(() => {
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active' && iapReady) {
        refreshCatalog().catch(() => { setReferralError(t('referralLoadFailed')); });
        getMe().then(me => {
          setCurrentPlan(me.plan as Plan);
          setSubscriptionEndAt(me.subscriptionEndAt ?? null);
        }).catch(() => {});
      }
    });
    return () => sub.remove();
  }, [iapReady, refreshCatalog, t]);

  const formattedEndDate = React.useMemo(() => {
    if (!subscriptionEndAt) return null;
    const d = new Date(subscriptionEndAt);
    if (Number.isNaN(d.getTime())) return null;

    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();

    return `${day}.${month}.${year}`;
  }, [subscriptionEndAt]);

  const showManageStoreSubscriptionAlert = React.useCallback(() => {
    const message =
      Platform.OS === 'ios'
        ? t(
            'manageProIOS',
            'You are already on a paid plan. Please manage it in your Apple subscription settings.',
          )
        : t(
            'manageProAndroid',
            'You are already on a paid plan. Please manage it in your Google Play subscription settings.',
          );

    Alert.alert(t('manageSubscriptionTitle', 'Manage subscription'), message, [
      { text: t('ok', 'OK') },
    ]);
  }, [t]);

  const showDownGradeAlert = React.useCallback(() => {
    const message =
      Platform.OS === 'ios'
        ? t(
            'downgradeInfoIOS',
            'To cancel your Pro plan, please manage it in your Apple subscription settings.',
          )
        : t(
            'downgradeInfoAndroid',
            'To cancel your Pro plan, please manage it in your Google Play subscription settings.',
          );

    Alert.alert(t('manageSubscriptionTitle', 'Manage subscription'), message, [
          { text: t('ok', 'OK') },
    ]);
  }, [t]);

  const onSave = async () => {
    // If user selected the same plan they already have, block and warn
    if (saving || referralBusy) return;
    const appleRedemption = platform === 'ios' && pricing[selected]?.hasOffer;
    if (!appleRedemption && selected === currentPlan) {
      if (isPro(currentPlan)) {
        Alert.alert(
          t('alreadyProTitle', 'Already on Pro'),
          t('alreadyProBody', 'You already have Pro access.'),
        );
      } else if (currentPlan === 'No Ads Monthly') {
        Alert.alert(
          t('alreadyNoAdsTitle', 'Already on No Ads'),
          t('alreadyNoAdsBody', 'Your Plus Monthly plan is already active.'),
        );
      } else {
        Alert.alert(
          t('alreadyFreeTitle', 'Already on Free'),
          t('alreadyFreeBody', 'Your plan is already Free.'),
        );
      }
      return;
    }

    // ✅ Store-managed paid plan changes
    if (!appleRedemption && isPaidSubscription(currentPlan) && isPaidSubscription(selected)) {
      showManageStoreSubscriptionAlert();
      return;
    }

    // Paid -> Free downgrade: stores handle cancellation.
    if (selected === 'Free') {
      if (isPaidSubscription(currentPlan)) {
        showDownGradeAlert();
        return;
      }
    // Free -> Free no-op
    Alert.alert(
        t('alreadyFreeTitle', 'Already on Free'),
        t('alreadyFreeBody', 'Your plan is already Free.'),
    );
    return;
    }

    // 2) Free -> paid upgrade
    if (!iapReady) {
      Alert.alert(
        t('error', 'Error'),
        t('storeNotReady', 'Store connection is not ready yet. Please try again.'),
      );
      return;
    }

    if (!selectedSku) {
      Alert.alert(
        t('error', 'Error'),
        t('noProductConfigured', 'Subscription product is not configured for this platform.'),
      );
      return;
    }

    try {
      setSaving(true);
      // Revalidate mappings immediately before checkout (a code/offer may be disabled).
      const fresh = await refreshCatalog();
      const product = fresh.products.find(item => item.id === selectedSku);
      if (!product) throw new Error('Product unavailable');
      const price = subscriptionPrice(product, selected, fresh.referral.offers[referralPlanKey(selected)], fresh.storeEnvironment);
      const shown = pricing[selected];
      if (price.hasOffer !== shown?.hasOffer || price.redemptionCode !== shown?.redemptionCode || price.sandbox !== shown?.sandbox
        || price.offerToken !== shown?.offerToken || price.offerAmount !== shown?.offerAmount
        || price.regularAmount !== shown?.regularAmount || price.currency !== shown?.currency
        || JSON.stringify(price.phases) !== JSON.stringify(shown?.phases)) {
        setSaving(false);
        Alert.alert(t('referralOfferChanged'), t('referralReviewPrices'));
        return;
      }
      if (platform === 'ios' && price.hasOffer) {
        setSaving(false);
        const referralCode = fresh.referral.code?.trim();
        const body = fresh.storeEnvironment === 'sandbox'
          ? t('referralSandboxBody')
          : referralCode
            ? t('referralRedeemBody', {code: referralCode})
            : t('referralRedeemWithoutCodeBody');
        Alert.alert(t('referralRedeemTitle'), body, [
          {text: t('cancel'), style: 'cancel'},
          {text: t('referralContinueToApple'), onPress: async () => {
            try {
              if (fresh.storeEnvironment === 'sandbox') {
                // Apple's sandbox uses one-time codes entered by the tester in this sheet.
                await presentCodeRedemptionSheetIOS();
              } else {
                await Linking.openURL(`https://apps.apple.com/redeem?ctx=offercodes&id=6755595849&code=${encodeURIComponent(price.redemptionCode!)}`);
              }
            } catch { Alert.alert(t('error'), t('referralRedemptionFailed')); }
          }},
        ]);
        return;
      }
      if (platform === 'android' && !price.offerToken) throw new Error('Base plan unavailable');
      await requestPurchase({type: 'subs', request: {
        ios: {sku: selectedSku},
        android: {skus: [selectedSku], subscriptionOffers: [{sku: selectedSku, offerToken: price.offerToken!}]},
      }});
    } catch (e: any) {
      setSaving(false);
      Alert.alert(
        t('error', 'Error'),
        t('couldNotUpdatePlan', 'Could not update plan. Please try again.'),
      );
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={[]} testID="plan-workspace">
      <View style={styles.toolbar}>
        <Pressable testID="plan-back-panel" accessibilityRole="button" accessibilityLabel={t('backToProfile', 'Back to Panel')}
          onPress={goToProfileHome} style={styles.back}>
          <ArrowLeft size={16} color={JADE} /><Text style={styles.actionText}>{t('tabProfile', 'Panel')}</Text>
        </Pressable>
      </View>
      <KeyboardAvoidingView style={styles.scroll} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.panel}>
            <View style={styles.summaryRow}>
              <Text accessibilityRole="header" style={styles.title}>{t('currentPlan', 'Current plan')}</Text>
              <Text style={styles.currentPlan}>{planLabel(currentPlan)}</Text>
            </View>
            {isPaidSubscription(currentPlan) && formattedEndDate && <View style={styles.summaryRow}>
              <Text style={styles.caption}>{t('subscriptionEndsAt', 'Subscription end date')}</Text>
              <Text style={styles.value}>{formattedEndDate}</Text>
            </View>}
          </View>

          <Text accessibilityRole="header" style={styles.sectionTitle}>{t('planAvailableOptions', 'Available plans')}</Text>
          <View accessibilityRole="radiogroup" style={styles.plans}>
            {PLANS.map(({ name }) => {
              const price = pricing[name];
              const offeredPrice = price?.offerAmount != null ? formatMoney(price.offerAmount, price.currency, i18n.language) : undefined;
              const displayPrice = price?.offerDisplay ?? offeredPrice ?? price?.regularDisplay;
              const {reference, discount} = subscriptionSavings(name, price, pricing['Pro Monthly']);
              const originalPrice = discount && reference != null && price ? formatMoney(reference, price.currency, i18n.language) : undefined;
              const regularYearlyPrice = name === 'Pro Yearly' && price?.hasOffer && price.comparable
                && price.regularAmount != null && price.offerAmount != null && price.offerAmount < price.regularAmount
                && price.regularAmount !== reference ? formatMoney(price.regularAmount, price.currency, i18n.language) : undefined;
              const active = selected === name;
              const proCard = isPro(name);
              const key = proCard ? 'pro' : name === 'Free' ? 'free' : 'plus';
              const open = featuresOpen === key;
              const duration = name === 'Free' ? t('durationUnlimited', 'Unlimited')
                : name === 'Pro Yearly' ? t('duration_year', '1 year') : t('duration_month', '1 month');

              return (
                <View key={key} style={[styles.panel, active && styles.selectedPanel]}>
                  <Pressable testID={`plan-option-${key}`} accessibilityRole="radio" accessibilityState={{checked: active, disabled: saving}}
                    accessibilityLabel={`${t('choose', 'Choose')} ${planLabel(name)}`} disabled={saving} onPress={() => setSelected(name)}
                    style={({ pressed }) => [styles.planRow, pressed && styles.pressed]}>
                    <View style={[styles.selector, active && styles.selectorActive]}>
                      {active && <View style={styles.selectorDot} />}
                    </View>
                    <View style={styles.planIdentity}>
                      <Text style={[styles.title, active && styles.actionText]}>{proCard ? 'Pro' : planLabel(name)}</Text>
                      <Text style={styles.caption}>{duration}</Text>
                    </View>
                    {name !== 'Free' && <View style={styles.priceGroup}>
                      {discount != null && <Text style={styles.discount}>−{new Intl.NumberFormat(i18n.language, {maximumFractionDigits: 1}).format(discount)}%</Text>}
                      {!!originalPrice && <Text style={styles.originalPrice}>{originalPrice}</Text>}
                      {!!regularYearlyPrice && <Text style={styles.originalPrice}>{regularYearlyPrice}</Text>}
                      <Text style={[styles.value, active && styles.actionText]}>
                        {displayPrice ?? t('planPriceUnavailable', 'Price unavailable')}
                      </Text>
                    </View>}
                  </Pressable>

                  {proCard && <View accessibilityRole="radiogroup" accessibilityLabel={t('planBillingPeriod', 'Billing period')} style={styles.billing}>
                    {(['Pro Monthly', 'Pro Yearly'] as const).map(period => {
                      const chosen = proBillingPlan === period;
                      return <Pressable key={period} testID={period === 'Pro Yearly' ? 'plan-yearly' : 'plan-monthly'}
                        accessibilityRole="radio" accessibilityState={{checked: chosen, disabled: saving}}
                        accessibilityLabel={planLabel(period)} disabled={saving}
                        onPress={() => { setProBillingPlan(period); setSelected(period); }}
                        style={[styles.billingOption, chosen && styles.selectedPanel]}>
                        <Text style={[styles.caption, chosen && styles.actionText]}>{t(period === 'Pro Monthly' ? 'planBillingMonthly' : 'planBillingYearly')}</Text>
                      </Pressable>;
                    })}
                  </View>}

                  {price?.hasOffer && <View style={styles.offer}>
                    <Text style={styles.value}>{t('referralOfferAvailable')}</Text>
                    {price.phases ? price.phases.map((phase, index) => <Text key={index} style={styles.caption}>
                      {phase.recurrenceMode === 1
                        ? t('referralRenewal', {price: phase.formattedPrice, period: periodLabel(phase.billingPeriod, t)})
                        : t('referralPhase', {price: phase.formattedPrice, period: periodLabel(phase.billingPeriod, t), count: phase.billingCycleCount || 1})}
                    </Text>) : <>
                      <Text style={styles.caption}>{price.offerAmount != null
                        ? t('referralPhase', {price: displayPrice, period: periodLabel(price.offerPeriod ?? planPeriod(name), t), count: price.offerCycles})
                        : t('referralApplePriceConfirmation')}</Text>
                      <Text style={styles.caption}>{t('referralRenewal', {price: price.regularDisplay, period: periodLabel(planPeriod(name), t)})}</Text>
                    </>}
                  </View>}

                  <Pressable testID={`plan-features-${key}`} accessibilityRole="button" accessibilityState={{expanded: open}}
                    onPress={() => setFeaturesOpen(open ? null : key)} style={styles.disclosure}>
                    <Text style={styles.caption}>{t('tblFeatures', 'Features')}</Text>
                    <ChevronDown size={16} color={MUTED} style={open && styles.chevronUp} />
                  </Pressable>
                  {open && <View style={styles.featureList}>
                    {planFeatures(name).map(feature => <Text key={feature} style={styles.feature}>{feature}</Text>)}
                  </View>}
                </View>
              );
            })}
          </View>

          <View style={styles.panel}>
            <Pressable testID="plan-referral" accessibilityRole="button" accessibilityState={{expanded: referralOpen}}
              onPress={() => setReferralOpen(open => !open)} style={styles.disclosure}>
              <Text style={styles.value}>{t(referral.code ? 'referralApplied' : 'referralOptional', {code: referral.code})}</Text>
              <ChevronDown size={16} color={MUTED} style={referralOpen && styles.chevronUp} />
            </Pressable>
            {referralOpen && <View style={styles.detail}>
              {!referral.code && <View style={styles.summaryRow}>
                <TextInput testID="plan-referral-input" value={referralInput} onChangeText={setReferralInput}
                  accessibilityLabel={t('referralOptional')} placeholder={t('referralPlaceholder')} placeholderTextColor={MUTED}
                  autoCapitalize="characters" autoCorrect={false} maxLength={32} editable={!saving && !referralBusy}
                  style={styles.input} returnKeyType="done" onSubmitEditing={applyReferral} />
                <Pressable accessibilityRole="button" onPress={applyReferral} disabled={saving || referralBusy || !referralInput.trim()}
                  style={[styles.button, (saving || referralBusy || !referralInput.trim()) && styles.disabled]}>
                  <Text style={styles.actionText}>{t(referralBusy ? 'saving' : 'referralApply')}</Text>
                </Pressable>
              </View>}
              <Text style={styles.caption}>{t(referral.code ? 'referralStoreEligibility' : 'referralPermanent')}</Text>
              {!!referralError && <Text accessibilityLiveRegion="polite" style={styles.error}>{referralError}</Text>}
            </View>}
          </View>

          <View style={styles.benefitsPanel}>
            <Pressable testID="plan-pro-benefits" accessibilityRole="button" accessibilityState={{expanded: benefitsOpen}}
              onPress={() => setBenefitsOpen(open => !open)}
              style={({pressed}) => [styles.benefitsHeader, benefitsOpen && styles.benefitsHeaderOpen, pressed && styles.pressed]}>
              <Text style={styles.benefitsTitle}>{t('proBenefitsTitle', 'Pro Benefits')}</Text>
              <ChevronDown size={18} color={benefitsOpen ? JADE : MUTED} style={benefitsOpen && styles.chevronUp} />
            </Pressable>
            {benefitsOpen && <View testID="plan-pro-benefits-content">
              {proBenefitGroups.map((group, index) => (
                <View key={group.heading} style={[styles.benefitsGroup, index > 0 && styles.benefitsDivider]}>
                  <Text accessibilityRole="header" style={styles.benefitsGroupTitle}>{t(group.heading)}</Text>
                  {group.benefits.map(benefit => <Text key={benefit} style={styles.benefitText}>{t(`proBenefit${benefit}`)}</Text>)}
                </View>
              ))}
            </View>}
          </View>

          {isPaidSubscription(currentPlan) && <Text style={styles.caption}>{t('cancelNote')}</Text>}
        </ScrollView>

        <View style={styles.footer}>
          <View style={styles.footerInner}>
            <View style={styles.selection}>
              <Text style={styles.caption}>{t('planSelected', 'Selected plan')}</Text>
              <Text style={styles.value}>{planLabel(selected)}</Text>
            </View>
            <Pressable testID="plan-set" accessibilityRole="button" accessibilityState={{disabled: saving || referralBusy, busy: saving}}
              disabled={saving || referralBusy} onPress={onSave} style={[styles.button, (saving || referralBusy) && styles.disabled]}>
              <Text style={styles.actionText}>{saving ? t('saving', 'Saving…')
                : platform === 'ios' && pricing[selected]?.hasOffer ? t('referralRedeem') : t('setPlan', 'Set Plan')}</Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const getModuleTheme = createThemedStyles(({ BG, CARD, CONTROL_LINE, DANGER, JADE, LINE, MUTED, PANEL, RAIL, SELECTED, TEXT }: ThemeColors) => ({
  JADE, MUTED,
  styles: StyleSheet.create({
    safe: { flex: 1, backgroundColor: BG },
    toolbar: { borderBottomWidth: 1, borderColor: LINE, paddingHorizontal: 14 },
    back: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start' },
    scroll: { flex: 1, minHeight: 0 },
    content: { width: '100%', maxWidth: 640, alignSelf: 'center', padding: 14, paddingBottom: 20, gap: 10 },
    panel: { padding: 10, gap: 6, borderWidth: 1, borderColor: LINE, backgroundColor: PANEL },
    summaryRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8, minHeight: 28 },
    title: { color: TEXT, fontSize: 15, fontWeight: '600', flexShrink: 1 },
    sectionTitle: { color: TEXT, fontSize: 15, fontWeight: '600', marginTop: 4 },
    currentPlan: { color: JADE, fontSize: 14, fontWeight: '700' },
    caption: { color: MUTED, fontSize: 12, lineHeight: 18, flexShrink: 1 },
    value: { color: TEXT, fontSize: 13, lineHeight: 19, fontWeight: '600', flexShrink: 1 },
    plans: { gap: 8 },
    selectedPanel: { borderColor: JADE, backgroundColor: SELECTED },
    planRow: { flexDirection: 'row', alignItems: 'center', gap: 9, minHeight: 48 },
    selector: { width: 18, height: 18, borderWidth: 1, borderColor: CONTROL_LINE, alignItems: 'center', justifyContent: 'center' },
    selectorActive: { borderColor: JADE },
    selectorDot: { width: 8, height: 8, backgroundColor: JADE },
    planIdentity: { flex: 1, minWidth: 0, gap: 2 },
    priceGroup: { maxWidth: '52%', alignItems: 'flex-end' },
    originalPrice: { color: MUTED, fontSize: 11, lineHeight: 15, textDecorationLine: 'line-through' },
    discount: { color: JADE, fontSize: 12, fontWeight: '700' },
    offer: { backgroundColor: CARD, padding: 8, gap: 4, borderWidth: 1, borderColor: LINE },
    billing: { flexDirection: 'row', gap: 6 },
    billingOption: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', padding: 4, borderWidth: 1, borderColor: LINE, backgroundColor: CARD },
    disclosure: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
    chevronUp: { transform: [{ rotate: '180deg' }] },
    featureList: { borderTopWidth: 1, borderColor: LINE, paddingTop: 4 },
    feature: { color: TEXT, fontSize: 13, lineHeight: 19, paddingVertical: 5 },
    benefitsPanel: { borderWidth: 1, borderColor: LINE, backgroundColor: PANEL },
    benefitsHeader: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
      gap: 10, paddingHorizontal: 14, paddingVertical: 10, backgroundColor: RAIL },
    benefitsHeaderOpen: { borderBottomWidth: 1, borderColor: LINE },
    benefitsTitle: { flex: 1, color: TEXT, fontSize: 15, fontWeight: '600' },
    benefitsGroup: { paddingHorizontal: 14, paddingVertical: 12, gap: 7 },
    benefitsDivider: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: LINE },
    benefitsGroupTitle: { color: JADE, fontSize: 13, lineHeight: 18, fontWeight: '600' },
    benefitText: { color: TEXT, fontSize: 13, lineHeight: 19 },
    detail: { gap: 8 },
    input: { flex: 1, minWidth: 110, minHeight: 44, paddingHorizontal: 8, color: TEXT, borderRadius: 4, borderWidth: 1, borderColor: CONTROL_LINE, backgroundColor: CARD },
    button: { minHeight: 44, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 5, backgroundColor: SELECTED, borderWidth: 1, borderColor: LINE },
    actionText: { color: JADE, fontSize: 13, fontWeight: '600', flexShrink: 1 },
    error: { color: DANGER, fontSize: 12 },
    disabled: { opacity: .48 },
    pressed: { opacity: .72 },
    footer: { backgroundColor: PANEL, borderTopWidth: 1, borderColor: LINE },
    footerInner: { width: '100%', maxWidth: 640, alignSelf: 'center', minHeight: 58, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 6 },
    selection: { flex: 1, minWidth: 105 },
  }),
}));
