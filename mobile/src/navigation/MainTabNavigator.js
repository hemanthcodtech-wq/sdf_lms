import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
} from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, shadows } from '../theme/colors';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';

import { HomeScreen } from '../screens/home/HomeScreen';
import { CourseListScreen } from '../screens/courses/CourseListScreen';
import { MyLearningScreen } from '../screens/learning/MyLearningScreen';
import { WishlistScreen } from '../screens/wishlist/WishlistScreen';
import { ProfileScreen } from '../screens/profile/ProfileScreen';

const Tab = createBottomTabNavigator();

// Custom Fixed (Non-Scrollable) Bottom Tab Bar with Icon on Top & Label Below
const CustomTabBar = ({ state, descriptors, navigation }) => {
  const insets = useSafeAreaInsets();
  const { wishlist } = useAuth();
  const { t } = useLanguage();

  const getTabLabel = (routeName) => {
    switch (routeName) {
      case 'HomeTab': return t('home');
      case 'CoursesTab': return t('courses');
      case 'LearningTab': return t('myLearning');
      case 'WishlistTab': return t('wishlist');
      case 'ProfileTab': return t('profile');
      default: return routeName;
    }
  };

  const getIconName = (routeName, isFocused) => {
    switch (routeName) {
      case 'HomeTab':
        return isFocused ? 'home' : 'home-outline';
      case 'CoursesTab':
        return isFocused ? 'compass' : 'compass-outline';
      case 'LearningTab':
        return isFocused ? 'school' : 'school-outline';
      case 'WishlistTab':
        return isFocused ? 'heart' : 'heart-outline';
      case 'ProfileTab':
        return isFocused ? 'person' : 'person-outline';
      default:
        return 'ellipse-outline';
    }
  };

  // Ensure safe padding for Android 3-button/gesture bar, tablet landscape, & iOS home gestures
  const bottomPadding = insets.bottom > 0
    ? insets.bottom + (Platform.OS === 'android' ? 6 : 4)
    : (Platform.OS === 'android' ? 12 : (Platform.OS === 'web' ? 18 : 16));
  const leftPadding = Math.max(insets.left, 0);
  const rightPadding = Math.max(insets.right, 0);

  return (
    <View style={[styles.tabBarWrapper, { paddingBottom: bottomPadding, paddingLeft: leftPadding, paddingRight: rightPadding }]}>
      <View style={styles.tabRow}>
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const label = getTabLabel(route.name);

          const isFocused = state.index === index;
          const iconName = getIconName(route.name, isFocused);
          const badgeCount = route.name === 'WishlistTab' && wishlist.length > 0 ? wishlist.length : 0;

          const onPress = () => {
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });

            if (!isFocused && !event.defaultPrevented) {
              navigation.navigate(route.name);
            }
          };

          return (
            <TouchableOpacity
              key={route.key}
              accessibilityRole="button"
              accessibilityState={isFocused ? { selected: true } : {}}
              accessibilityLabel={options.tabBarAccessibilityLabel}
              testID={options.tabBarTestID}
              onPress={onPress}
              activeOpacity={0.7}
              style={styles.tabItem}
            >
              <View style={[styles.iconContainer, isFocused && styles.iconContainerActive]}>
                <Ionicons
                  name={iconName}
                  size={21}
                  color={isFocused ? colors.primaryDark : colors.textSecondary}
                />
                {badgeCount > 0 ? (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{badgeCount}</Text>
                  </View>
                ) : null}
              </View>

              <Text
                style={[
                  styles.tabLabel,
                  isFocused && styles.tabLabelActive,
                ]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.8}
              >
                {label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
};

export const MainTabNavigator = () => {
  const { t } = useLanguage();

  return (
    <Tab.Navigator
      backBehavior="history"
      tabBar={(props) => <CustomTabBar {...props} />}
      screenOptions={{
        headerShown: false,
      }}
    >
      <Tab.Screen
        name="HomeTab"
        component={HomeScreen}
        options={{ tabBarLabel: t('home') }}
      />
      <Tab.Screen
        name="CoursesTab"
        component={CourseListScreen}
        options={{ tabBarLabel: t('courses') }}
      />
      <Tab.Screen
        name="LearningTab"
        component={MyLearningScreen}
        options={{ tabBarLabel: t('myLearning') }}
      />
      <Tab.Screen
        name="WishlistTab"
        component={WishlistScreen}
        options={{ tabBarLabel: t('wishlist') }}
      />
      <Tab.Screen
        name="ProfileTab"
        component={ProfileScreen}
        options={{ tabBarLabel: t('profile') }}
      />
    </Tab.Navigator>
  );
};

const styles = StyleSheet.create({
  tabBarWrapper: {
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    paddingTop: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 12,
  },
  tabRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    paddingHorizontal: 4,
  },
  tabItem: {
    flex: 1,
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
    paddingHorizontal: 2,
    gap: 3,
  },
  iconContainer: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderRadius: 16,
    backgroundColor: 'transparent',
  },
  iconContainerActive: {
    backgroundColor: 'rgba(13, 92, 49, 0.12)',
  },
  badge: {
    position: 'absolute',
    top: 0,
    right: 6,
    backgroundColor: colors.secondary,
    borderRadius: 8,
    minWidth: 16,
    height: 16,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  badgeText: {
    color: '#ffffff',
    fontSize: 9,
    fontWeight: '800',
  },
  tabLabel: {
    fontSize: 10.5,
    fontWeight: '600',
    color: colors.textSecondary,
    textAlign: 'center',
  },
  tabLabelActive: {
    color: colors.primaryDark,
    fontWeight: '700',
  },
});
