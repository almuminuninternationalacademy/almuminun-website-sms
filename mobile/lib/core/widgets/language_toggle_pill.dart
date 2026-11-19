import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../l10n/l10n_ext.dart';
import '../providers/locale_provider.dart';
import '../theme/app_theme.dart';

/// Compact bilingual EN / عربي language switcher pill.
class LanguageTogglePill extends ConsumerWidget {
  final bool onDarkBackground;

  const LanguageTogglePill({
    super.key,
    this.onDarkBackground = true,
  });

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final locale = ref.watch(localeProvider);
    final isArabic = locale.languageCode == 'ar';
    final l10n = context.l10n;

    return Tooltip(
      message: l10n.switchLanguageTooltip,
      child: InkWell(
        onTap: () => ref.read(localeProvider.notifier).toggleLocale(),
        borderRadius: BorderRadius.circular(20),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
          decoration: BoxDecoration(
            color: onDarkBackground
                ? Colors.white.withValues(alpha: 0.14)
                : AppTheme.skySubtle,
            borderRadius: BorderRadius.circular(20),
            border: Border.all(
              color: onDarkBackground
                  ? Colors.white.withValues(alpha: 0.35)
                  : AppTheme.brandRoyalBlue.withValues(alpha: 0.25),
            ),
          ),
          child: Text(
            isArabic ? l10n.languageEnglish : l10n.languageArabic,
            style: context.appTextStyle(
              fontSize: 11,
              fontWeight: FontWeight.bold,
              color: onDarkBackground ? Colors.white : AppTheme.brandRoyalBlue,
            ),
          ),
        ),
      ),
    );
  }
}
