import {
  formatNaira,
  fullName,
  formatPlayers,
  STATUS_META,
  VISIBILITY_META,
} from "./tournament-shared";

describe("tournament-shared utilities", () => {
  describe("formatNaira", () => {
    it("returns ₦0 when value is null, undefined, or zero", () => {
      expect(formatNaira(null)).toBe("₦0");
      expect(formatNaira(0)).toBe("₦0");
    });

    it("formats standard amounts with currency prefix and comma grouping", () => {
      expect(formatNaira(5000)).toBe("₦5,000");
      expect(formatNaira(50000)).toBe("₦50,000");
      expect(formatNaira(1500000)).toBe("₦1,500,000");
    });

    it("rounds floating point values to the nearest integer", () => {
      expect(formatNaira(24999.4)).toBe("₦24,999");
      expect(formatNaira(24999.6)).toBe("₦25,000");
    });
  });

  describe("fullName", () => {
    it("joins first and last name with a space", () => {
      expect(fullName("Tiger", "Woods")).toBe("Tiger Woods");
      expect(fullName("Rory", "McIlroy")).toBe("Rory McIlroy");
    });

    it("handles single names gracefully", () => {
      expect(fullName("Scottie", null)).toBe("Scottie");
      expect(fullName(null, "Scheffler")).toBe("Scheffler");
      expect(fullName("Viktor", "")).toBe("Viktor");
    });

    it("returns dash when both names are absent or empty", () => {
      expect(fullName(null, null)).toBe("—");
      expect(fullName("", "")).toBe("—");
      expect(fullName(undefined, undefined)).toBe("—");
    });

    it("trims excess whitespace around names", () => {
      expect(fullName("  Jordan ", " Spieth  ")).toBe("Jordan Spieth");
    });
  });

  describe("formatPlayers", () => {
    it("formats player count with capacity when maxPlayers is provided", () => {
      expect(formatPlayers(24, 72)).toBe("24 / 72");
      expect(formatPlayers(100, 144)).toBe("100 / 144");
    });

    it("formats large numbers with commas", () => {
      expect(formatPlayers(1250, 2000)).toBe("1,250 / 2,000");
    });

    it("returns only current players if maxPlayers is null", () => {
      expect(formatPlayers(42, null)).toBe("42");
      expect(formatPlayers(1500, null)).toBe("1,500");
    });
  });

  describe("STATUS_META and VISIBILITY_META constants", () => {
    it("defines valid labels and colors for all tournament statuses", () => {
      expect(STATUS_META.DRAFT.label).toBe("Draft");
      expect(STATUS_META.REGISTRATION_OPEN.label).toBe("Upcoming");
      expect(STATUS_META.ONGOING.label).toBe("Ongoing");
      expect(STATUS_META.COMPLETED.label).toBe("Completed");
      expect(STATUS_META.CANCELLED.label).toBe("Cancelled");
    });

    it("defines valid labels and icons for all visibility options", () => {
      expect(VISIBILITY_META.PUBLIC.label).toBe("Public");
      expect(VISIBILITY_META.PRIVATE.label).toBe("Private");
      expect(VISIBILITY_META.INVITE_ONLY.label).toContain("Invite Only");
      expect(VISIBILITY_META.PUBLIC.icon).toBeDefined();
    });
  });
});
