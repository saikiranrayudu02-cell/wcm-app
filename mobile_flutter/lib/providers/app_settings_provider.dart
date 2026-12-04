import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../config/app_config.dart';
import '../services/api_client.dart';

class AppSettingsProvider extends ChangeNotifier {
  String _lang = 'en';
  ThemeMode _themeMode = ThemeMode.light;
  String _baseUrl = AppConfig.defaultBaseUrl;

  String get lang => _lang;
  ThemeMode get themeMode => _themeMode;
  String get baseUrl => _baseUrl;

  Future<void> load() async {
    final prefs = await SharedPreferences.getInstance();
    _lang = prefs.getString('wcm_lang') ?? 'en';
    final themeStr = prefs.getString('wcm_theme') ?? 'light';
    _themeMode = themeStr == 'dark' ? ThemeMode.dark : ThemeMode.light;
    _baseUrl = AppConfig.baseUrl;
    notifyListeners();
  }

  Future<void> setLang(String newLang) async {
    _lang = newLang;
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString('wcm_lang', newLang);
    notifyListeners();
  }

  Future<void> toggleTheme() async {
    _themeMode =
        _themeMode == ThemeMode.dark ? ThemeMode.light : ThemeMode.dark;
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(
      'wcm_theme',
      _themeMode == ThemeMode.dark ? 'dark' : 'light',
    );
    notifyListeners();
  }

  Future<void> setBaseUrl(String url) async {
    await AppConfig.setBaseUrl(url);
    _baseUrl = AppConfig.baseUrl;
    ApiClient.instance.updateBaseUrl(_baseUrl);
    notifyListeners();
  }
}

