import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:supabase_flutter/supabase_flutter.dart';
import 'core/config/supabase_config.dart';
import 'core/database/hive_service.dart';
import 'core/router/app_router.dart';
import 'core/services/secure_storage_service.dart';
import 'core/theme/app_theme.dart';
import 'features/auth/providers/auth_notifier.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();

  // Initialize Supabase with hardware-encrypted SecureLocalStorage
  await Supabase.initialize(
    url: SupabaseConfig.url,
    publishableKey: SupabaseConfig.anonKey,
    authOptions: FlutterAuthClientOptions(
      localStorage: SecureLocalStorage(),
    ),
  );

  // Initialize Hive offline storage and register typed adapters
  await HiveService.init();

  runApp(
    const ProviderScope(
      child: AlmuminunMobileApp(),
    ),
  );
}

/// Root application widget.
class AlmuminunMobileApp extends ConsumerStatefulWidget {
  const AlmuminunMobileApp({super.key});

  @override
  ConsumerState<AlmuminunMobileApp> createState() => _AlmuminunMobileAppState();
}

class _AlmuminunMobileAppState extends ConsumerState<AlmuminunMobileApp> {
  @override
  void initState() {
    super.initState();
    // Silently restore session on application launch
    WidgetsBinding.instance.addPostFrameCallback((_) {
      ref.read(authNotifierProvider.notifier).restoreSession();
    });
  }

  @override
  Widget build(BuildContext context) {
    final router = ref.watch(appRouterProvider);

    return MaterialApp.router(
      title: 'Al-Mu’minun Teacher',
      debugShowCheckedModeBanner: false,
      theme: AppTheme.lightTheme,
      routerConfig: router,
    );
  }
}
