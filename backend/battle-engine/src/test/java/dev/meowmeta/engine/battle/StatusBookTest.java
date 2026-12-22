package dev.meowmeta.engine.battle;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import dev.meowmeta.engine.catalog.StatusType;
import java.util.Arrays;
import org.junit.jupiter.api.Test;

class StatusBookTest {
    @Test
    void gdd4_everyStatusStartsAtZeroStacks() {
        StatusBook book = new StatusBook();

        assertThat(Arrays.stream(StatusType.values()).map(book::stacks)).containsOnly(0);
    }

    @Test
    void gdd4_addingStacksReturnsTheNewTotalOfThatStatusOnly() {
        StatusBook book = new StatusBook();

        assertThat(book.add(StatusType.POISON, 2)).isEqualTo(2);
        assertThat(book.add(StatusType.POISON, 3)).isEqualTo(5);
        assertThat(book.stacks(StatusType.POISON)).isEqualTo(5);
        assertThat(book.stacks(StatusType.BURN)).isZero();
    }

    @Test
    void gdd4_removingTakesAtMostTheCurrentStacksAndReportsWhatWasRemoved() {
        StatusBook book = new StatusBook();
        book.add(StatusType.BLOCK, 4);

        assertThat(book.remove(StatusType.BLOCK, 3)).isEqualTo(3);
        assertThat(book.remove(StatusType.BLOCK, 9)).isEqualTo(1);
        assertThat(book.stacks(StatusType.BLOCK)).isZero();
    }

    @Test
    void p4_addingPastIntMaxThrowsInsteadOfWrappingAndKeepsTheOldTotal() {
        StatusBook book = new StatusBook();
        book.add(StatusType.HASTE, Integer.MAX_VALUE);

        assertThatThrownBy(() -> book.add(StatusType.HASTE, 1)).isInstanceOf(ArithmeticException.class);
        assertThat(book.stacks(StatusType.HASTE)).isEqualTo(Integer.MAX_VALUE);
    }

    @Test
    void p4_nonPositiveStackChangesAreRejected() {
        StatusBook book = new StatusBook();

        assertThatThrownBy(() -> book.add(StatusType.LUCK, 0)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> book.remove(StatusType.LUCK, -1)).isInstanceOf(IllegalArgumentException.class);
    }
}
