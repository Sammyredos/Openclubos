# Public Web Coach Booking Page — Functional Requirements (For UX Pilot)

> **Product**: OpenClubOS (OpenClub Golf)  
> **Route**: `/coach/[id]`  
> **Platform**: Responsive Public Web (Desktop & Mobile Browser)  
> **Note for Designer / UX Pilot**: This document defines **what the page needs to do and display**, not how it should look. You have full creative freedom over layout, visual hierarchy, typography, colors, and component styling.

---

## 1. Purpose & User Goal
Verified Club Pros share their personal OpenClubOS web link on WhatsApp, Instagram, email, or their golf club website. When a golfer clicks the link in any browser (desktop or mobile), they should be able to:
1. Trust the coach's credentials and read verified reviews.
2. Browse and pick a coaching service (single lesson, group clinic, or multi-lesson pack).
3. See real-time available dates and time slots synced with the coach's calendar.
4. Book and pay online (or reserve a Pay Onsite lesson) in under a minute — even if they don't have the mobile app installed yet.

---

## 2. Required Page Content & Data

### A. Navigation / Page-Level Actions
- **Brand Home Link**: OpenClub Golf logo/name linking back to the main site.
- **Share Coach Profile**: Copies or triggers native sharing for the coach's public booking URL.
- **Open in App**: Deep-link option for golfers who already have the OpenClub mobile app installed.

### B. Coach Profile Information
- **Coach Identity**: Profile photo (with initials fallback), full name, and **Verified Club Pro** indicator.
- **Club Affiliation**: Home golf club name, city, and state.
- **Credibility Metrics**:
  - Years of coaching experience (e.g., `8+ yrs experience`).
  - Average star rating and total verified review count (e.g., `4.9 (24 reviews)`).
- **Coaching Bio**: Short paragraph describing the coach's teaching philosophy and background.
- **Specialties**: List of golf coaching areas the coach teaches (from 12 possible categories: *Full Swing, Short Game, Putting, Bunker Play, Playing Lesson, Course Management, Swing Analysis, Beginners, Juniors, Mental Game, Golf Fitness, Club Fitting*).

### C. Coaching Services List (Selectable)
Each active service offered by the coach must clearly communicate:
- **Service Title** (e.g., *1-on-1 Swing Assessment*, *5-Lesson Complete Game Pack*).
- **Golf Category** (e.g., *Full Swing*, *Short Game*).
- **Lesson Duration** (e.g., *60 min*, *1 hr 30 min*).
- **Price & Currency** (e.g., `₦45,000`).
- **Format / Capacity**: Private 1-on-1 (`maxPlayers = 1`) vs. Group session (`Up to N players`).
- **Single vs. Multi-Lesson Pack**: Clearly indicate when a service includes multiple sessions (e.g., `5-Lesson Pack` where 1st session is booked now and remaining credits are redeemed later).
- **Payment Type**: **Pay Online (in Advance)** vs. **Pay Onsite (Cash / POS at the club)**.
- **Optional Service Description**: Short summary of what the golfer will learn or bring.

### D. Live Scheduling & Booking Controls
- **Date Picker**: Shows upcoming bookable dates (e.g., next 14–30 days) and clearly disables/marks dates when the coach is unavailable or has blocked Days Off.
- **Live Time Slots**: Dynamically loads open slots for the chosen service and date. For group lessons, can indicate remaining spots if partially booked.
- **Notes for Coach (Optional)**: Short free-text field where the golfer can mention goals (e.g., *"Working on my driver slice"*).
- **Booking Summary & Primary Action**:
  - Shows selected service, date, time, and fee.
  - Primary CTA adapts to payment type: **"Book & Pay · {Amount}"** (Pay Online) or **"Book Lesson · {Amount} (Onsite)"** (Pay Onsite).
  - If the visitor is already signed in, show which account email they are booking under.

### E. Verified Golfer Reviews
- List of verified reviews from golfers who completed a lesson with this coach:
  - Golfer name
  - Star rating (1 to 5 stars)
  - Written review comment (if provided)

---

## 3. Required Interactive Flows & States

1. **Unauthenticated Visitor Flow (Sign In / Quick Sign-Up)**:
   - Visitors can browse the coach, pick a service, and choose a date & time **without** logging in first.
   - When they click the Book CTA while logged out, prompt them to either **Sign In** (email + password) or **Create a Golfer Account** (full name, email, optional phone, password) without losing their selected service, date, or time slot.
   - Once authenticated, immediately proceed with creating the booking.

2. **Payment Step (Pay Online vs. Pay Onsite)**:
   - **Pay Online**: After creating the booking, transition smoothly to Paystack checkout (and handle returning to the page to verify payment).
   - **Pay Onsite**: Immediately confirm the booking without requiring online payment.

3. **Booking Confirmation State**:
   - Displays a clear confirmation with:
     - Unique **Booking Code** (e.g., `OC-PRO-4821`) with a copy button.
     - Coach name, service title, date & time, golf club, and total amount.
     - Next-step actions: **View in My Lessons** and **Book Another Lesson**.

4. **Edge & Empty States**:
   - **Loading state** while fetching coach profile or checking live time slots.
   - **No slots available** on the chosen date (prompting the golfer to pick another day).
   - **No active services** published by the coach yet.
   - **Coach unavailable / not found** state with a link back to OpenClub Golf.
   - **Schedule conflict / error feedback** if a slot was just taken or clashes with another booking.
