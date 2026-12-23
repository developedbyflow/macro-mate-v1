package com.macromate.photos;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Component;

/** The photos, as files. A photo never changes: another picture gets another id. */
@Component
class PhotoStorage {
    private final Path folder;

    PhotoStorage(StorageProperties storage) {
        this.folder = storage.path().resolve("photos").toAbsolutePath().normalize();
    }

    Optional<Path> find(UUID id) {
        return Optional.of(file(id)).filter(Files::exists);
    }

    /** Written under another name first, so a photo cut off halfway is never seen as finished. */
    void save(UUID id, InputStream content) throws IOException {
        Files.createDirectories(folder);
        var unfinished = Files.createTempFile(folder, "upload-", ".tmp");
        try {
            Files.copy(content, unfinished, StandardCopyOption.REPLACE_EXISTING);
            Files.move(unfinished, file(id), StandardCopyOption.ATOMIC_MOVE);
        } finally {
            Files.deleteIfExists(unfinished);
        }
    }

    /** The name .NET gave them: the id without dashes. */
    private Path file(UUID id) {
        return folder.resolve(id.toString().replace("-", "") + ".jpg");
    }
}
