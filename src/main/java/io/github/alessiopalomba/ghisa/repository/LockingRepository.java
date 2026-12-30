package io.github.alessiopalomba.ghisa.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.NoRepositoryBean;
import org.springframework.data.repository.query.Param;

/** A repository whose writers can queue on a key. */
@NoRepositoryBean
public interface LockingRepository<T, I> extends JpaRepository<T, I> {

    /** Waits for whoever holds the same key; freed at the end of the transaction. Works before the row exists. */
    @Query(
            value = "SELECT 1 FROM (SELECT pg_advisory_xact_lock(hashtextextended(:key, 0))) AS held",
            nativeQuery = true)
    int lock(@Param("key") String key);
}
