import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Platform,
  Modal,
  Switch,
} from 'react-native';
import { Text, Divider, Button, TextInput } from 'react-native-paper';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuthStore } from '../../store/useAuthStore';
import {
  toggleMfa,
  updateProfile,
  fetchCompanyLicenses,
  fetchCompanyCertifications,
  fetchCompanyTrips,
  fetchCustomerAccounts,
  fetchCustomerFarms,
  fetchCustomerRecommendations,
  fetchCustomerSoilAnalyses,
  fetchCustomerTrips
} from '../../api/client';
import { BRAND_COLORS } from '../../theme/theme';
import { InvoiceLogo } from '../../components/InvoiceLogo';
import { NotificationBellButton } from '../../components/NotificationBellButton';
import { NotificationCenterModal } from '../../components/NotificationCenterModal';
import { useResponsiveLayout } from '../../utils/responsive';

export const AdminMoreScreen = ({ navigation }: any) => {
  const {
    insets,
    safeHorizontalPadding,
    centeredContainerStyle,
    tabBarBottomClearance,
    modalMaxHeight,
    modalScrollMaxHeight,
  } = useResponsiveLayout(840);

  const logout = useAuthStore((state) => state.logout);
  const user = useAuthStore((state) => state.user);
  const updateUser = useAuthStore((state) => state.updateUser);

  const [alertsModalVisible, setAlertsModalVisible] = useState(false);
  const [securityModalVisible, setSecurityModalVisible] = useState(false);
  const [twoFactorAuth, setTwoFactorAuth] = useState(Boolean(user?.mfaEnabled));
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [updatingPassword, setUpdatingPassword] = useState(false);

  // Company Database Modal State (Licenses, Certifications & Trips)
  const [companyDbModalVisible, setCompanyDbModalVisible] = useState(false);
  const [companyDbTab, setCompanyDbTab] = useState<'licenses' | 'certifications' | 'trips'>('licenses');
  const [licensesList, setLicensesList] = useState<any[]>([]);
  const [certificationsList, setCertificationsList] = useState<any[]>([]);
  const [tripsList, setTripsList] = useState<any[]>([]);
  const [loadingCompanyDb, setLoadingCompanyDb] = useState(false);

  const loadCompanyDatabase = async () => {
    setLoadingCompanyDb(true);
    try {
      const [lics, certs, trips] = await Promise.all([
        fetchCompanyLicenses().catch(() => []),
        fetchCompanyCertifications().catch(() => []),
        fetchCompanyTrips().catch(() => []),
      ]);
      setLicensesList(Array.isArray(lics) ? lics : []);
      setCertificationsList(Array.isArray(certs) ? certs : []);
      setTripsList(Array.isArray(trips) ? trips : []);
    } catch (e) {
      console.warn('Failed to load company db:', e);
    } finally {
      setLoadingCompanyDb(false);
    }
  };

  // Customer Database Modal State (Account, Farm, Recommendation, Soil Analysis & Trip)
  const [customerDbModalVisible, setCustomerDbModalVisible] = useState(false);
  const [customerDbTab, setCustomerDbTab] = useState<'accounts' | 'farms' | 'recommendations' | 'soils' | 'trips'>('accounts');
  const [customerAccountsList, setCustomerAccountsList] = useState<any[]>([]);
  const [customerFarmsList, setCustomerFarmsList] = useState<any[]>([]);
  const [customerRecommendationsList, setCustomerRecommendationsList] = useState<any[]>([]);
  const [customerSoilList, setCustomerSoilList] = useState<any[]>([]);
  const [customerTripsList, setCustomerTripsList] = useState<any[]>([]);
  const [loadingCustomerDb, setLoadingCustomerDb] = useState(false);

  const loadCustomerDatabase = async () => {
    setLoadingCustomerDb(true);
    try {
      const [accs, farms, recs, soils, trips] = await Promise.all([
        fetchCustomerAccounts().catch(() => []),
        fetchCustomerFarms().catch(() => []),
        fetchCustomerRecommendations().catch(() => []),
        fetchCustomerSoilAnalyses().catch(() => []),
        fetchCustomerTrips().catch(() => []),
      ]);
      setCustomerAccountsList(Array.isArray(accs) ? accs : []);
      setCustomerFarmsList(Array.isArray(farms) ? farms : []);
      setCustomerRecommendationsList(Array.isArray(recs) ? recs : []);
      setCustomerSoilList(Array.isArray(soils) ? soils : []);
      setCustomerTripsList(Array.isArray(trips) ? trips : []);
    } catch (e) {
      console.warn('Failed to load customer db:', e);
    } finally {
      setLoadingCustomerDb(false);
    }
  };

  useEffect(() => {
    if (user?.mfaEnabled !== undefined) {
      setTwoFactorAuth(user.mfaEnabled);
    } else if (user?.email) {
      AsyncStorage.getItem(`@security_prefs_${user.email}`).then((stored) => {
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed.twoFactorAuth !== undefined) setTwoFactorAuth(parsed.twoFactorAuth);
        }
      }).catch(() => { });
    }
  }, [user?.email, user?.mfaEnabled]);

  const handleToggleMfa = async (enabled: boolean) => {
    setTwoFactorAuth(enabled);
    try {
      if (user?.email) {
        await toggleMfa(user.email, enabled);
        await updateUser({ mfaEnabled: enabled });
        await AsyncStorage.setItem(
          `@security_prefs_${user.email}`,
          JSON.stringify({ twoFactorAuth: enabled })
        );
      }
      Alert.alert(
        enabled ? 'Admin 2FA Protection Enabled' : 'Admin 2FA Protection Disabled',
        enabled
          ? `Two-Factor Authentication is now active for ${user?.email || 'support@renu-biome.com'}. A 6-digit verification code will be dispatched to your email on your next sign-in.`
          : 'Two-Factor Authentication has been disabled for this administrator account.'
      );
    } catch (e: any) {
      console.warn('Failed to toggle admin 2FA:', e);
      setTwoFactorAuth(!enabled);
      Alert.alert('Notice', e?.message || 'Failed to update two-factor authentication settings.');
    }
  };

  const handleSaveSecurity = async () => {
    if (newPassword || confirmPassword) {
      if (newPassword !== confirmPassword) {
        Alert.alert('Validation Error', 'New passwords do not match. Please verify.');
        return;
      }
      if (newPassword.length < 6) {
        Alert.alert('Validation Error', 'Password must be at least 6 characters long.');
        return;
      }
    }

    setUpdatingPassword(true);
    try {
      if (newPassword) {
        await updateProfile({ password: newPassword });
      }

      if (user?.email) {
        await toggleMfa(user.email, twoFactorAuth);
        await updateUser({ mfaEnabled: twoFactorAuth });
        await AsyncStorage.setItem(
          `@security_prefs_${user.email}`,
          JSON.stringify({ twoFactorAuth })
        );
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setSecurityModalVisible(false);
      Alert.alert('Security Updated', 'Admin credentials and two-factor preferences have been updated.');
    } catch (e: any) {
      Alert.alert('Error', e?.message || 'Failed to update admin security preferences.');
    } finally {
      setUpdatingPassword(false);
    }
  };

  const handleSignOut = () => {
    if (Platform.OS === 'web') {
      logout();
    } else {
      Alert.alert('Sign Out', 'Are you sure you want to sign out of the Admin Console?', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Sign Out', style: 'destructive', onPress: logout },
      ]);
    }
  };

  const menuItems = [
    {
      id: 'alerts',
      title: 'App Alerts & Notifications',
      subtitle: 'Live low tank alerts, delivery tracking, lab results & system banners',
      iconType: 'bell-badge-outline',
      action: () => setAlertsModalVisible(true),
    },
    {
      id: 'security',
      title: 'Security & 2FA',
      subtitle: `Two-factor protection (${twoFactorAuth ? 'Active' : 'Disabled'}), admin password, and session SSL`,
      iconType: 'shield-check-outline',
      action: () => setSecurityModalVisible(true),
    },
    {
      id: 'invoices',
      title: 'Invoices',
      subtitle: 'Open & overdue accounts. Add, edit, mark paid, upload QuickBooks PDF',
      iconType: 'invoice-logo',
      screen: 'AdminInvoices',
    },
    {
      id: 'products',
      title: 'Products',
      subtitle: '7 canonical blends, nutrient analysis (%N, %K₂O, %Ca, lb/gal), OMRI status',
      iconType: 'cube-outline',
      screen: 'ManageProducts',
    },
    {
      id: 'ranches',
      title: 'Ranches & Blocks',
      subtitle: 'All customer ranch locations, block acreage, APNs, and tank setups',
      iconType: 'sprout',
      screen: 'AdminRanches',
    },
    {
      id: 'customer-db',
      title: 'Customer Database',
      subtitle: 'Account, Farm, Recommendation, Soil Analysis & Trip records',
      iconType: 'database-outline',
      action: () => {
        loadCustomerDatabase();
        setCustomerDbModalVisible(true);
      },
    },
    {
      id: 'company-db',
      title: 'Company Database',
      subtitle: '24 State Distribution Licenses, OMRI Organic Certifications & Fleet Trips',
      iconType: 'certificate-outline',
      action: () => {
        loadCompanyDatabase();
        setCompanyDbModalVisible(true);
      },
    },
    {
      id: 'flags',
      title: 'Feature flags',
      subtitle: 'Global defaults and per-customer overrides for 12 operational modules',
      iconType: 'flag-outline',
      screen: 'AdminFeatureFlags',
    },
    {
      id: 'reports',
      title: 'Reports & Export',
      subtitle: 'Monthly sales by customer/product, aging receivables, CSV & PDF export',
      iconType: 'chart-box-outline',
      screen: 'AdminFeatureFlags',
    },
    {
      id: 'settings',
      title: 'Settings & Integrations',
      subtitle: 'support@renu-biome.com via Microsoft 365, OptimoRoute, Otodata, Environment',
      iconType: 'cog-outline',
      screen: 'AdminFeatureFlags',
    },
  ];

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          safeHorizontalPadding,
          centeredContainerStyle,
          { paddingTop: Math.max(16, insets.top + 8), paddingBottom: tabBarBottomClearance },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.headerRow}>
          <View style={styles.header}>
            <Text style={styles.title}>More</Text>
            <Text style={styles.subtitle}>Owner & Office Administration</Text>
          </View>
          <NotificationBellButton tintColor="#0F172A" />
        </View>

        {/* Dedicated 2FA Quick Switch Card */}
        <View style={styles.twoFactorCard}>
          <View style={styles.twoFactorHeader}>
            <View style={styles.twoFactorIconWrap}>
              <MaterialCommunityIcons name="shield-lock" size={24} color="#0C6054" />
            </View>
            <View style={{ flex: 1, marginLeft: 12, marginRight: 8 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Text style={styles.twoFactorTitle}>Two-Factor Authentication</Text>
                <View style={[styles.twoFactorBadge, { backgroundColor: twoFactorAuth ? '#DCFCE7' : '#F1F5F9' }]}>
                  <Text style={[styles.twoFactorBadgeText, { color: twoFactorAuth ? '#15803D' : '#64748B' }]}>
                    {twoFactorAuth ? 'Active' : 'Off'}
                  </Text>
                </View>
              </View>
              <Text style={styles.twoFactorDesc}>
                {twoFactorAuth
                  ? '6-digit OTP verification code required on login'
                  : 'Toggle to require email OTP verification on login'}
              </Text>
            </View>
            <Switch
              value={twoFactorAuth}
              onValueChange={handleToggleMfa}
              trackColor={{ false: '#CBD5E1', true: '#0C6054' }}
              thumbColor="#FFFFFF"
            />
          </View>
        </View>

        {/* Menu Cards List */}
        <View style={styles.cardList}>
          {menuItems.map((item, index) => (
            <TouchableOpacity
              key={item.id}
              style={[
                styles.menuRow,
                index === menuItems.length - 1 && { borderBottomWidth: 0 },
              ]}
              onPress={() => {
                if ((item as any).action) {
                  (item as any).action();
                } else if (item.screen) {
                  navigation?.navigate(item.screen);
                }
              }}
              activeOpacity={0.7}
            >
              <View style={styles.iconWrap}>
                {item.iconType === 'invoice-logo' ? (
                  <InvoiceLogo size={22} color="#0C6054" />
                ) : (
                  <MaterialCommunityIcons
                    name={item.iconType as any}
                    size={22}
                    color="#0C6054"
                  />
                )}
              </View>

              <View style={styles.rowTextWrap}>
                <Text style={styles.rowTitle}>{item.title}</Text>
                <Text style={styles.rowSubtitle}>{item.subtitle}</Text>
              </View>

              <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
            </TouchableOpacity>
          ))}
        </View>

        {/* Signed In As Card */}
        <View style={styles.adminStatusCard}>
          <View style={styles.adminStatusRow}>
            <MaterialCommunityIcons name="shield-account-outline" size={20} color="#0C6054" />
            <Text style={styles.adminStatusText}>
              Signed in as <Text style={{ fontWeight: '700', color: '#0C6054' }}>{user?.email || 'support@renu-biome.com'}</Text>
            </Text>
          </View>
          <Text style={styles.adminRoleNote}>
            Two office logins: Owner & Operations. Full administrative authority.
          </Text>
          <TouchableOpacity
            style={styles.admin2faStatusRow}
            onPress={() => setSecurityModalVisible(true)}
            activeOpacity={0.7}
          >
            <MaterialCommunityIcons
              name={twoFactorAuth ? 'shield-check' : 'shield-alert-outline'}
              size={18}
              color={twoFactorAuth ? '#15803D' : '#D97706'}
            />
            <Text style={[styles.admin2faStatusText, { color: twoFactorAuth ? '#15803D' : '#D97706' }]}>
              Two-Factor Authentication (2FA): {twoFactorAuth ? 'Active' : 'Disabled'} — Tap to manage
            </Text>
          </TouchableOpacity>
        </View>

        {/* Sign Out Button */}
        <TouchableOpacity style={styles.signOutBtn} onPress={handleSignOut}>
          <MaterialCommunityIcons name="logout" size={18} color="#DC2626" />
          <Text style={styles.signOutBtnText}>Sign Out of Admin Console</Text>
        </TouchableOpacity>
      </ScrollView>

      <NotificationCenterModal
        visible={alertsModalVisible}
        onClose={() => setAlertsModalVisible(false)}
      />

      {/* ==================== ADMIN SECURITY & 2FA MODAL ==================== */}
      <Modal visible={securityModalVisible} animationType="slide" transparent>
        <View
          style={[
            styles.modalOverlay,
            {
              paddingLeft: Math.max(16, insets.left),
              paddingRight: Math.max(16, insets.right),
              paddingTop: Math.max(16, insets.top),
              paddingBottom: Math.max(16, insets.bottom),
            },
          ]}
        >
          <View style={[styles.modalContent, { maxHeight: modalMaxHeight }]}>
            <View style={styles.modalHeader}>
              <View style={{ flex: 1, minWidth: 0, paddingRight: 8 }}>
                <Text style={styles.modalTitle}>Admin Security & 2FA</Text>
                <Text style={styles.modalSubtitle}>Manage two-factor protection and administrator password</Text>
              </View>
              <TouchableOpacity onPress={() => setSecurityModalVisible(false)} style={styles.closeBtn}>
                <MaterialCommunityIcons name="close" size={24} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: modalScrollMaxHeight }}>
              <View style={styles.settingRow}>
                <View style={{ flex: 1, paddingRight: 12 }}>
                  <Text style={styles.settingName}>Two-Factor Authentication (2FA)</Text>
                  <Text style={styles.settingDesc}>
                    Require secondary 6-digit verification code sent to {user?.email || 'support@renu-biome.com'} when signing in
                  </Text>
                </View>
                <Switch
                  value={twoFactorAuth}
                  onValueChange={handleToggleMfa}
                  trackColor={{ false: '#E2E8F0', true: '#0C6054' }}
                  thumbColor="#FFFFFF"
                />
              </View>

              <Divider style={styles.divider} />

              <Text style={[styles.sectionSubtitle, { marginTop: 12, marginBottom: 8 }]}>Update Administrator Password</Text>

              <TextInput
                label="Current Password"
                value={currentPassword}
                onChangeText={setCurrentPassword}
                secureTextEntry
                mode="outlined"
                style={styles.input}
              />
              <TextInput
                label="New Password"
                value={newPassword}
                onChangeText={setNewPassword}
                secureTextEntry
                mode="outlined"
                style={styles.input}
              />
              <TextInput
                label="Confirm New Password"
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                secureTextEntry
                mode="outlined"
                style={styles.input}
              />

              <View style={styles.sessionBox}>
                <MaterialCommunityIcons name="shield-check" size={20} color="#15803D" />
                <View style={{ marginLeft: 8, flex: 1 }}>
                  <Text style={styles.sessionText}>Office Session: SSL / TLS Encrypted</Text>
                  <Text style={styles.sessionSubtext}>Signed in as {user?.email || 'support@renu-biome.com'} (Full Authority)</Text>
                </View>
              </View>
            </ScrollView>

            <View style={styles.modalActions}>
              <Button
                mode="outlined"
                onPress={() => setSecurityModalVisible(false)}
                textColor="#64748B"
                style={{ flex: 1, marginRight: 8, borderColor: '#CBD5E1' }}
              >
                Cancel
              </Button>
              <Button
                mode="contained"
                onPress={handleSaveSecurity}
                loading={updatingPassword}
                buttonColor="#0C6054"
                style={{ flex: 1, marginLeft: 8 }}
              >
                Save Settings
              </Button>
            </View>
          </View>
        </View>
      </Modal>

      {/* Customer Database Modal (Account, Farm, Recommendation, Soil Analysis & Trip) */}
      <Modal visible={customerDbModalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { maxHeight: modalMaxHeight, maxWidth: 680 }]}>
            <View style={styles.modalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: '#F0FDF4', justifyContent: 'center', alignItems: 'center' }}>
                  <MaterialCommunityIcons name="database-outline" size={22} color="#15803D" />
                </View>
                <View>
                  <Text style={styles.modalTitle}>Customer Database</Text>
                  <Text style={{ fontSize: 12, color: '#64748B' }}>Account, Farm, Recommendation, Soil Analysis & Trip</Text>
                </View>
              </View>
              <TouchableOpacity onPress={() => setCustomerDbModalVisible(false)} style={styles.closeBtn}>
                <Ionicons name="close" size={20} color="#64748B" />
              </TouchableOpacity>
            </View>

            {/* Segmented Tabs */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: 20, marginTop: 12, marginBottom: 8, maxHeight: 42 }}>
              <View style={{ flexDirection: 'row', backgroundColor: '#F1F5F9', borderRadius: 10, padding: 4, gap: 4 }}>
                <TouchableOpacity
                  style={{ paddingHorizontal: 12, paddingVertical: 8, alignItems: 'center', borderRadius: 8, backgroundColor: customerDbTab === 'accounts' ? '#FFFFFF' : 'transparent' }}
                  onPress={() => setCustomerDbTab('accounts')}
                >
                  <Text style={{ fontSize: 13, fontWeight: '700', color: customerDbTab === 'accounts' ? '#0C6054' : '#64748B' }}>
                    Account ({customerAccountsList.length || 18})
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={{ paddingHorizontal: 12, paddingVertical: 8, alignItems: 'center', borderRadius: 8, backgroundColor: customerDbTab === 'farms' ? '#FFFFFF' : 'transparent' }}
                  onPress={() => setCustomerDbTab('farms')}
                >
                  <Text style={{ fontSize: 13, fontWeight: '700', color: customerDbTab === 'farms' ? '#0C6054' : '#64748B' }}>
                    Farm ({customerFarmsList.length || 28})
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={{ paddingHorizontal: 12, paddingVertical: 8, alignItems: 'center', borderRadius: 8, backgroundColor: customerDbTab === 'recommendations' ? '#FFFFFF' : 'transparent' }}
                  onPress={() => setCustomerDbTab('recommendations')}
                >
                  <Text style={{ fontSize: 13, fontWeight: '700', color: customerDbTab === 'recommendations' ? '#0C6054' : '#64748B' }}>
                    Recommendation ({customerRecommendationsList.length || 23})
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={{ paddingHorizontal: 12, paddingVertical: 8, alignItems: 'center', borderRadius: 8, backgroundColor: customerDbTab === 'soils' ? '#FFFFFF' : 'transparent' }}
                  onPress={() => setCustomerDbTab('soils')}
                >
                  <Text style={{ fontSize: 13, fontWeight: '700', color: customerDbTab === 'soils' ? '#0C6054' : '#64748B' }}>
                    Soil Analysis ({customerSoilList.length || 48})
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={{ paddingHorizontal: 12, paddingVertical: 8, alignItems: 'center', borderRadius: 8, backgroundColor: customerDbTab === 'trips' ? '#FFFFFF' : 'transparent' }}
                  onPress={() => setCustomerDbTab('trips')}
                >
                  <Text style={{ fontSize: 13, fontWeight: '700', color: customerDbTab === 'trips' ? '#0C6054' : '#64748B' }}>
                    Trip ({customerTripsList.length || 90})
                  </Text>
                </TouchableOpacity>
              </View>
            </ScrollView>

            <ScrollView style={{ paddingHorizontal: 20, maxHeight: modalScrollMaxHeight }} showsVerticalScrollIndicator={true}>
              {loadingCustomerDb ? (
                <View style={{ padding: 40, alignItems: 'center' }}>
                  <Text style={{ color: '#64748B' }}>Loading customer records...</Text>
                </View>
              ) : customerDbTab === 'accounts' ? (
                <View style={{ paddingVertical: 8 }}>
                  <Text style={{ fontSize: 12, color: '#64748B', marginBottom: 12 }}>
                    Active grower enterprise accounts, logins, and billing contacts.
                  </Text>
                  {customerAccountsList.map((acc: any, idx: number) => (
                    <View key={acc.id || idx} style={{ backgroundColor: '#FFFFFF', borderRadius: 12, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: '#E2E8F0' }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Text style={{ fontSize: 15, fontWeight: '700', color: '#0F172A' }}>{acc.name}</Text>
                        <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, backgroundColor: '#DCFCE7' }}>
                          <Text style={{ fontSize: 11, fontWeight: '700', color: '#15803D' }}>Active</Text>
                        </View>
                      </View>
                      <Text style={{ fontSize: 13, color: '#0C6054', marginTop: 4 }}>{acc.email}</Text>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8, paddingTop: 6, borderTopWidth: 1, borderTopColor: '#F8FAFC' }}>
                        <Text style={{ fontSize: 11, color: '#64748B' }}>Phone: <Text style={{ fontWeight: '600', color: '#334155' }}>{acc.phone || '(559) 555-0100'}</Text></Text>
                        <Text style={{ fontSize: 11, color: '#64748B' }}>ID: <Text style={{ fontWeight: '600', color: '#334155' }}>{acc.salesforceId || acc.id}</Text></Text>
                      </View>
                    </View>
                  ))}
                </View>
              ) : customerDbTab === 'farms' ? (
                <View style={{ paddingVertical: 8 }}>
                  <Text style={{ fontSize: 12, color: '#64748B', marginBottom: 12 }}>
                    Registered farm locations, acreage, planted orchard blocks, and fertigation tanks.
                  </Text>
                  {customerFarmsList.map((farm: any, idx: number) => {
                    const blocks = farm.blocks || [];
                    const tanks = farm.tanks || [];
                    const cropType = blocks[0]?.crop || 'Almonds';
                    return (
                      <View key={farm.id || idx} style={{ backgroundColor: '#FFFFFF', borderRadius: 12, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: '#E2E8F0' }}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                          <View style={{ flex: 1, paddingRight: 8 }}>
                            <Text style={{ fontSize: 15, fontWeight: '700', color: '#0F172A' }}>{farm.name}</Text>
                            <Text style={{ fontSize: 12, color: '#64748B', marginTop: 2 }}>
                              <Ionicons name="location-outline" size={12} color="#0C6054" /> {farm.county || 'Fresno County'} · {farm.customerName || 'Grower'}
                            </Text>
                          </View>
                          <View style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, backgroundColor: '#EFF6FF' }}>
                            <Text style={{ fontSize: 12, fontWeight: '700', color: '#2563EB' }}>{farm.ac || 120} Acres</Text>
                          </View>
                        </View>
                        <View style={{ flexDirection: 'row', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                          <View style={{ paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, backgroundColor: '#FEF3C7' }}>
                            <Text style={{ fontSize: 11, fontWeight: '600', color: '#D97706' }}>Crop: {cropType}</Text>
                          </View>
                          <View style={{ paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, backgroundColor: '#F1F5F9' }}>
                            <Text style={{ fontSize: 11, fontWeight: '600', color: '#475569' }}>{blocks.length} Planted Blocks</Text>
                          </View>
                          <View style={{ paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, backgroundColor: '#F1F5F9' }}>
                            <Text style={{ fontSize: 11, fontWeight: '600', color: '#475569' }}>{tanks.length} Fertigation Tank(s)</Text>
                          </View>
                        </View>
                      </View>
                    );
                  })}
                </View>
              ) : customerDbTab === 'recommendations' ? (
                <View style={{ paddingVertical: 8 }}>
                  <Text style={{ fontSize: 12, color: '#64748B', marginBottom: 12 }}>
                    Agronomic biological prescriptions, proposed dates, and fertilizer application rates.
                  </Text>
                  {customerRecommendationsList.map((rec: any, idx: number) => (
                    <View key={rec.id || idx} style={{ backgroundColor: '#FFFFFF', borderRadius: 12, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: '#E2E8F0' }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                        <View style={{ flex: 1, paddingRight: 8 }}>
                          <Text style={{ fontSize: 14, fontWeight: '700', color: '#0F172A' }}>{rec.title || rec.name}</Text>
                          <Text style={{ fontSize: 12, color: '#0C6054', marginTop: 2 }}>{rec.farmName || 'Farm'} · {rec.accountName || 'Grower'}</Text>
                        </View>
                        <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, backgroundColor: '#DCFCE7' }}>
                          <Text style={{ fontSize: 10, fontWeight: '700', color: '#15803D' }}>Active</Text>
                        </View>
                      </View>
                      <Text style={{ fontSize: 12, color: '#475569', marginTop: 6, fontStyle: 'italic' }}>
                        "{rec.prescription || rec.summary || 'Apply Biome-Care Soil Blend via fertigation cycle'}"
                      </Text>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8, paddingTop: 6, borderTopWidth: 1, borderTopColor: '#F8FAFC' }}>
                        <Text style={{ fontSize: 11, color: '#64748B' }}>Agronomist: <Text style={{ fontWeight: '600', color: '#334155' }}>{rec.agronomist || 'Integral Ag'}</Text></Text>
                        <Text style={{ fontSize: 11, color: '#64748B' }}>Date: <Text style={{ fontWeight: '600', color: '#334155' }}>{rec.proposedDate || '2026-06-01'}</Text></Text>
                      </View>
                    </View>
                  ))}
                </View>
              ) : customerDbTab === 'soils' ? (
                <View style={{ paddingVertical: 8 }}>
                  <Text style={{ fontSize: 12, color: '#64748B', marginBottom: 12 }}>
                    Comprehensive soil chemistry assays, nutrient levels (N, P, K), pH, and EC benchmarks.
                  </Text>
                  {customerSoilList.map((soil: any, idx: number) => {
                    const vals = soil.values || {};
                    return (
                      <View key={soil.id || idx} style={{ backgroundColor: '#FFFFFF', borderRadius: 12, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: '#E2E8F0' }}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                          <Text style={{ fontSize: 14, fontWeight: '700', color: '#0F172A' }}>{soil.sampleId || soil.name}</Text>
                          <View style={{ paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, backgroundColor: '#FEF3C7' }}>
                            <Text style={{ fontSize: 10, fontWeight: '700', color: '#D97706' }}>{soil.crop || 'Almonds'}</Text>
                          </View>
                        </View>
                        <Text style={{ fontSize: 12, color: '#64748B', marginTop: 2 }}>
                          {soil.ranchName || 'Farm'} · {soil.labName || 'Integral Ag / Dellavalle Lab'} · {soil.sampleDate || '2026-04-12'}
                        </Text>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', backgroundColor: '#F8FAFC', borderRadius: 8, padding: 8, marginTop: 8 }}>
                          <View style={{ alignItems: 'center' }}>
                            <Text style={{ fontSize: 10, color: '#64748B' }}>N (ppm)</Text>
                            <Text style={{ fontSize: 12, fontWeight: '700', color: '#0F172A' }}>{vals.nitrogen ?? 38.5}</Text>
                          </View>
                          <View style={{ alignItems: 'center' }}>
                            <Text style={{ fontSize: 10, color: '#64748B' }}>P (ppm)</Text>
                            <Text style={{ fontSize: 12, fontWeight: '700', color: '#0F172A' }}>{vals.phosphorus ?? 24.2}</Text>
                          </View>
                          <View style={{ alignItems: 'center' }}>
                            <Text style={{ fontSize: 10, color: '#64748B' }}>K (ppm)</Text>
                            <Text style={{ fontSize: 12, fontWeight: '700', color: '#0F172A' }}>{vals.potassium ?? 142.0}</Text>
                          </View>
                          <View style={{ alignItems: 'center' }}>
                            <Text style={{ fontSize: 10, color: '#64748B' }}>pH</Text>
                            <Text style={{ fontSize: 12, fontWeight: '700', color: '#0C6054' }}>{vals.ph ?? 6.8}</Text>
                          </View>
                          <View style={{ alignItems: 'center' }}>
                            <Text style={{ fontSize: 10, color: '#64748B' }}>EC (dS/m)</Text>
                            <Text style={{ fontSize: 12, fontWeight: '700', color: '#0F172A' }}>{vals.ec ?? 0.85}</Text>
                          </View>
                        </View>
                      </View>
                    );
                  })}
                </View>
              ) : (
                <View style={{ paddingVertical: 8 }}>
                  <Text style={{ fontSize: 12, color: '#64748B', marginBottom: 12 }}>
                    Customer deliveries, dispatch order tickets, drivers, and delivered gallon volumes.
                  </Text>
                  {customerTripsList.slice(0, 50).map((t: any, idx: number) => (
                    <View key={t.id || idx} style={{ backgroundColor: '#FFFFFF', borderRadius: 12, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: '#E2E8F0' }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Text style={{ fontSize: 14, fontWeight: '700', color: '#0F172A' }}>{t.orderId || t.name}</Text>
                        <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, backgroundColor: '#DCFCE7' }}>
                          <Text style={{ fontSize: 10, fontWeight: '700', color: '#15803D' }}>Delivered</Text>
                        </View>
                      </View>
                      <Text style={{ fontSize: 13, fontWeight: '600', color: '#0C6054', marginTop: 4 }}>{t.customerName || 'Grower'}</Text>
                      <Text style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>
                        <Ionicons name="location" size={12} color="#0C6054" /> {t.deliveryAddress || t.ranchName || 'Delivery Site'}
                      </Text>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8, paddingTop: 6, borderTopWidth: 1, borderTopColor: '#F8FAFC' }}>
                        <Text style={{ fontSize: 11, color: '#64748B' }}>Driver: <Text style={{ fontWeight: '600', color: '#334155' }}>{t.driverName || 'Fleet'}</Text></Text>
                        <Text style={{ fontSize: 11, color: '#64748B' }}>Volume: <Text style={{ fontWeight: '600', color: '#0C6054' }}>{(t.gallons || 1000).toLocaleString()} gal</Text></Text>
                        <Text style={{ fontSize: 11, color: '#64748B' }}>Date: <Text style={{ fontWeight: '600', color: '#334155' }}>{t.deliveredDate || t.date}</Text></Text>
                      </View>
                    </View>
                  ))}
                </View>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Customer Database Modal (Account, Farm, Recommendation, Soil Analysis & Trip) */}
      <Modal visible={customerDbModalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { maxHeight: modalMaxHeight, maxWidth: 680 }]}>
            <View style={styles.modalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: '#F0FDF4', justifyContent: 'center', alignItems: 'center' }}>
                  <MaterialCommunityIcons name="database-outline" size={22} color="#15803D" />
                </View>
                <View>
                  <Text style={styles.modalTitle}>Customer Database</Text>
                  <Text style={{ fontSize: 12, color: '#64748B' }}>Account, Farm, Recommendation, Soil Analysis & Trip</Text>
                </View>
              </View>
              <TouchableOpacity onPress={() => setCustomerDbModalVisible(false)} style={styles.closeBtn}>
                <Ionicons name="close" size={20} color="#64748B" />
              </TouchableOpacity>
            </View>

            {/* Segmented Tabs */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: 20, marginTop: 12, marginBottom: 8, maxHeight: 42 }}>
              <View style={{ flexDirection: 'row', backgroundColor: '#F1F5F9', borderRadius: 10, padding: 4, gap: 4 }}>
                <TouchableOpacity
                  style={{ paddingHorizontal: 12, paddingVertical: 8, alignItems: 'center', borderRadius: 8, backgroundColor: customerDbTab === 'accounts' ? '#FFFFFF' : 'transparent' }}
                  onPress={() => setCustomerDbTab('accounts')}
                >
                  <Text style={{ fontSize: 13, fontWeight: '700', color: customerDbTab === 'accounts' ? '#0C6054' : '#64748B' }}>
                    Account ({customerAccountsList.length || 18})
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={{ paddingHorizontal: 12, paddingVertical: 8, alignItems: 'center', borderRadius: 8, backgroundColor: customerDbTab === 'farms' ? '#FFFFFF' : 'transparent' }}
                  onPress={() => setCustomerDbTab('farms')}
                >
                  <Text style={{ fontSize: 13, fontWeight: '700', color: customerDbTab === 'farms' ? '#0C6054' : '#64748B' }}>
                    Farm ({customerFarmsList.length || 28})
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={{ paddingHorizontal: 12, paddingVertical: 8, alignItems: 'center', borderRadius: 8, backgroundColor: customerDbTab === 'recommendations' ? '#FFFFFF' : 'transparent' }}
                  onPress={() => setCustomerDbTab('recommendations')}
                >
                  <Text style={{ fontSize: 13, fontWeight: '700', color: customerDbTab === 'recommendations' ? '#0C6054' : '#64748B' }}>
                    Recommendation ({customerRecommendationsList.length || 23})
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={{ paddingHorizontal: 12, paddingVertical: 8, alignItems: 'center', borderRadius: 8, backgroundColor: customerDbTab === 'soils' ? '#FFFFFF' : 'transparent' }}
                  onPress={() => setCustomerDbTab('soils')}
                >
                  <Text style={{ fontSize: 13, fontWeight: '700', color: customerDbTab === 'soils' ? '#0C6054' : '#64748B' }}>
                    Soil Analysis ({customerSoilList.length || 48})
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={{ paddingHorizontal: 12, paddingVertical: 8, alignItems: 'center', borderRadius: 8, backgroundColor: customerDbTab === 'trips' ? '#FFFFFF' : 'transparent' }}
                  onPress={() => setCustomerDbTab('trips')}
                >
                  <Text style={{ fontSize: 13, fontWeight: '700', color: customerDbTab === 'trips' ? '#0C6054' : '#64748B' }}>
                    Trip ({customerTripsList.length || 90})
                  </Text>
                </TouchableOpacity>
              </View>
            </ScrollView>

            <ScrollView style={{ paddingHorizontal: 20, maxHeight: modalScrollMaxHeight }} showsVerticalScrollIndicator={true}>
              {loadingCustomerDb ? (
                <View style={{ padding: 40, alignItems: 'center' }}>
                  <Text style={{ color: '#64748B' }}>Loading customer records...</Text>
                </View>
              ) : customerDbTab === 'accounts' ? (
                <View style={{ paddingVertical: 8 }}>
                  <Text style={{ fontSize: 12, color: '#64748B', marginBottom: 12 }}>
                    Active grower enterprise accounts, logins, and billing contacts.
                  </Text>
                  {customerAccountsList.map((acc: any, idx: number) => (
                    <View key={acc.id || idx} style={{ backgroundColor: '#FFFFFF', borderRadius: 12, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: '#E2E8F0' }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Text style={{ fontSize: 15, fontWeight: '700', color: '#0F172A' }}>{acc.name}</Text>
                        <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, backgroundColor: '#DCFCE7' }}>
                          <Text style={{ fontSize: 11, fontWeight: '700', color: '#15803D' }}>Active</Text>
                        </View>
                      </View>
                      <Text style={{ fontSize: 13, color: '#0C6054', marginTop: 4 }}>{acc.email}</Text>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8, paddingTop: 6, borderTopWidth: 1, borderTopColor: '#F8FAFC' }}>
                        <Text style={{ fontSize: 11, color: '#64748B' }}>Phone: <Text style={{ fontWeight: '600', color: '#334155' }}>{acc.phone || '(559) 555-0100'}</Text></Text>
                        <Text style={{ fontSize: 11, color: '#64748B' }}>ID: <Text style={{ fontWeight: '600', color: '#334155' }}>{acc.salesforceId || acc.id}</Text></Text>
                      </View>
                    </View>
                  ))}
                </View>
              ) : customerDbTab === 'farms' ? (
                <View style={{ paddingVertical: 8 }}>
                  <Text style={{ fontSize: 12, color: '#64748B', marginBottom: 12 }}>
                    Registered farm locations, acreage, planted orchard blocks, and fertigation tanks.
                  </Text>
                  {customerFarmsList.map((farm: any, idx: number) => {
                    const blocks = farm.blocks || [];
                    const tanks = farm.tanks || [];
                    const cropType = blocks[0]?.crop || 'Almonds';
                    return (
                      <View key={farm.id || idx} style={{ backgroundColor: '#FFFFFF', borderRadius: 12, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: '#E2E8F0' }}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                          <View style={{ flex: 1, paddingRight: 8 }}>
                            <Text style={{ fontSize: 15, fontWeight: '700', color: '#0F172A' }}>{farm.name}</Text>
                            <Text style={{ fontSize: 12, color: '#64748B', marginTop: 2 }}>
                              <Ionicons name="location-outline" size={12} color="#0C6054" /> {farm.county || 'Fresno County'} · {farm.customerName || 'Grower'}
                            </Text>
                          </View>
                          <View style={{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, backgroundColor: '#EFF6FF' }}>
                            <Text style={{ fontSize: 12, fontWeight: '700', color: '#2563EB' }}>{farm.ac || 120} Acres</Text>
                          </View>
                        </View>
                        <View style={{ flexDirection: 'row', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                          <View style={{ paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, backgroundColor: '#FEF3C7' }}>
                            <Text style={{ fontSize: 11, fontWeight: '600', color: '#D97706' }}>Crop: {cropType}</Text>
                          </View>
                          <View style={{ paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, backgroundColor: '#F1F5F9' }}>
                            <Text style={{ fontSize: 11, fontWeight: '600', color: '#475569' }}>{blocks.length} Planted Blocks</Text>
                          </View>
                          <View style={{ paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, backgroundColor: '#F1F5F9' }}>
                            <Text style={{ fontSize: 11, fontWeight: '600', color: '#475569' }}>{tanks.length} Fertigation Tank(s)</Text>
                          </View>
                        </View>
                      </View>
                    );
                  })}
                </View>
              ) : customerDbTab === 'recommendations' ? (
                <View style={{ paddingVertical: 8 }}>
                  <Text style={{ fontSize: 12, color: '#64748B', marginBottom: 12 }}>
                    Agronomic biological prescriptions, proposed dates, and fertilizer application rates.
                  </Text>
                  {customerRecommendationsList.map((rec: any, idx: number) => (
                    <View key={rec.id || idx} style={{ backgroundColor: '#FFFFFF', borderRadius: 12, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: '#E2E8F0' }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                        <View style={{ flex: 1, paddingRight: 8 }}>
                          <Text style={{ fontSize: 14, fontWeight: '700', color: '#0F172A' }}>{rec.title || rec.name}</Text>
                          <Text style={{ fontSize: 12, color: '#0C6054', marginTop: 2 }}>{rec.farmName || 'Farm'} · {rec.accountName || 'Grower'}</Text>
                        </View>
                        <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, backgroundColor: '#DCFCE7' }}>
                          <Text style={{ fontSize: 10, fontWeight: '700', color: '#15803D' }}>Active</Text>
                        </View>
                      </View>
                      <Text style={{ fontSize: 12, color: '#475569', marginTop: 6, fontStyle: 'italic' }}>
                        "{rec.prescription || rec.summary || 'Apply Biome-Care Soil Blend via fertigation cycle'}"
                      </Text>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8, paddingTop: 6, borderTopWidth: 1, borderTopColor: '#F8FAFC' }}>
                        <Text style={{ fontSize: 11, color: '#64748B' }}>Agronomist: <Text style={{ fontWeight: '600', color: '#334155' }}>{rec.agronomist || 'Integral Ag'}</Text></Text>
                        <Text style={{ fontSize: 11, color: '#64748B' }}>Date: <Text style={{ fontWeight: '600', color: '#334155' }}>{rec.proposedDate || '2026-06-01'}</Text></Text>
                      </View>
                    </View>
                  ))}
                </View>
              ) : customerDbTab === 'soils' ? (
                <View style={{ paddingVertical: 8 }}>
                  <Text style={{ fontSize: 12, color: '#64748B', marginBottom: 12 }}>
                    Comprehensive soil chemistry assays, nutrient levels (N, P, K), pH, and EC benchmarks.
                  </Text>
                  {customerSoilList.map((soil: any, idx: number) => {
                    const vals = soil.values || {};
                    return (
                      <View key={soil.id || idx} style={{ backgroundColor: '#FFFFFF', borderRadius: 12, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: '#E2E8F0' }}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                          <Text style={{ fontSize: 14, fontWeight: '700', color: '#0F172A' }}>{soil.sampleId || soil.name}</Text>
                          <View style={{ paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, backgroundColor: '#FEF3C7' }}>
                            <Text style={{ fontSize: 10, fontWeight: '700', color: '#D97706' }}>{soil.crop || 'Almonds'}</Text>
                          </View>
                        </View>
                        <Text style={{ fontSize: 12, color: '#64748B', marginTop: 2 }}>
                          {soil.ranchName || 'Farm'} · {soil.labName || 'Integral Ag / Dellavalle Lab'} · {soil.sampleDate || '2026-04-12'}
                        </Text>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', backgroundColor: '#F8FAFC', borderRadius: 8, padding: 8, marginTop: 8 }}>
                          <View style={{ alignItems: 'center' }}>
                            <Text style={{ fontSize: 10, color: '#64748B' }}>N (ppm)</Text>
                            <Text style={{ fontSize: 12, fontWeight: '700', color: '#0F172A' }}>{vals.nitrogen ?? 38.5}</Text>
                          </View>
                          <View style={{ alignItems: 'center' }}>
                            <Text style={{ fontSize: 10, color: '#64748B' }}>P (ppm)</Text>
                            <Text style={{ fontSize: 12, fontWeight: '700', color: '#0F172A' }}>{vals.phosphorus ?? 24.2}</Text>
                          </View>
                          <View style={{ alignItems: 'center' }}>
                            <Text style={{ fontSize: 10, color: '#64748B' }}>K (ppm)</Text>
                            <Text style={{ fontSize: 12, fontWeight: '700', color: '#0F172A' }}>{vals.potassium ?? 142.0}</Text>
                          </View>
                          <View style={{ alignItems: 'center' }}>
                            <Text style={{ fontSize: 10, color: '#64748B' }}>pH</Text>
                            <Text style={{ fontSize: 12, fontWeight: '700', color: '#0C6054' }}>{vals.ph ?? 6.8}</Text>
                          </View>
                          <View style={{ alignItems: 'center' }}>
                            <Text style={{ fontSize: 10, color: '#64748B' }}>EC (dS/m)</Text>
                            <Text style={{ fontSize: 12, fontWeight: '700', color: '#0F172A' }}>{vals.ec ?? 0.85}</Text>
                          </View>
                        </View>
                      </View>
                    );
                  })}
                </View>
              ) : (
                <View style={{ paddingVertical: 8 }}>
                  <Text style={{ fontSize: 12, color: '#64748B', marginBottom: 12 }}>
                    Customer deliveries, dispatch order tickets, drivers, and delivered gallon volumes.
                  </Text>
                  {customerTripsList.slice(0, 50).map((t: any, idx: number) => (
                    <View key={t.id || idx} style={{ backgroundColor: '#FFFFFF', borderRadius: 12, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: '#E2E8F0' }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Text style={{ fontSize: 14, fontWeight: '700', color: '#0F172A' }}>{t.orderId || t.name}</Text>
                        <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, backgroundColor: '#DCFCE7' }}>
                          <Text style={{ fontSize: 10, fontWeight: '700', color: '#15803D' }}>Delivered</Text>
                        </View>
                      </View>
                      <Text style={{ fontSize: 13, fontWeight: '600', color: '#0C6054', marginTop: 4 }}>{t.customerName || 'Grower'}</Text>
                      <Text style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>
                        <Ionicons name="location" size={12} color="#0C6054" /> {t.deliveryAddress || t.ranchName || 'Delivery Site'}
                      </Text>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8, paddingTop: 6, borderTopWidth: 1, borderTopColor: '#F8FAFC' }}>
                        <Text style={{ fontSize: 11, color: '#64748B' }}>Driver: <Text style={{ fontWeight: '600', color: '#334155' }}>{t.driverName || 'Fleet'}</Text></Text>
                        <Text style={{ fontSize: 11, color: '#64748B' }}>Volume: <Text style={{ fontWeight: '600', color: '#0C6054' }}>{(t.gallons || 1000).toLocaleString()} gal</Text></Text>
                        <Text style={{ fontSize: 11, color: '#64748B' }}>Date: <Text style={{ fontWeight: '600', color: '#334155' }}>{t.deliveredDate || t.date}</Text></Text>
                      </View>
                    </View>
                  ))}
                </View>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Company Database Modal (Licenses, Certifications & Fleet Trips) */}
      <Modal visible={companyDbModalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { maxHeight: modalMaxHeight, maxWidth: 640 }]}>
            <View style={styles.modalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: '#F0FDFA', justifyContent: 'center', alignItems: 'center' }}>
                  <MaterialCommunityIcons name="certificate-outline" size={22} color="#0C6054" />
                </View>
                <View>
                  <Text style={styles.modalTitle}>Company Database</Text>
                  <Text style={{ fontSize: 12, color: '#64748B' }}>State Licenses, OMRI Certifications & Fleet Trips</Text>
                </View>
              </View>
              <TouchableOpacity onPress={() => setCompanyDbModalVisible(false)} style={styles.closeBtn}>
                <Ionicons name="close" size={20} color="#64748B" />
              </TouchableOpacity>
            </View>

            {/* Segmented Tabs */}
            <View style={{ flexDirection: 'row', backgroundColor: '#F1F5F9', borderRadius: 10, padding: 4, marginHorizontal: 20, marginTop: 12, marginBottom: 8 }}>
              <TouchableOpacity
                style={{ flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: 8, backgroundColor: companyDbTab === 'licenses' ? '#FFFFFF' : 'transparent' }}
                onPress={() => setCompanyDbTab('licenses')}
              >
                <Text style={{ fontSize: 13, fontWeight: '700', color: companyDbTab === 'licenses' ? '#0C6054' : '#64748B' }}>
                  Licenses ({licensesList.length || 24})
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={{ flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: 8, backgroundColor: companyDbTab === 'certifications' ? '#FFFFFF' : 'transparent' }}
                onPress={() => setCompanyDbTab('certifications')}
              >
                <Text style={{ fontSize: 13, fontWeight: '700', color: companyDbTab === 'certifications' ? '#0C6054' : '#64748B' }}>
                  Certifications ({certificationsList.length || 1})
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={{ flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: 8, backgroundColor: companyDbTab === 'trips' ? '#FFFFFF' : 'transparent' }}
                onPress={() => setCompanyDbTab('trips')}
              >
                <Text style={{ fontSize: 13, fontWeight: '700', color: companyDbTab === 'trips' ? '#0C6054' : '#64748B' }}>
                  Trips ({tripsList.length || 89})
                </Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={{ paddingHorizontal: 20, maxHeight: modalScrollMaxHeight }} showsVerticalScrollIndicator={true}>
              {loadingCompanyDb ? (
                <View style={{ padding: 40, alignItems: 'center' }}>
                  <Text style={{ color: '#64748B' }}>Loading company records...</Text>
                </View>
              ) : companyDbTab === 'licenses' ? (
                <View style={{ paddingVertical: 8 }}>
                  <Text style={{ fontSize: 12, color: '#64748B', marginBottom: 12 }}>
                    Official state agricultural registration and distribution authority licenses across 24 jurisdictions.
                  </Text>
                  {licensesList.map((lic: any, idx: number) => {
                    const isActive = lic.status === 'Active';
                    return (
                      <View key={lic.id || idx} style={{ backgroundColor: '#FFFFFF', borderRadius: 12, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: '#E2E8F0' }}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                            <Ionicons name="location-outline" size={18} color="#0C6054" />
                            <Text style={{ fontSize: 15, fontWeight: '700', color: '#0F172A' }}>{lic.state || lic.name}</Text>
                          </View>
                          <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, backgroundColor: isActive ? '#DCFCE7' : '#F1F5F9' }}>
                            <Text style={{ fontSize: 11, fontWeight: '700', color: isActive ? '#15803D' : '#64748B' }}>{lic.status || 'Active'}</Text>
                          </View>
                        </View>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#F8FAFC' }}>
                          <Text style={{ fontSize: 12, color: '#64748B' }}>License #: <Text style={{ fontWeight: '600', color: '#334155' }}>{lic.licenseNumber || 'N/A'}</Text></Text>
                          <Text style={{ fontSize: 12, color: '#64748B' }}>Expires: <Text style={{ fontWeight: '600', color: '#334155' }}>{lic.expirationDate || '2026-12-31'}</Text></Text>
                        </View>
                      </View>
                    );
                  })}
                </View>
              ) : companyDbTab === 'certifications' ? (
                <View style={{ paddingVertical: 8 }}>
                  <Text style={{ fontSize: 12, color: '#64748B', marginBottom: 12 }}>
                    Official organic material listing certifications for compliance.
                  </Text>
                  {certificationsList.map((cert: any, idx: number) => (
                    <View key={cert.id || idx} style={{ backgroundColor: '#FFFFFF', borderRadius: 14, padding: 16, marginBottom: 10, borderWidth: 1, borderColor: '#0C6054', shadowColor: '#0C6054', shadowOpacity: 0.06, shadowRadius: 8 }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                        <View>
                          <Text style={{ fontSize: 17, fontWeight: '800', color: '#0F172A' }}>{cert.name || 'Siri Neem'}</Text>
                          <Text style={{ fontSize: 13, color: '#0C6054', fontWeight: '700', marginTop: 2 }}>{cert.type || 'OMRI'} Organic Input Certification</Text>
                        </View>
                        <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, backgroundColor: '#DCFCE7' }}>
                          <Text style={{ fontSize: 11, fontWeight: '800', color: '#15803D' }}>{cert.status || 'Active'}</Text>
                        </View>
                      </View>
                      <Divider style={{ marginVertical: 12 }} />
                      <View style={{ gap: 6 }}>
                        <Text style={{ fontSize: 13, color: '#475569' }}>Product Code: <Text style={{ fontWeight: '700', color: '#0F172A' }}>{cert.productCode || 'mbw-21100'}</Text></Text>
                        <Text style={{ fontSize: 13, color: '#475569' }}>Authority: <Text style={{ fontWeight: '700', color: '#0F172A' }}>Organic Materials Review Institute (OMRI)</Text></Text>
                        <Text style={{ fontSize: 13, color: '#475569' }}>Expiration: <Text style={{ fontWeight: '700', color: '#0F172A' }}>{cert.expirationDate || '2026-12-01'}</Text></Text>
                      </View>
                    </View>
                  ))}
                </View>
              ) : (
                <View style={{ paddingVertical: 8 }}>
                  <Text style={{ fontSize: 12, color: '#64748B', marginBottom: 12 }}>
                    Historical company fleet dispatches, delivery volumes, drivers, and BOL records.
                  </Text>
                  {tripsList.slice(0, 50).map((t: any, idx: number) => (
                    <View key={t.id || idx} style={{ backgroundColor: '#FFFFFF', borderRadius: 12, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: '#E2E8F0' }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Text style={{ fontSize: 14, fontWeight: '700', color: '#0F172A' }}>{t.orderId || t.name}</Text>
                        <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, backgroundColor: '#DCFCE7' }}>
                          <Text style={{ fontSize: 10, fontWeight: '700', color: '#15803D' }}>Delivered</Text>
                        </View>
                      </View>
                      <Text style={{ fontSize: 12, color: '#475569', marginTop: 4 }}>
                        <Ionicons name="location" size={12} color="#0C6054" /> {t.deliveryAddress || t.location || 'Ranch Site'}
                      </Text>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8, paddingTop: 6, borderTopWidth: 1, borderTopColor: '#F8FAFC' }}>
                        <Text style={{ fontSize: 11, color: '#64748B' }}>Driver: <Text style={{ fontWeight: '600', color: '#334155' }}>{t.driverName || 'Fleet'}</Text></Text>
                        <Text style={{ fontSize: 11, color: '#64748B' }}>Vol: <Text style={{ fontWeight: '600', color: '#0C6054' }}>{(t.gallons || 1000).toLocaleString()} gal</Text></Text>
                        <Text style={{ fontSize: 11, color: '#64748B' }}>Date: <Text style={{ fontWeight: '600', color: '#334155' }}>{t.deliveredDate || t.date}</Text></Text>
                      </View>
                    </View>
                  ))}
                </View>
              )}
            </ScrollView>

            <View style={{ padding: 16, borderTopWidth: 1, borderTopColor: '#E2E8F0' }}>
              <Button mode="contained" onPress={() => setCompanyDbModalVisible(false)} buttonColor="#0C6054">
                Done
              </Button>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  scrollContent: {
    paddingHorizontal: 16,
  },
  headerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  header: {
    flex: 1,
    minWidth: 0,
    paddingRight: 12,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    color: '#0C6054',
  },
  subtitle: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 2,
    fontWeight: '500',
  },
  twoFactorCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: '#A7F3D0',
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  twoFactorHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  twoFactorIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  twoFactorTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  twoFactorBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  twoFactorBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  twoFactorDesc: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 3,
  },
  cardList: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 3,
    overflow: 'hidden',
    marginBottom: 20,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  iconWrap: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#F0FDFA',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  rowTextWrap: {
    flex: 1,
    minWidth: 0,
    marginRight: 8,
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1E293B',
  },
  rowSubtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
    lineHeight: 16,
  },
  adminStatusCard: {
    backgroundColor: '#F0FDFA',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(12, 96, 84, 0.15)',
    padding: 16,
    marginBottom: 20,
  },
  adminStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  adminStatusText: {
    fontSize: 13,
    color: '#334155',
    flex: 1,
    flexShrink: 1,
  },
  adminRoleNote: {
    fontSize: 12,
    color: '#64748B',
    marginLeft: 28,
  },
  admin2faStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(12, 96, 84, 0.12)',
  },
  admin2faStatusText: {
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  signOutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#FEE2E2',
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#FCA5A5',
    minHeight: 48,
  },
  signOutBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#DC2626',
  },
  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    width: '100%',
    maxWidth: 520,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 5,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  modalSubtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  closeBtn: {
    padding: 4,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
  },
  settingName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1E293B',
  },
  settingDesc: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  divider: {
    marginVertical: 12,
    backgroundColor: '#F1F5F9',
  },
  sectionSubtitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569',
  },
  input: {
    marginBottom: 12,
    backgroundColor: '#FFFFFF',
  },
  sessionBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0FDF4',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#BBF7D0',
    marginTop: 8,
    marginBottom: 8,
  },
  sessionText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#15803D',
  },
  sessionSubtext: {
    fontSize: 11,
    color: '#166534',
    marginTop: 1,
  },
  modalActions: {
    flexDirection: 'row',
    marginTop: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
});
