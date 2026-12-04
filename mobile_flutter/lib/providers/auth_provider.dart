import 'package:flutter/foundation.dart';
import '../models/user_model.dart';
import '../services/api_client.dart';

class AuthProvider extends ChangeNotifier {
  AppUser? _user;
  Map<String, dynamic>? _profileStats;
  bool _isInitializing = true;
  bool _isLoading = false;
  String? _error;

  AppUser? get user => _user;
  Map<String, dynamic>? get profileStats => _profileStats;
  bool get isInitializing => _isInitializing;
  bool get isLoading => _isLoading;
  bool get isAuthenticated => _user != null;
  String? get error => _error;

  Future<void> checkSession() async {
    _isInitializing = true;
    _error = null;
    notifyListeners();

    try {
      final sessionRes = await ApiClient.instance.get('/api/auth/get-session');
      if (sessionRes is Map<String, dynamic> && sessionRes['user'] != null) {
        final sessionUser = sessionRes['user'] as Map<String, dynamic>;
        _user = AppUser.fromJson(sessionUser);
        await refreshProfile(silent: true);
      } else {
        _user = null;
      }
    } catch (_) {
      _user = null;
    } finally {
      _isInitializing = false;
      notifyListeners();
    }
  }

  Future<bool> signIn(String username, String password) async {
    _isLoading = true;
    _error = null;
    notifyListeners();

    try {
      final res = await ApiClient.instance.post(
        '/api/auth/sign-in/username',
        data: {
          'username': username.trim(),
          'password': password,
        },
      );

      if (res is Map<String, dynamic> && res['user'] != null) {
        _user = AppUser.fromJson(res['user'] as Map<String, dynamic>);
        _isLoading = false;
        notifyListeners();
        refreshProfile();
        return true;
      }

      // Fallback check session
      await checkSession();
      if (_user == null) {
        _error = 'Invalid username or password.';
      }
      _isLoading = false;
      notifyListeners();
      return _user != null;
    } on ApiException catch (e) {
      _error = e.message;
      _isLoading = false;
      notifyListeners();
      return false;
    } catch (e) {
      _error = e.toString();
      _isLoading = false;
      notifyListeners();
      return false;
    }
  }

  Future<void> refreshProfile({bool silent = false}) async {
    try {
      final res = await ApiClient.instance.get('/api/users/profile');
      if (res is Map<String, dynamic>) {
        if (res['user'] is Map<String, dynamic>) {
          _user = AppUser.fromJson(res['user'] as Map<String, dynamic>);
        }
        if (res['stats'] is Map<String, dynamic>) {
          _profileStats = res['stats'] as Map<String, dynamic>;
        }
        if (!silent) notifyListeners();
      }
    } catch (_) {}
  }

  Future<String?> updateProfile({
    String? name,
    String? phoneNumber,
    String? email,
    String? currentPassword,
    String? newPassword,
    String? image,
  }) async {
    try {
      final body = <String, dynamic>{};
      if (name != null) body['name'] = name;
      if (phoneNumber != null) body['phoneNumber'] = phoneNumber;
      if (email != null) body['email'] = email;
      if (currentPassword != null && currentPassword.isNotEmpty) {
        body['currentPassword'] = currentPassword;
      }
      if (newPassword != null && newPassword.isNotEmpty) {
        body['newPassword'] = newPassword;
      }
      if (image != null) body['image'] = image;

      final res = await ApiClient.instance.put('/api/users/profile', data: body);
      if (res is Map<String, dynamic> && res['user'] is Map<String, dynamic>) {
        _user = AppUser.fromJson(res['user'] as Map<String, dynamic>);
        notifyListeners();
      }
      return null;
    } on ApiException catch (e) {
      return e.message;
    } catch (e) {
      return e.toString();
    }
  }

  Future<void> signOut() async {
    try {
      await ApiClient.instance.post('/api/auth/sign-out', data: {});
    } catch (_) {}
    await ApiClient.instance.clearCookies();
    _user = null;
    _profileStats = null;
    notifyListeners();
  }
}

