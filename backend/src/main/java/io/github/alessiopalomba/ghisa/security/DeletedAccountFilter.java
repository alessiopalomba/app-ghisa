package io.github.alessiopalomba.ghisa.security;

import io.github.alessiopalomba.ghisa.service.account.AppUserService;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import java.io.IOException;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.locks.Lock;
import java.util.concurrent.locks.ReadWriteLock;
import java.util.concurrent.locks.ReentrantReadWriteLock;
import org.springframework.http.HttpMethod;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher;
import org.springframework.security.web.util.matcher.OrRequestMatcher;
import org.springframework.security.web.util.matcher.RequestMatcher;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * A session outlives the account it belongs to (another phone, another browser): once the account is deleted, such a
 * session is ended and the request goes on as anonymous. The deletion also waits for the requests of that person that
 * are running, so none of them can write a row back after it.
 */
class DeletedAccountFilter extends OncePerRequestFilter {

    private final AppUserService users;
    /** What erases the person's data: nothing of theirs may be written while it runs. */
    private final RequestMatcher deletion = new OrRequestMatcher(
            PathPatternRequestMatcher.withDefaults().matcher(HttpMethod.DELETE, "/api/account"),
            PathPatternRequestMatcher.withDefaults().matcher(HttpMethod.POST, "/api/account/reset"));
    // shortcut: in memory, so it holds for one backend only; with more, the writes must lock the account row.
    private final Map<UUID, ReadWriteLock> locks = new ConcurrentHashMap<>();

    DeletedAccountFilter(AppUserService users) {
        this.users = users;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !(authentication.getPrincipal() instanceof GhisaOidcUser person)) {
            chain.doFilter(request, response);
            return;
        }
        ReadWriteLock lock = locks.computeIfAbsent(person.userId(), id -> new ReentrantReadWriteLock());
        Lock held = deletion.matches(request) ? lock.writeLock() : lock.readLock();
        held.lock();
        try {
            if (!users.exists(person.userId())) {
                SecurityContextHolder.clearContext();
                HttpSession session = request.getSession(false);
                if (session != null) {
                    session.invalidate();
                }
            }
            chain.doFilter(request, response);
        } finally {
            held.unlock();
        }
    }
}
