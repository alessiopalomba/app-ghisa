package io.github.alessiopalomba.ghisa.controller.profile;

import io.github.alessiopalomba.ghisa.model.dto.profile.InjuryDto;
import io.github.alessiopalomba.ghisa.model.dto.profile.InjuryInputDto;
import io.github.alessiopalomba.ghisa.service.profile.InjuryService;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * The user's injuries (ADR 0017). Writes only accept JSON: a page on another site cannot send that to us without a
 * CORS preflight, which we never grant. No delete: an injury that is over is marked RESOLVED.
 */
@RestController
@RequestMapping("/api/injuries")
public class InjuryController {

    private final InjuryService service;

    public InjuryController(InjuryService service) {
        this.service = service;
    }

    @GetMapping
    public List<InjuryDto> list() {
        return service.list();
    }

    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public InjuryDto create(@RequestBody InjuryInputDto input) {
        return service.create(input);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable UUID id) {
        service.delete(id);
    }

    @PutMapping(path = "/{id}", consumes = MediaType.APPLICATION_JSON_VALUE)
    public InjuryDto update(@PathVariable UUID id, @RequestBody InjuryInputDto input) {
        return service.update(id, input);
    }
}
