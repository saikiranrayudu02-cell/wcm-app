import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:provider/provider.dart';
import 'package:wcm_outreach_mobile/l10n/translations.dart';
import 'package:wcm_outreach_mobile/models/user_model.dart';
import 'package:wcm_outreach_mobile/providers/app_settings_provider.dart';
import 'package:wcm_outreach_mobile/providers/auth_provider.dart';
import 'package:wcm_outreach_mobile/screens/login_screen.dart';
import 'package:wcm_outreach_mobile/theme/app_theme.dart';

void main() {
  test('Translations and role formatting work for en, hi, te', () {
    expect(AppTranslations.t('Dashboard', 'en'), 'Dashboard');
    expect(AppTranslations.t('Dashboard', 'te'), 'డాష్‌బోర్డ్');
    expect(AppTranslations.t('Dashboard', 'hi'), 'डैशबोर्ड');
    expect(AppTranslations.formatRoleName('ZONE_LEADER'), 'Zonal Leader');
    expect(AppTranslations.formatRoleBadge('ZONE_LEADER'), 'ZONAL LEADER');
  });

  test('AppUser parses JSON payload properly', () {
    final user = AppUser.fromJson({
      'id': 'u1',
      'username': 'coordinator',
      'name': 'Rajesh',
      'role': 'COORDINATOR',
      'state': 'Andhra Pradesh',
      'zone': 'Zone 3',
    });
    expect(user.role, UserRole.coordinator);
    expect(user.name, 'Rajesh');
    expect(user.state, 'Andhra Pradesh');
  });

  testWidgets('LoginScreen renders sign in controls and demo accounts',
      (tester) async {
    await tester.pumpWidget(
      MultiProvider(
        providers: [
          ChangeNotifierProvider(create: (_) => AppSettingsProvider()),
          ChangeNotifierProvider(create: (_) => AuthProvider()),
        ],
        child: MaterialApp(
          theme: AppTheme.lightTheme,
          home: const LoginScreen(),
        ),
      ),
    );

    expect(find.text('WCM Ministry'), findsOneWidget);
    expect(find.text('Sign In'), findsWidgets);
    expect(find.text('Quick Demo Accounts'), findsOneWidget);
    expect(find.text('Admin'), findsOneWidget);
    expect(find.text('Coordinator'), findsOneWidget);
  });
}
