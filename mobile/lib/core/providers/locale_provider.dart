import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:hive/hive.dart';

/// Hive box name for lightweight persisted UI preferences (locale, etc.).
const String appSettingsBoxName = 'app_settings_box';
const String _localePrefKey = 'preferred_locale';

/// Manages the active application [Locale] ('en' or 'ar').
///
/// Persists the teacher's language selection in Hive when [appSettingsBoxName]
/// is open, and degrades gracefully to in-memory state in isolated widget tests.
class LocaleNotifier extends StateNotifier<Locale> {
  LocaleNotifier([Locale? initialLocale])
      : super(initialLocale ?? _readInitialLocale());

  static Locale _readInitialLocale() {
    try {
      if (Hive.isBoxOpen(appSettingsBoxName)) {
        final box = Hive.box<dynamic>(appSettingsBoxName);
        final code = box.get(_localePrefKey) as String?;
        if (code == 'ar') return const Locale('ar');
        if (code == 'en') return const Locale('en');
      }
    } catch (_) {
      // Safe fallback in test environments without Hive
    }
    return const Locale('en');
  }

  Future<void> setLocale(Locale locale) async {
    if (locale.languageCode != 'en' && locale.languageCode != 'ar') return;
    state = locale;
    try {
      if (Hive.isBoxOpen(appSettingsBoxName)) {
        await Hive.box<dynamic>(appSettingsBoxName)
            .put(_localePrefKey, locale.languageCode);
      }
    } catch (_) {
      // Ignore persistence errors in isolated tests
    }
  }

  Future<void> toggleLocale() async {
    final next = state.languageCode == 'ar'
        ? const Locale('en')
        : const Locale('ar');
    await setLocale(next);
  }
}

final localeProvider = StateNotifierProvider<LocaleNotifier, Locale>((ref) {
  return LocaleNotifier();
});
