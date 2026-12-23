package io.github.alessiopalomba.hevyinsights.utils;

import java.time.Duration;

/** Waits between retries. A seam so tests do not really sleep. */
@FunctionalInterface
public interface RetrySleeper {

    RetrySleeper REAL = Thread::sleep;

    void sleep(Duration duration) throws InterruptedException;
}
