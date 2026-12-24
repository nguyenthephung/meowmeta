package dev.meowmeta.engine.battle;

import static org.assertj.core.api.Assertions.assertThat;

import dev.meowmeta.engine.catalog.Permille;
import dev.meowmeta.engine.catalog.StatusType;
import org.junit.jupiter.api.Test;

class SpeedTest {
    @Test
    void gdd4_withoutHasteOrColdTheSpeedIsNeutral() {
        assertThat(Speed.of(new StatusBook())).isEqualTo(new Permille(1_000));
    }

    @Test
    void gdd4_hasteAddsTwentyPermillePerStack() {
        assertThat(Speed.of(book(StatusType.HASTE, 5))).isEqualTo(new Permille(1_100));
    }

    @Test
    void gdd4_coldSubtractsTwentyPermillePerStackFromTheNetWithHaste() {
        StatusBook book = book(StatusType.COLD, 5);
        book.add(StatusType.HASTE, 3);

        assertThat(Speed.of(book)).isEqualTo(new Permille(960));
    }

    @Test
    void gdd4_coldFloorsTheNetSpeedAtTwoHundredFiftyPermille() {
        StatusBook book = book(StatusType.COLD, 100);
        book.add(StatusType.HASTE, 10);

        assertThat(Speed.of(book)).isEqualTo(new Permille(250));
    }

    @Test
    void gdd4_hasteCapsTheNetSpeedAtThreeThousandPermille() {
        assertThat(Speed.of(book(StatusType.HASTE, 101))).isEqualTo(new Permille(3_000));
        assertThat(Speed.of(book(StatusType.HASTE, Integer.MAX_VALUE))).isEqualTo(new Permille(3_000));
    }

    private static StatusBook book(StatusType status, int stacks) {
        StatusBook book = new StatusBook();
        book.add(status, stacks);
        return book;
    }
}
