/// Formatting utilities for OpenClub mobile app.

String toTitleCase(String? text) {
  if (text == null || text.trim().isEmpty) return '';
  final trimmed = text.trim();
  const preservedAcronyms = {
    'PGA', 'USGA', 'LPGA', 'GHIN', 'WHS', 'DP', 'OWGR', 'UK', 'USA', 'USD', 'NGN', 'EUR', 'GBP', 'R&A'
  };
  const romanNumerals = {
    'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX'
  };
  const minorWords = {
    'a', 'an', 'the', 'and', 'but', 'or', 'nor', 'for', 'yet', 'so', 'at', 'by', 'in', 'of', 'on', 'to', 'up', 'via', 'with'
  };

  String capitalizeWord(String word) {
    if (word.isEmpty) return '';
    final upper = word.toUpperCase();
    if (preservedAcronyms.contains(upper)) return upper;
    if (romanNumerals.contains(upper)) return upper;

    final ordinalMatch = RegExp(r'^(\d+)(st|nd|rd|th)$', caseSensitive: false).firstMatch(word);
    if (ordinalMatch != null) {
      return '${ordinalMatch.group(1)}${ordinalMatch.group(2)!.toLowerCase()}';
    }

    if (word.contains("'")) {
      return word.split("'").map((part) {
        if (part.toLowerCase() == 's') return 's';
        return part.isEmpty ? '' : '${part[0].toUpperCase()}${part.substring(1).toLowerCase()}';
      }).join("'");
    }

    if (word.contains('-')) {
      return word.split('-').map(capitalizeWord).join('-');
    }

    return '${word[0].toUpperCase()}${word.substring(1).toLowerCase()}';
  }

  final words = trimmed.split(RegExp(r'\s+'));
  final total = words.length;

  return words.asMap().entries.map((entry) {
    final idx = entry.key;
    final word = entry.value;
    final lower = word.toLowerCase();
    if (idx > 0 && idx < total - 1 && minorWords.contains(lower)) {
      return lower;
    }
    return capitalizeWord(word);
  }).join(' ');
}

const Map<String, String> currencySymbols = {
  'NGN': '₦',
  'USD': '\$',
  'EUR': '€',
  'GBP': '£',
  'ZAR': 'R',
  'GHS': 'GH₵',
  'KES': 'KSh',
  'CAD': 'CA\$',
  'AUD': 'A\$',
  'AED': 'AED ',
  'JPY': '¥',
  'INR': '₹',
  'CNY': '¥',
  'CHF': 'CHF ',
  'NZD': 'NZ\$',
  'SGD': 'SG\$',
};

String getCurrencySymbol(String? currency) {
  if (currency == null || currency.trim().isEmpty) return '₦';
  final code = currency.trim().toUpperCase();
  return currencySymbols[code] ?? '$code ';
}

String formatTournamentFee(dynamic rawFee, {String? currency, bool requiresPayment = true}) {
  if (!requiresPayment || rawFee == null) return 'Free';
  final str = rawFee.toString().trim();
  if (str == '0' || str == '0.00' || str.isEmpty) return 'Free';
  final numValue = double.tryParse(str.replaceAll(RegExp(r'[^0-9.]'), ''));
  if (numValue == null || numValue <= 0) return 'Free';

  final symbol = getCurrencySymbol(currency);
  final formattedNumber = numValue % 1 == 0
      ? _formatWithCommas(numValue.toInt())
      : _formatWithDecimals(numValue);
  return '$symbol$formattedNumber';
}

String _formatWithCommas(int value) {
  return value.toString().replaceAllMapped(
    RegExp(r'(\d{1,3})(?=(\d{3})+(?!\d))'),
    (Match m) => '${m[1]},',
  );
}

String _formatWithDecimals(double value) {
  final parts = value.toStringAsFixed(2).split('.');
  final intPart = int.parse(parts[0]);
  return '${_formatWithCommas(intPart)}.${parts[1]}';
}

String getOrdinalSuffix(int day) {
  final abs = day.abs();
  final rem100 = abs % 100;
  if (rem100 >= 11 && rem100 <= 13) return 'th';
  final rem10 = abs % 10;
  switch (rem10) {
    case 1: return 'st';
    case 2: return 'nd';
    case 3: return 'rd';
    default: return 'th';
  }
}

String formatDateWithOrdinal(dynamic dateInput) {
  if (dateInput == null) return '';
  final str = dateInput.toString().trim();
  if (str.isEmpty || str.toLowerCase() == 'open' || str.toLowerCase() == 'tbd') return str;

  final isoMatch = RegExp(r'^(\d{4})-(\d{1,2})-(\d{1,2})').firstMatch(str);
  if (isoMatch != null) {
    final y = isoMatch.group(1)!;
    final m = int.tryParse(isoMatch.group(2)!) ?? 1;
    final d = int.tryParse(isoMatch.group(3)!) ?? 1;
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    final monthStr = (m >= 1 && m <= 12) ? months[m - 1] : 'Jan';
    return '$monthStr $d${getOrdinalSuffix(d)}, $y';
  }

  final parsed = DateTime.tryParse(str);
  if (parsed != null) {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    final m = months[parsed.month - 1];
    final d = parsed.day;
    return '$m $d${getOrdinalSuffix(d)}, ${parsed.year}';
  }

  return str;
}

/// Formats a golf Handicap Index to the World Handicap System (WHS) standard
/// of 1 decimal place (e.g. `12.0`, `0.0`, `+2.4`), never 2 decimals (`12.00`).
String formatHandicap(dynamic value, {String fallback = '0.0'}) {
  if (value == null) return fallback;
  final raw = value.toString().trim();
  if (raw.isEmpty || raw == '—' || raw == '-') return fallback;
  final hasExplicitPlus = raw.startsWith('+');
  final cleaned = raw.replaceAll(RegExp(r'[^0-9.\-]'), '');
  final numVal = double.tryParse(cleaned);
  if (numVal == null || numVal.isNaN || !numVal.isFinite) return fallback;
  if (hasExplicitPlus || numVal < 0) {
    final absVal = numVal.abs();
    return absVal == 0 ? '0.0' : '+${absVal.toStringAsFixed(1)}';
  }
  return numVal.toStringAsFixed(1);
}

/// Returns true if the player map represents a Professional Golfer.
bool isProGolfer(Map<String, dynamic>? user) {
  if (user == null) return false;
  if (user['isPro'] == true) return true;
  final cls = (user['classification'] ?? user['category'] ?? '').toString().trim().toUpperCase();
  return cls == 'PROFESSIONAL' || cls == 'PRO';
}

/// Prepends `PRO. ` to a golfer's name when they are a Professional Golfer.
String formatPlayerName(String? name, Map<String, dynamic>? user) {
  final clean = (name ?? '').trim();
  if (clean.isEmpty) return '';
  if (!isProGolfer(user)) return clean;
  if (RegExp(r'^pro\.\s*', caseSensitive: false).hasMatch(clean)) return clean;
  return 'PRO. $clean';
}



