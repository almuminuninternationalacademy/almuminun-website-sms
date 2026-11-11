/// Supabase configuration constants for the Al-Muminun Mobile App.
/// Values can be overridden at compile time via --dart-define.
class SupabaseConfig {
  SupabaseConfig._();

  static const String url = String.fromEnvironment(
    'SUPABASE_URL',
    defaultValue: 'https://cnsmpfjisbhczpuwrsfo.supabase.co',
  );

  static const String anonKey = String.fromEnvironment(
    'SUPABASE_ANON_KEY',
    defaultValue:
        'sb_publishable_tQZFWYnsfV33iRr8gP-2lA_I6ktiGF0',
  );

  static const String sessionKey = 'almuminun_supabase_session';
}

