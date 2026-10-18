# OpenclubOS Mobile Client

Native Flutter application for golf tournament competitors, markers, club members, and live tournament spectators.

---

## Technical Stack

- **Framework**: Flutter 3.x / Dart 3.x
- **State Management**: Flutter Riverpod (`flutter_riverpod`)
- **Networking**: Dio (`dio`) with interceptors for token refresh
- **Local Storage**: Hive (`hive`, `hive_flutter`) for offline score cache and profile data
- **Real-Time Leaderboard**: `socket_io_client`
- **Typography**: Google Fonts (Plus Jakarta Sans, Outfit)
- **Platforms**: iOS, Android, and Web

---

## Screen Directory Layout

```text
lib/
├── models/             # Tournament, Score, Player, Grouping, and Wallet entities
├── providers/          # Riverpod state notifiers (auth, scores, tournaments, friends)
├── services/           # REST API client, WebSocket gateway, and local storage cache
├── widgets/            # Reusable components (back buttons, cards, skeletons, input fields)
└── screens/
    ├── splash_screen.dart              # Brand launch screen with emerald ball squircle emblem
    ├── hub_screen.dart                 # Competitor Home Hub (rounds, HCP card, playing now)
    ├── tournaments_screen.dart         # Tournament discovery feed with category filter pills
    ├── tournament_details_screen.dart  # Course specs, format, purse, registered players, rules
    ├── player_scorecard_screen.dart    # 18-hole scoring radar, GPS yardages, score entry
    ├── leaderboard_screen.dart         # Live tournament standings, gross/net rankings, cut lines
    ├── add_friends_screen.dart         # Contact sync and authentic golfer search
    ├── my_friends_screen.dart          # Verified friend network and QR code scanner
    └── auth/                           # Login, 4-step registration wizard, OTP verify, password reset
```

---

## Design System & Mobile Production Standards

All screens must strictly comply with the mobile rules defined in [.agents/AGENTS.md](file:///c:/Users/samue/Desktop/Openclubos/.agents/AGENTS.md):

1. **Screen Background Color**:
   - Must strictly use the daylight background: `const Color(0xFFF4F6F3)`.
   - Never use bright pure white or cool blue-grays for the overall scaffold background.
2. **Universal Capitalization Standard**:
   - All action buttons, CTAs, headings, and filter pills must use **Capitalized letters** (`Title Case`, e.g., `Join Tournament`, `Register Now`, `Apply Filters`).
   - Never use all-caps (`JOIN TOURNAMENT`) or all-lowercase.
3. **Replicated Tournament Back Button**:
   - Circular white pill button of **40×40px** (`width: 40, height: 40, shape: BoxShape.circle`) with thin slate border and subtle shadow.
   - Positioned at exactly **24px** horizontal gutter (`EdgeInsets.symmetric(horizontal: 24)`).
4. **Card Padding & Radius**:
   - Content cards use `rounded-2xl` (`BorderRadius.circular(16)`) and `16px` horizontal padding (`px-4`).
5. **Screen Skeleton Loaders**:
   - Never show generic circular progress spinners.
   - Always render destination structural skeleton loaders while content is resolving.

---

## Running the Application

```bash
# Get Flutter packages
flutter pub get

# Run on connected mobile device or simulator
flutter run

# Run on Chrome for local web testing
flutter run -d chrome

# Run tests
flutter test
```
