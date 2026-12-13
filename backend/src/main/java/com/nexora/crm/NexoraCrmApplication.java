package com.nexora.crm;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class NexoraCrmApplication {

    public static void main(String[] args) {
        SpringApplication.run(NexoraCrmApplication.class, args);
    }
}
