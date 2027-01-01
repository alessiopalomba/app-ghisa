package io.github.alessiopalomba.ghisa.controller.account;

import io.github.alessiopalomba.ghisa.controller.HevySyncController;
import io.github.alessiopalomba.ghisa.model.dto.account.AccountDataDto;
import io.github.alessiopalomba.ghisa.model.dto.account.ResetDto;
import io.github.alessiopalomba.ghisa.service.account.AccountService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.web.authentication.logout.SecurityContextLogoutHandler;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** The account of who is logged in. */
@RestController
@RequestMapping("/api/account")
public class AccountController {

    private final AccountService accounts;

    private final HevySyncController hevySync;

    public AccountController(AccountService accounts, HevySyncController hevySync) {
        this.accounts = accounts;
        this.hevySync = hevySync;
    }

    /** Whether there is any data at all. */
    @GetMapping("/data")
    public AccountDataDto data() {
        return accounts.data();
    }

    /** All the data of who is asking, as a JSON file to keep. */
    @GetMapping(path = "/export", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<String> export() {
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"ghisa-dati.json\"")
                .header(HttpHeaders.CACHE_CONTROL, "no-store")
                .body(accounts.export());
    }

    /** Starts over: all the data goes, the account stays. */
    @PostMapping(path = "/reset", consumes = MediaType.APPLICATION_JSON_VALUE)
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void reset(@RequestBody ResetDto request) {
        // A sync under way would write its restart point back after the reset, and the history would not return.
        hevySync.exclusively(() -> accounts.reset(request.confirm()));
    }

    /** Deletes the account and all its data, then ends this session. */
    @DeleteMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(HttpServletRequest request, HttpServletResponse response, Authentication authentication) {
        accounts.delete();
        new SecurityContextLogoutHandler().logout(request, response, authentication);
    }
}
