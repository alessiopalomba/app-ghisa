package io.github.alessiopalomba.ghisa.controller.profile;

import io.github.alessiopalomba.ghisa.model.dto.profile.AthleteProfileDto;
import io.github.alessiopalomba.ghisa.service.profile.ProfileService;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** The signed-in user's athlete profile (ADR 0026). Writes only accept JSON, like every write. */
@RestController
@RequestMapping("/api/profile")
public class ProfileController {

    private final ProfileService service;

    public ProfileController(ProfileService service) {
        this.service = service;
    }

    @GetMapping
    public AthleteProfileDto get() {
        return service.get();
    }

    @PutMapping(consumes = MediaType.APPLICATION_JSON_VALUE)
    public AthleteProfileDto save(@RequestBody AthleteProfileDto input) {
        return service.save(input);
    }

    @DeleteMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete() {
        service.delete();
    }
}
