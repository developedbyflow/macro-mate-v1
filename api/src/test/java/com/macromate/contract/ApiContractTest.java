package com.macromate.contract;

import static org.assertj.core.api.Assertions.assertThat;

import com.macromate.ApiTest;
import io.swagger.v3.core.converter.AnnotatedType;
import io.swagger.v3.core.converter.ModelConverter;
import io.swagger.v3.core.converter.ModelConverterContext;
import io.swagger.v3.core.jackson.ModelResolver;
import io.swagger.v3.core.jackson.TypeNameResolver;
import io.swagger.v3.oas.models.media.Schema;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Iterator;
import java.util.List;
import java.util.Set;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.Test;
import org.springdoc.core.providers.ObjectMapperProvider;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

/**
 * The app's TypeScript types come from this description of the API. When a record changes, {@code pnpm --dir web gen:api}
 * writes the file again; until then this test fails.
 */
@Import(ApiContractTest.OpenApi.class)
class ApiContractTest extends ApiTest {
    private static final Path CONTRACT = Path.of("../web/src/api/openapi.json");

    @Test
    void theAppsTypesAreUpToDate() throws IOException {
        var contract = (ObjectNode) login(ADMIN).get("/v3/api-docs").body();
        // The address of this run.
        contract.remove("servers");
        if (Boolean.getBoolean("contract.write")) {
            Files.writeString(CONTRACT, contract.toPrettyString() + "\n");
        }
        assertThat(contract.get("components")).as("Run pnpm --dir web gen:api").isEqualTo(new JsonMapper().readTree(CONTRACT).get("components"));
    }

    @TestConfiguration(proxyBeanMethods = false)
    static class OpenApi {
        @Bean
        ModelResolver records(ObjectMapperProvider mappers) {
            return new Records(mappers.jsonMapper());
        }
    }

    /** The API always writes every field, with null for what {@link Nullable} marks. */
    private static final class Records extends ModelResolver {
        Records(ObjectMapper mapper) {
            super(mapper, new NestedNames());
        }

        @Override
        public Schema<?> resolve(AnnotatedType type, ModelConverterContext context, Iterator<ModelConverter> next) {
            var schema = super.resolve(type, context, next);
            var record = _mapper.constructType(type.getType());
            var model = record.isRecordType() ? context.getDefinedModels().get(_typeName(record)) : null;
            if (model != null) {
                for (var field : record.getRawClass().getRecordComponents()) {
                    if (field.getAnnotatedType().isAnnotationPresent(Nullable.class)) {
                        model.getProperties().computeIfPresent(field.getName(), (_, value) -> orNull((Schema<?>) value));
                    }
                }
                model.setRequired(List.copyOf(model.getProperties().keySet()));
            }
            return schema;
        }

        private static Schema<?> orNull(Schema<?> value) {
            if (value.get$ref() == null) {
                value.addType("null");
                return value;
            }
            return new Schema<>().oneOf(List.of(value, new Schema<>().types(Set.of("null"))));
        }
    }

    /** "KitchenInfoMember" for {@code KitchenInfo.Member}: two records may have parts with the same name. */
    private static final class NestedNames extends TypeNameResolver {
        @Override
        protected String nameForClass(Class<?> type, Set<Options> options) {
            var outer = type.getEnclosingClass();
            return outer == null ? super.nameForClass(type, options) : outer.getSimpleName() + type.getSimpleName();
        }
    }
}
