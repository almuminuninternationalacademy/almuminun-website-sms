import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import '../../l10n/app_localizations.dart';

/// Convenience localization & bilingual typography helpers.
extension L10nContextExt on BuildContext {
  AppLocalizations get l10n => AppLocalizations.of(this);

  bool get isArabic => Localizations.localeOf(this).languageCode == 'ar';

  TextStyle appTextStyle({
    double? fontSize,
    FontWeight? fontWeight,
    Color? color,
    double? height,
    double? letterSpacing,
    TextDecoration? decoration,
  }) {
    return isArabic
        ? GoogleFonts.ibmPlexSansArabic(
            fontSize: fontSize,
            fontWeight: fontWeight,
            color: color,
            height: height,
            decoration: decoration,
          )
        : GoogleFonts.plusJakartaSans(
            fontSize: fontSize,
            fontWeight: fontWeight,
            color: color,
            height: height,
            letterSpacing: letterSpacing,
            decoration: decoration,
          );
  }
}
