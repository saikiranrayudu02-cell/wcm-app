import 'package:shared_preferences/shared_preferences.dart';

class AppConfig {
  static const String defaultBaseUrl = 'https://wcm-outreach.vercel.app';
  static const String localEmulatorUrl = 'http://10.0.2.2:3000';
  static const String _baseUrlKey = 'wcm_api_base_url';

  static String _currentBaseUrl = defaultBaseUrl;

  static String get baseUrl => _currentBaseUrl;

  static Future<void> load() async {
    final prefs = await SharedPreferences.getInstance();
    final saved = prefs.getString(_baseUrlKey);
    if (saved != null && saved.trim().isNotEmpty) {
      _currentBaseUrl = _normalizeUrl(saved);
    }
  }

  static Future<void> setBaseUrl(String url) async {
    final normalized = _normalizeUrl(url);
    _currentBaseUrl = normalized;
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_baseUrlKey, normalized);
  }

  static String _normalizeUrl(String url) {
    var trimmed = url.trim();
    if (trimmed.endsWith('/')) {
      trimmed = trimmed.substring(0, trimmed.length - 1);
    }
    return trimmed;
  }

  static String resolveMediaUrl(String? path) {
    if (path == null || path.isEmpty) return '';
    if (path.startsWith('http://') || path.startsWith('https://')) {
      return path;
    }
    if (path.startsWith('/')) {
      return '$_currentBaseUrl$path';
    }
    return '$_currentBaseUrl/$path';
  }
}

