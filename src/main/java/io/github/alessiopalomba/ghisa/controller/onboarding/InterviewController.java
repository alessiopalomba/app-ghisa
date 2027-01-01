package io.github.alessiopalomba.ghisa.controller.onboarding;

import io.github.alessiopalomba.ghisa.model.dto.onboarding.InterviewDto;
import io.github.alessiopalomba.ghisa.service.onboarding.InterviewService;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** The coach interview of the signed-in user (ADR 0037): nothing is written before this. */
@RestController
@RequestMapping("/api/interview")
public class InterviewController {

    private final InterviewService service;

    public InterviewController(InterviewService service) {
        this.service = service;
    }

    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE)
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void confirm(@RequestBody InterviewDto interview) {
        service.confirm(interview);
    }
}
