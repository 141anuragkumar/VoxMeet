package com.VoxMeet.backend.signaling;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.socket.config.annotation.EnableWebSocket;
import org.springframework.web.socket.config.annotation.WebSocketConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketHandlerRegistry;

// Registers our handler at ws://localhost:8080/ws/signaling
//
// setAllowedOrigins("*") is intentionally permissive for development.
// In a real production deployment you would restrict this to your actual
// frontend domain — worth mentioning as a "future hardening" point in
// your report.
@Configuration
@EnableWebSocket
public class SignalingWebSocketConfig implements WebSocketConfigurer {

    private final SignalingWebSocketHandler signalingWebSocketHandler;

    public SignalingWebSocketConfig(SignalingWebSocketHandler signalingWebSocketHandler) {
        this.signalingWebSocketHandler = signalingWebSocketHandler;
    }

    @Override
    public void registerWebSocketHandlers(WebSocketHandlerRegistry registry) {
        registry
            .addHandler(signalingWebSocketHandler, "/ws/signaling")
            .setAllowedOrigins("*");
    }
}
