package com.VoxMeet.backend.signaling;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.socket.server.standard.ServletServerContainerFactoryBean;

// Spring's embedded WebSocket container (Tomcat, in our case) defaults to
// an 8KB limit per text message. That's fine for small JSON control
// messages (offer/answer/ICE candidates), but our base64-encoded audio
// chunks for translation are much bigger than that — Tomcat was silently
// closing the connection the instant a message exceeded this limit,
// which is why the disconnect happened right after "Sent audio for
// translation". This bean raises that ceiling.
@Configuration
public class WebSocketContainerConfig {

    @Bean
    public ServletServerContainerFactoryBean createWebSocketContainer() {
        ServletServerContainerFactoryBean container = new ServletServerContainerFactoryBean();
        // 1 MB is generous for a 2-3 second audio chunk plus base64 overhead
        // (~33% larger than raw bytes) and leaves headroom for longer clips.
        container.setMaxTextMessageBufferSize(1024 * 1024);
        container.setMaxBinaryMessageBufferSize(1024 * 1024);
        return container;
    }
}
