package io.github.alessiopalomba.ghisa.model.dto.profile;

/** A key just made: the only time its text exists outside the phone. */
public record NewHealthKeyDto(String key) {

    @Override
    public String toString() {
        return "NewHealthKeyDto[key=hidden]";
    }
}
