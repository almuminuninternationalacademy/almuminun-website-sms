import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import '../l10n/l10n_ext.dart';
import '../theme/app_theme.dart';

/// Shared banner shown when one or more local records were terminally rejected
/// because the academic term was published/locked on the server.
class TerminalRejectedBanner extends StatelessWidget {
  final String itemLabel;
  final int rejectedCount;

  const TerminalRejectedBanner({
    super.key,
    required this.itemLabel,
    required this.rejectedCount,
  });

  @override
  Widget build(BuildContext context) {
    if (rejectedCount <= 0) return const SizedBox.shrink();
    final l10n = context.l10n;

    return Container(
      margin: const EdgeInsetsDirectional.fromSTEB(16, 12, 16, 0),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: AppTheme.errorRed.withValues(alpha: 0.08),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppTheme.errorRed.withValues(alpha: 0.35)),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Icon(LucideIcons.ban, size: 18, color: AppTheme.errorRed),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  l10n.rejectedTermLockedCount(rejectedCount),
                  style: context.appTextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.bold,
                    color: AppTheme.errorRed,
                  ),
                ),
                const SizedBox(height: 3),
                Text(
                  l10n.termLockedBannerMessage(itemLabel),
                  style: context.appTextStyle(
                    fontSize: 11,
                    color: AppTheme.errorRed,
                    height: 1.35,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
