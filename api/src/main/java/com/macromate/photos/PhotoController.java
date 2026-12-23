package com.macromate.photos;

import com.macromate.common.ApiException;
import jakarta.servlet.http.HttpServletRequest;
import java.io.IOException;
import java.time.Duration;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/photos/{id}")
@RequiredArgsConstructor
class PhotoController {
    private static final long MAX_BYTES = 8 * 1024 * 1024;

    private final PhotoStorage photos;

    /** The app picks the id, so sending the same photo again after a lost answer is harmless. */
    @PutMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void upload(@PathVariable UUID id, HttpServletRequest request) throws IOException {
        if (!MediaType.IMAGE_JPEG_VALUE.equals(request.getContentType())) {
            throw new ApiException(HttpStatus.UNSUPPORTED_MEDIA_TYPE, "PhotoMustBeJpeg");
        }
        var size = request.getContentLengthLong();
        if (size < 0 || size > MAX_BYTES) {
            throw new ApiException(HttpStatus.CONTENT_TOO_LARGE, "PhotoTooLarge");
        }
        if (photos.find(id).isEmpty()) {
            photos.save(id, request.getInputStream());
        }
    }

    @GetMapping
    ResponseEntity<Resource> download(@PathVariable UUID id) {
        return photos.find(id)
                .map(file -> ResponseEntity.ok()
                        .contentType(MediaType.IMAGE_JPEG)
                        .cacheControl(CacheControl.maxAge(Duration.ofDays(365)).cachePrivate().immutable())
                        .<Resource>body(new FileSystemResource(file)))
                .orElseGet(() -> ResponseEntity.notFound().build());
    }
}
