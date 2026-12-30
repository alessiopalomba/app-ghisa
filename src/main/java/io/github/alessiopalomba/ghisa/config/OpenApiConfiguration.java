package io.github.alessiopalomba.ghisa.config;

import com.fasterxml.jackson.annotation.JsonInclude;
import io.swagger.v3.oas.models.media.Schema;
import java.lang.reflect.RecordComponent;
import java.util.List;
import java.util.Set;
import org.jspecify.annotations.Nullable;
import org.springdoc.core.customizers.OpenApiCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * The web types are generated from the OpenAPI document, and springdoc alone calls every field of a record optional.
 * Jackson writes them all, {@code null} included: here each one becomes required, and nullable if the DTO says
 * {@code @Nullable}. A field left out of the JSON when null ({@code @JsonInclude}) stays optional.
 */
@Configuration
class OpenApiConfiguration {

    private static final String DTOS = "io.github.alessiopalomba.ghisa.model.dto.";

    @Bean
    OpenApiCustomizer recordFieldsCustomizer() {
        return openApi -> openApi.getComponents().getSchemas().forEach(OpenApiConfiguration::describe);
    }

    @SuppressWarnings("rawtypes") // the swagger model is raw
    private static void describe(String name, Schema schema) {
        for (RecordComponent field : fields(name)) {
            if (field.getAccessor().isAnnotationPresent(JsonInclude.class)) {
                continue;
            }
            schema.addRequiredItem(field.getName());
            if (field.getAnnotatedType().isAnnotationPresent(Nullable.class)) {
                Schema<?> value = (Schema<?>) schema.getProperties().get(field.getName());
                Schema<?> nothing = new Schema<>().types(Set.of("null"));
                schema.getProperties().put(field.getName(), new Schema<>().anyOf(List.of(value, nothing)));
            }
        }
    }

    private static RecordComponent[] fields(String schemaName) {
        try {
            return Class.forName(DTOS + schemaName).getRecordComponents();
        } catch (ClassNotFoundException e) {
            throw new IllegalStateException("Schema without a DTO of the same name: " + schemaName, e);
        }
    }
}
