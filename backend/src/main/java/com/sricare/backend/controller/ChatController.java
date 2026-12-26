package com.sricare.backend.controller;

import com.sricare.backend.dto.ChatRequest;
import com.sricare.backend.dto.ChatResponse;
import com.sricare.backend.service.AIChatService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/chat")
public class ChatController {

    @Autowired
    private AIChatService chatService;

    @PostMapping
    public ChatResponse chat(@RequestBody ChatRequest request) {
        return chatService.reply(request);
    }
}
