package dev.meowmeta.server.run;
/** GDD 1.2 gold credited on entering the current Round, before {@code SHOP_START}; {@code RoundIncome} in the API contract. */
public record RoundIncome(int base, int interest, int streak) {
    public RoundIncome {
        if (base < 0 || interest < 0 || streak < 0) {
            throw new IllegalArgumentException("round income parts must be non-negative: " + base + "/" + interest + "/" + streak);
        }
    }
    public int total() {
        return base + interest + streak;
    }
}
