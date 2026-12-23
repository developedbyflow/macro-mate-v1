package com.macromate.photos;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.macromate.ApiClient;
import com.macromate.ApiTest;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.http.HttpRequest.BodyPublisher;
import java.net.http.HttpRequest.BodyPublishers;
import java.net.http.HttpResponse;
import java.net.http.HttpResponse.BodyHandlers;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class PhotoTest extends ApiTest {
    private static final byte[] PHOTO = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, 1, 2, 3};
    private static final Path FOLDER = Path.of("target/test-storage/photos");

    private static HttpResponse<String> upload(ApiClient client, UUID id, String type, BodyPublisher body) {
        return client.send("PUT", "/api/photos/" + id, type, body, BodyHandlers.ofString());
    }

    private static HttpResponse<byte[]> download(ApiClient client, UUID id) {
        return client.send("GET", "/api/photos/" + id, "image/jpeg", BodyPublishers.noBody(), BodyHandlers.ofByteArray());
    }

    @Test
    void aPhotoComesBackAsItWasSentAndIsKeptByTheBrowser() {
        var ana = newUser("Ana");
        var id = UUID.randomUUID();

        assertThat(upload(ana, id, "image/jpeg", BodyPublishers.ofByteArray(PHOTO)).statusCode()).isEqualTo(204);

        var photo = download(ana, id);
        assertThat(photo.statusCode()).isEqualTo(200);
        assertThat(photo.body()).isEqualTo(PHOTO);
        assertThat(photo.headers().firstValue("Content-Type")).hasValue("image/jpeg");
        assertThat(photo.headers().allValues("Cache-Control")).hasSize(1).first().asString()
                .contains("private", "max-age=31536000", "immutable").doesNotContain("no-store");
        assertThat(FOLDER.resolve(id.toString().replace("-", "") + ".jpg")).as("the name .NET looks for").exists();
    }

    @Test
    void sendingItAgainChangesNothing() {
        var ana = newUser("Ana");
        var id = UUID.randomUUID();
        upload(ana, id, "image/jpeg", BodyPublishers.ofByteArray(PHOTO));

        assertThat(upload(ana, id, "image/jpeg", BodyPublishers.ofByteArray(new byte[] {9})).statusCode()).isEqualTo(204);

        assertThat(download(ana, id).body()).isEqualTo(PHOTO);
    }

    @Test
    void onlyJpegsUpTo8MegabytesAreKept() {
        var ana = newUser("Ana");
        var id = UUID.randomUUID();

        var png = upload(ana, id, "image/png", BodyPublishers.ofByteArray(PHOTO));
        assertThat(png.statusCode()).isEqualTo(415);
        assertThat(png.body()).contains("Poza trebuie să fie JPEG.");
        var big = upload(ana, id, "image/jpeg", BodyPublishers.ofByteArray(new byte[8 * 1024 * 1024 + 1]));
        assertThat(big.statusCode()).isEqualTo(413);
        assertThat(big.body()).contains("Poza trebuie să aibă sub 8 MB.");
        var unknownSize = upload(ana, id, "image/jpeg", BodyPublishers.ofInputStream(() -> new ByteArrayInputStream(PHOTO)));
        assertThat(unknownSize.statusCode()).isEqualTo(413);

        assertThat(download(ana, id).statusCode()).isEqualTo(404);
        assertThat(upload(ana, id, "image/jpeg", BodyPublishers.ofByteArray(new byte[8 * 1024 * 1024])).statusCode()).isEqualTo(204);
    }

    @Test
    void aPhotoCutOffHalfwayLeavesNothingBehind() throws IOException {
        var storage = new PhotoStorage(new StorageProperties(Files.createTempDirectory("macromate-photos")));
        var id = UUID.randomUUID();
        var cutOff = new InputStream() {
            private int sent;

            @Override
            public int read() throws IOException {
                if (sent++ < 3) {
                    return 1;
                }
                throw new IOException("connection lost");
            }
        };

        assertThatThrownBy(() -> storage.save(id, cutOff)).hasMessage("connection lost");

        assertThat(storage.find(id)).isEmpty();
        storage.save(id, new ByteArrayInputStream(PHOTO));
        try (var files = Files.list(storage.find(id).orElseThrow().getParent())) {
            assertThat(files).hasSize(1);
        }
    }

    @Test
    void photosNeedALogin() {
        assertThat(upload(guest(), UUID.randomUUID(), "image/jpeg", BodyPublishers.ofByteArray(PHOTO)).statusCode()).isEqualTo(401);
        assertThat(download(guest(), UUID.randomUUID()).statusCode()).isEqualTo(401);
    }
}
