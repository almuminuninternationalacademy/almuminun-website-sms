import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

/// Design tokens and Material 3 theme matching Al-Muminun Design System v1.0.
class AppTheme {
  AppTheme._();

  // Official Brand Palette
  static const Color brandRoyalBlue = Color(0xFF1E3A8A);
  static const Color royalInteractive = Color(0xFF2563EB);
  static const Color navyDeep = Color(0xFF0F172A);
  static const Color skyUniform = Color(0xFF0284C7);
  static const Color skySubtle = Color(0xFFE0F2FE);
  static const Color canvasNeutral = Color(0xFFF8FAFC);
  static const Color cardSurface = Color(0xFFFFFFFF);
  static const Color borderNeutral = Color(0xFFE2E8F0);
  static const Color crestGold = Color(0xFFD97706);
  static const Color goldSurface = Color(0xFFFEF3C7);
  static const Color textMuted = Color(0xFF64748B);
  static const Color successGreen = Color(0xFF16A34A);
  static const Color errorRed = Color(0xFFDC2626);

  static ThemeData get lightTheme => themeForLocale(const Locale('en'));

  static ThemeData themeForLocale(Locale locale) {
    final isArabic = locale.languageCode == 'ar';
    final baseTextTheme = isArabic
        ? GoogleFonts.ibmPlexSansArabicTextTheme()
        : GoogleFonts.plusJakartaSansTextTheme();

    TextStyle fontBuilder({
      Color? color,
      double? fontSize,
      FontWeight? fontWeight,
    }) {
      return isArabic
          ? GoogleFonts.ibmPlexSansArabic(
              color: color,
              fontSize: fontSize,
              fontWeight: fontWeight,
            )
          : GoogleFonts.plusJakartaSans(
              color: color,
              fontSize: fontSize,
              fontWeight: fontWeight,
            );
    }

    return ThemeData(
      useMaterial3: true,
      colorScheme: ColorScheme.light(
        primary: brandRoyalBlue,
        onPrimary: Colors.white,
        primaryContainer: skySubtle,
        onPrimaryContainer: brandRoyalBlue,
        secondary: skyUniform,
        onSecondary: Colors.white,
        surface: cardSurface,
        onSurface: navyDeep,
        error: errorRed,
        onError: Colors.white,
      ),
      scaffoldBackgroundColor: canvasNeutral,
      textTheme: baseTextTheme.copyWith(
        headlineMedium: baseTextTheme.headlineMedium?.copyWith(
          color: navyDeep,
          fontWeight: FontWeight.w800,
          letterSpacing: -0.5,
        ),
        titleLarge: baseTextTheme.titleLarge?.copyWith(
          color: navyDeep,
          fontWeight: FontWeight.w700,
        ),
        titleMedium: baseTextTheme.titleMedium?.copyWith(
          color: navyDeep,
          fontWeight: FontWeight.w600,
        ),
        bodyMedium: baseTextTheme.bodyMedium?.copyWith(
          color: navyDeep,
        ),
        bodySmall: baseTextTheme.bodySmall?.copyWith(
          color: textMuted,
        ),
      ),
      appBarTheme: AppBarTheme(
        backgroundColor: brandRoyalBlue,
        foregroundColor: Colors.white,
        elevation: 0,
        centerTitle: false,
        titleTextStyle: fontBuilder(
          color: Colors.white,
          fontSize: 18,
          fontWeight: FontWeight.w700,
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: cardSurface,
        contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: borderNeutral),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: borderNeutral),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: royalInteractive, width: 2),
        ),
        errorBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: errorRed),
        ),
        focusedErrorBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: errorRed, width: 2),
        ),
        hintStyle: fontBuilder(
          color: textMuted,
          fontSize: 14,
        ),
        labelStyle: fontBuilder(
          color: navyDeep,
          fontSize: 14,
          fontWeight: FontWeight.w500,
        ),
      ),
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          backgroundColor: royalInteractive,
          foregroundColor: Colors.white,
          elevation: 0,
          padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 14),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(12),
          ),
          textStyle: fontBuilder(
            fontSize: 15,
            fontWeight: FontWeight.w700,
          ),
        ),
      ),
    );
  }
}

