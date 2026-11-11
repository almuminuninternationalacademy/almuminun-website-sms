import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../config/supabase_config.dart';

/// Secure local storage implementation for Supabase session persistence
/// backed by FlutterSecureStorage (Keychain on iOS, Keystore/EncryptedSharedPreferences on Android).
class SecureLocalStorage extends LocalStorage {
  SecureLocalStorage({
    FlutterSecureStorage? storage,
    this.sessionKey = SupabaseConfig.sessionKey,
  }) : _storage = storage ??
            const FlutterSecureStorage(
              aOptions: AndroidOptions(encryptedSharedPreferences: true),
              iOptions: IOSOptions(accessibility: KeychainAccessibility.first_unlock),
            );

  final FlutterSecureStorage _storage;
  final String sessionKey;

  @override
  Future<void> initialize() async {}

  @override
  Future<bool> hasAccessToken() async {
    final value = await _storage.read(key: sessionKey);
    return value != null && value.isNotEmpty;
  }

  @override
  Future<String?> accessToken() async {
    return _storage.read(key: sessionKey);
  }

  @override
  Future<void> removePersistedSession() async {
    await _storage.delete(key: sessionKey);
  }

  @override
  Future<void> persistSession(String persistSessionString) async {
    await _storage.write(key: sessionKey, value: persistSessionString);
  }

  /// Delete all stored credentials and sessions.
  Future<void> clearAll() async {
    await _storage.deleteAll();
  }
}

